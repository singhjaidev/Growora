import { and, eq, desc } from 'drizzle-orm';
import { scoped, unavailable, deny } from '../workspace/access.ts';
import { user } from '../auth/schema.ts';
import { crmNote } from './schema.ts';
import { leadActivity } from '../leads/schema.ts';
import { validateRequiredString } from './validation.ts';

export async function listNotes(
  userId: string,
  workspaceId: string,
  target: { leadId?: string; contactId?: string; companyId?: string },
) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const conditions = [eq(crmNote.workspaceId, workspaceId)];

    if (target.leadId) {
      conditions.push(eq(crmNote.leadId, target.leadId));
    } else if (target.contactId) {
      conditions.push(eq(crmNote.contactId, target.contactId));
    } else if (target.companyId) {
      conditions.push(eq(crmNote.companyId, target.companyId));
    } else {
      return [];
    }

    const rows = await tx
      .select({
        id: crmNote.id,
        workspaceId: crmNote.workspaceId,
        leadId: crmNote.leadId,
        contactId: crmNote.contactId,
        companyId: crmNote.companyId,
        authorId: crmNote.authorId,
        authorName: user.name,
        authorEmail: user.email,
        content: crmNote.content,
        createdAt: crmNote.createdAt,
        updatedAt: crmNote.updatedAt,
      })
      .from(crmNote)
      .leftJoin(user, eq(user.id, crmNote.authorId))
      .where(and(...conditions))
      .orderBy(desc(crmNote.createdAt));

    return rows;
  });
}

export async function createNote(
  userId: string,
  workspaceId: string,
  payload: {
    leadId?: string;
    contactId?: string;
    companyId?: string;
    content: string;
  },
) {
  const content = validateRequiredString(payload.content, 'Note content', 10000);

  if (!payload.leadId && !payload.contactId && !payload.companyId) {
    throw deny(400, 'A note must be attached to a lead, contact, or company.');
  }

  return scoped(userId, workspaceId, true, async (tx) => {
    const [note] = await tx
      .insert(crmNote)
      .values({
        workspaceId,
        leadId: payload.leadId ?? null,
        contactId: payload.contactId ?? null,
        companyId: payload.companyId ?? null,
        authorId: userId,
        content,
      })
      .returning();

    // If attached to a lead, also record an activity entry
    if (payload.leadId) {
      await tx.insert(leadActivity).values({
        workspaceId,
        leadId: payload.leadId,
        actorId: userId,
        action: 'NOTE_ADDED',
        before: null,
        after: content.length > 80 ? content.slice(0, 77) + '…' : content,
      });
    }

    return note;
  });
}

export async function deleteNote(userId: string, workspaceId: string, noteId: string) {
  return scoped(userId, workspaceId, true, async (tx, _w, role) => {
    const [note] = await tx
      .select()
      .from(crmNote)
      .where(and(eq(crmNote.workspaceId, workspaceId), eq(crmNote.id, noteId)));

    if (!note) unavailable();

    // Allowed if current user is the author OR is ADMIN/OWNER
    if (note.authorId !== userId && role === 'MEMBER') {
      deny(403, 'You can only delete your own notes.');
    }

    await tx
      .delete(crmNote)
      .where(and(eq(crmNote.workspaceId, workspaceId), eq(crmNote.id, noteId)));

    return { success: true, id: noteId };
  });
}
