import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import EmbeddedPostgres from 'embedded-postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

async function unusedPort(): Promise<number> {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = (server.address() as { port: number }).port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test(
  'Database migrations, recovery and backup verification with disposable PostgreSQL',
  { timeout: 120000 },
  async () => {
    const port1 = await unusedPort();
    const password = randomBytes(24).toString('hex');
    const dbDir1 = await mkdtemp(join(tmpdir(), 'growora-mig-1-'));

    const pg1 = new EmbeddedPostgres({
      databaseDir: dbDir1,
      port: port1,
      user: 'mig_test',
      password,
      persistent: false,
      autoRehydrateSymlinks: true,
      onLog: () => {},
      onError: () => {},
    });

    await pg1.initialise();
    await pg1.start();

    const pool1 = new Pool({
      connectionString: `postgresql://mig_test:${password}@127.0.0.1:${port1}/postgres`,
      max: 3,
    });

    try {
      // 1. Clean database migration from 0000 to 0008 executes cleanly
      const db1 = drizzle(pool1);
      await migrate(db1, { migrationsFolder: 'migrations' });

      const tablesResult = await pool1.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name;
      `);

      const tableNames = tablesResult.rows.map((r) => r.table_name);

      const requiredTables = [
        'auth_user',
        'auth_session',
        'auth_account',
        'auth_verification',
        'auth_throttle',
        'workspace',
        'workspace_membership',
        'workspace_invitation',
        'workspace_audit',
        'lead',
        'lead_activity',
        'lead_form',
        'lead_receipt',
        'lead_intelligence',
        'lead_ai_job',
        'lead_ai_usage',
        'workspace_ai_policy',
        'workspace_ai_usage',
        'member_routing_profile',
        'routing_policy',
        'routing_decision',
        'routing_job',
        'marketing_destination',
        'notification',
        'notification_delivery',
        'notification_preference',
        'follow_up_task',
        'follow_up_automation',
        'company',
        'contact',
        'crm_note',
        'crm_tag',
        'lead_tag',
        'custom_field_definition',
        'lead_custom_field_value',
        'crm_saved_view',
      ];

      for (const expected of requiredTables) {
        assert.ok(
          tableNames.includes(expected),
          `Expected table "${expected}" was not found after running all migrations. Found: ${tableNames.join(', ')}`,
        );
      }

      // 2. Migration re-execution is idempotent and succeeds without side effects
      await migrate(db1, { migrationsFolder: 'migrations' });
      const check = await pool1.query('SELECT count(*) FROM information_schema.tables WHERE table_schema = \'public\';');
      assert.ok(Number(check.rows[0].count) >= 30);

      // 3. Backup and restore procedure: data integrity and foreign keys are preserved
      const userId = '11111111-1111-4111-8111-111111111111';
      const workspaceId = '22222222-2222-4222-8222-222222222222';
      const companyId = '33333333-3333-4333-8333-333333333333';
      const contactId = '44444444-4444-4444-8444-444444444444';
      const formId = '77777777-7777-4777-8777-777777777777';
      const leadId = '55555555-5555-4555-8555-555555555555';

      await pool1.query(`
        INSERT INTO auth_user (id, name, email, email_verified, created_at, updated_at)
        VALUES ($1, 'Acme Admin', 'admin@acme.test', true, NOW(), NOW());
      `, [userId]);

      await pool1.query(`
        INSERT INTO workspace (id, name, created_at, updated_at)
        VALUES ($1, 'Acme Corp', NOW(), NOW());
      `, [workspaceId]);

      await pool1.query(`
        INSERT INTO workspace_membership (workspace_id, user_id, role, created_at)
        VALUES ($1, $2, 'OWNER', NOW());
      `, [workspaceId, userId]);

      await pool1.query(`
        INSERT INTO company (id, workspace_id, name, domain, created_at, updated_at)
        VALUES ($1, $2, 'Global Logistics Ltd', 'globallogistics.test', NOW(), NOW());
      `, [companyId, workspaceId]);

      await pool1.query(`
        INSERT INTO contact (id, workspace_id, company_id, name, email, email_normalized, created_at, updated_at)
        VALUES ($1, $2, $3, 'Jane Doe', 'Jane@globallogistics.test', 'jane@globallogistics.test', NOW(), NOW());
      `, [contactId, workspaceId, companyId]);

      await pool1.query(`
        INSERT INTO lead_form (id, workspace_id, public_id, name, privacy_notice, created_at, updated_at)
        VALUES ($1, $2, 'public-form-test', 'Default Inbound Form', 'Standard privacy notice', NOW(), NOW());
      `, [formId, workspaceId]);

      await pool1.query(`
        INSERT INTO lead (id, workspace_id, source_form_id, customer_name, customer_email, subject, message, consent_notice, status, contact_id, company_id, created_at, updated_at)
        VALUES ($1, $2, $3, 'Jane Doe', 'jane@globallogistics.test', 'Fleet expansion enquiry', 'Looking for enterprise pricing.', 'Consented', 'NEW', $4, $5, NOW(), NOW());
      `, [leadId, workspaceId, formId, contactId, companyId]);

      await pool1.query(`
        INSERT INTO crm_note (id, workspace_id, lead_id, author_id, content, created_at, updated_at)
        VALUES ('66666666-6666-4666-8666-666666666666', $1, $2, $3, 'Spoke with Jane regarding delivery timeline.', NOW(), NOW());
      `, [workspaceId, leadId, userId]);

      // Dump extraction
      const dumpedUsers = (await pool1.query('SELECT * FROM auth_user WHERE id = $1', [userId])).rows;
      const dumpedWorkspaces = (await pool1.query('SELECT * FROM workspace WHERE id = $1', [workspaceId])).rows;
      const dumpedMemberships = (await pool1.query('SELECT * FROM workspace_membership WHERE workspace_id = $1', [workspaceId])).rows;
      const dumpedCompanies = (await pool1.query('SELECT * FROM company WHERE id = $1', [companyId])).rows;
      const dumpedContacts = (await pool1.query('SELECT * FROM contact WHERE id = $1', [contactId])).rows;
      const dumpedForms = (await pool1.query('SELECT * FROM lead_form WHERE id = $1', [formId])).rows;
      const dumpedLeads = (await pool1.query('SELECT * FROM lead WHERE id = $1', [leadId])).rows;
      const dumpedNotes = (await pool1.query('SELECT * FROM crm_note WHERE lead_id = $1', [leadId])).rows;

      assert.equal(dumpedUsers.length, 1);
      assert.equal(dumpedCompanies.length, 1);
      assert.equal(dumpedForms.length, 1);
      assert.equal(dumpedLeads.length, 1);
      assert.equal(dumpedNotes.length, 1);

      // Start target database for restore
      const port2 = await unusedPort();
      const dbDir2 = await mkdtemp(join(tmpdir(), 'growora-mig-2-'));
      const pg2 = new EmbeddedPostgres({
        databaseDir: dbDir2,
        port: port2,
        user: 'restore_test',
        password,
        persistent: false,
        autoRehydrateSymlinks: true,
        onLog: () => {},
        onError: () => {},
      });

      await pg2.initialise();
      await pg2.start();

      const pool2 = new Pool({
        connectionString: `postgresql://restore_test:${password}@127.0.0.1:${port2}/postgres`,
        max: 3,
      });

      try {
        const db2 = drizzle(pool2);
        await migrate(db2, { migrationsFolder: 'migrations' });

        // Restore in relational dependency order
        await pool2.query(`
          INSERT INTO auth_user (id, name, email, email_verified, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6);
        `, [dumpedUsers[0].id, dumpedUsers[0].name, dumpedUsers[0].email, dumpedUsers[0].email_verified, dumpedUsers[0].created_at, dumpedUsers[0].updated_at]);

        await pool2.query(`
          INSERT INTO workspace (id, name, created_at, updated_at)
          VALUES ($1, $2, $3, $4);
        `, [dumpedWorkspaces[0].id, dumpedWorkspaces[0].name, dumpedWorkspaces[0].created_at, dumpedWorkspaces[0].updated_at]);

        await pool2.query(`
          INSERT INTO workspace_membership (workspace_id, user_id, role, created_at)
          VALUES ($1, $2, $3, $4);
        `, [dumpedMemberships[0].workspace_id, dumpedMemberships[0].user_id, dumpedMemberships[0].role, dumpedMemberships[0].created_at]);

        await pool2.query(`
          INSERT INTO company (id, workspace_id, name, domain, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6);
        `, [dumpedCompanies[0].id, dumpedCompanies[0].workspace_id, dumpedCompanies[0].name, dumpedCompanies[0].domain, dumpedCompanies[0].created_at, dumpedCompanies[0].updated_at]);

        await pool2.query(`
          INSERT INTO contact (id, workspace_id, company_id, name, email, email_normalized, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
        `, [dumpedContacts[0].id, dumpedContacts[0].workspace_id, dumpedContacts[0].company_id, dumpedContacts[0].name, dumpedContacts[0].email, dumpedContacts[0].email_normalized, dumpedContacts[0].created_at, dumpedContacts[0].updated_at]);

        await pool2.query(`
          INSERT INTO lead_form (id, workspace_id, public_id, name, privacy_notice, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7);
        `, [dumpedForms[0].id, dumpedForms[0].workspace_id, dumpedForms[0].public_id, dumpedForms[0].name, dumpedForms[0].privacy_notice, dumpedForms[0].created_at, dumpedForms[0].updated_at]);

        await pool2.query(`
          INSERT INTO lead (id, workspace_id, source_form_id, customer_name, customer_email, subject, message, consent_notice, status, contact_id, company_id, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13);
        `, [dumpedLeads[0].id, dumpedLeads[0].workspace_id, dumpedLeads[0].source_form_id, dumpedLeads[0].customer_name, dumpedLeads[0].customer_email, dumpedLeads[0].subject, dumpedLeads[0].message, dumpedLeads[0].consent_notice, dumpedLeads[0].status, dumpedLeads[0].contact_id, dumpedLeads[0].company_id, dumpedLeads[0].created_at, dumpedLeads[0].updated_at]);

        await pool2.query(`
          INSERT INTO crm_note (id, workspace_id, lead_id, author_id, content, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7);
        `, [dumpedNotes[0].id, dumpedNotes[0].workspace_id, dumpedNotes[0].lead_id, dumpedNotes[0].author_id, dumpedNotes[0].content, dumpedNotes[0].created_at, dumpedNotes[0].updated_at]);

        // Verify restoration integrity
        const restoredLead = (await pool2.query(`
          SELECT l.id, l.subject, l.status, c.name as contact_name, comp.name as company_name, n.content as note_content
          FROM lead l
          JOIN contact c ON l.contact_id = c.id
          JOIN company comp ON l.company_id = comp.id
          LEFT JOIN crm_note n ON n.lead_id = l.id
          WHERE l.id = $1 AND l.workspace_id = $2;
        `, [leadId, workspaceId])).rows[0];

        assert.ok(restoredLead, 'Restored lead record must be retrievable with joins intact');
        assert.equal(restoredLead.subject, 'Fleet expansion enquiry');
        assert.equal(restoredLead.contact_name, 'Jane Doe');
        assert.equal(restoredLead.company_name, 'Global Logistics Ltd');
        assert.equal(restoredLead.note_content, 'Spoke with Jane regarding delivery timeline.');
      } finally {
        await pool2.end();
        await pg2.stop();
      }
    } finally {
      await pool1.end();
      await pg1.stop();
    }
  },
);
