import { and, eq, gte, lte, isNull, desc } from 'drizzle-orm';
import { scoped } from '../workspace/access.ts';
import { lead, leadForm } from '../leads/schema.ts';
import { contact, company } from './schema.ts';
import { intelligence } from '../intelligence/schema.ts';
import { user } from '../auth/schema.ts';
import { sanitizeCsvCell } from './validation.ts';
import { getBusinessAnalytics } from './analytics.ts';
import type { LeadStatus } from '../../lib/lead-policy.ts';

export async function exportLeadsCsv(
  userId: string,
  workspaceId: string,
  options?: { status?: string; from?: string; to?: string },
): Promise<string> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const conditions = [
      eq(lead.workspaceId, workspaceId),
      isNull(lead.mergedIntoLeadId),
    ];

    if (options?.status) {
      conditions.push(eq(lead.status, options.status as LeadStatus));
    }
    if (options?.from) {
      conditions.push(gte(lead.createdAt, new Date(options.from)));
    }
    if (options?.to) {
      conditions.push(lte(lead.createdAt, new Date(options.to)));
    }

    const rows = await tx
      .select({
        id: lead.id,
        customerName: lead.customerName,
        customerEmail: lead.customerEmail,
        customerPhone: lead.customerPhone,
        subject: lead.subject,
        message: lead.message,
        status: lead.status,
        assignedName: user.name,
        formName: leadForm.name,
        aiPriority: intelligence.priority,
        aiScore: intelligence.score,
        createdAt: lead.createdAt,
      })
      .from(lead)
      .leftJoin(user, eq(user.id, lead.assignedToUserId))
      .leftJoin(leadForm, eq(leadForm.id, lead.sourceFormId))
      .leftJoin(intelligence, eq(intelligence.leadId, lead.id))
      .where(and(...conditions))
      .orderBy(desc(lead.createdAt))
      .limit(10000);

    const headers = [
      'Lead ID',
      'Customer Name',
      'Email',
      'Phone',
      'Subject',
      'Status',
      'Assigned Member',
      'Source Form',
      'AI Priority',
      'AI Score',
      'Created Date (UTC)',
    ];

    const lines: string[] = [headers.map(sanitizeCsvCell).join(',')];

    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.customerName,
          r.customerEmail,
          r.customerPhone,
          r.subject,
          r.status,
          r.assignedName ?? 'Unassigned',
          r.formName ?? 'Website Inbound',
          r.aiPriority ?? 'Unscored',
          r.aiScore ?? '',
          r.createdAt.toISOString(),
        ]
          .map(sanitizeCsvCell)
          .join(','),
      );
    }

    return lines.join('\r\n');
  });
}

export async function exportContactsCsv(userId: string, workspaceId: string): Promise<string> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const rows = await tx
      .select({
        id: contact.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        jobTitle: contact.jobTitle,
        companyName: company.name,
        source: contact.source,
        createdAt: contact.createdAt,
      })
      .from(contact)
      .leftJoin(company, eq(company.id, contact.companyId))
      .where(eq(contact.workspaceId, workspaceId))
      .orderBy(desc(contact.createdAt))
      .limit(10000);

    const headers = [
      'Contact ID',
      'Name',
      'Email',
      'Phone',
      'Job Title',
      'Company',
      'Source',
      'Created Date (UTC)',
    ];

    const lines: string[] = [headers.map(sanitizeCsvCell).join(',')];

    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.name,
          r.email,
          r.phone,
          r.jobTitle ?? '',
          r.companyName ?? '',
          r.source ?? '',
          r.createdAt.toISOString(),
        ]
          .map(sanitizeCsvCell)
          .join(','),
      );
    }

    return lines.join('\r\n');
  });
}

export async function exportCompaniesCsv(userId: string, workspaceId: string): Promise<string> {
  return scoped(userId, workspaceId, false, async (tx) => {
    const rows = await tx
      .select({
        id: company.id,
        name: company.name,
        domain: company.domain,
        website: company.website,
        industry: company.industry,
        size: company.size,
        location: company.location,
        createdAt: company.createdAt,
      })
      .from(company)
      .where(eq(company.workspaceId, workspaceId))
      .orderBy(desc(company.createdAt))
      .limit(10000);

    const headers = [
      'Company ID',
      'Company Name',
      'Domain',
      'Website',
      'Industry',
      'Size',
      'Location',
      'Created Date (UTC)',
    ];

    const lines: string[] = [headers.map(sanitizeCsvCell).join(',')];

    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.name,
          r.domain ?? '',
          r.website ?? '',
          r.industry ?? '',
          r.size ?? '',
          r.location ?? '',
          r.createdAt.toISOString(),
        ]
          .map(sanitizeCsvCell)
          .join(','),
      );
    }

    return lines.join('\r\n');
  });
}

export async function exportAnalyticsReportCsv(
  userId: string,
  workspaceId: string,
  options?: { rangeDays?: number; from?: string; to?: string },
): Promise<string> {
  const data = await getBusinessAnalytics(userId, workspaceId, options);

  const lines: string[] = [
    ['Growora CRM Business Analytics Report'].map(sanitizeCsvCell).join(','),
    [
      `Period: ${data.period.from.slice(0, 10)} to ${data.period.to.slice(0, 10)} (${data.period.days} days)`,
    ]
      .map(sanitizeCsvCell)
      .join(','),
    '',
    ['Metric', 'Value'].map(sanitizeCsvCell).join(','),
    ['Total Leads Created', data.summary.totalLeads].map(sanitizeCsvCell).join(','),
    ['Active In-Pipeline Leads', data.summary.activeLeads].map(sanitizeCsvCell).join(','),
    ['Converted Leads (Qualified/Closed)', data.summary.convertedLeads]
      .map(sanitizeCsvCell)
      .join(','),
    ['Conversion Rate (%)', `${data.summary.conversionRate}%`].map(sanitizeCsvCell).join(','),
    ['Follow-ups Scheduled', data.followUps.totalScheduled].map(sanitizeCsvCell).join(','),
    ['Follow-ups Completed', data.followUps.completed].map(sanitizeCsvCell).join(','),
    ['Follow-ups Overdue', data.followUps.overdue].map(sanitizeCsvCell).join(','),
    ['Follow-up Completion Rate (%)', `${data.followUps.completionRate}%`]
      .map(sanitizeCsvCell)
      .join(','),
    ['Avg Follow-up Completion Hours', data.followUps.avgCompletionHours]
      .map(sanitizeCsvCell)
      .join(','),
    '',
    ['Team Workload Summary'].map(sanitizeCsvCell).join(','),
    ['Member Name', 'Assigned Leads', 'Completed Follow-ups', 'Pending Follow-ups']
      .map(sanitizeCsvCell)
      .join(','),
  ];

  for (const m of data.teamWorkload) {
    lines.push(
      [m.userName, m.assignedLeads, m.completedFollowUps, m.pendingFollowUps]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}
