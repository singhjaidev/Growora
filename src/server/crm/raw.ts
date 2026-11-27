import type { Pool, PoolClient } from 'pg';
import {
  normalizeEmail,
  normalizePhone,
  extractDomain,
  sanitizeCsvCell,
  parseDateRange,
  validateRequiredString,
  validateOptionalString,
  validateFieldType,
} from './validation.ts';
import { WorkspaceError } from '../workspace/error.ts';
import { leadStatuses, type LeadStatus } from '../../lib/lead-policy.ts';

type DbClient = Pool | PoolClient;

export async function createCompanyRaw(
  client: DbClient,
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

  const res = await client.query(
    `INSERT INTO company (workspace_id, name, domain, website, industry, size, location, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [workspaceId, name, domain, website, industry, size, location, description],
  );
  return res.rows[0];
}

export async function getCompanyRaw(client: DbClient, workspaceId: string, companyId: string) {
  const compRes = await client.query(
    'SELECT * FROM company WHERE workspace_id = $1 AND id = $2',
    [workspaceId, companyId],
  );
  if (compRes.rowCount === 0) throw new WorkspaceError(404, 'Company unavailable.');

  const contactsRes = await client.query(
    'SELECT id, name, email, phone, job_title FROM contact WHERE workspace_id = $1 AND company_id = $2 ORDER BY created_at DESC',
    [workspaceId, companyId],
  );

  const leadsRes = await client.query(
    'SELECT id, subject, status, customer_name, created_at FROM lead WHERE workspace_id = $1 AND company_id = $2 ORDER BY created_at DESC',
    [workspaceId, companyId],
  );

  return {
    company: compRes.rows[0],
    contacts: contactsRes.rows,
    leads: leadsRes.rows,
  };
}

export async function listCompaniesRaw(
  client: DbClient,
  workspaceId: string,
  params?: { q?: string; page?: number; limit?: number },
) {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM company WHERE workspace_id = $1';
  let countQuery = 'SELECT count(*) as count FROM company WHERE workspace_id = $1';
  const queryParams: unknown[] = [workspaceId];

  if (params?.q?.trim()) {
    queryParams.push(`%${params.q.trim()}%`);
    const qClause = ` AND (name ILIKE $2 OR domain ILIKE $2 OR website ILIKE $2 OR industry ILIKE $2 OR location ILIKE $2)`;
    query += qClause;
    countQuery += qClause;
  }

  query += ` ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;

  const [totalRes, rowsRes] = await Promise.all([
    client.query(countQuery, queryParams),
    client.query(query, queryParams),
  ]);

  const total = Number(totalRes.rows[0]?.count ?? 0);
  const pages = Math.max(1, Math.ceil(total / limit));

  return { rows: rowsRes.rows, total, page, pages };
}

export async function updateCompanyRaw(
  client: DbClient,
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
  const existing = await client.query(
    'SELECT id FROM company WHERE workspace_id = $1 AND id = $2',
    [workspaceId, companyId],
  );
  if (existing.rowCount === 0) throw new WorkspaceError(404, 'Company unavailable.');

  const sets: string[] = ['updated_at = NOW()'];
  const values: unknown[] = [workspaceId, companyId];
  let pIdx = 3;

  if (payload.name !== undefined) {
    sets.push(`name = $${pIdx++}`);
    values.push(validateRequiredString(payload.name, 'Company name'));
  }
  if (payload.website !== undefined) {
    const website = validateOptionalString(payload.website, 255);
    sets.push(`website = $${pIdx++}`);
    values.push(website);
    sets.push(`domain = $${pIdx++}`);
    values.push(website ? extractDomain(website) : null);
  }
  if (payload.industry !== undefined) {
    sets.push(`industry = $${pIdx++}`);
    values.push(validateOptionalString(payload.industry, 100));
  }
  if (payload.size !== undefined) {
    sets.push(`size = $${pIdx++}`);
    values.push(validateOptionalString(payload.size, 50));
  }
  if (payload.location !== undefined) {
    sets.push(`location = $${pIdx++}`);
    values.push(validateOptionalString(payload.location, 100));
  }
  if (payload.description !== undefined) {
    sets.push(`description = $${pIdx++}`);
    values.push(validateOptionalString(payload.description, 2000));
  }

  const res = await client.query(
    `UPDATE company SET ${sets.join(', ')} WHERE workspace_id = $1 AND id = $2 RETURNING *`,
    values,
  );
  return res.rows[0];
}

export async function deleteCompanyRaw(
  client: DbClient,
  workspaceId: string,
  companyId: string,
) {
  const res = await client.query(
    'DELETE FROM company WHERE workspace_id = $1 AND id = $2 RETURNING id',
    [workspaceId, companyId],
  );
  if (res.rowCount === 0) throw new WorkspaceError(404, 'Company unavailable.');
  return { success: true, id: companyId };
}

export async function createContactRaw(
  client: DbClient,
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

  let compId: string | null = payload.companyId ?? null;
  if (compId) {
    const compCheck = await client.query(
      'SELECT id FROM company WHERE workspace_id = $1 AND id = $2',
      [workspaceId, compId],
    );
    if (compCheck.rowCount === 0) compId = null;
  }

  const res = await client.query(
    `INSERT INTO contact (workspace_id, company_id, name, email, email_normalized, phone, phone_normalized, job_title, source, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [workspaceId, compId, name, email, emailNormalized, phone, phoneNormalized, jobTitle, source, notes],
  );
  return {
    ...res.rows[0],
    emailNormalized: res.rows[0].email_normalized,
    phoneNormalized: res.rows[0].phone_normalized,
    jobTitle: res.rows[0].job_title,
  };
}

export async function getContactRaw(client: DbClient, workspaceId: string, contactId: string) {
  const res = await client.query(
    `SELECT c.*, co.name as company_name, co.website as company_website
     FROM contact c
     LEFT JOIN company co ON co.id = c.company_id
     WHERE c.workspace_id = $1 AND c.id = $2`,
    [workspaceId, contactId],
  );
  if (res.rowCount === 0) throw new WorkspaceError(404, 'Contact unavailable.');

  const leadsRes = await client.query(
    'SELECT id, subject, status, created_at FROM lead WHERE workspace_id = $1 AND contact_id = $2 ORDER BY created_at DESC',
    [workspaceId, contactId],
  );

  return {
    contact: res.rows[0],
    leads: leadsRes.rows,
  };
}

export async function listContactsRaw(
  client: DbClient,
  workspaceId: string,
  params?: { q?: string; companyId?: string; page?: number; limit?: number },
) {
  const page = Math.max(1, params?.page ?? 1);
  const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
  const offset = (page - 1) * limit;

  let query = `
    SELECT c.*, co.name as company_name
    FROM contact c
    LEFT JOIN company co ON co.id = c.company_id
    WHERE c.workspace_id = $1`;
  let countQuery = 'SELECT count(*) as count FROM contact c WHERE c.workspace_id = $1';
  const queryParams: unknown[] = [workspaceId];
  let pIdx = 2;

  if (params?.q?.trim()) {
    queryParams.push(`%${params.q.trim()}%`);
    const qClause = ` AND (c.name ILIKE $${pIdx} OR c.email ILIKE $${pIdx} OR c.phone ILIKE $${pIdx} OR c.job_title ILIKE $${pIdx})`;
    pIdx++;
    query += qClause;
    countQuery += qClause;
  }

  if (params?.companyId) {
    queryParams.push(params.companyId);
    const compClause = ` AND c.company_id = $${pIdx++}`;
    query += compClause;
    countQuery += compClause;
  }

  query += ` ORDER BY c.created_at DESC LIMIT ${limit} OFFSET ${offset}`;

  const [totalRes, rowsRes] = await Promise.all([
    client.query(countQuery, queryParams),
    client.query(query, queryParams),
  ]);

  const total = Number(totalRes.rows[0]?.count ?? 0);
  const pages = Math.max(1, Math.ceil(total / limit));

  return { rows: rowsRes.rows, total, page, pages };
}

export async function autoAssociateContactRaw(
  client: DbClient,
  workspaceId: string,
  leadId: string,
  customerName: string,
  customerEmail: string,
  customerPhone?: string,
): Promise<string> {
  const normEmail = normalizeEmail(customerEmail);
  const normPhone = normalizePhone(customerPhone ?? '');

  const existing = await client.query<{ id: string }>(
    'SELECT id FROM contact WHERE workspace_id = $1 AND email_normalized = $2',
    [workspaceId, normEmail],
  );

  let contactId: string;
  if (existing.rowCount && existing.rowCount > 0) {
    contactId = existing.rows[0].id;
  } else {
    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO contact (workspace_id, name, email, email_normalized, phone, phone_normalized, source)
       VALUES ($1, $2, $3, $4, $5, $6, 'INBOUND_LEAD')
       RETURNING id`,
      [workspaceId, customerName.trim(), customerEmail.trim(), normEmail, (customerPhone ?? '').trim(), normPhone],
    );
    contactId = insertRes.rows[0].id;
  }

  await client.query(
    'UPDATE lead SET contact_id = $1 WHERE workspace_id = $2 AND id = $3',
    [contactId, workspaceId, leadId],
  );

  return contactId;
}

export async function createNoteRaw(
  client: DbClient,
  workspaceId: string,
  authorId: string,
  payload: {
    leadId?: string;
    contactId?: string;
    companyId?: string;
    content: string;
  },
) {
  const content = validateRequiredString(payload.content, 'Note content', 10000);
  if (!payload.leadId && !payload.contactId && !payload.companyId) {
    throw new WorkspaceError(400, 'A note must be attached to a lead, contact, or company.');
  }

  const res = await client.query(
    `INSERT INTO crm_note (workspace_id, lead_id, contact_id, company_id, author_id, content)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [workspaceId, payload.leadId ?? null, payload.contactId ?? null, payload.companyId ?? null, authorId, content],
  );

  if (payload.leadId) {
    await client.query(
      `INSERT INTO lead_activity (workspace_id, lead_id, actor_id, action, before, after)
       VALUES ($1, $2, $3, 'NOTE_ADDED', NULL, $4)`,
      [workspaceId, payload.leadId, authorId, content.length > 80 ? content.slice(0, 77) + '…' : content],
    );
  }

  return {
    ...res.rows[0],
    authorId: res.rows[0].author_id,
  };
}

export async function deleteNoteRaw(
  client: DbClient,
  workspaceId: string,
  noteId: string,
  actorId: string,
  role: string,
) {
  const noteRes = await client.query(
    'SELECT * FROM crm_note WHERE workspace_id = $1 AND id = $2',
    [workspaceId, noteId],
  );
  if (noteRes.rowCount === 0) throw new WorkspaceError(404, 'Note unavailable.');

  const note = noteRes.rows[0];
  if (note.author_id !== actorId && role === 'MEMBER') {
    throw new WorkspaceError(403, 'You can only delete your own notes.');
  }

  await client.query('DELETE FROM crm_note WHERE workspace_id = $1 AND id = $2', [workspaceId, noteId]);
  return { success: true, id: noteId };
}

export async function createTagRaw(
  client: DbClient,
  workspaceId: string,
  payload: { name: string; color?: string },
) {
  const name = validateRequiredString(payload.name, 'Tag name', 50);
  const color = payload.color && /^#[0-9a-f]{6}$/i.test(payload.color) ? payload.color : '#3B82F6';

  const existing = await client.query(
    'SELECT id, name, color FROM crm_tag WHERE workspace_id = $1 AND name = $2',
    [workspaceId, name],
  );
  if (existing.rowCount && existing.rowCount > 0) return existing.rows[0];

  const res = await client.query(
    `INSERT INTO crm_tag (workspace_id, name, color)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [workspaceId, name, color],
  );
  return res.rows[0];
}

export async function setLeadTagsRaw(
  client: DbClient,
  workspaceId: string,
  leadId: string,
  tagIds: string[],
) {
  await client.query('DELETE FROM lead_tag WHERE workspace_id = $1 AND lead_id = $2', [workspaceId, leadId]);

  if (tagIds.length > 0) {
    const validTagsRes = await client.query(
      'SELECT id, name FROM crm_tag WHERE workspace_id = $1 AND id = ANY($2)',
      [workspaceId, tagIds],
    );

    for (const t of validTagsRes.rows) {
      await client.query(
        'INSERT INTO lead_tag (workspace_id, lead_id, tag_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [workspaceId, leadId, t.id],
      );
    }
  }
  return { success: true };
}

export async function getLeadTagsRaw(client: DbClient, workspaceId: string, leadId: string) {
  const res = await client.query(
    `SELECT t.id, t.name, t.color
     FROM lead_tag lt
     JOIN crm_tag t ON t.id = lt.tag_id
     WHERE lt.workspace_id = $1 AND lt.lead_id = $2
     ORDER BY t.name ASC`,
    [workspaceId, leadId],
  );
  return res.rows;
}

export async function createFieldDefinitionRaw(
  client: DbClient,
  workspaceId: string,
  payload: {
    name: string;
    key: string;
    fieldType: string;
    options?: string[];
    required?: boolean;
  },
) {
  const name = validateRequiredString(payload.name, 'Field name', 50);
  const keyRaw = validateRequiredString(payload.key, 'Field key', 50);
  const key = keyRaw.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const fieldType = validateFieldType(payload.fieldType);
  const required = Boolean(payload.required);

  const existing = await client.query(
    'SELECT id FROM custom_field_definition WHERE workspace_id = $1 AND key = $2',
    [workspaceId, key],
  );
  if (existing.rowCount && existing.rowCount > 0) {
    throw new WorkspaceError(400, `Field key "${key}" already exists.`);
  }

  const res = await client.query(
    `INSERT INTO custom_field_definition (workspace_id, name, key, field_type, options, required)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [workspaceId, name, key, fieldType, payload.options ? JSON.stringify(payload.options) : null, required],
  );
  return res.rows[0];
}

export async function setLeadFieldValuesRaw(
  client: DbClient,
  workspaceId: string,
  leadId: string,
  values: Record<string, unknown>,
) {
  const defsRes = await client.query(
    'SELECT * FROM custom_field_definition WHERE workspace_id = $1',
    [workspaceId],
  );

  for (const def of defsRes.rows) {
    const inputVal = values[def.id] ?? values[def.key];
    if (inputVal === undefined) continue;

    let valueText: string | null = null;
    let valueNumber: string | null = null;
    let valueDate: Date | null = null;
    let valueBoolean: boolean | null = null;
    let valueJson: string | null = null;

    if (def.field_type === 'TEXT' || def.field_type === 'SELECT') {
      valueText = inputVal !== null ? String(inputVal) : null;
    } else if (def.field_type === 'NUMBER') {
      valueNumber = inputVal !== null ? String(inputVal) : null;
    } else if (def.field_type === 'DATE') {
      valueDate = inputVal ? new Date(String(inputVal)) : null;
    } else if (def.field_type === 'BOOLEAN') {
      valueBoolean = Boolean(inputVal);
    } else if (def.field_type === 'MULTI_SELECT') {
      valueJson = Array.isArray(inputVal) ? JSON.stringify(inputVal) : null;
    }

    await client.query(
      `INSERT INTO lead_custom_field_value (workspace_id, lead_id, field_definition_id, value_text, value_number, value_date, value_boolean, value_json, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (workspace_id, lead_id, field_definition_id)
       DO UPDATE SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number, value_date = EXCLUDED.value_date, value_boolean = EXCLUDED.value_boolean, value_json = EXCLUDED.value_json, updated_at = NOW()`,
      [workspaceId, leadId, def.id, valueText, valueNumber, valueDate, valueBoolean, valueJson],
    );
  }

  return { success: true };
}

export async function getLeadFieldValuesRaw(client: DbClient, workspaceId: string, leadId: string) {
  const defsRes = await client.query(
    'SELECT * FROM custom_field_definition WHERE workspace_id = $1 ORDER BY name ASC',
    [workspaceId],
  );

  const valsRes = await client.query(
    'SELECT * FROM lead_custom_field_value WHERE workspace_id = $1 AND lead_id = $2',
    [workspaceId, leadId],
  );

  const valMap = new Map(valsRes.rows.map((v) => [v.field_definition_id, v]));

  return defsRes.rows.map((def) => {
    const val = valMap.get(def.id);
    let resolvedValue: unknown = null;
    if (val) {
      if (def.field_type === 'TEXT' || def.field_type === 'SELECT') resolvedValue = val.value_text;
      else if (def.field_type === 'NUMBER') resolvedValue = val.value_number;
      else if (def.field_type === 'DATE') resolvedValue = val.value_date;
      else if (def.field_type === 'BOOLEAN') resolvedValue = val.value_boolean;
      else if (def.field_type === 'MULTI_SELECT') resolvedValue = val.value_json;
    }
    return {
      definition: def,
      value: resolvedValue,
    };
  });
}

export async function createSavedViewRaw(
  client: DbClient,
  workspaceId: string,
  userId: string,
  payload: { name: string; filters: Record<string, unknown>; isShared?: boolean },
) {
  const name = validateRequiredString(payload.name, 'View name', 50);
  const isShared = Boolean(payload.isShared);

  const res = await client.query(
    `INSERT INTO crm_saved_view (workspace_id, user_id, name, filters, is_shared)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [workspaceId, userId, name, JSON.stringify(payload.filters ?? {}), isShared],
  );
  return res.rows[0];
}

export async function listSavedViewsRaw(client: DbClient, workspaceId: string, userId: string) {
  const res = await client.query(
    'SELECT * FROM crm_saved_view WHERE workspace_id = $1 AND (user_id = $2 OR is_shared = true) ORDER BY created_at DESC',
    [workspaceId, userId],
  );
  return res.rows;
}

export async function bulkAssignRaw(
  client: DbClient,
  workspaceId: string,
  actorId: string,
  role: string,
  payload: { leadIds: string[]; assignToUserId: string | null },
) {
  if (role === 'MEMBER') throw new WorkspaceError(403, 'Permission denied.');

  const leadsRes = await client.query(
    'SELECT id, assigned_to_user_id FROM lead WHERE workspace_id = $1 AND id = ANY($2)',
    [workspaceId, payload.leadIds],
  );

  if (leadsRes.rowCount === 0) return { updatedCount: 0 };

  await client.query(
    'UPDATE lead SET assigned_to_user_id = $1, assignment_origin = $2, updated_at = NOW() WHERE workspace_id = $3 AND id = ANY($4)',
    [payload.assignToUserId, payload.assignToUserId ? 'MANUAL' : 'UNASSIGNED', workspaceId, payload.leadIds],
  );

  for (const l of leadsRes.rows) {
    await client.query(
      `INSERT INTO lead_activity (workspace_id, lead_id, actor_id, action, before, after)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [workspaceId, l.id, actorId, payload.assignToUserId ? 'ASSIGNED' : 'UNASSIGNED', l.assigned_to_user_id, payload.assignToUserId],
    );
  }

  return { updatedCount: leadsRes.rowCount };
}

export async function bulkStatusRaw(
  client: DbClient,
  workspaceId: string,
  actorId: string,
  payload: { leadIds: string[]; status: LeadStatus },
) {
  if (!leadStatuses.includes(payload.status)) throw new WorkspaceError(400, 'Invalid status.');

  const leadsRes = await client.query(
    'SELECT id, status FROM lead WHERE workspace_id = $1 AND id = ANY($2)',
    [workspaceId, payload.leadIds],
  );

  if (leadsRes.rowCount === 0) return { updatedCount: 0 };

  await client.query(
    'UPDATE lead SET status = $1, updated_at = NOW() WHERE workspace_id = $2 AND id = ANY($3)',
    [payload.status, workspaceId, payload.leadIds],
  );

  for (const l of leadsRes.rows) {
    if (l.status !== payload.status) {
      await client.query(
        `INSERT INTO lead_activity (workspace_id, lead_id, actor_id, action, before, after)
         VALUES ($1, $2, $3, 'STATUS_CHANGED', $4, $5)`,
        [workspaceId, l.id, actorId, l.status, payload.status],
      );
    }
  }

  return { updatedCount: leadsRes.rowCount };
}

type RawLeadRow = {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  subject: string;
  status: string;
  created_at: Date;
};

export async function findDuplicatesRaw(client: DbClient, workspaceId: string) {
  const rowsRes = await client.query<RawLeadRow>(
    'SELECT id, customer_name, customer_email, customer_phone, subject, status, created_at FROM lead WHERE workspace_id = $1 AND merged_into_lead_id IS NULL ORDER BY created_at DESC',
    [workspaceId],
  );

  const emailGroups = new Map<string, RawLeadRow[]>();
  const phoneGroups = new Map<string, RawLeadRow[]>();

  for (const r of rowsRes.rows) {
    const e = normalizeEmail(r.customer_email);
    if (e) {
      const arr = emailGroups.get(e) ?? [];
      arr.push(r);
      emailGroups.set(e, arr);
    }

    const p = normalizePhone(r.customer_phone);
    if (p && p.length >= 7) {
      const arr = phoneGroups.get(p) ?? [];
      arr.push(r);
      phoneGroups.set(p, arr);
    }
  }

  const clusters: Array<{
    clusterKey: string;
    matchType: string;
    confidenceScore: number;
    reason: string;
    leads: RawLeadRow[];
  }> = [];
  const seenPairs = new Set<string>();

  for (const [emailKey, group] of emailGroups.entries()) {
    if (group.length > 1) {
      clusters.push({
        clusterKey: `email:${emailKey}`,
        matchType: 'EMAIL',
        confidenceScore: 100,
        reason: `Exact email match: ${emailKey}`,
        leads: group,
      });
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          seenPairs.add([group[i].id, group[j].id].sort().join(':'));
        }
      }
    }
  }

  for (const [phoneKey, group] of phoneGroups.entries()) {
    if (group.length > 1) {
      const unclustered = group.filter((item, idx) => {
        const others = group.filter((_, i) => i !== idx);
        return others.some((o) => !seenPairs.has([item.id, o.id].sort().join(':')));
      });

      if (unclustered.length > 1) {
        clusters.push({
          clusterKey: `phone:${phoneKey}`,
          matchType: 'PHONE',
          confidenceScore: 90,
          reason: `Exact phone match: ${phoneKey}`,
          leads: group,
        });
      }
    }
  }

  return clusters;
}

export async function mergeLeadsRaw(
  client: DbClient,
  workspaceId: string,
  actorId: string,
  primaryLeadId: string,
  secondaryLeadId: string,
  overrides?: { customerName?: string; customerEmail?: string; customerPhone?: string },
) {
  if (primaryLeadId === secondaryLeadId) throw new WorkspaceError(400, 'Cannot merge lead into itself.');

  const pRes = await client.query('SELECT * FROM lead WHERE workspace_id = $1 AND id = $2 FOR UPDATE', [workspaceId, primaryLeadId]);
  const sRes = await client.query('SELECT * FROM lead WHERE workspace_id = $1 AND id = $2 FOR UPDATE', [workspaceId, secondaryLeadId]);

  if (pRes.rowCount === 0 || sRes.rowCount === 0) throw new WorkspaceError(404, 'Lead not found.');

  const primary = pRes.rows[0];
  const secondary = sRes.rows[0];

  if (primary.merged_into_lead_id || secondary.merged_into_lead_id) {
    throw new WorkspaceError(400, 'One of the leads has already been merged.');
  }

  // 1. Move notes
  await client.query('UPDATE crm_note SET lead_id = $1, updated_at = NOW() WHERE workspace_id = $2 AND lead_id = $3', [primaryLeadId, workspaceId, secondaryLeadId]);

  // 2. Move tasks
  await client.query('UPDATE follow_up_task SET lead_id = $1, updated_at = NOW() WHERE workspace_id = $2 AND lead_id = $3', [primaryLeadId, workspaceId, secondaryLeadId]);

  // 3. Move tags
  const sTags = await client.query('SELECT tag_id FROM lead_tag WHERE workspace_id = $1 AND lead_id = $2', [workspaceId, secondaryLeadId]);
  for (const t of sTags.rows) {
    await client.query(
      'INSERT INTO lead_tag (workspace_id, lead_id, tag_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [workspaceId, primaryLeadId, t.tag_id],
    );
  }

  // 4. Update primary lead if overrides
  if (overrides?.customerName || overrides?.customerEmail || overrides?.customerPhone) {
    await client.query(
      'UPDATE lead SET customer_name = COALESCE($1, customer_name), customer_email = COALESCE($2, customer_email), customer_phone = COALESCE($3, customer_phone), updated_at = NOW() WHERE workspace_id = $4 AND id = $5',
      [overrides.customerName ?? null, overrides.customerEmail ?? null, overrides.customerPhone ?? null, workspaceId, primaryLeadId],
    );
  }

  // 5. Mark secondary lead as merged
  await client.query(
    'UPDATE lead SET status = $1, merged_into_lead_id = $2, merged_at = NOW(), updated_at = NOW() WHERE workspace_id = $3 AND id = $4',
    ['CLOSED', primaryLeadId, workspaceId, secondaryLeadId],
  );

  // 6. Record activity
  await client.query(
    `INSERT INTO lead_activity (workspace_id, lead_id, actor_id, action, before, after)
     VALUES ($1, $2, $3, 'MERGED_INTO', NULL, $4)`,
    [workspaceId, primaryLeadId, actorId, `Merged secondary lead ${secondaryLeadId}`],
  );
  await client.query(
    `INSERT INTO lead_activity (workspace_id, lead_id, actor_id, action, before, after)
     VALUES ($1, $2, $3, 'MERGED_FROM', $4, $5)`,
    [workspaceId, secondaryLeadId, actorId, secondaryLeadId, primaryLeadId],
  );

  return { success: true, primaryLeadId, secondaryLeadId };
}

export async function getBusinessAnalyticsRaw(
  client: DbClient,
  workspaceId: string,
  options?: { rangeDays?: number; from?: string; to?: string },
) {
  const { from, to } = parseDateRange(options);

  const totalLeadsRes = await client.query<{ count: string }>(
    'SELECT count(*) as count FROM lead WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3 AND merged_into_lead_id IS NULL',
    [workspaceId, from, to],
  );
  const totalLeads = Number(totalLeadsRes.rows[0]?.count ?? 0);

  const statusRows = await client.query<{ status: string; count: string }>(
    'SELECT status, count(*) as count FROM lead WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3 AND merged_into_lead_id IS NULL GROUP BY status',
    [workspaceId, from, to],
  );

  const statusBreakdown: Record<string, number> = {
    NEW: 0,
    CONTACTED: 0,
    QUALIFIED: 0,
    CLOSED: 0,
  };
  for (const r of statusRows.rows) {
    statusBreakdown[r.status] = Number(r.count);
  }

  const convertedLeads = (statusBreakdown.QUALIFIED ?? 0) + (statusBreakdown.CLOSED ?? 0);
  const activeLeads = (statusBreakdown.NEW ?? 0) + (statusBreakdown.CONTACTED ?? 0);
  const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

  // Follow-up SLA
  const totalTasksRes = await client.query<{ count: string }>(
    'SELECT count(*) as count FROM follow_up_task WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3',
    [workspaceId, from, to],
  );
  const totalScheduled = Number(totalTasksRes.rows[0]?.count ?? 0);

  const completedTasksRes = await client.query<{ count: string }>(
    "SELECT count(*) as count FROM follow_up_task WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3 AND status = 'COMPLETED'",
    [workspaceId, from, to],
  );
  const completed = Number(completedTasksRes.rows[0]?.count ?? 0);

  const overdueTasksRes = await client.query<{ count: string }>(
    `SELECT count(*) as count FROM follow_up_task
     WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3
       AND ((status = 'PENDING' AND due_at < NOW()) OR (status = 'COMPLETED' AND completed_at > due_at))`,
    [workspaceId, from, to],
  );
  const overdue = Number(overdueTasksRes.rows[0]?.count ?? 0);

  const avgHoursRes = await client.query<{ avg: string }>(
    "SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600), 0) as avg FROM follow_up_task WHERE workspace_id = $1 AND created_at >= $2 AND created_at <= $3 AND status = 'COMPLETED'",
    [workspaceId, from, to],
  );
  const avgCompletionHours = Math.round(Number(avgHoursRes.rows[0]?.avg ?? 0) * 10) / 10;
  const completionRate = totalScheduled > 0 ? Math.round((completed / totalScheduled) * 100) : 0;

  // Team Workload
  const teamMembers = await client.query<{ user_id: string; name: string }>(
    `SELECT wm.user_id, u.name
     FROM workspace_membership wm
     JOIN auth_user u ON u.id = wm.user_id
     WHERE wm.workspace_id = $1`,
    [workspaceId],
  );

  const teamWorkload = await Promise.all(
    teamMembers.rows.map(async (m) => {
      const leadsCount = await client.query<{ count: string }>(
        'SELECT count(*) as count FROM lead WHERE workspace_id = $1 AND assigned_to_user_id = $2 AND created_at >= $3 AND created_at <= $4',
        [workspaceId, m.user_id, from, to],
      );
      const completedTasks = await client.query<{ count: string }>(
        "SELECT count(*) as count FROM follow_up_task WHERE workspace_id = $1 AND assigned_to_user_id = $2 AND status = 'COMPLETED' AND created_at >= $3 AND created_at <= $4",
        [workspaceId, m.user_id, from, to],
      );
      const pendingTasks = await client.query<{ count: string }>(
        "SELECT count(*) as count FROM follow_up_task WHERE workspace_id = $1 AND assigned_to_user_id = $2 AND status = 'PENDING' AND created_at >= $3 AND created_at <= $4",
        [workspaceId, m.user_id, from, to],
      );
      return {
        userId: m.user_id,
        userName: m.name ?? 'Member',
        assignedLeads: Number(leadsCount.rows[0]?.count ?? 0),
        completedFollowUps: Number(completedTasks.rows[0]?.count ?? 0),
        pendingFollowUps: Number(pendingTasks.rows[0]?.count ?? 0),
      };
    }),
  );

  return {
    period: { from: from.toISOString(), to: to.toISOString(), days: options?.rangeDays ?? 30 },
    summary: { totalLeads, activeLeads, convertedLeads, conversionRate },
    statusBreakdown,
    followUps: { totalScheduled, completed, overdue, completionRate, avgCompletionHours },
    teamWorkload,
  };
}

export async function exportLeadsCsvRaw(
  client: DbClient,
  workspaceId: string,
  options?: { status?: string; from?: string; to?: string },
) {
  let query = `
    SELECT l.id, l.customer_name, l.customer_email, l.customer_phone, l.subject, l.status, u.name as assigned_name, lf.name as form_name, l.created_at
    FROM lead l
    LEFT JOIN auth_user u ON u.id = l.assigned_to_user_id
    LEFT JOIN lead_form lf ON lf.id = l.source_form_id
    WHERE l.workspace_id = $1 AND l.merged_into_lead_id IS NULL`;
  const params: unknown[] = [workspaceId];

  if (options?.status) {
    query += ` AND l.status = $${params.length + 1}`;
    params.push(options.status);
  }

  query += ' ORDER BY l.created_at DESC LIMIT 1000';

  const rows = await client.query(query, params);
  const headers = ['Lead ID', 'Customer Name', 'Email', 'Phone', 'Subject', 'Status', 'Assigned Member', 'Source Form', 'Created Date'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const r of rows.rows) {
    lines.push(
      [
        r.id,
        r.customer_name,
        r.customer_email,
        r.customer_phone,
        r.subject,
        r.status,
        r.assigned_name ?? 'Unassigned',
        r.form_name ?? 'Website Inbound',
        new Date(r.created_at).toISOString(),
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export async function exportContactsCsvRaw(client: DbClient, workspaceId: string) {
  const rows = await client.query(
    `SELECT c.id, c.name, c.email, c.phone, c.job_title, co.name as company_name, c.source, c.created_at
     FROM contact c
     LEFT JOIN company co ON co.id = c.company_id
     WHERE c.workspace_id = $1
     ORDER BY c.created_at DESC`,
    [workspaceId],
  );

  const headers = ['Contact ID', 'Name', 'Email', 'Phone', 'Job Title', 'Company', 'Source', 'Created Date'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const r of rows.rows) {
    lines.push(
      [
        r.id,
        r.name,
        r.email,
        r.phone,
        r.job_title ?? '',
        r.company_name ?? '',
        r.source ?? '',
        new Date(r.created_at).toISOString(),
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export async function exportCompaniesCsvRaw(client: DbClient, workspaceId: string) {
  const rows = await client.query(
    'SELECT id, name, domain, website, industry, size, location, created_at FROM company WHERE workspace_id = $1 ORDER BY created_at DESC',
    [workspaceId],
  );

  const headers = ['Company ID', 'Company Name', 'Domain', 'Website', 'Industry', 'Size', 'Location', 'Created Date'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const r of rows.rows) {
    lines.push(
      [
        r.id,
        r.name,
        r.domain ?? '',
        r.website ?? '',
        r.industry ?? '',
        r.size ?? '',
        r.location ?? '',
        new Date(r.created_at).toISOString(),
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export async function exportAnalyticsReportCsvRaw(
  client: DbClient,
  workspaceId: string,
  options?: { rangeDays?: number; from?: string; to?: string },
) {
  const data = await getBusinessAnalyticsRaw(client, workspaceId, options);
  const lines = [
    ['Growora CRM Business Analytics Report'].map(sanitizeCsvCell).join(','),
    [`Period: ${data.period.from.slice(0, 10)} to ${data.period.to.slice(0, 10)}`].map(sanitizeCsvCell).join(','),
    '',
    ['Metric', 'Value'].map(sanitizeCsvCell).join(','),
    ['Total Leads', data.summary.totalLeads].map(sanitizeCsvCell).join(','),
    ['Active In-Pipeline', data.summary.activeLeads].map(sanitizeCsvCell).join(','),
    ['Converted', data.summary.convertedLeads].map(sanitizeCsvCell).join(','),
    ['Conversion Rate', `${data.summary.conversionRate}%`].map(sanitizeCsvCell).join(','),
  ];
  return lines.join('\r\n');
}
