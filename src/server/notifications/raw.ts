import type { PoolClient } from 'pg';

export const notificationEvents = [
  'LEAD_ASSIGNED',
  'LEAD_REASSIGNED',
  'LEAD_STATUS_CHANGED',
  'FOLLOW_UP_CREATED',
  'FOLLOW_UP_DUE',
  'FOLLOW_UP_OVERDUE',
  'FOLLOW_UP_ESCALATED',
  'LEAD_UNCONTACTED',
  'ROUTING_REVIEW_REQUIRED',
  'AI_COMPLETED',
  'AI_FAILED',
  'TEAM_INVITATION_ACCEPTED',
] as const;

export type NotificationEvent = (typeof notificationEvents)[number];

export type CreateNotificationPayload = {
  workspaceId: string;
  userId: string;
  eventType: NotificationEvent;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
  link: string;
  dedupeKey?: string | null;
};

export async function createNotificationRaw(
  client: PoolClient,
  payload: CreateNotificationPayload,
): Promise<string | null> {
  if (payload.dedupeKey) {
    const existing = await client.query(
      'SELECT id FROM notification WHERE workspace_id = $1 AND dedupe_key = $2',
      [payload.workspaceId, payload.dedupeKey],
    );
    if (existing.rowCount && existing.rowCount > 0) return null;
  }

  const res = await client.query<{ id: string }>(
    `INSERT INTO notification (workspace_id, user_id, event_type, title, message, resource_type, resource_id, link, dedupe_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (workspace_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
     RETURNING id`,
    [
      payload.workspaceId,
      payload.userId,
      payload.eventType,
      payload.title,
      payload.message,
      payload.resourceType ?? 'LEAD',
      payload.resourceId ?? null,
      payload.link,
      payload.dedupeKey ?? null,
    ],
  );

  const n = res.rows[0];
  if (!n) return null;

  const prefRes = await client.query<{ channel: 'IN_APP' | 'EMAIL'; enabled: boolean }>(
    'SELECT channel, enabled FROM notification_preference WHERE workspace_id = $1 AND user_id = $2 AND event_type = $3',
    [payload.workspaceId, payload.userId, payload.eventType],
  );

  const prefMap = new Map(prefRes.rows.map((p) => [p.channel, p.enabled]));
  const inAppEnabled = prefMap.get('IN_APP') ?? true;
  const emailEnabled = prefMap.get('EMAIL') ?? true;

  await client.query(
    `INSERT INTO notification_delivery (notification_id, workspace_id, user_id, channel, status, sent_at)
     VALUES ($1, $2, $3, 'IN_APP', $4, $5)`,
    [n.id, payload.workspaceId, payload.userId, inAppEnabled ? 'SENT' : 'SKIPPED', inAppEnabled ? new Date() : null],
  );

  await client.query(
    `INSERT INTO notification_delivery (notification_id, workspace_id, user_id, channel, status, available_at)
     VALUES ($1, $2, $3, 'EMAIL', $4, now())`,
    [n.id, payload.workspaceId, payload.userId, emailEnabled ? 'PENDING' : 'SKIPPED'],
  );

  return n.id;
}

export async function resolveWorkspaceAdminsRaw(
  client: PoolClient,
  workspaceId: string,
): Promise<string[]> {
  const res = await client.query<{ user_id: string }>(
    "SELECT user_id FROM workspace_membership WHERE workspace_id = $1 AND role IN ('OWNER', 'ADMIN')",
    [workspaceId],
  );
  return res.rows.map((r) => r.user_id);
}

export async function resolveWorkspaceOwnerRaw(
  client: PoolClient,
  workspaceId: string,
): Promise<string | null> {
  const res = await client.query<{ user_id: string }>(
    "SELECT user_id FROM workspace_membership WHERE workspace_id = $1 AND role = 'OWNER' LIMIT 1",
    [workspaceId],
  );
  return res.rows[0]?.user_id ?? null;
}
