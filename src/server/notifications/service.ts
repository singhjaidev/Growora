import { and, eq, isNull, count, desc, inArray } from 'drizzle-orm';
import type { PoolClient } from 'pg';
import { scoped, type Tx } from '../workspace/access.ts';
import { membership } from '../workspace/schema.ts';
import {
  notification,
  notificationDelivery,
  notificationPreference,
  notificationEvents,
  type NotificationEvent,
} from './schema';

export {
  createNotificationRaw,
  resolveWorkspaceAdminsRaw,
  resolveWorkspaceOwnerRaw,
  type CreateNotificationPayload,
} from './raw.ts';
import type { CreateNotificationPayload } from './raw.ts';

export async function createNotification(
  tx: Tx,
  payload: CreateNotificationPayload,
): Promise<string | null> {
  if (payload.dedupeKey) {
    const [existing] = await tx
      .select({ id: notification.id })
      .from(notification)
      .where(
        and(
          eq(notification.workspaceId, payload.workspaceId),
          eq(notification.dedupeKey, payload.dedupeKey),
        ),
      );
    if (existing) return null;
  }

  const [n] = await tx
    .insert(notification)
    .values({
      workspaceId: payload.workspaceId,
      userId: payload.userId,
      eventType: payload.eventType,
      title: payload.title,
      message: payload.message,
      resourceType: payload.resourceType ?? 'LEAD',
      resourceId: payload.resourceId,
      link: payload.link,
      dedupeKey: payload.dedupeKey ?? null,
    })
    .returning({ id: notification.id });

  const prefs = await tx
    .select({
      channel: notificationPreference.channel,
      enabled: notificationPreference.enabled,
    })
    .from(notificationPreference)
    .where(
      and(
        eq(notificationPreference.workspaceId, payload.workspaceId),
        eq(notificationPreference.userId, payload.userId),
        eq(notificationPreference.eventType, payload.eventType),
      ),
    );

  const prefMap = new Map(prefs.map((p) => [p.channel, p.enabled]));
  const inAppEnabled = prefMap.get('IN_APP') ?? true;
  const emailEnabled = prefMap.get('EMAIL') ?? true;

  await tx.insert(notificationDelivery).values([
    {
      notificationId: n.id,
      workspaceId: payload.workspaceId,
      userId: payload.userId,
      channel: 'IN_APP',
      status: inAppEnabled ? 'SENT' : 'SKIPPED',
      sentAt: inAppEnabled ? new Date() : null,
    },
    {
      notificationId: n.id,
      workspaceId: payload.workspaceId,
      userId: payload.userId,
      channel: 'EMAIL',
      status: emailEnabled ? 'PENDING' : 'SKIPPED',
      availableAt: new Date(),
    },
  ]);

  return n.id;
}

export async function resolveWorkspaceAdmins(tx: Tx, workspaceId: string): Promise<string[]> {
  const members = await tx
    .select({ userId: membership.userId })
    .from(membership)
    .where(
      and(
        eq(membership.workspaceId, workspaceId),
        inArray(membership.role, ['OWNER', 'ADMIN']),
      ),
    );
  return members.map((m) => m.userId);
}

export async function listNotifications(
  userId: string,
  workspaceId: string,
  options: { page?: number; limit?: number; unreadOnly?: boolean } = {},
) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 20));
  const offset = (page - 1) * limit;

  return scoped(userId, workspaceId, false, async (tx) => {
    const baseCondition = and(
      eq(notification.workspaceId, workspaceId),
      eq(notification.userId, userId),
      options.unreadOnly ? isNull(notification.readAt) : undefined,
    );

    const [countResult] = await tx
      .select({ count: count() })
      .from(notification)
      .where(baseCondition);

    const [unreadResult] = await tx
      .select({ count: count() })
      .from(notification)
      .where(
        and(
          eq(notification.workspaceId, workspaceId),
          eq(notification.userId, userId),
          isNull(notification.readAt),
        ),
      );

    const items = await tx
      .select()
      .from(notification)
      .where(baseCondition)
      .orderBy(desc(notification.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countResult?.count ?? 0;
    const unreadCount = unreadResult?.count ?? 0;

    return {
      items,
      total,
      unreadCount,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  });
}

export async function getUnreadCount(userId: string, workspaceId: string): Promise<number> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const [result] = await tx
      .select({ count: count() })
      .from(notification)
      .where(
        and(
          eq(notification.workspaceId, workspaceId),
          eq(notification.userId, userId),
          isNull(notification.readAt),
        ),
      );
    return result?.count ?? 0;
  });
}

export async function markAsRead(
  userId: string,
  workspaceId: string,
  notificationId: string,
): Promise<boolean> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const res = await tx
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.workspaceId, workspaceId),
          eq(notification.userId, userId),
          eq(notification.id, notificationId),
          isNull(notification.readAt),
        ),
      )
      .returning({ id: notification.id });
    return res.length > 0;
  });
}

export async function markAllAsRead(userId: string, workspaceId: string): Promise<number> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const res = await tx
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.workspaceId, workspaceId),
          eq(notification.userId, userId),
          isNull(notification.readAt),
        ),
      )
      .returning({ id: notification.id });
    return res.length;
  });
}

export async function getPreferences(userId: string, workspaceId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const overrides = await tx
      .select()
      .from(notificationPreference)
      .where(
        and(
          eq(notificationPreference.workspaceId, workspaceId),
          eq(notificationPreference.userId, userId),
        ),
      );

    const overrideMap = new Map<string, boolean>();
    for (const o of overrides) {
      overrideMap.set(`${o.channel}:${o.eventType}`, o.enabled);
    }

    return notificationEvents.map((eventType) => ({
      eventType,
      inApp: overrideMap.get(`IN_APP:${eventType}`) ?? true,
      email: overrideMap.get(`EMAIL:${eventType}`) ?? true,
    }));
  });
}

export async function updatePreferences(
  userId: string,
  workspaceId: string,
  preferences: Array<{
    eventType: NotificationEvent;
    channel: 'IN_APP' | 'EMAIL';
    enabled: boolean;
  }>,
) {
  return scoped(userId, workspaceId, false, async (tx) => {
    for (const pref of preferences) {
      if (!notificationEvents.includes(pref.eventType)) continue;
      if (!['IN_APP', 'EMAIL'].includes(pref.channel)) continue;

      await tx
        .insert(notificationPreference)
        .values({
          workspaceId,
          userId,
          channel: pref.channel,
          eventType: pref.eventType,
          enabled: Boolean(pref.enabled),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            notificationPreference.workspaceId,
            notificationPreference.userId,
            notificationPreference.channel,
            notificationPreference.eventType,
          ],
          set: {
            enabled: Boolean(pref.enabled),
            updatedAt: new Date(),
          },
        });
    }
    return { ok: true };
  });
}
