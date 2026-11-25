import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { Pool } from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import {
  createNotificationRaw,
  resolveWorkspaceAdminsRaw,
  resolveWorkspaceOwnerRaw,
} from '../src/server/notifications/raw.ts';
import {
  runNotificationDeliveriesOnce,
  runAutomationChecksOnce,
} from '../src/server/notifications/worker.ts';

test(
  'notifications and follow-up automation with disposable PostgreSQL',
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
      databaseDir: await mkdtemp(join(tmpdir(), 'growora-notif-')),
      port,
      user: 'notif_test',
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
      user: 'notif_test',
      password,
      database: 'postgres',
      max: 10,
    });

    try {
      // 1. Verify schema migrations (including 0007) and migration idempotency
      await migrate(drizzle(pool), { migrationsFolder: 'migrations' });
      await migrate(drizzle(pool), { migrationsFolder: 'migrations' });

      // Seed workspace and users
      const w = randomUUID();
      const ownerId = 'usr_owner';
      const adminId = 'usr_admin';
      const memberId = 'usr_member';

      await pool.query("INSERT INTO workspace(id, name) VALUES($1, 'Notification Workspace')", [w]);

      for (const u of [
        { id: ownerId, email: 'owner@example.test', name: 'Alice Owner' },
        { id: adminId, email: 'admin@example.test', name: 'Bob Admin' },
        { id: memberId, email: 'member@example.test', name: 'Charlie Member' },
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
         ($1, $4, 'MEMBER')`,
        [w, ownerId, adminId, memberId],
      );

      const formId = randomUUID();
      await pool.query(
        "INSERT INTO lead_form(id, workspace_id, public_id, name, privacy_notice) VALUES($1, $2, $3, 'Contact Form', 'Privacy Notice')",
        [formId, w, randomBytes(16).toString('hex')],
      );

      // Helper to insert test lead
      async function createTestLead(customerName: string, status = 'NEW', assignedTo: string | null = memberId, ageHours = 0) {
        const leadId = randomUUID();
        await pool.query(
          `INSERT INTO lead(id, workspace_id, source_form_id, customer_name, customer_email, consent_notice, subject, message, status, assigned_to_user_id, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, 'I agree to the privacy notice', $6, $7, $8, $9, now() - ($10 * interval '1 hour'), now() - ($10 * interval '1 hour'))`,
          [
            leadId,
            w,
            formId,
            customerName,
            `${customerName.toLowerCase().replace(/\s+/g, '')}@customer.test`,
            `Inquiry from ${customerName}`,
            `Need pricing details for ${customerName}`,
            status,
            assignedTo,
            ageHours,
          ],
        );
        return leadId;
      }

      await t.test('Recipient resolution for owner and admins', async () => {
        const client = await pool.connect();
        try {
          const owner = await resolveWorkspaceOwnerRaw(client, w);
          assert.equal(owner, ownerId);

          const admins = await resolveWorkspaceAdminsRaw(client, w);
          assert.equal(admins.length, 2);
          assert.ok(admins.includes(ownerId));
          assert.ok(admins.includes(adminId));
          assert.ok(!admins.includes(memberId));
        } finally {
          client.release();
        }
      });

      await t.test('Transactional outbox: notification creation and deduplication', async () => {
        const client = await pool.connect();
        try {
          const leadId = await createTestLead('Acme Corp');

          const notifId = await createNotificationRaw(client, {
            workspaceId: w,
            userId: memberId,
            eventType: 'LEAD_ASSIGNED',
            title: 'Lead assigned to you',
            message: 'You have been assigned to Acme Corp',
            resourceType: 'LEAD',
            resourceId: leadId,
            link: `/dashboard/leads/${leadId}`,
            dedupeKey: `assign:${leadId}`,
          });

          assert.ok(notifId);

          // Verify row in notification
          const nRow = (await client.query('SELECT * FROM notification WHERE id = $1', [notifId])).rows[0];
          assert.equal(nRow.event_type, 'LEAD_ASSIGNED');
          assert.equal(nRow.user_id, memberId);
          assert.equal(nRow.read_at, null);

          // Verify deliveries: IN_APP is SENT, EMAIL is PENDING
          const deliveries = (
            await client.query('SELECT * FROM notification_delivery WHERE notification_id = $1 ORDER BY channel', [
              notifId,
            ])
          ).rows;

          assert.equal(deliveries.length, 2);
          const emailDelivery = deliveries.find((d) => d.channel === 'EMAIL');
          const inAppDelivery = deliveries.find((d) => d.channel === 'IN_APP');

          assert.ok(emailDelivery);
          assert.equal(emailDelivery.status, 'PENDING');
          assert.equal(emailDelivery.attempts, 0);

          assert.ok(inAppDelivery);
          assert.equal(inAppDelivery.status, 'SENT');
          assert.ok(inAppDelivery.sent_at);

          // Duplicate insert with same dedupeKey should return null
          const dupNotifId = await createNotificationRaw(client, {
            workspaceId: w,
            userId: memberId,
            eventType: 'LEAD_ASSIGNED',
            title: 'Lead assigned to you again',
            message: 'Duplicate message',
            link: `/dashboard/leads/${leadId}`,
            dedupeKey: `assign:${leadId}`,
          });

          assert.equal(dupNotifId, null);
        } finally {
          client.release();
        }
      });

      await t.test('Delivery worker: claims pending email jobs and dispatches to inbox', async () => {
        // Ensure GROWORA_LOCAL_INBOX is 1 so local capture happens
        Object.assign(process.env, {
          GROWORA_LOCAL_INBOX: '1',
          NODE_ENV: 'development',
        });

        const worked = await runNotificationDeliveriesOnce(pool);
        assert.equal(worked, true);

        // Verify status in DB updated to SENT
        const client = await pool.connect();
        try {
          const sent = (
            await client.query(
              "SELECT * FROM notification_delivery WHERE channel = 'EMAIL' AND status = 'SENT'",
            )
          ).rows;
          assert.ok(sent.length >= 1);
          assert.ok(sent[0].sent_at);
          assert.equal(sent[0].lease_token, null);
        } finally {
          client.release();
        }

        // Verify that inbox files were generated
        const inboxDir = join(process.cwd(), '.growora-local', 'inbox');
        const files = await readdir(inboxDir);
        assert.ok(files.length > 0);
        const notificationFiles = files.filter((f) => f.includes('notification'));
        assert.ok(notificationFiles.length > 0);

        const content = await readFile(join(inboxDir, notificationFiles[0]), 'utf8');
        assert.ok(content.includes('To: member@example.test'));
        assert.ok(content.includes('Subject: [Notification Workspace] Lead assigned to you'));
      });

      await t.test('Notification preferences: skipped channel when disabled', async () => {
        const client = await pool.connect();
        try {
          // Disable EMAIL for AI_COMPLETED
          await client.query(
            `INSERT INTO notification_preference(workspace_id, user_id, channel, event_type, enabled)
             VALUES ($1, $2, 'EMAIL', 'AI_COMPLETED', false)`,
            [w, memberId],
          );

          const leadId = await createTestLead('Beta Corp');
          const notifId = await createNotificationRaw(client, {
            workspaceId: w,
            userId: memberId,
            eventType: 'AI_COMPLETED',
            title: 'AI Analysis Complete',
            message: 'Analysis scored as HIGH',
            link: `/dashboard/leads/${leadId}`,
          });

          const deliveries = (
            await client.query('SELECT * FROM notification_delivery WHERE notification_id = $1', [notifId])
          ).rows;

          const emailDelivery = deliveries.find((d) => d.channel === 'EMAIL');
          assert.ok(emailDelivery);
          assert.equal(emailDelivery.status, 'SKIPPED');
        } finally {
          client.release();
        }
      });

      await t.test('Follow-up task lifecycle: create, update, reschedule, and concurrency', async () => {
        const client = await pool.connect();
        try {
          const leadId = await createTestLead('Gamma Logistics');
          const taskId = randomUUID();
          const dueTomorrow = new Date(Date.now() + 86400000);

          await client.query(
            `INSERT INTO follow_up_task(id, workspace_id, lead_id, assigned_to_user_id, created_by_user_id, title, due_at, notes, status, version)
             VALUES ($1, $2, $3, $4, $5, 'Call CEO regarding contract', $6, 'Discuss terms', 'PENDING', 1)`,
            [taskId, w, leadId, memberId, ownerId, dueTomorrow],
          );

          // Mark completed
          const completeRes = await client.query(
            `UPDATE follow_up_task
             SET status = 'COMPLETED', completed_at = now(), completed_by_user_id = $3, version = version + 1
             WHERE id = $1 AND workspace_id = $2 AND version = 1
             RETURNING version, status`,
            [taskId, w, memberId],
          );
          assert.equal(completeRes.rowCount, 1);
          assert.equal(completeRes.rows[0].status, 'COMPLETED');
          assert.equal(completeRes.rows[0].version, 2);

          // Stale version update should fail (optimistic locking)
          const staleRes = await client.query(
            `UPDATE follow_up_task
             SET status = 'PENDING', version = version + 1
             WHERE id = $1 AND version = 1`,
            [taskId],
          );
          assert.equal(staleRes.rowCount, 0);

          // Reschedule clears reminder timestamps
          await client.query(
            `UPDATE follow_up_task
             SET due_at = now() + interval '3 days',
                 reminder_sent_at = null,
                 overdue_sent_at = null,
                 escalated_at = null,
                 status = 'PENDING',
                 version = version + 1
             WHERE id = $1 AND version = 2`,
            [taskId],
          );

          const task = (await client.query('SELECT * FROM follow_up_task WHERE id = $1', [taskId])).rows[0];
          assert.equal(task.status, 'PENDING');
          assert.equal(task.reminder_sent_at, null);
          assert.equal(task.version, 3);
        } finally {
          client.release();
        }
      });

      await t.test('Follow-up automation: Rules A, B, C, D execution and idempotency', async () => {
        const client = await pool.connect();
        try {
          // Enable automation with policy:
          // uncontactedDelay: 12h, upcomingNotice: 2h, overdueReminder: true, escalationDelay: 24h, escalateToRole: 'ADMIN'
          await client.query(
            `INSERT INTO follow_up_automation (workspace_id, enabled, uncontacted_delay_hours, upcoming_notice_hours, overdue_reminder_enabled, escalation_delay_hours, escalate_to_role, version)
             VALUES ($1, true, 12, 2, true, 24, 'ADMIN', 1)
             ON CONFLICT (workspace_id) DO UPDATE
             SET enabled = true, uncontacted_delay_hours = 12, upcoming_notice_hours = 2, overdue_reminder_enabled = true, escalation_delay_hours = 24, escalate_to_role = 'ADMIN'`,
            [w],
          );

          // Rule A fixture: Lead in 'NEW' created 20 hours ago
          const uncontactedLeadId = await createTestLead('Slow Response Lead', 'NEW', memberId, 20);

          // Rule B fixture: Task pending, due in 1 hour
          const taskUpcomingId = randomUUID();
          await client.query(
            `INSERT INTO follow_up_task (id, workspace_id, lead_id, assigned_to_user_id, created_by_user_id, title, due_at, status, version)
             VALUES ($1, $2, $3, $4, $5, 'Demo call with CTO', now() + interval '1 hour', 'PENDING', 1)`,
            [taskUpcomingId, w, uncontactedLeadId, memberId, ownerId],
          );

          // Rule C fixture: Task pending, overdue by 2 hours
          const taskOverdueId = randomUUID();
          await client.query(
            `INSERT INTO follow_up_task (id, workspace_id, lead_id, assigned_to_user_id, created_by_user_id, title, due_at, status, version)
             VALUES ($1, $2, $3, $4, $5, 'Send proposal PDF', now() - interval '2 hours', 'PENDING', 1)`,
            [taskOverdueId, w, uncontactedLeadId, memberId, ownerId],
          );

          // Rule D fixture: Task pending, overdue by 36 hours (escalation delay is 24 hours)
          const taskEscalateId = randomUUID();
          await client.query(
            `INSERT INTO follow_up_task (id, workspace_id, lead_id, assigned_to_user_id, created_by_user_id, title, due_at, status, version)
             VALUES ($1, $2, $3, $4, $5, 'Enterprise SLA Contract', now() - interval '36 hours', 'PENDING', 1)`,
            [taskEscalateId, w, uncontactedLeadId, memberId, ownerId],
          );

          // Run automation checks
          const ran = await runAutomationChecksOnce(pool);
          assert.equal(ran, true);

          // Verify Rule A triggered
          const uncontactedNotifs = (
            await client.query("SELECT * FROM notification WHERE event_type = 'LEAD_UNCONTACTED' AND resource_id = $1", [
              uncontactedLeadId,
            ])
          ).rows;
          assert.equal(uncontactedNotifs.length, 1);
          assert.equal(uncontactedNotifs[0].user_id, memberId);

          // Verify Rule B triggered & reminder_sent_at recorded
          const upcomingNotifs = (
            await client.query("SELECT * FROM notification WHERE event_type = 'FOLLOW_UP_DUE' AND dedupe_key = $1", [
              `reminder:${taskUpcomingId}`,
            ])
          ).rows;
          assert.equal(upcomingNotifs.length, 1);
          const upcomingTask = (
            await client.query('SELECT reminder_sent_at FROM follow_up_task WHERE id = $1', [taskUpcomingId])
          ).rows[0];
          assert.ok(upcomingTask.reminder_sent_at);

          // Verify Rule C triggered & overdue_sent_at recorded
          const overdueNotifs = (
            await client.query("SELECT * FROM notification WHERE event_type = 'FOLLOW_UP_OVERDUE' AND dedupe_key = $1", [
              `overdue:${taskOverdueId}`,
            ])
          ).rows;
          assert.equal(overdueNotifs.length, 1);
          const overdueTask = (
            await client.query('SELECT overdue_sent_at FROM follow_up_task WHERE id = $1', [taskOverdueId])
          ).rows[0];
          assert.ok(overdueTask.overdue_sent_at);

          // Verify Rule D triggered: escalated to both OWNER and ADMIN & escalated_at recorded
          const escalatedNotifs = (
            await client.query(
              "SELECT * FROM notification WHERE event_type = 'FOLLOW_UP_ESCALATED' AND title LIKE '%Enterprise SLA Contract%'",
            )
          ).rows;
          assert.equal(escalatedNotifs.length, 2);
          const escalatedRecipients = escalatedNotifs.map((n) => n.user_id);
          assert.ok(escalatedRecipients.includes(ownerId));
          assert.ok(escalatedRecipients.includes(adminId));

          const escalatedTask = (
            await client.query('SELECT escalated_at FROM follow_up_task WHERE id = $1', [taskEscalateId])
          ).rows[0];
          assert.ok(escalatedTask.escalated_at);

          // Second pass: All rules should be idempotent and NOT create duplicates
          const ranAgain = await runAutomationChecksOnce(pool);
          assert.equal(ranAgain, false);

          const totalUncontacted = (
            await client.query("SELECT count(*) FROM notification WHERE event_type = 'LEAD_UNCONTACTED'")
          ).rows[0].count;
          assert.equal(Number(totalUncontacted), 1);
        } finally {
          client.release();
        }
      });
    } finally {
      await pool.end();
      await cluster.stop();
    }
  },
);
