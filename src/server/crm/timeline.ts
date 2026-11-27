import { and, eq, desc } from 'drizzle-orm';
import { scoped } from '../workspace/access.ts';
import { leadActivity, lead } from '../leads/schema.ts';
import { crmNote } from './schema.ts';
import { followUpTask, notification } from '../notifications/schema.ts';
import { user } from '../auth/schema.ts';

export interface TimelineEvent {
  id: string;
  type: 'ACTIVITY' | 'NOTE' | 'TASK' | 'NOTIFICATION';
  title: string;
  description: string;
  actorName?: string | null;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export async function getUnifiedTimeline(
  userId: string,
  workspaceId: string,
  target: { leadId?: string; contactId?: string; page?: number; limit?: number },
) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const page = Math.max(1, target.page ?? 1);
    const limit = Math.min(100, Math.max(1, target.limit ?? 30));
    const events: TimelineEvent[] = [];

    let targetLeadId = target.leadId;
    if (!targetLeadId && target.contactId) {
      // Find leads for this contact
      const [firstLead] = await tx
        .select({ id: lead.id })
        .from(lead)
        .where(and(eq(lead.workspaceId, workspaceId), eq(lead.contactId, target.contactId)))
        .limit(1);
      if (firstLead) targetLeadId = firstLead.id;
    }

    // 1. Fetch Lead Activities (if leadId)
    if (targetLeadId) {
      const activities = await tx
        .select({
          id: leadActivity.id,
          action: leadActivity.action,
          before: leadActivity.before,
          after: leadActivity.after,
          actorName: user.name,
          createdAt: leadActivity.createdAt,
        })
        .from(leadActivity)
        .leftJoin(user, eq(user.id, leadActivity.actorId))
        .where(and(eq(leadActivity.workspaceId, workspaceId), eq(leadActivity.leadId, targetLeadId)))
        .orderBy(desc(leadActivity.createdAt))
        .limit(limit);

      for (const a of activities) {
        let title = a.action;
        let descText = a.after ?? '';
        if (a.action === 'RECEIVED') {
          title = 'Enquiry Received';
          descText = 'Lead capture form submitted by customer';
        } else if (a.action === 'STATUS_CHANGED') {
          title = 'Status Changed';
          descText = `${a.before} → ${a.after}`;
        } else if (a.action === 'ASSIGNED' || a.action === 'AUTO_ASSIGNED') {
          title = 'Lead Assigned';
          descText = `Assigned to ${a.after ?? 'team member'}`;
        } else if (a.action === 'TAGS_UPDATED') {
          title = 'Tags Updated';
          descText = `Tags set: ${a.after}`;
        } else if (a.action === 'NOTE_ADDED') {
          title = 'Internal Note Added';
          descText = a.after ?? '';
        } else if (a.action === 'MERGED_INTO') {
          title = 'Lead Merged';
          descText = a.after ?? 'Merged secondary lead';
        }

        events.push({
          id: `act_${a.id}`,
          type: 'ACTIVITY',
          title,
          description: descText,
          actorName: a.actorName ?? 'System',
          timestamp: a.createdAt,
          metadata: { action: a.action, before: a.before, after: a.after },
        });
      }
    }

    // 2. Fetch CRM Notes
    const noteConditions = [eq(crmNote.workspaceId, workspaceId)];
    if (targetLeadId) {
      noteConditions.push(eq(crmNote.leadId, targetLeadId));
    } else if (target.contactId) {
      noteConditions.push(eq(crmNote.contactId, target.contactId));
    }

    if (targetLeadId || target.contactId) {
      const notes = await tx
        .select({
          id: crmNote.id,
          content: crmNote.content,
          authorName: user.name,
          createdAt: crmNote.createdAt,
        })
        .from(crmNote)
        .leftJoin(user, eq(user.id, crmNote.authorId))
        .where(and(...noteConditions))
        .orderBy(desc(crmNote.createdAt))
        .limit(limit);

      for (const n of notes) {
        events.push({
          id: `note_${n.id}`,
          type: 'NOTE',
          title: 'Internal Note',
          description: n.content,
          actorName: n.authorName ?? 'Team Member',
          timestamp: n.createdAt,
        });
      }
    }

    // 3. Fetch Follow-up Tasks (if leadId)
    if (targetLeadId) {
      const tasks = await tx
        .select({
          id: followUpTask.id,
          title: followUpTask.title,
          status: followUpTask.status,
          dueAt: followUpTask.dueAt,
          completedAt: followUpTask.completedAt,
          notes: followUpTask.notes,
          assigneeName: user.name,
          createdAt: followUpTask.createdAt,
        })
        .from(followUpTask)
        .leftJoin(user, eq(user.id, followUpTask.assignedToUserId))
        .where(and(eq(followUpTask.workspaceId, workspaceId), eq(followUpTask.leadId, targetLeadId)))
        .orderBy(desc(followUpTask.createdAt))
        .limit(limit);

      for (const t of tasks) {
        events.push({
          id: `task_${t.id}`,
          type: 'TASK',
          title: `Follow-up: ${t.title}`,
          description: `Status: ${t.status} · Due: ${new Date(t.dueAt).toLocaleDateString()}${t.notes ? ` · Note: ${t.notes}` : ''}`,
          actorName: t.assigneeName ?? 'Assigned Member',
          timestamp: t.completedAt ?? t.createdAt,
          metadata: { status: t.status, dueAt: t.dueAt },
        });
      }
    }

    // 4. Fetch Notifications (where resourceId matches leadId)
    if (targetLeadId) {
      const notifs = await tx
        .select({
          id: notification.id,
          eventType: notification.eventType,
          title: notification.title,
          message: notification.message,
          createdAt: notification.createdAt,
        })
        .from(notification)
        .where(
          and(
            eq(notification.workspaceId, workspaceId),
            eq(notification.resourceId, targetLeadId),
          ),
        )
        .orderBy(desc(notification.createdAt))
        .limit(limit);

      for (const notif of notifs) {
        events.push({
          id: `notif_${notif.id}`,
          type: 'NOTIFICATION',
          title: notif.title,
          description: notif.message,
          actorName: 'Notification System',
          timestamp: notif.createdAt,
          metadata: { eventType: notif.eventType },
        });
      }
    }

    // Sort all combined events in descending order by timestamp
    events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    const total = events.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const pagedEvents = events.slice(offset, offset + limit);

    return { events: pagedEvents, total, page, pages };
  });
}
