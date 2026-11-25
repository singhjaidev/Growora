import { eq } from 'drizzle-orm';
import { scoped, forbidden, deny } from '../workspace/access.ts';
import { followUpAutomation } from './schema.ts';

export type AutomationSettings = {
  workspaceId: string;
  enabled: boolean;
  uncontactedDelayHours: number;
  upcomingNoticeHours: number;
  overdueReminderEnabled: boolean;
  escalationDelayHours: number | null;
  escalateToRole: 'OWNER' | 'ADMIN';
  version: number;
  updatedBy: string | null;
  updatedAt: Date;
};

export type UpdateAutomationInput = {
  enabled?: boolean;
  uncontactedDelayHours?: number;
  upcomingNoticeHours?: number;
  overdueReminderEnabled?: boolean;
  escalationDelayHours?: number | null;
  escalateToRole?: 'OWNER' | 'ADMIN';
  version?: number;
};

const defaultSettings = (workspaceId: string): AutomationSettings => ({
  workspaceId,
  enabled: false,
  uncontactedDelayHours: 24,
  upcomingNoticeHours: 2,
  overdueReminderEnabled: true,
  escalationDelayHours: null,
  escalateToRole: 'OWNER',
  version: 1,
  updatedBy: null,
  updatedAt: new Date(),
});

export async function getAutomationSettings(
  userId: string,
  workspaceId: string,
): Promise<AutomationSettings> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const [row] = await tx
      .select()
      .from(followUpAutomation)
      .where(eq(followUpAutomation.workspaceId, workspaceId));

    if (!row) return defaultSettings(workspaceId);

    return {
      workspaceId: row.workspaceId,
      enabled: row.enabled,
      uncontactedDelayHours: row.uncontactedDelayHours,
      upcomingNoticeHours: row.upcomingNoticeHours,
      overdueReminderEnabled: row.overdueReminderEnabled,
      escalationDelayHours: row.escalationDelayHours,
      escalateToRole: (row.escalateToRole as 'OWNER' | 'ADMIN') ?? 'OWNER',
      version: row.version,
      updatedBy: row.updatedBy,
      updatedAt: row.updatedAt,
    };
  });
}

export async function updateAutomationSettings(
  userId: string,
  workspaceId: string,
  input: UpdateAutomationInput,
): Promise<AutomationSettings> {
  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    if (role !== 'OWNER') {
      return forbidden();
    }

    const [existing] = await tx
      .select()
      .from(followUpAutomation)
      .where(eq(followUpAutomation.workspaceId, workspaceId));

    const currentVersion = existing?.version ?? 1;
    if (input.version !== undefined && input.version !== currentVersion) {
      deny(409, 'Automation settings have changed. Refresh to see the latest settings.');
    }

    let uncontactedDelay = existing?.uncontactedDelayHours ?? 24;
    if (input.uncontactedDelayHours !== undefined) {
      if (
        typeof input.uncontactedDelayHours !== 'number' ||
        input.uncontactedDelayHours < 1 ||
        input.uncontactedDelayHours > 720
      ) {
        deny(400, 'Uncontacted delay must be between 1 and 720 hours.');
      }
      uncontactedDelay = Math.floor(input.uncontactedDelayHours);
    }

    let upcomingNotice = existing?.upcomingNoticeHours ?? 2;
    if (input.upcomingNoticeHours !== undefined) {
      if (
        typeof input.upcomingNoticeHours !== 'number' ||
        input.upcomingNoticeHours < 1 ||
        input.upcomingNoticeHours > 72
      ) {
        deny(400, 'Upcoming notice notice must be between 1 and 72 hours.');
      }
      upcomingNotice = Math.floor(input.upcomingNoticeHours);
    }

    let escalationDelay = existing?.escalationDelayHours ?? null;
    if (input.escalationDelayHours !== undefined) {
      if (input.escalationDelayHours === null) {
        escalationDelay = null;
      } else {
        if (
          typeof input.escalationDelayHours !== 'number' ||
          input.escalationDelayHours < 1 ||
          input.escalationDelayHours > 720
        ) {
          deny(400, 'Escalation delay must be between 1 and 720 hours, or disabled.');
        }
        escalationDelay = Math.floor(input.escalationDelayHours);
      }
    }

    let escalateRole = (existing?.escalateToRole as 'OWNER' | 'ADMIN') ?? 'OWNER';
    if (input.escalateToRole !== undefined) {
      if (!['OWNER', 'ADMIN'].includes(input.escalateToRole)) {
        deny(400, 'Escalate role must be OWNER or ADMIN.');
      }
      escalateRole = input.escalateToRole;
    }

    const enabled = input.enabled !== undefined ? Boolean(input.enabled) : (existing?.enabled ?? false);
    const overdueReminder =
      input.overdueReminderEnabled !== undefined
        ? Boolean(input.overdueReminderEnabled)
        : (existing?.overdueReminderEnabled ?? true);

    const [saved] = await tx
      .insert(followUpAutomation)
      .values({
        workspaceId,
        enabled,
        uncontactedDelayHours: uncontactedDelay,
        upcomingNoticeHours: upcomingNotice,
        overdueReminderEnabled: overdueReminder,
        escalationDelayHours: escalationDelay,
        escalateToRole: escalateRole,
        version: currentVersion + 1,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: followUpAutomation.workspaceId,
        set: {
          enabled,
          uncontactedDelayHours: uncontactedDelay,
          upcomingNoticeHours: upcomingNotice,
          overdueReminderEnabled: overdueReminder,
          escalationDelayHours: escalationDelay,
          escalateToRole: escalateRole,
          version: currentVersion + 1,
          updatedBy: userId,
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      workspaceId: saved.workspaceId,
      enabled: saved.enabled,
      uncontactedDelayHours: saved.uncontactedDelayHours,
      upcomingNoticeHours: saved.upcomingNoticeHours,
      overdueReminderEnabled: saved.overdueReminderEnabled,
      escalationDelayHours: saved.escalationDelayHours,
      escalateToRole: (saved.escalateToRole as 'OWNER' | 'ADMIN') ?? 'OWNER',
      version: saved.version,
      updatedBy: saved.updatedBy,
      updatedAt: saved.updatedAt,
    };
  });
}
