import { and, eq, inArray, asc } from 'drizzle-orm';
import { scoped, unavailable } from '../workspace/access.ts';
import { crmTag, leadTag } from './schema.ts';
import { leadActivity } from '../leads/schema.ts';
import { validateRequiredString } from './validation.ts';

export async function listTags(userId: string, workspaceId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    return tx
      .select()
      .from(crmTag)
      .where(eq(crmTag.workspaceId, workspaceId))
      .orderBy(asc(crmTag.name));
  });
}

export async function createTag(
  userId: string,
  workspaceId: string,
  payload: { name: string; color?: string },
) {
  const name = validateRequiredString(payload.name, 'Tag name', 50);
  const color = payload.color && /^#[0-9a-f]{6}$/i.test(payload.color) ? payload.color : '#3B82F6';

  return scoped(userId, workspaceId, true, async (tx) => {
    const [existing] = await tx
      .select({ id: crmTag.id })
      .from(crmTag)
      .where(and(eq(crmTag.workspaceId, workspaceId), eq(crmTag.name, name)));

    if (existing) {
      return existing;
    }

    const [created] = await tx
      .insert(crmTag)
      .values({
        workspaceId,
        name,
        color,
      })
      .returning();

    return created;
  });
}

export async function deleteTag(userId: string, workspaceId: string, tagId: string) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const [deleted] = await tx
      .delete(crmTag)
      .where(and(eq(crmTag.workspaceId, workspaceId), eq(crmTag.id, tagId)))
      .returning({ id: crmTag.id });

    if (!deleted) unavailable();
    return { success: true, id: deleted.id };
  });
}

export async function getLeadTags(userId: string, workspaceId: string, leadId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    return tx
      .select({
        id: crmTag.id,
        name: crmTag.name,
        color: crmTag.color,
      })
      .from(leadTag)
      .innerJoin(crmTag, eq(crmTag.id, leadTag.tagId))
      .where(and(eq(leadTag.workspaceId, workspaceId), eq(leadTag.leadId, leadId)))
      .orderBy(asc(crmTag.name));
  });
}

export async function setLeadTags(
  userId: string,
  workspaceId: string,
  leadId: string,
  tagIds: string[],
) {
  return scoped(userId, workspaceId, true, async (tx) => {
    // Delete existing tags
    await tx
      .delete(leadTag)
      .where(and(eq(leadTag.workspaceId, workspaceId), eq(leadTag.leadId, leadId)));

    if (tagIds.length > 0) {
      // Verify tags exist in this workspace
      const validTags = await tx
        .select({ id: crmTag.id, name: crmTag.name })
        .from(crmTag)
        .where(and(eq(crmTag.workspaceId, workspaceId), inArray(crmTag.id, tagIds)));

      if (validTags.length > 0) {
        await tx.insert(leadTag).values(
          validTags.map((t) => ({
            workspaceId,
            leadId,
            tagId: t.id,
          })),
        );

        await tx.insert(leadActivity).values({
          workspaceId,
          leadId,
          actorId: userId,
          action: 'TAGS_UPDATED',
          before: null,
          after: validTags.map((t) => t.name).join(', '),
        });
      }
    }

    return { success: true };
  });
}
