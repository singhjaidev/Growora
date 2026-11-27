import { and, eq, ilike, or, desc, count } from 'drizzle-orm';
import { scoped, unavailable } from '../workspace/access.ts';
import { company, contact } from './schema.ts';
import { lead } from '../leads/schema.ts';
import { extractDomain, validateRequiredString, validateOptionalString } from './validation.ts';

export async function listCompanies(
  userId: string,
  workspaceId: string,
  params?: { q?: string; page?: number; limit?: number },
) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const page = Math.max(1, params?.page ?? 1);
    const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(company.workspaceId, workspaceId)];

    if (params?.q?.trim()) {
      const query = `%${params.q.trim()}%`;
      conditions.push(
        or(
          ilike(company.name, query),
          ilike(company.domain, query),
          ilike(company.website, query),
          ilike(company.industry, query),
          ilike(company.location, query),
        )!,
      );
    }

    const where = and(...conditions);

    const [totalRow] = await tx
      .select({ count: count() })
      .from(company)
      .where(where);

    const total = Number(totalRow?.count ?? 0);
    const pages = Math.max(1, Math.ceil(total / limit));

    const rows = await tx
      .select()
      .from(company)
      .where(where)
      .orderBy(desc(company.createdAt))
      .limit(limit)
      .offset(offset);

    return { rows, total, page, pages };
  });
}

export async function getCompany(userId: string, workspaceId: string, companyId: string) {
  return scoped(userId, workspaceId, false, async (tx) => {
    const [row] = await tx
      .select()
      .from(company)
      .where(and(eq(company.workspaceId, workspaceId), eq(company.id, companyId)));

    if (!row) unavailable();

    // Associated contacts
    const contacts = await tx
      .select({
        id: contact.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        jobTitle: contact.jobTitle,
      })
      .from(contact)
      .where(and(eq(contact.workspaceId, workspaceId), eq(contact.companyId, companyId)))
      .orderBy(desc(contact.createdAt));

    // Associated leads
    const leads = await tx
      .select({
        id: lead.id,
        subject: lead.subject,
        status: lead.status,
        customerName: lead.customerName,
        createdAt: lead.createdAt,
      })
      .from(lead)
      .where(and(eq(lead.workspaceId, workspaceId), eq(lead.companyId, companyId)))
      .orderBy(desc(lead.createdAt));

    return { company: row, contacts, leads };
  });
}

export async function createCompany(
  userId: string,
  workspaceId: string,
  payload: {
    name: string;
    website?: string;
    industry?: string;
    size?: string;
    location?: string;
    description?: string;
  },
) {
  const name = validateRequiredString(payload.name, 'Company name');
  const website = validateOptionalString(payload.website, 255);
  const domain = website ? extractDomain(website) : null;
  const industry = validateOptionalString(payload.industry, 100);
  const size = validateOptionalString(payload.size, 50);
  const location = validateOptionalString(payload.location, 100);
  const description = validateOptionalString(payload.description, 2000);

  return scoped(userId, workspaceId, true, async (tx) => {
    const [created] = await tx
      .insert(company)
      .values({
        workspaceId,
        name,
        domain,
        website,
        industry,
        size,
        location,
        description,
      })
      .returning();

    return created;
  });
}

export async function updateCompany(
  userId: string,
  workspaceId: string,
  companyId: string,
  payload: {
    name?: string;
    website?: string;
    industry?: string;
    size?: string;
    location?: string;
    description?: string;
  },
) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const [existing] = await tx
      .select()
      .from(company)
      .where(and(eq(company.workspaceId, workspaceId), eq(company.id, companyId)));

    if (!existing) unavailable();

    const updates: Partial<typeof company.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (payload.name !== undefined) {
      updates.name = validateRequiredString(payload.name, 'Company name');
    }
    if (payload.website !== undefined) {
      const website = validateOptionalString(payload.website, 255);
      updates.website = website;
      updates.domain = website ? extractDomain(website) : null;
    }
    if (payload.industry !== undefined) {
      updates.industry = validateOptionalString(payload.industry, 100);
    }
    if (payload.size !== undefined) {
      updates.size = validateOptionalString(payload.size, 50);
    }
    if (payload.location !== undefined) {
      updates.location = validateOptionalString(payload.location, 100);
    }
    if (payload.description !== undefined) {
      updates.description = validateOptionalString(payload.description, 2000);
    }

    const [updated] = await tx
      .update(company)
      .set(updates)
      .where(and(eq(company.workspaceId, workspaceId), eq(company.id, companyId)))
      .returning();

    return updated;
  });
}

export async function deleteCompany(userId: string, workspaceId: string, companyId: string) {
  return scoped(userId, workspaceId, true, async (tx) => {
    const [deleted] = await tx
      .delete(company)
      .where(and(eq(company.workspaceId, workspaceId), eq(company.id, companyId)))
      .returning({ id: company.id });

    if (!deleted) unavailable();
    return { success: true, id: deleted.id };
  });
}
