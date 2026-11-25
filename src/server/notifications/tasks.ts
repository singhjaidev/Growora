import { and, eq, asc } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { scoped, unavailable, deny, forbidden, memberKey, uuid } from '../workspace/access.ts';
import { user } from '../auth/schema.ts';
import { membership } from '../workspace/schema.ts';
import { lead, leadActivity } from '../leads/schema.ts';
import { leadPermissions } from '../../lib/lead-policy.ts';
import { followUpTask } from './schema.ts';
import { createNotification } from './service.ts';

const assignedUser = alias(user, 'assigned_user');
const creatorUser = alias(user, 'creator_user');

export type CreateTaskInput = {
  leadId: string;
  title: string;
  dueAt: string | Date;
  notes?: string;
  assignedToUserId?: string;
};

export type UpdateTaskInput = {
  version: number;
  title?: string;
  dueAt?: string | Date;
  notes?: string;
  status?: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  assignedToUserId?: string;
};

function validateTitle(raw: unknown): string {
  if (typeof raw !== 'string') deny(400, 'Title is required.');
  const s = raw.trim();
  if (s.length === 0 || s.length > 200)
    deny(400, 'Title must be between 1 and 200 characters.');
  return s;
}

function validateNotes(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') deny(400, 'Invalid notes field.');
  const s = raw.trim();
  if (s.length > 2000) deny(400, 'Notes cannot exceed 2000 characters.');
  return s;
}

function validateDueAt(raw: unknown): Date {
  if (!raw) deny(400, 'Due date is required.');
  const d = new Date(raw as string | Date);
  if (Number.isNaN(d.getTime())) deny(400, 'Invalid due date.');
  return d;
}

export async function createTask(userId: string, workspaceId: string, input: CreateTaskInput) {
  if (!uuid(input.leadId)) deny(400, 'Invalid lead identifier.');
  const title = validateTitle(input.title);
  const notes = validateNotes(input.notes);
  const dueAt = validateDueAt(input.dueAt);

  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    const [targetLead] = await tx
      .select({
        id: lead.id,
        customerName: lead.customerName,
        subject: lead.subject,
        assignedToUserId: lead.assignedToUserId,
      })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, input.leadId)));

    if (!targetLead) return unavailable();

    if (!leadPermissions[role].all && targetLead.assignedToUserId !== userId) {
      return forbidden();
    }

    let assignedTo = input.assignedToUserId ?? targetLead.assignedToUserId ?? userId;
    if (input.assignedToUserId) {
      const [member] = await tx
        .select({ id: membership.userId })
        .from(membership)
        .where(memberKey(workspaceId, input.assignedToUserId));
      if (!member) deny(400, 'Assigned user is not a member of this workspace.');
      assignedTo = input.assignedToUserId;
    }

    const [task] = await tx
      .insert(followUpTask)
      .values({
        workspaceId,
        leadId: input.leadId,
        assignedToUserId: assignedTo,
        createdByUserId: userId,
        title,
        dueAt,
        notes,
        status: 'PENDING',
        version: 1,
      })
      .returning();

    await createNotification(tx, {
      workspaceId,
      userId: assignedTo,
      eventType: 'FOLLOW_UP_CREATED',
      title: `New follow-up task: ${title}`,
      message: `Follow-up task for "${targetLead.customerName}" scheduled for ${dueAt.toISOString().slice(0, 16).replace('T', ' ')} UTC.`,
      resourceType: 'LEAD',
      resourceId: input.leadId,
      link: `/dashboard/leads/${input.leadId}`,
    });

    await tx.insert(leadActivity).values({
      workspaceId,
      leadId: input.leadId,
      actorId: userId,
      action: 'FOLLOW_UP_SCHEDULED',
      after: title,
    });

    return task;
  });
}

export async function listTasks(
  userId: string,
  workspaceId: string,
  options: {
    leadId?: string;
    status?: 'PENDING' | 'COMPLETED' | 'CANCELLED';
    assignedToUserId?: string;
    limit?: number;
  } = {},
) {
  return scoped(userId, workspaceId, false, async (tx, _w, role) => {
    const conditions = [eq(followUpTask.workspaceId, workspaceId)];

    if (options.leadId) {
      if (!uuid(options.leadId)) deny(400, 'Invalid lead identifier.');
      conditions.push(eq(followUpTask.leadId, options.leadId));
    }

    if (options.status) {
      conditions.push(eq(followUpTask.status, options.status));
    }

    if (options.assignedToUserId) {
      conditions.push(eq(followUpTask.assignedToUserId, options.assignedToUserId));
    } else if (!leadPermissions[role].all) {
      conditions.push(eq(followUpTask.assignedToUserId, userId));
    }

    const rows = await tx
      .select({
        id: followUpTask.id,
        workspaceId: followUpTask.workspaceId,
        leadId: followUpTask.leadId,
        title: followUpTask.title,
        dueAt: followUpTask.dueAt,
        notes: followUpTask.notes,
        status: followUpTask.status,
        completedAt: followUpTask.completedAt,
        version: followUpTask.version,
        createdAt: followUpTask.createdAt,
        updatedAt: followUpTask.updatedAt,
        customerName: lead.customerName,
        leadSubject: lead.subject,
        assignedToUserId: followUpTask.assignedToUserId,
        assignedName: assignedUser.name,
        createdByUserId: followUpTask.createdByUserId,
        creatorName: creatorUser.name,
      })
      .from(followUpTask)
      .innerJoin(
        lead,
        and(eq(lead.id, followUpTask.leadId), eq(lead.workspaceId, followUpTask.workspaceId)),
      )
      .leftJoin(assignedUser, eq(assignedUser.id, followUpTask.assignedToUserId))
      .leftJoin(creatorUser, eq(creatorUser.id, followUpTask.createdByUserId))
      .where(and(...conditions))
      .orderBy(asc(followUpTask.dueAt))
      .limit(options.limit ?? 100);

    return rows;
  });
}

export async function getTask(userId: string, workspaceId: string, taskId: string) {
  if (!uuid(taskId)) deny(400, 'Invalid task identifier.');

  return scoped(userId, workspaceId, false, async (tx) => {
    const [row] = await tx
      .select({
        id: followUpTask.id,
        workspaceId: followUpTask.workspaceId,
        leadId: followUpTask.leadId,
        title: followUpTask.title,
        dueAt: followUpTask.dueAt,
        notes: followUpTask.notes,
        status: followUpTask.status,
        completedAt: followUpTask.completedAt,
        version: followUpTask.version,
        createdAt: followUpTask.createdAt,
        updatedAt: followUpTask.updatedAt,
        customerName: lead.customerName,
        leadSubject: lead.subject,
        assignedToUserId: followUpTask.assignedToUserId,
        assignedName: assignedUser.name,
        createdByUserId: followUpTask.createdByUserId,
        creatorName: creatorUser.name,
      })
      .from(followUpTask)
      .innerJoin(
        lead,
        and(eq(lead.id, followUpTask.leadId), eq(lead.workspaceId, followUpTask.workspaceId)),
      )
      .leftJoin(assignedUser, eq(assignedUser.id, followUpTask.assignedToUserId))
      .leftJoin(creatorUser, eq(creatorUser.id, followUpTask.createdByUserId))
      .where(and(eq(followUpTask.workspaceId, workspaceId), eq(followUpTask.id, taskId)));

    if (!row) return unavailable();
    return row;
  });
}

export async function updateTask(
  userId: string,
  workspaceId: string,
  taskId: string,
  input: UpdateTaskInput,
) {
  if (!uuid(taskId)) deny(400, 'Invalid task identifier.');
  if (typeof input.version !== 'number' || !Number.isInteger(input.version)) {
    deny(400, 'Valid version is required for concurrency control.');
  }

  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    const [existing] = await tx
      .select()
      .from(followUpTask)
      .where(and(eq(followUpTask.workspaceId, workspaceId), eq(followUpTask.id, taskId)));

    if (!existing) return unavailable();

    if (!leadPermissions[role].all && existing.assignedToUserId !== userId) {
      return forbidden();
    }

    if (existing.version !== input.version) {
      deny(409, 'This task was modified by another user. Refresh to see the latest version.');
    }

    const updates: Partial<typeof followUpTask.$inferInsert> = {
      version: existing.version + 1,
      updatedAt: new Date(),
    };

    let activityAction = 'FOLLOW_UP_UPDATED';

    if (input.title !== undefined) {
      updates.title = validateTitle(input.title);
    }

    if (input.notes !== undefined) {
      updates.notes = validateNotes(input.notes);
    }

    if (input.dueAt !== undefined) {
      const newDue = validateDueAt(input.dueAt);
      if (newDue.getTime() !== existing.dueAt.getTime()) {
        updates.dueAt = newDue;
        updates.reminderSentAt = null;
        updates.overdueSentAt = null;
        updates.escalatedAt = null;
        activityAction = 'FOLLOW_UP_RESCHEDULED';
      }
    }

    if (input.status !== undefined && input.status !== existing.status) {
      if (!['PENDING', 'COMPLETED', 'CANCELLED'].includes(input.status)) {
        deny(400, 'Invalid task status.');
      }
      updates.status = input.status;
      if (input.status === 'COMPLETED') {
        updates.completedAt = new Date();
        updates.completedByUserId = userId;
        activityAction = 'FOLLOW_UP_COMPLETED';
      } else if (input.status === 'CANCELLED') {
        updates.completedAt = null;
        updates.completedByUserId = null;
        activityAction = 'FOLLOW_UP_CANCELLED';
      } else if (input.status === 'PENDING') {
        updates.completedAt = null;
        updates.completedByUserId = null;
        activityAction = 'FOLLOW_UP_REOPENED';
      }
    }

    if (input.assignedToUserId !== undefined && input.assignedToUserId !== existing.assignedToUserId) {
      const [member] = await tx
        .select({ id: membership.userId })
        .from(membership)
        .where(memberKey(workspaceId, input.assignedToUserId));
      if (!member) deny(400, 'Assigned user is not a member of this workspace.');
      updates.assignedToUserId = input.assignedToUserId;
    }

    const [updated] = await tx
      .update(followUpTask)
      .set(updates)
      .where(
        and(
          eq(followUpTask.workspaceId, workspaceId),
          eq(followUpTask.id, taskId),
          eq(followUpTask.version, input.version),
        ),
      )
      .returning();

    await tx.insert(leadActivity).values({
      workspaceId,
      leadId: existing.leadId,
      actorId: userId,
      action: activityAction,
      before: existing.status,
      after: updated.status,
    });

    return updated;
  });
}

export async function cancelTask(
  userId: string,
  workspaceId: string,
  taskId: string,
  version: number,
) {
  return updateTask(userId, workspaceId, taskId, { version, status: 'CANCELLED' });
}
