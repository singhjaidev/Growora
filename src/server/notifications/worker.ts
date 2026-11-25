import type { Pool, PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { sendNotificationEmail, type EmailPayload } from './email.ts';
import {
  createNotificationRaw,
  resolveWorkspaceAdminsRaw,
  resolveWorkspaceOwnerRaw,
} from './raw.ts';

async function tx<T>(pool: Pool, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

type DeliveryJob = {
  id: string;
  notification_id: string;
  workspace_id: string;
  user_id: string;
  channel: 'IN_APP' | 'EMAIL';
  attempts: number;
  max_attempts: number;
  lease_token: string;
  event_type: string;
  title: string;
  message: string;
  link: string;
  recipient_email: string;
  recipient_name: string | null;
  workspace_name: string;
};

export async function runNotificationDeliveriesOnce(pool: Pool): Promise<boolean> {
  const job = await tx(pool, async (c) => {
    const row = (
      await c.query<Omit<DeliveryJob, 'lease_token'>>(
        `SELECT d.id, d.notification_id, d.workspace_id, d.user_id, d.channel, d.attempts, d.max_attempts,
                n.event_type, n.title, n.message, n.link,
                u.email as recipient_email, u.name as recipient_name,
                w.name as workspace_name
         FROM notification_delivery d
         JOIN notification n ON n.id = d.notification_id
         JOIN auth_user u ON u.id = d.user_id
         JOIN workspace w ON w.id = d.workspace_id
         WHERE (d.status = 'PENDING' AND d.available_at <= now())
            OR (d.status = 'PROCESSING' AND d.lease_until <= now())
         ORDER BY d.available_at, d.id
         FOR UPDATE SKIP LOCKED
         LIMIT 1`,
      )
    ).rows[0];

    if (!row) return null;

    const token = randomUUID();
    await c.query(
      `UPDATE notification_delivery
       SET status = 'PROCESSING',
           attempts = attempts + 1,
           lease_token = $2,
           lease_until = now() + interval '60 seconds',
           updated_at = now()
       WHERE id = $1`,
      [row.id, token],
    );

    return { ...row, attempts: row.attempts + 1, lease_token: token };
  });

  if (!job) return false;

  try {
    if (job.channel === 'EMAIL') {
      const baseUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
      const actionUrl = new URL(job.link, baseUrl).href;

      const emailPayload: EmailPayload = {
        to: job.recipient_email,
        subject: `[${job.workspace_name}] ${job.title}`,
        title: job.title,
        summary: job.message,
        details: [
          { label: 'Event', value: job.event_type.replace(/_/g, ' ') },
          { label: 'Recipient', value: job.recipient_name ?? job.recipient_email },
        ],
        actionLabel: 'View in Growora',
        actionUrl,
        workspaceName: job.workspace_name,
      };

      await sendNotificationEmail(emailPayload);
    }

    await tx(pool, async (c) => {
      await c.query(
        `UPDATE notification_delivery
         SET status = 'SENT',
             sent_at = now(),
             lease_token = null,
             lease_until = null,
             updated_at = now()
         WHERE id = $1 AND lease_token = $2`,
        [job.id, job.lease_token],
      );
    });

    console.info(
      JSON.stringify({
        event: 'notification.delivered',
        deliveryId: job.id,
        channel: job.channel,
        attempts: job.attempts,
      }),
    );
    return true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const isExhausted = job.attempts >= job.max_attempts;

    await tx(pool, async (c) => {
      await c.query(
        `UPDATE notification_delivery
         SET status = $3,
             last_error = $4,
             lease_token = null,
             lease_until = null,
             available_at = CASE WHEN $3 = 'FAILED' THEN available_at ELSE now() + ($5 * interval '1 second') END,
             updated_at = now()
         WHERE id = $1 AND lease_token = $2`,
        [
          job.id,
          job.lease_token,
          isExhausted ? 'FAILED' : 'PENDING',
          errorMessage.slice(0, 1000),
          10 * 2 ** (Math.min(job.attempts, 4) - 1),
        ],
      );
    });

    console.error(
      JSON.stringify({
        event: 'notification.delivery_failed',
        deliveryId: job.id,
        channel: job.channel,
        attempts: job.attempts,
        error: errorMessage,
      }),
    );
    return true;
  }
}

type AutomationWorkspace = {
  workspace_id: string;
  uncontacted_delay_hours: number;
  upcoming_notice_hours: number;
  overdue_reminder_enabled: boolean;
  escalation_delay_hours: number | null;
  escalate_to_role: string;
};

export async function runAutomationChecksOnce(pool: Pool): Promise<boolean> {
  const workspaces = (
    await pool.query<AutomationWorkspace>(
      `SELECT workspace_id, uncontacted_delay_hours, upcoming_notice_hours,
              overdue_reminder_enabled, escalation_delay_hours, escalate_to_role
       FROM follow_up_automation
       WHERE enabled = true`,
    )
  ).rows;

  if (workspaces.length === 0) return false;

  let activityOccurred = false;

  for (const config of workspaces) {
    const wId = config.workspace_id;

    // RULE A: Uncontacted Leads
    const uncontactedLeads = (
      await pool.query<{
        id: string;
        customer_name: string;
        subject: string;
        assigned_to_user_id: string | null;
      }>(
        `SELECT id, customer_name, subject, assigned_to_user_id
         FROM lead
         WHERE workspace_id = $1
           AND status = 'NEW'
           AND created_at <= now() - ($2 * interval '1 hour')
         ORDER BY created_at ASC
         LIMIT 20`,
        [wId, config.uncontacted_delay_hours],
      )
    ).rows;

    for (const lead of uncontactedLeads) {
      const dedupeKey = `uncontacted:${lead.id}`;

      await tx(pool, async (c) => {
        const recipientId =
          lead.assigned_to_user_id ?? (await resolveWorkspaceOwnerRaw(c, wId));

        if (recipientId) {
          const created = await createNotificationRaw(c, {
            workspaceId: wId,
            userId: recipientId,
            eventType: 'LEAD_UNCONTACTED',
            title: `Uncontacted lead: ${lead.customer_name}`,
            message: `Lead "${lead.subject}" has not been contacted for over ${config.uncontacted_delay_hours} hours.`,
            resourceType: 'LEAD',
            resourceId: lead.id,
            link: `/dashboard/leads/${lead.id}`,
            dedupeKey,
          });
          if (created) activityOccurred = true;
        }
      });
    }

    // RULE B: Upcoming Follow-up Tasks
    const upcomingTasks = (
      await pool.query<{
        id: string;
        lead_id: string;
        title: string;
        assigned_to_user_id: string;
        due_at: string;
        customer_name: string;
      }>(
        `SELECT t.id, t.lead_id, t.title, t.assigned_to_user_id, t.due_at, l.customer_name
         FROM follow_up_task t
         JOIN lead l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
         WHERE t.workspace_id = $1
           AND t.status = 'PENDING'
           AND t.reminder_sent_at IS NULL
           AND t.due_at > now()
           AND t.due_at <= now() + ($2 * interval '1 hour')
         LIMIT 20`,
        [wId, config.upcoming_notice_hours],
      )
    ).rows;

    for (const task of upcomingTasks) {
      const dedupeKey = `reminder:${task.id}`;
      await tx(pool, async (c) => {
        const created = await createNotificationRaw(c, {
          workspaceId: wId,
          userId: task.assigned_to_user_id,
          eventType: 'FOLLOW_UP_DUE',
          title: `Upcoming follow-up: ${task.title}`,
          message: `Follow-up task for "${task.customer_name}" is due within ${config.upcoming_notice_hours} hours.`,
          resourceType: 'LEAD',
          resourceId: task.lead_id,
          link: `/dashboard/leads/${task.lead_id}`,
          dedupeKey,
        });

        await c.query(
          `UPDATE follow_up_task
           SET reminder_sent_at = now(), updated_at = now()
           WHERE id = $1 AND workspace_id = $2`,
          [task.id, wId],
        );
        if (created) activityOccurred = true;
      });
    }

    // RULE C: Overdue Follow-up Tasks
    if (config.overdue_reminder_enabled) {
      const overdueTasks = (
        await pool.query<{
          id: string;
          lead_id: string;
          title: string;
          assigned_to_user_id: string;
          due_at: string;
          customer_name: string;
        }>(
          `SELECT t.id, t.lead_id, t.title, t.assigned_to_user_id, t.due_at, l.customer_name
           FROM follow_up_task t
           JOIN lead l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
           WHERE t.workspace_id = $1
             AND t.status = 'PENDING'
             AND t.overdue_sent_at IS NULL
             AND t.due_at <= now()
           LIMIT 20`,
          [wId],
        )
      ).rows;

      for (const task of overdueTasks) {
        const dedupeKey = `overdue:${task.id}`;
        await tx(pool, async (c) => {
          const created = await createNotificationRaw(c, {
            workspaceId: wId,
            userId: task.assigned_to_user_id,
            eventType: 'FOLLOW_UP_OVERDUE',
            title: `Overdue follow-up: ${task.title}`,
            message: `Follow-up task for "${task.customer_name}" is overdue.`,
            resourceType: 'LEAD',
            resourceId: task.lead_id,
            link: `/dashboard/leads/${task.lead_id}`,
            dedupeKey,
          });

          await c.query(
            `UPDATE follow_up_task
             SET overdue_sent_at = now(), updated_at = now()
             WHERE id = $1 AND workspace_id = $2`,
            [task.id, wId],
          );
          if (created) activityOccurred = true;
        });
      }
    }

    // RULE D: Escalation
    if (config.escalation_delay_hours !== null) {
      const escalatableTasks = (
        await pool.query<{
          id: string;
          lead_id: string;
          title: string;
          assigned_to_user_id: string;
          due_at: string;
          customer_name: string;
        }>(
          `SELECT t.id, t.lead_id, t.title, t.assigned_to_user_id, t.due_at, l.customer_name
           FROM follow_up_task t
           JOIN lead l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
           WHERE t.workspace_id = $1
             AND t.status = 'PENDING'
             AND t.escalated_at IS NULL
             AND t.due_at <= now() - ($2 * interval '1 hour')
           LIMIT 20`,
          [wId, config.escalation_delay_hours],
        )
      ).rows;

      for (const task of escalatableTasks) {
        const dedupeKey = `escalated:${task.id}`;
        await tx(pool, async (c) => {
          const adminIds =
            config.escalate_to_role === 'ADMIN'
              ? await resolveWorkspaceAdminsRaw(c, wId)
              : [await resolveWorkspaceOwnerRaw(c, wId)].filter((id): id is string => Boolean(id));

          let anyCreated = false;
          for (const recipientId of adminIds) {
            const created = await createNotificationRaw(c, {
              workspaceId: wId,
              userId: recipientId,
              eventType: 'FOLLOW_UP_ESCALATED',
              title: `Escalated overdue follow-up: ${task.title}`,
              message: `Task for "${task.customer_name}" is overdue by more than ${config.escalation_delay_hours} hours.`,
              resourceType: 'LEAD',
              resourceId: task.lead_id,
              link: `/dashboard/leads/${task.lead_id}`,
              dedupeKey: `${dedupeKey}:${recipientId}`,
            });
            if (created) anyCreated = true;
          }

          await c.query(
            `UPDATE follow_up_task
             SET escalated_at = now(), updated_at = now()
             WHERE id = $1 AND workspace_id = $2`,
            [task.id, wId],
          );
          if (anyCreated) activityOccurred = true;
        });
      }
    }
  }

  return activityOccurred;
}
