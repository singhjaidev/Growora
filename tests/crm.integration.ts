import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { Pool } from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import {
  createCompanyRaw,
  getCompanyRaw,
  updateCompanyRaw,
  createContactRaw,
  getContactRaw,
  listContactsRaw,
  autoAssociateContactRaw,
  createNoteRaw,
  deleteNoteRaw,
  createTagRaw,
  setLeadTagsRaw,
  getLeadTagsRaw,
  createFieldDefinitionRaw,
  setLeadFieldValuesRaw,
  getLeadFieldValuesRaw,
  createSavedViewRaw,
  listSavedViewsRaw,
  bulkAssignRaw,
  bulkStatusRaw,
  findDuplicatesRaw,
  mergeLeadsRaw,
  getBusinessAnalyticsRaw,
  exportLeadsCsvRaw,
  exportContactsCsvRaw,
  exportCompaniesCsvRaw,
  exportAnalyticsReportCsvRaw,
} from '../src/server/crm/raw.ts';
import { WorkspaceError } from '../src/server/workspace/error.ts';

test(
  'advanced CRM & analytics with disposable PostgreSQL',
  { timeout: 120000 },
  async (t) => {
    const server = createServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('port');
    const port = address.port;
    await new Promise<void>((r) => server.close(() => r()));

    const password = randomBytes(24).toString('hex');
    const cluster = new EmbeddedPostgres({
      databaseDir: await mkdtemp(join(tmpdir(), 'growora-crm-')),
      port,
      user: 'crm_test',
      password,
      persistent: false,
      autoRehydrateSymlinks: true,
      onLog: () => {},
      onError: () => {},
    });

    await cluster.initialise();
    await cluster.start();

    const pool = new Pool({
      host: '127.0.0.1',
      port,
      user: 'crm_test',
      password,
      database: 'postgres',
      max: 10,
    });

    try {
      // 1. Verify schema migrations (including 0008) and migration idempotency
      await migrate(drizzle(pool), { migrationsFolder: 'migrations' });
      await migrate(drizzle(pool), { migrationsFolder: 'migrations' });

      // Seed Workspace A and Workspace B
      const wA = randomUUID();
      const wB = randomUUID();
      const ownerA = 'usr_owner_a';
      const adminA = 'usr_admin_a';
      const memberA1 = 'usr_member_a1';
      const memberA2 = 'usr_member_a2';
      const ownerB = 'usr_owner_b';

      await pool.query("INSERT INTO workspace(id, name) VALUES($1, 'Workspace A')", [wA]);
      await pool.query("INSERT INTO workspace(id, name) VALUES($1, 'Workspace B')", [wB]);

      for (const u of [
        { id: ownerA, email: 'owner.a@example.test', name: 'Alice Owner' },
        { id: adminA, email: 'admin.a@example.test', name: 'Bob Admin' },
        { id: memberA1, email: 'member.a1@example.test', name: 'Charlie Rep' },
        { id: memberA2, email: 'member.a2@example.test', name: 'Diana Rep' },
        { id: ownerB, email: 'owner.b@example.test', name: 'Zoe Tenant B' },
      ]) {
        await pool.query('INSERT INTO auth_user(id, name, email) VALUES($1, $2, $3)', [
          u.id,
          u.name,
          u.email,
        ]);
      }

      await pool.query(
        `INSERT INTO workspace_membership(workspace_id, user_id, role) VALUES
         ($1, $2, 'OWNER'),
         ($1, $3, 'ADMIN'),
         ($1, $4, 'MEMBER'),
         ($1, $5, 'MEMBER'),
         ($6, $7, 'OWNER')`,
        [wA, ownerA, adminA, memberA1, memberA2, wB, ownerB],
      );

      const formA = randomUUID();
      await pool.query(
        "INSERT INTO lead_form(id, workspace_id, public_id, name, privacy_notice) VALUES($1, $2, $3, 'Website Contact Form', 'Privacy Notice')",
        [formA, wA, randomBytes(16).toString('hex')],
      );

      // Helper to insert test leads
      async function insertLead(
        workspaceId: string,
        name: string,
        email: string,
        phone = '',
        status = 'NEW',
        assignedTo: string | null = memberA1,
      ) {
        const leadId = randomUUID();
        await pool.query(
          `INSERT INTO lead(id, workspace_id, source_form_id, customer_name, customer_email, customer_phone, subject, message, consent_notice, status, assigned_to_user_id)
           VALUES($1, $2, $3, $4, $5, $6, 'Sales Enquiry', 'Looking for software demo', 'Agreed', $7, $8)`,
          [leadId, workspaceId, formA, name, email, phone, status, assignedTo],
        );
        return leadId;
      }

      // --- SECTION 1: Unified CRM Data Model (Companies & Contacts) ---
      await t.test('Company CRUD and tenant isolation', async () => {
        const comp = await createCompanyRaw(pool, wA, {
          name: 'Stark Industries',
          website: 'https://stark.corp',
          industry: 'Defense & Technology',
          size: '10,000+',
          location: 'New York, USA',
        });
        assert.equal(comp.name, 'Stark Industries');
        assert.equal(comp.domain, 'stark.corp');

        // Verify retrieval
        const found = await getCompanyRaw(pool, wA, comp.id);
        assert.equal(found.company.id, comp.id);

        // Tenant isolation: User B in Workspace B cannot access
        await assert.rejects(
          async () => getCompanyRaw(pool, wB, comp.id),
          (err: unknown) => err instanceof WorkspaceError && err.status === 404,
        );

        // Update company
        const updated = await updateCompanyRaw(pool, wA, comp.id, {
          location: 'California, USA',
        });
        assert.equal(updated.location, 'California, USA');
      });

      await t.test('Contact CRUD, search, and phone/email normalization', async () => {
        const contact = await createContactRaw(pool, wA, {
          name: 'Tony Stark',
          email: '  Tony.Stark@Stark.Corp  ',
          phone: '+1 (555) 010-0123',
          jobTitle: 'Chief Executive Officer',
          source: 'DIRECT_OUTREACH',
          notes: 'Key VIP account',
        });
        assert.equal(contact.name, 'Tony Stark');
        assert.equal(contact.emailNormalized, 'tony.stark@stark.corp');
        assert.equal(contact.phoneNormalized, '15550100123');

        // List contacts with search query
        const listRes = await listContactsRaw(pool, wA, { q: 'tony' });
        assert.equal(listRes.total, 1);
        assert.equal(listRes.rows[0].id, contact.id);

        // Tenant isolation check: Workspace B cannot access contact
        await assert.rejects(
          async () => getContactRaw(pool, wB, contact.id),
          (err: unknown) => err instanceof WorkspaceError && err.status === 404,
        );
      });

      // --- SECTION 2: Auto-association of Inbound Leads ---
      await t.test('Auto-associates inbound lead with contact', async () => {
        const leadId = randomUUID();
        await pool.query(
          `INSERT INTO lead(id, workspace_id, source_form_id, customer_name, customer_email, customer_phone, subject, message, consent_notice)
           VALUES($1, $2, $3, 'Pepper Potts', 'pepper@stark.corp', '555-0101', 'Enterprise Quote', 'Need pricing', 'Agreed')`,
          [leadId, wA, formA],
        );

        const cId = await autoAssociateContactRaw(
          pool,
          wA,
          leadId,
          'Pepper Potts',
          'pepper@stark.corp',
          '555-0101',
        );
        assert.ok(cId);

        // Verify lead has contact_id set
        const leadRow = await pool.query('SELECT contact_id FROM lead WHERE id = $1', [leadId]);
        assert.ok(leadRow.rows[0].contact_id);

        // Contact should exist in contact table
        const contactRow = await pool.query('SELECT * FROM contact WHERE id = $1', [
          leadRow.rows[0].contact_id,
        ]);
        assert.equal(contactRow.rows[0].email_normalized, 'pepper@stark.corp');
      });

      // --- SECTION 3: Internal Notes & RBAC Permissions ---
      await t.test('Internal Notes permissions and audit', async () => {
        const leadId = await insertLead(wA, 'Bruce Banner', 'banner@stark.corp');

        // Member creates note
        const note = await createNoteRaw(pool, wA, memberA1, {
          leadId,
          content: 'Prospect requested a scientific compute demo next Wednesday.',
        });
        assert.equal(note.authorId, memberA1);

        // Verify activity logged
        const actRes = await pool.query(
          "SELECT action, after FROM lead_activity WHERE lead_id = $1 AND action = 'NOTE_ADDED'",
          [leadId],
        );
        assert.equal(actRes.rowCount, 1);

        // Member A2 cannot delete Member A1's note (403 forbidden)
        await assert.rejects(
          async () => deleteNoteRaw(pool, wA, note.id, memberA2, 'MEMBER'),
          (err: unknown) => err instanceof WorkspaceError && err.status === 403,
        );

        // Admin A CAN delete note
        const delRes = await deleteNoteRaw(pool, wA, note.id, adminA, 'ADMIN');
        assert.equal(delRes.success, true);
      });

      // --- SECTION 4: Tags and Custom Fields ---
      await t.test('Tags and Custom Field definitions & values', async () => {
        const tag = await createTagRaw(pool, wA, { name: 'VIP Tier 1', color: '#10B981' });
        assert.equal(tag.name, 'VIP Tier 1');

        const leadId = await insertLead(wA, 'Steve Rogers', 'steve@avengers.test');
        await setLeadTagsRaw(pool, wA, leadId, [tag.id]);

        const leadTags = await getLeadTagsRaw(pool, wA, leadId);
        assert.equal(leadTags.length, 1);
        assert.equal(leadTags[0].name, 'VIP Tier 1');

        // Custom field
        const def = await createFieldDefinitionRaw(pool, wA, {
          name: 'Annual Contract Value',
          key: 'acv_amount',
          fieldType: 'NUMBER',
          required: false,
        });
        assert.equal(def.key, 'acv_amount');

        await setLeadFieldValuesRaw(pool, wA, leadId, {
          acv_amount: 150000,
        });

        const values = await getLeadFieldValuesRaw(pool, wA, leadId);
        const acvItem = values.find((v) => v.definition.key === 'acv_amount');
        assert.ok(acvItem);
        assert.equal(acvItem.value, '150000');
      });

      // --- SECTION 5: Saved Views ---
      await t.test('Saved views management', async () => {
        const view = await createSavedViewRaw(pool, wA, memberA1, {
          name: 'High Priority Inbound',
          filters: { status: 'NEW', sort: 'priority' },
          isShared: true,
        });
        assert.equal(view.name, 'High Priority Inbound');

        const views = await listSavedViewsRaw(pool, wA, memberA2);
        assert.ok(views.some((v: { id: string }) => v.id === view.id));
      });

      // --- SECTION 6: Safe Bulk Operations ---
      await t.test('Bulk assign and status transitions', async () => {
        const l1 = await insertLead(wA, 'Bulk Lead 1', 'b1@example.test', '', 'NEW', null);
        const l2 = await insertLead(wA, 'Bulk Lead 2', 'b2@example.test', '', 'NEW', null);

        // Bulk assign to Diana
        const assignRes = await bulkAssignRaw(pool, wA, adminA, 'ADMIN', {
          leadIds: [l1, l2],
          assignToUserId: memberA2,
        });
        assert.equal(assignRes.updatedCount, 2);

        // Verify assignment in DB
        const checkRows = await pool.query(
          'SELECT assigned_to_user_id FROM lead WHERE id = ANY($1)',
          [[l1, l2]],
        );
        for (const row of checkRows.rows) {
          assert.equal(row.assigned_to_user_id, memberA2);
        }

        // Bulk status update to CONTACTED
        const statusRes = await bulkStatusRaw(pool, wA, memberA2, {
          leadIds: [l1, l2],
          status: 'CONTACTED',
        });
        assert.equal(statusRes.updatedCount, 2);

        const checkStatus = await pool.query(
          'SELECT status FROM lead WHERE id = ANY($1)',
          [[l1, l2]],
        );
        for (const row of checkStatus.rows) {
          assert.equal(row.status, 'CONTACTED');
        }
      });

      // --- SECTION 7: Duplicate Detection & Transactional Merge ---
      await t.test('Duplicate detection and safe transactional merge', async () => {
        const email = 'duplicate.client@acme.test';
        const primaryLeadId = await insertLead(wA, 'Original Lead', email, '555-9999', 'CONTACTED');
        const secondaryLeadId = await insertLead(wA, 'Repeat Lead', email, '555-9999', 'NEW');

        // Add note to secondary lead
        await createNoteRaw(pool, wA, memberA1, {
          leadId: secondaryLeadId,
          content: 'Secondary lead note to be transferred',
        });

        // Detect duplicates
        const duplicates = await findDuplicatesRaw(pool, wA);
        const matchCluster = duplicates.find((c: { clusterKey: string }) => c.clusterKey === `email:${email}`);
        assert.ok(matchCluster, 'Must detect email duplicate cluster');
        assert.equal(matchCluster.confidenceScore, 100);
        assert.equal(matchCluster.leads.length, 2);

        // Merge secondary into primary
        const mergeRes = await mergeLeadsRaw(pool, wA, adminA, primaryLeadId, secondaryLeadId);
        assert.equal(mergeRes.success, true);
        assert.equal(mergeRes.primaryLeadId, primaryLeadId);

        // Secondary lead should now be marked merged and CLOSED
        const secondaryRow = await pool.query(
          'SELECT status, merged_into_lead_id, merged_at FROM lead WHERE id = $1',
          [secondaryLeadId],
        );
        assert.equal(secondaryRow.rows[0].status, 'CLOSED');
        assert.equal(secondaryRow.rows[0].merged_into_lead_id, primaryLeadId);
        assert.ok(secondaryRow.rows[0].merged_at);

        // Note should now point to primary lead
        const movedNotes = await pool.query(
          'SELECT content FROM crm_note WHERE lead_id = $1',
          [primaryLeadId],
        );
        assert.ok(movedNotes.rows.some((r: { content: string }) => r.content.includes('Secondary lead note')));

        // Cannot merge an already merged lead
        await assert.rejects(
          async () => mergeLeadsRaw(pool, wA, adminA, primaryLeadId, secondaryLeadId),
          (err: unknown) => err instanceof WorkspaceError && err.status === 400,
        );
      });

      // --- SECTION 8: Real Business Analytics Aggregations ---
      await t.test('Business analytics computed from database', async () => {
        const analytics = await getBusinessAnalyticsRaw(pool, wA, { rangeDays: 30 });
        assert.ok(analytics.summary.totalLeads > 0);
        assert.ok(typeof analytics.summary.conversionRate === 'number');
        assert.ok(analytics.statusBreakdown.CONTACTED >= 1);
        assert.ok(Array.isArray(analytics.teamWorkload));
        assert.ok(analytics.teamWorkload.some((m: { userName: string }) => m.userName.includes('Diana')));
      });

      // --- SECTION 9: Safe CSV Exports & Formula Injection Prevention ---
      await t.test('Safe CSV exports with formula injection defense', async () => {
        // Insert a lead containing formula injection payloads
        await insertLead(
          wA,
          '=cmd|\' /C calc\'!A0',
          '+malicious@example.test',
          '@1234567',
          'NEW',
        );

        const csv = await exportLeadsCsvRaw(pool, wA);
        assert.ok(csv.includes('"\'=cmd|\' /C calc\'!A0"'), 'Excel command formula must be sanitized');
        assert.ok(csv.includes('"\'@1234567"'), 'At symbol formula trigger must be sanitized');

        // Other CSV exports
        const contactsCsv = await exportContactsCsvRaw(pool, wA);
        assert.ok(contactsCsv.includes('Tony Stark'));

        const companiesCsv = await exportCompaniesCsvRaw(pool, wA);
        assert.ok(companiesCsv.includes('Stark Industries'));

        const analyticsCsv = await exportAnalyticsReportCsvRaw(pool, wA);
        assert.ok(analyticsCsv.includes('Growora CRM Business Analytics Report'));
      });
    } finally {
      await pool.end();
      await cluster.stop();
    }
  },
);
