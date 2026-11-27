import { and, eq, inArray } from 'drizzle-orm';
import { scoped, deny } from '../workspace/access.ts';
import { lead, leadActivity } from '../leads/schema.ts';
import { leadTag, crmTag } from './schema.ts';
import { leadPermissions, leadStatuses, type LeadStatus } from '../../lib/lead-policy.ts';
import { membership } from '../workspace/schema.ts';

export async function bulkAssignLeads(
  userId: string,
  workspaceId: string,
  payload: { leadIds: string[]; assignToUserId: string | null },
) {
  if (!Array.isArray(payload.leadIds) || payload.leadIds.length === 0) {
    throw deny(400, 'leadIds array is required.');
  }

  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    if (!leadPermissions[role].assign) {
      deny(403, 'Your role does not allow reassigning leads.');
    }

    if (payload.assignToUserId) {
      const [member] = await tx
        .select({ userId: membership.userId })
        .from(membership)
        .where(
          and(
            eq(membership.workspaceId, workspaceId),
            eq(membership.userId, payload.assignToUserId),
          ),
        );
      if (!member) {
        throw deny(400, 'Assignee is not a member of this workspace.');
      }
    }

    const leads = await tx
      .select({ id: lead.id, assignedToUserId: lead.assignedToUserId })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), inArray(lead.id, payload.leadIds)));

    if (leads.length === 0) {
      return { updatedCount: 0 };
    }

    const targetIds = leads.map((l) => l.id);

    await tx
      .update(lead)
      .set({
        assignedToUserId: payload.assignToUserId,
        assignmentOrigin: payload.assignToUserId ? 'MANUAL' : 'UNASSIGNED',
        updatedAt: new Date(),
      })
      .where(and(eq(lead.workspaceId, workspaceId), inArray(lead.id, targetIds)));

    for (const l of leads) {
      await tx.insert(leadActivity).values({
        workspaceId,
        leadId: l.id,
        actorId: userId,
        action: payload.assignToUserId ? 'ASSIGNED' : 'UNASSIGNED',
        before: l.assignedToUserId,
        after: payload.assignToUserId,
      });
    }

    return { updatedCount: targetIds.length };
  });
}

export async function bulkUpdateStatus(
  userId: string,
  workspaceId: string,
  payload: { leadIds: string[]; status: LeadStatus },
) {
  if (!Array.isArray(payload.leadIds) || payload.leadIds.length === 0) {
    throw deny(400, 'leadIds array is required.');
  }

  if (!leadStatuses.includes(payload.status)) {
    throw deny(400, `Invalid status. Must be one of: ${leadStatuses.join(', ')}`);
  }

  return scoped(userId, workspaceId, true, async (tx) => {
    const leads = await tx
      .select({ id: lead.id, status: lead.status })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), inArray(lead.id, payload.leadIds)));

    if (leads.length === 0) {
      return { updatedCount: 0 };
    }

    const targetIds = leads.map((l) => l.id);

    await tx
      .update(lead)
      .set({
        status: payload.status,
        updatedAt: new Date(),
      })
      .where(and(eq(lead.workspaceId, workspaceId), inArray(lead.id, targetIds)));

    for (const l of leads) {
      if (l.status !== payload.status) {
        await tx.insert(leadActivity).values({
          workspaceId,
          leadId: l.id,
          actorId: userId,
          action: 'STATUS_CHANGED',
          before: l.status,
          after: payload.status,
        });
      }
    }

    return { updatedCount: targetIds.length };
  });
}

export async function bulkAddTags(
  userId: string,
  workspaceId: string,
  payload: { leadIds: string[]; tagIds: string[] },
) {
  if (!Array.isArray(payload.leadIds) || payload.leadIds.length === 0) {
    throw deny(400, 'leadIds array is required.');
  }
  if (!Array.isArray(payload.tagIds) || payload.tagIds.length === 0) {
    throw deny(400, 'tagIds array is required.');
  }

  return scoped(userId, workspaceId, true, async (tx) => {
    // Verify tags belong to this workspace
    const validTags = await tx
      .select({ id: crmTag.id })
      .from(crmTag)
      .where(and(eq(crmTag.workspaceId, workspaceId), inArray(crmTag.id, payload.tagIds)));

    if (validTags.length === 0) return { updatedCount: 0 };

    // Verify leads belong to this workspace
    const validLeads = await tx
      .select({ id: lead.id })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), inArray(lead.id, payload.leadIds)));

    let insertedCount = 0;
    for (const l of validLeads) {
      for (const t of validTags) {
        await tx
          .insert(leadTag)
          .values({
            workspaceId,
            leadId: l.id,
            tagId: t.id,
          })
          .onConflictDoNothing();
        insertedCount++;
      }
    }

    return { updatedCount: validLeads.length };
  });
}

export async function bulkRemoveTags(
  userId: string,
  workspaceId: string,
  payload: { leadIds: string[]; tagIds: string[] },
) {
  if (!Array.isArray(payload.leadIds) || payload.leadIds.length === 0) {
    throw deny(400, 'leadIds array is required.');
  }
  if (!Array.isArray(payload.tagIds) || payload.tagIds.length === 0) {
    throw deny(400, 'tagIds array is required.');
  }

  return scoped(userId, workspaceId, true, async (tx) => {
    await tx
      .delete(leadTag)
      .where(
        and(
          eq(leadTag.workspaceId, workspaceId),
          inArray(leadTag.leadId, payload.leadIds),
          inArray(leadTag.tagId, payload.tagIds),
        ),
      );

    return { success: true };
  });
}
