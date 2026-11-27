import { and, eq, gte, lte, isNull, sql, count, desc } from 'drizzle-orm';
import { scoped } from '../workspace/access.ts';
import { lead, leadForm } from '../leads/schema.ts';
import { followUpTask } from '../notifications/schema.ts';
import { intelligence } from '../intelligence/schema.ts';
import { membership } from '../workspace/schema.ts';
import { user } from '../auth/schema.ts';
import { parseDateRange } from './validation.ts';

export interface BusinessAnalytics {
  period: { from: string; to: string; days: number };
  summary: {
    totalLeads: number;
    activeLeads: number;
    convertedLeads: number;
    conversionRate: number;
  };
  statusBreakdown: Record<string, number>;
  dailyVolume: Array<{ date: string; count: number }>;
  followUps: {
    totalScheduled: number;
    completed: number;
    overdue: number;
    completionRate: number;
    avgCompletionHours: number;
  };
  teamWorkload: Array<{
    userId: string;
    userName: string;
    assignedLeads: number;
    completedFollowUps: number;
    pendingFollowUps: number;
  }>;
  sourceBreakdown: Array<{ formName: string; count: number }>;
  priorityBreakdown: Record<string, number>;
}

export async function getBusinessAnalytics(
  userId: string,
  workspaceId: string,
  options?: { rangeDays?: number; from?: string; to?: string },
): Promise<BusinessAnalytics> {
  const { from, to } = parseDateRange(options);

  return scoped(userId, workspaceId, false, async (tx) => {
    // 1. Leads created within date range
    const periodWhere = and(
      eq(lead.workspaceId, workspaceId),
      gte(lead.createdAt, from),
      lte(lead.createdAt, to),
      isNull(lead.mergedIntoLeadId),
    );

    const [totalLeadRow] = await tx
      .select({ count: count() })
      .from(lead)
      .where(periodWhere);
    const totalLeads = Number(totalLeadRow?.count ?? 0);

    // Status breakdown for period
    const statusRows = await tx
      .select({
        status: lead.status,
        count: count(),
      })
      .from(lead)
      .where(periodWhere)
      .groupBy(lead.status);

    const statusBreakdown: Record<string, number> = {
      NEW: 0,
      CONTACTED: 0,
      QUALIFIED: 0,
      CLOSED: 0,
    };
    for (const r of statusRows) {
      if (r.status) statusBreakdown[r.status] = Number(r.count);
    }

    const convertedLeads = (statusBreakdown.QUALIFIED ?? 0) + (statusBreakdown.CLOSED ?? 0);
    const activeLeads = (statusBreakdown.NEW ?? 0) + (statusBreakdown.CONTACTED ?? 0);
    const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    // Daily volume
    const dailyVolumeRaw = await tx
      .select({
        date: sql<string>`to_char(${lead.createdAt}, 'YYYY-MM-DD')`,
        count: count(),
      })
      .from(lead)
      .where(periodWhere)
      .groupBy(sql`to_char(${lead.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${lead.createdAt}, 'YYYY-MM-DD')`);

    const dailyVolume = dailyVolumeRaw.map((r) => ({
      date: r.date,
      count: Number(r.count),
    }));

    // 2. Follow-up SLA Metrics
    const taskWhere = and(
      eq(followUpTask.workspaceId, workspaceId),
      gte(followUpTask.createdAt, from),
      lte(followUpTask.createdAt, to),
    );

    const [totalTasksRow] = await tx
      .select({ count: count() })
      .from(followUpTask)
      .where(taskWhere);
    const totalScheduled = Number(totalTasksRow?.count ?? 0);

    const [completedTasksRow] = await tx
      .select({ count: count() })
      .from(followUpTask)
      .where(and(taskWhere, eq(followUpTask.status, 'COMPLETED')));
    const completedTasks = Number(completedTasksRow?.count ?? 0);

    const now = new Date();
    const [overdueTasksRow] = await tx
      .select({ count: count() })
      .from(followUpTask)
      .where(
        and(
          taskWhere,
          sql`(${followUpTask.status} = 'PENDING' AND ${followUpTask.dueAt} < ${now}) OR (${followUpTask.status} = 'COMPLETED' AND ${followUpTask.completedAt} > ${followUpTask.dueAt})`,
        ),
      );
    const overdueTasks = Number(overdueTasksRow?.count ?? 0);

    // Avg completion hours
    const [avgDurationRow] = await tx
      .select({
        avgHours: sql<number>`COALESCE(AVG(EXTRACT(EPOCH FROM (${followUpTask.completedAt} - ${followUpTask.createdAt})) / 3600), 0)`,
      })
      .from(followUpTask)
      .where(and(taskWhere, eq(followUpTask.status, 'COMPLETED')));
    const avgCompletionHours = Math.round(Number(avgDurationRow?.avgHours ?? 0) * 10) / 10;

    const completionRate = totalScheduled > 0 ? Math.round((completedTasks / totalScheduled) * 100) : 0;

    // 3. Team Workload
    const members = await tx
      .select({
        userId: user.id,
        userName: user.name,
      })
      .from(membership)
      .innerJoin(user, eq(user.id, membership.userId))
      .where(eq(membership.workspaceId, workspaceId));

    const teamWorkload = await Promise.all(
      members.map(async (m) => {
        const [leadCountRow] = await tx
          .select({ count: count() })
          .from(lead)
          .where(
            and(
              periodWhere,
              eq(lead.assignedToUserId, m.userId),
            ),
          );

        const [completedTasksCountRow] = await tx
          .select({ count: count() })
          .from(followUpTask)
          .where(
            and(
              taskWhere,
              eq(followUpTask.assignedToUserId, m.userId),
              eq(followUpTask.status, 'COMPLETED'),
            ),
          );

        const [pendingTasksCountRow] = await tx
          .select({ count: count() })
          .from(followUpTask)
          .where(
            and(
              taskWhere,
              eq(followUpTask.assignedToUserId, m.userId),
              eq(followUpTask.status, 'PENDING'),
            ),
          );

        return {
          userId: m.userId,
          userName: m.userName ?? 'Unknown Member',
          assignedLeads: Number(leadCountRow?.count ?? 0),
          completedFollowUps: Number(completedTasksCountRow?.count ?? 0),
          pendingFollowUps: Number(pendingTasksCountRow?.count ?? 0),
        };
      }),
    );

    // 4. Source Form Breakdown
    const sourceRows = await tx
      .select({
        formName: leadForm.name,
        count: count(),
      })
      .from(lead)
      .leftJoin(leadForm, eq(leadForm.id, lead.sourceFormId))
      .where(periodWhere)
      .groupBy(leadForm.name)
      .orderBy(desc(count()));

    const sourceBreakdown = sourceRows.map((r) => ({
      formName: r.formName ?? 'Direct Inbound',
      count: Number(r.count),
    }));

    // 5. AI Priority Breakdown
    const priorityRows = await tx
      .select({
        priority: intelligence.priority,
        count: count(),
      })
      .from(lead)
      .leftJoin(intelligence, eq(intelligence.leadId, lead.id))
      .where(periodWhere)
      .groupBy(intelligence.priority);

    const priorityBreakdown: Record<string, number> = {
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
      UNSCORED: 0,
    };
    for (const r of priorityRows) {
      if (r.priority) {
        priorityBreakdown[r.priority] = Number(r.count);
      } else {
        priorityBreakdown.UNSCORED = (priorityBreakdown.UNSCORED ?? 0) + Number(r.count);
      }
    }

    const days = Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));

    return {
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
        days,
      },
      summary: {
        totalLeads,
        activeLeads,
        convertedLeads,
        conversionRate,
      },
      statusBreakdown,
      dailyVolume,
      followUps: {
        totalScheduled,
        completed: completedTasks,
        overdue: overdueTasks,
        completionRate,
        avgCompletionHours,
      },
      teamWorkload,
      sourceBreakdown,
      priorityBreakdown,
    };
  });
}
