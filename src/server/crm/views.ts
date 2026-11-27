import { and, eq, or, desc } from 'drizzle-orm';
import { scoped, unavailable } from '../workspace/access.ts';
import { crmSavedView } from './schema.ts';
import { validateRequiredString } from './validation.ts';

export async function listSavedViews(userId: string, workspaceId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    return tx
      .select()
      .from(crmSavedView)
      .where(
        and(
          eq(crmSavedView.workspaceId, workspaceId),
          or(eq(crmSavedView.userId, userId), eq(crmSavedView.isShared, true)),
        ),
      )
      .orderBy(desc(crmSavedView.createdAt));
  });
}

export async function createSavedView(
  userId: string,
  workspaceId: string,
  payload: {
    name: string;
    filters: Record<string, unknown>;
    isShared?: boolean;
  },
) {
  const name = validateRequiredString(payload.name, 'View name', 50);
  const isShared = Boolean(payload.isShared);

  return scoped(userId, workspaceId, true, async (tx) => {
    const [view] = await tx
      .insert(crmSavedView)
      .values({
        workspaceId,
        userId,
        name,
        filters: payload.filters ?? {},
        isShared,
      })
      .returning();

    return view;
  });
}

export async function deleteSavedView(userId: string, workspaceId: string, viewId: string) {
  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    const [existing] = await tx
      .select()
      .from(crmSavedView)
      .where(and(eq(crmSavedView.workspaceId, workspaceId), eq(crmSavedView.id, viewId)));

    if (!existing) unavailable();

    // Only owner of view or admin/owner of workspace can delete
    if (existing.userId !== userId && role === 'MEMBER') {
      unavailable();
    }

    await tx
      .delete(crmSavedView)
      .where(and(eq(crmSavedView.workspaceId, workspaceId), eq(crmSavedView.id, viewId)));

    return { success: true, id: viewId };
  });
}
