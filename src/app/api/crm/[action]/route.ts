import { getService } from '@/server/auth/service';
import { reply, readFields, withinLimit, RequestSizeError } from '@/server/auth/http';
import { WorkspaceError } from '@/server/workspace/access';
import { id } from '@/server/leads/validation';
import {
  listContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
} from '@/server/crm/contacts';
import {
  listCompanies,
  getCompany,
  createCompany,
  updateCompany,
  deleteCompany,
} from '@/server/crm/companies';
import { listNotes, createNote, deleteNote } from '@/server/crm/notes';
import {
  listTags,
  createTag,
  deleteTag,
  getLeadTags,
  setLeadTags,
} from '@/server/crm/tags';
import {
  listFieldDefinitions,
  createFieldDefinition,
  deleteFieldDefinition,
  getLeadFieldValues,
  setLeadFieldValues,
} from '@/server/crm/fields';
import { listSavedViews, createSavedView, deleteSavedView } from '@/server/crm/views';
import { getUnifiedTimeline } from '@/server/crm/timeline';
import {
  bulkAssignLeads,
  bulkUpdateStatus,
  bulkAddTags,
  bulkRemoveTags,
} from '@/server/crm/bulk';
import { findDuplicates, mergeLeads } from '@/server/crm/duplicates';
import { getBusinessAnalytics } from '@/server/crm/analytics';
import {
  exportLeadsCsv,
  exportContactsCsv,
  exportCompaniesCsv,
  exportAnalyticsReportCsv,
} from '@/server/crm/export';
import type { CustomFieldType } from '@/server/crm/validation';
import type { LeadStatus } from '@/lib/lead-policy';

type Context = { params: Promise<{ action: string }> };

function failure(e: unknown) {
  if (e instanceof WorkspaceError) return reply(e.status, { message: e.message });
  if (e instanceof RequestSizeError) return reply(413, { message: 'Request too large.' });
  if (e instanceof SyntaxError) return reply(400, { message: 'Invalid request.' });
  console.error(JSON.stringify({ event: 'crm.request_failed', error: String(e) }));
  return reply(503, { message: 'CRM service temporarily unavailable.' });
}

export async function GET(request: Request, { params }: Context) {
  try {
    const session = await getService().auth.api.getSession({ headers: request.headers });
    if (!session) return reply(401, { message: 'Sign in to continue.' });

    const { action } = await params;
    const query = new URL(request.url).searchParams;
    const rawWs = query.get('workspaceId');
    if (!rawWs) return reply(400, { message: 'workspaceId is required.' });
    const workspaceId = id(rawWs);
    const userId = session.user.id;

    if (action === 'contacts') {
      const data = await listContacts(userId, workspaceId, {
        q: query.get('q') ?? undefined,
        companyId: query.get('companyId') ? id(query.get('companyId')) : undefined,
        page: query.get('page') ? Number(query.get('page')) : 1,
        limit: query.get('limit') ? Number(query.get('limit')) : 20,
      });
      return reply(200, data);
    }

    if (action === 'contact') {
      const contactId = id(query.get('id') ?? query.get('contactId'));
      const data = await getContact(userId, workspaceId, contactId);
      return reply(200, data);
    }

    if (action === 'companies') {
      const data = await listCompanies(userId, workspaceId, {
        q: query.get('q') ?? undefined,
        page: query.get('page') ? Number(query.get('page')) : 1,
        limit: query.get('limit') ? Number(query.get('limit')) : 20,
      });
      return reply(200, data);
    }

    if (action === 'company') {
      const companyId = id(query.get('id') ?? query.get('companyId'));
      const data = await getCompany(userId, workspaceId, companyId);
      return reply(200, data);
    }

    if (action === 'notes') {
      const data = await listNotes(userId, workspaceId, {
        leadId: query.get('leadId') ? id(query.get('leadId')) : undefined,
        contactId: query.get('contactId') ? id(query.get('contactId')) : undefined,
        companyId: query.get('companyId') ? id(query.get('companyId')) : undefined,
      });
      return reply(200, { notes: data });
    }

    if (action === 'tags') {
      const leadId = query.get('leadId');
      if (leadId) {
        const tags = await getLeadTags(userId, workspaceId, id(leadId));
        return reply(200, { tags });
      }
      const tags = await listTags(userId, workspaceId);
      return reply(200, { tags });
    }

    if (action === 'custom-fields') {
      const leadId = query.get('leadId');
      if (leadId) {
        const fields = await getLeadFieldValues(userId, workspaceId, id(leadId));
        return reply(200, { fields });
      }
      const definitions = await listFieldDefinitions(userId, workspaceId);
      return reply(200, { definitions });
    }

    if (action === 'saved-views') {
      const views = await listSavedViews(userId, workspaceId);
      return reply(200, { views });
    }

    if (action === 'timeline') {
      const data = await getUnifiedTimeline(userId, workspaceId, {
        leadId: query.get('leadId') ? id(query.get('leadId')) : undefined,
        contactId: query.get('contactId') ? id(query.get('contactId')) : undefined,
        page: query.get('page') ? Number(query.get('page')) : 1,
        limit: query.get('limit') ? Number(query.get('limit')) : 30,
      });
      return reply(200, data);
    }

    if (action === 'duplicates') {
      const clusters = await findDuplicates(userId, workspaceId);
      return reply(200, { clusters });
    }

    if (action === 'analytics') {
      const rangeDays = query.get('rangeDays') ? Number(query.get('rangeDays')) : undefined;
      const from = query.get('from') ?? undefined;
      const to = query.get('to') ?? undefined;
      const analytics = await getBusinessAnalytics(userId, workspaceId, {
        rangeDays,
        from,
        to,
      });
      return reply(200, { analytics });
    }

    if (action === 'export') {
      const type = query.get('type') ?? 'leads';
      let csv = '';
      const filename = `growora_${type}_export.csv`;

      if (type === 'leads') {
        csv = await exportLeadsCsv(userId, workspaceId, {
          status: query.get('status') ?? undefined,
          from: query.get('from') ?? undefined,
          to: query.get('to') ?? undefined,
        });
      } else if (type === 'contacts') {
        csv = await exportContactsCsv(userId, workspaceId);
      } else if (type === 'companies') {
        csv = await exportCompaniesCsv(userId, workspaceId);
      } else if (type === 'analytics') {
        const rangeDays = query.get('rangeDays') ? Number(query.get('rangeDays')) : undefined;
        csv = await exportAnalyticsReportCsv(userId, workspaceId, {
          rangeDays,
          from: query.get('from') ?? undefined,
          to: query.get('to') ?? undefined,
        });
      } else {
        return reply(400, { message: 'Invalid export type.' });
      }

      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    return reply(404, {});
  } catch (e) {
    return failure(e);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { auth, origin } = getService();
    const { action } = await params;

    const allowedActions = [
      'contact-create',
      'contact-update',
      'contact-delete',
      'company-create',
      'company-update',
      'company-delete',
      'note-create',
      'note-delete',
      'tag-create',
      'tag-delete',
      'tag-set-lead',
      'custom-field-create',
      'custom-field-delete',
      'custom-field-set-lead',
      'saved-view-create',
      'saved-view-delete',
      'bulk',
      'merge',
    ];

    if (!allowedActions.includes(action)) {
      return reply(404, {});
    }

    const requestOrigin = request.headers.get('origin');
    if (requestOrigin && requestOrigin !== origin) {
      return reply(403, { message: 'Request origin rejected.' });
    }

    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return reply(401, { message: 'Sign in to continue.' });

    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      return reply(415, {});
    }

    let input: Record<string, unknown>;
    try {
      input = await readFields(request, 16384);
    } catch (e) {
      return reply(e instanceof RequestSizeError ? 413 : 400, { message: 'Invalid request.' });
    }

    const { workspaceId: rawWs, ...fields } = input;
    const workspaceId = id(rawWs);
    const userId = session.user.id;

    if (!(await withinLimit('crm-' + action, userId, 100))) {
      return reply(429, { message: 'Too many requests. Try again shortly.' });
    }

    if (action === 'contact-create') {
      const contact = await createContact(userId, workspaceId, {
        name: String(fields.name ?? ''),
        email: String(fields.email ?? ''),
        phone: fields.phone !== undefined ? String(fields.phone) : undefined,
        jobTitle: fields.jobTitle !== undefined ? String(fields.jobTitle) : undefined,
        companyId: fields.companyId ? id(fields.companyId) : undefined,
        source: fields.source !== undefined ? String(fields.source) : undefined,
        notes: fields.notes !== undefined ? String(fields.notes) : undefined,
      });
      return reply(201, { contact });
    }

    if (action === 'contact-update') {
      const contactId = id(fields.id ?? fields.contactId);
      const contact = await updateContact(userId, workspaceId, contactId, {
        name: fields.name !== undefined ? String(fields.name) : undefined,
        email: fields.email !== undefined ? String(fields.email) : undefined,
        phone: fields.phone !== undefined ? String(fields.phone) : undefined,
        jobTitle: fields.jobTitle !== undefined ? String(fields.jobTitle) : undefined,
        companyId:
          fields.companyId !== undefined
            ? fields.companyId
              ? id(fields.companyId)
              : null
            : undefined,
        source: fields.source !== undefined ? String(fields.source) : undefined,
        notes: fields.notes !== undefined ? String(fields.notes) : undefined,
      });
      return reply(200, { contact });
    }

    if (action === 'contact-delete') {
      const contactId = id(fields.id ?? fields.contactId);
      const res = await deleteContact(userId, workspaceId, contactId);
      return reply(200, res);
    }

    if (action === 'company-create') {
      const comp = await createCompany(userId, workspaceId, {
        name: String(fields.name ?? ''),
        website: fields.website !== undefined ? String(fields.website) : undefined,
        industry: fields.industry !== undefined ? String(fields.industry) : undefined,
        size: fields.size !== undefined ? String(fields.size) : undefined,
        location: fields.location !== undefined ? String(fields.location) : undefined,
        description: fields.description !== undefined ? String(fields.description) : undefined,
      });
      return reply(201, { company: comp });
    }

    if (action === 'company-update') {
      const compId = id(fields.id ?? fields.companyId);
      const comp = await updateCompany(userId, workspaceId, compId, {
        name: fields.name !== undefined ? String(fields.name) : undefined,
        website: fields.website !== undefined ? String(fields.website) : undefined,
        industry: fields.industry !== undefined ? String(fields.industry) : undefined,
        size: fields.size !== undefined ? String(fields.size) : undefined,
        location: fields.location !== undefined ? String(fields.location) : undefined,
        description: fields.description !== undefined ? String(fields.description) : undefined,
      });
      return reply(200, { company: comp });
    }

    if (action === 'company-delete') {
      const compId = id(fields.id ?? fields.companyId);
      const res = await deleteCompany(userId, workspaceId, compId);
      return reply(200, res);
    }

    if (action === 'note-create') {
      const note = await createNote(userId, workspaceId, {
        leadId: fields.leadId ? id(fields.leadId) : undefined,
        contactId: fields.contactId ? id(fields.contactId) : undefined,
        companyId: fields.companyId ? id(fields.companyId) : undefined,
        content: String(fields.content ?? ''),
      });
      return reply(201, { note });
    }

    if (action === 'note-delete') {
      const noteId = id(fields.id ?? fields.noteId);
      const res = await deleteNote(userId, workspaceId, noteId);
      return reply(200, res);
    }

    if (action === 'tag-create') {
      const tag = await createTag(userId, workspaceId, {
        name: String(fields.name ?? ''),
        color: fields.color !== undefined ? String(fields.color) : undefined,
      });
      return reply(201, { tag });
    }

    if (action === 'tag-delete') {
      const tagId = id(fields.id ?? fields.tagId);
      const res = await deleteTag(userId, workspaceId, tagId);
      return reply(200, res);
    }

    if (action === 'tag-set-lead') {
      const leadId = id(fields.leadId);
      const tagIds = Array.isArray(fields.tagIds) ? (fields.tagIds as string[]) : [];
      const res = await setLeadTags(userId, workspaceId, leadId, tagIds);
      return reply(200, res);
    }

    if (action === 'custom-field-create') {
      const def = await createFieldDefinition(userId, workspaceId, {
        name: String(fields.name ?? ''),
        key: String(fields.key ?? ''),
        fieldType: fields.fieldType as CustomFieldType,
        options: Array.isArray(fields.options) ? (fields.options as string[]) : undefined,
        required: Boolean(fields.required),
      });
      return reply(201, { definition: def });
    }

    if (action === 'custom-field-delete') {
      const defId = id(fields.id ?? fields.definitionId);
      const res = await deleteFieldDefinition(userId, workspaceId, defId);
      return reply(200, res);
    }

    if (action === 'custom-field-set-lead') {
      const leadId = id(fields.leadId);
      const values = (fields.values as Record<string, unknown>) ?? {};
      const res = await setLeadFieldValues(userId, workspaceId, leadId, values);
      return reply(200, res);
    }

    if (action === 'saved-view-create') {
      const view = await createSavedView(userId, workspaceId, {
        name: String(fields.name ?? ''),
        filters: (fields.filters as Record<string, unknown>) ?? {},
        isShared: Boolean(fields.isShared),
      });
      return reply(201, { view });
    }

    if (action === 'saved-view-delete') {
      const viewId = id(fields.id ?? fields.viewId);
      const res = await deleteSavedView(userId, workspaceId, viewId);
      return reply(200, res);
    }

    if (action === 'bulk') {
      const op = String(fields.operation ?? '');
      const leadIds = Array.isArray(fields.leadIds) ? (fields.leadIds as string[]) : [];

      if (op === 'ASSIGN') {
        const assignToUserId = fields.assignToUserId ? String(fields.assignToUserId) : null;
        const res = await bulkAssignLeads(userId, workspaceId, { leadIds, assignToUserId });
        return reply(200, res);
      }
      if (op === 'STATUS') {
        const res = await bulkUpdateStatus(userId, workspaceId, {
          leadIds,
          status: fields.status as LeadStatus,
        });
        return reply(200, res);
      }
      if (op === 'ADD_TAGS') {
        const tagIds = Array.isArray(fields.tagIds) ? (fields.tagIds as string[]) : [];
        const res = await bulkAddTags(userId, workspaceId, { leadIds, tagIds });
        return reply(200, res);
      }
      if (op === 'REMOVE_TAGS') {
        const tagIds = Array.isArray(fields.tagIds) ? (fields.tagIds as string[]) : [];
        const res = await bulkRemoveTags(userId, workspaceId, { leadIds, tagIds });
        return reply(200, res);
      }
      return reply(400, { message: 'Invalid bulk operation.' });
    }

    if (action === 'merge') {
      const primaryLeadId = id(fields.primaryLeadId);
      const secondaryLeadId = id(fields.secondaryLeadId);
      const res = await mergeLeads(
        userId,
        workspaceId,
        primaryLeadId,
        secondaryLeadId,
        fields.fieldOverrides as { customerName?: string; customerEmail?: string; customerPhone?: string } | undefined,
      );
      return reply(200, res);
    }

    return reply(404, {});
  } catch (e) {
    return failure(e);
  }
}
