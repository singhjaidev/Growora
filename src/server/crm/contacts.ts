import { and, eq, ilike, or, desc, count } from 'drizzle-orm';
import { scoped, unavailable, type Tx } from '../workspace/access.ts';
import { contact, company } from './schema.ts';
import { lead } from '../leads/schema.ts';
import { normalizeEmail, normalizePhone, validateRequiredString, validateOptionalString } from './validation.ts';

export async function listContacts(
  userId: string,
  workspaceId: string,
  params?: { q?: string; companyId?: string; page?: number; limit?: number },
) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const page = Math.max(1, params?.page ?? 1);
    const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(contact.workspaceId, workspaceId)];

    if (params?.q?.trim()) {
      const query = `%${params.q.trim()}%`;
      conditions.push(
        or(
          ilike(contact.name, query),
          ilike(contact.email, query),
          ilike(contact.phone, query),
          ilike(contact.jobTitle, query),
        )!,
      );
    }

    if (params?.companyId) {
      conditions.push(eq(contact.companyId, params.companyId));
    }

    const where = and(...conditions);

    const [totalRow] = await tx
      .select({ count: count() })
      .from(contact)
      .where(where);

    const total = Number(totalRow?.count ?? 0);
    const pages = Math.max(1, Math.ceil(total / limit));

    const rows = await tx
      .select({
        id: contact.id,
        workspaceId: contact.workspaceId,
        companyId: contact.companyId,
        companyName: company.name,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        jobTitle: contact.jobTitle,
        source: contact.source,
        notes: contact.notes,
        createdAt: contact.createdAt,
        updatedAt: contact.updatedAt,
      })
      .from(contact)
      .leftJoin(company, eq(company.id, contact.companyId))
      .where(where)
      .orderBy(desc(contact.createdAt))
      .limit(limit)
      .offset(offset);

    return { rows, total, page, pages };
  });
}

export async function getContact(userId: string, workspaceId: string, contactId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const [row] = await tx
      .select({
        id: contact.id,
        workspaceId: contact.workspaceId,
        companyId: contact.companyId,
        companyName: company.name,
        companyWebsite: company.website,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        jobTitle: contact.jobTitle,
        source: contact.source,
        notes: contact.notes,
        createdAt: contact.createdAt,
        updatedAt: contact.updatedAt,
      })
      .from(contact)
      .leftJoin(company, eq(company.id, contact.companyId))
      .where(and(eq(contact.workspaceId, workspaceId), eq(contact.id, contactId)));

    if (!row) unavailable();

    // Also fetch associated leads
    const leads = await tx
      .select({
        id: lead.id,
        subject: lead.subject,
        status: lead.status,
        createdAt: lead.createdAt,
      })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.contactId, contactId)))
      .orderBy(desc(lead.createdAt));

    return { contact: row, leads };
  });
}

export async function createContact(
  userId: string,
  workspaceId: string,
  payload: {
    name: string;
    email: string;
    phone?: string;
    jobTitle?: string;
    companyId?: string;
    source?: string;
    notes?: string;
  },
) {
  const name = validateRequiredString(payload.name, 'Name');
  const email = validateRequiredString(payload.email, 'Email');
  const emailNormalized = normalizeEmail(email);
  const phone = (payload.phone ?? '').trim();
  const phoneNormalized = normalizePhone(phone);
  const jobTitle = validateOptionalString(payload.jobTitle, 100);
  const source = validateOptionalString(payload.source, 100);
  const notes = validateOptionalString(payload.notes, 2000);

  return scoped(userId, workspaceId, true, async (tx) => {
    let compId = payload.companyId ?? null;
    if (compId) {
      const [comp] = await tx
        .select({ id: company.id })
        .from(company)
        .where(and(eq(company.workspaceId, workspaceId), eq(company.id, compId)));
      if (!comp) compId = null;
    }

    const [created] = await tx
      .insert(contact)
      .values({
        workspaceId,
        companyId: compId,
        name,
        email,
        emailNormalized,
        phone,
        phoneNormalized,
        jobTitle,
        source,
        notes,
      })
      .returning();

    return created;
  });
}

export async function updateContact(
  userId: string,
  workspaceId: string,
  contactId: string,
  payload: {
    name?: string;
    email?: string;
    phone?: string;
    jobTitle?: string;
    companyId?: string | null;
    source?: string;
    notes?: string;
  },
) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const [existing] = await tx
      .select()
      .from(contact)
      .where(and(eq(contact.workspaceId, workspaceId), eq(contact.id, contactId)));

    if (!existing) unavailable();

    const updates: Partial<typeof contact.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (payload.name !== undefined) {
      updates.name = validateRequiredString(payload.name, 'Name');
    }
    if (payload.email !== undefined) {
      const email = validateRequiredString(payload.email, 'Email');
      updates.email = email;
      updates.emailNormalized = normalizeEmail(email);
    }
    if (payload.phone !== undefined) {
      updates.phone = payload.phone.trim();
      updates.phoneNormalized = normalizePhone(payload.phone);
    }
    if (payload.jobTitle !== undefined) {
      updates.jobTitle = validateOptionalString(payload.jobTitle, 100);
    }
    if (payload.source !== undefined) {
      updates.source = validateOptionalString(payload.source, 100);
    }
    if (payload.notes !== undefined) {
      updates.notes = validateOptionalString(payload.notes, 2000);
    }
    if (payload.companyId !== undefined) {
      if (payload.companyId) {
        const [comp] = await tx
          .select({ id: company.id })
          .from(company)
          .where(and(eq(company.workspaceId, workspaceId), eq(company.id, payload.companyId)));
        updates.companyId = comp ? comp.id : null;
      } else {
        updates.companyId = null;
      }
    }

    const [updated] = await tx
      .update(contact)
      .set(updates)
      .where(and(eq(contact.workspaceId, workspaceId), eq(contact.id, contactId)))
      .returning();

    return updated;
  });
}

export async function deleteContact(userId: string, workspaceId: string, contactId: string) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const [deleted] = await tx
      .delete(contact)
      .where(and(eq(contact.workspaceId, workspaceId), eq(contact.id, contactId)))
      .returning({ id: contact.id });

    if (!deleted) unavailable();
    return { success: true, id: deleted.id };
  });
}

export async function autoAssociateContact(
  tx: Tx,
  workspaceId: string,
  leadId: string,
  customerName: string,
  customerEmail: string,
  customerPhone?: string,
): Promise<string> {
  const normEmail = normalizeEmail(customerEmail);
  const normPhone = normalizePhone(customerPhone ?? '');

  // Look for existing contact with matching normalized email
  const [existing] = await tx
    .select({ id: contact.id })
    .from(contact)
    .where(and(eq(contact.workspaceId, workspaceId), eq(contact.emailNormalized, normEmail)));

  let contactId: string;
  if (existing) {
    contactId = existing.id;
  } else {
    const [newContact] = await tx
      .insert(contact)
      .values({
        workspaceId,
        name: customerName.trim(),
        email: customerEmail.trim(),
        emailNormalized: normEmail,
        phone: (customerPhone ?? '').trim(),
        phoneNormalized: normPhone,
        source: 'INBOUND_LEAD',
      })
      .returning({ id: contact.id });
    contactId = newContact.id;
  }

  // Link lead to this contact
  await tx
    .update(lead)
    .set({ contactId })
    .where(and(eq(lead.workspaceId, workspaceId), eq(lead.id, leadId)));

  return contactId;
}
