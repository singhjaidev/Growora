'use client';

import { useState } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface AnalyticsData {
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

export function AnalyticsDashboard({
  workspaceId,
  initialData,
}: {
  workspaceId: string;
  initialData: AnalyticsData;
}) {
  const [data, setData] = useState<AnalyticsData>(initialData);
  const [rangeDays, setRangeDays] = useState<number>(initialData.period.days);
  const [loading, setLoading] = useState(false);

  async function handleRangeChange(days: number) {
    setRangeDays(days);
    setLoading(true);
    try {
      const res = await fetch(`/api/crm/analytics?workspaceId=${workspaceId}&rangeDays=${days}`);
      if (!res.ok) throw new Error();
      const resData = await res.json();
      setData(resData.analytics);
    } catch {
      alert('Could not update analytics metrics.');
    } finally {
      setLoading(false);
    }
  }

  const { summary, statusBreakdown, followUps, teamWorkload, sourceBreakdown, priorityBreakdown } =
    data;

  return (
    <>
      <div className={c.headerBar}>
        <div>
          <h1>Business Analytics</h1>
          <p className={s.intro}>
            Real-time pipeline metrics, team capacity, and follow-up SLA performance.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={rangeDays === d ? s.primary : s.secondary}
              onClick={() => handleRangeChange(d)}
              disabled={loading}
              style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
            >
              Last {d} Days
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className={c.kpiGrid}>
        <div className={c.kpiCard}>
          <span className={c.kpiLabel}>Total Leads Captured</span>
          <span className={c.kpiValue}>{summary.totalLeads}</span>
          <span className={c.kpiSub}>In selected {data.period.days}-day period</span>
        </div>

        <div className={c.kpiCard}>
          <span className={c.kpiLabel}>Active Pipeline</span>
          <span className={c.kpiValue}>{summary.activeLeads}</span>
          <span className={c.kpiSub}>New & Contacted enquiries</span>
        </div>

        <div className={c.kpiCard}>
          <span className={c.kpiLabel}>Converted / Closed</span>
          <span className={c.kpiValue}>{summary.convertedLeads}</span>
          <span className={c.kpiSub}>Qualified or Closed</span>
        </div>

        <div className={c.kpiCard}>
          <span className={c.kpiLabel}>Conversion Rate</span>
          <span className={c.kpiValue}>{summary.conversionRate}%</span>
          <span className={c.kpiSub}>Qualified out of total leads</span>
        </div>
      </div>

      {/* Pipeline Funnel Breakdown */}
      <section className={s.panel}>
        <h2>Lead Funnel Distribution</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
            marginTop: '1rem',
          }}
        >
          {['NEW', 'CONTACTED', 'QUALIFIED', 'CLOSED'].map((st) => {
            const countVal = statusBreakdown[st] ?? 0;
            const pct = summary.totalLeads > 0 ? Math.round((countVal / summary.totalLeads) * 100) : 0;
            return (
              <div
                key={st}
                style={{
                  padding: '1rem',
                  border: '1px solid #d3ded1',
                  borderRadius: '10px',
                  background: '#fbfdf9',
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#718096' }}>{st}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#193d30', margin: '4px 0' }}>
                  {countVal}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#4a5568' }}>{pct}% of period total</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Follow-up SLA Metrics */}
      <section className={s.panel}>
        <h2>Follow-up SLA & Resolution Performance</h2>
        <div className={c.kpiGrid} style={{ marginTop: '1rem' }}>
          <div className={c.kpiCard}>
            <span className={c.kpiLabel}>Follow-ups Scheduled</span>
            <span className={c.kpiValue}>{followUps.totalScheduled}</span>
            <span className={c.kpiSub}>Assigned tasks</span>
          </div>

          <div className={c.kpiCard}>
            <span className={c.kpiLabel}>Completed Tasks</span>
            <span className={c.kpiValue}>{followUps.completed}</span>
            <span className={c.kpiSub}>{followUps.completionRate}% completion rate</span>
          </div>

          <div className={c.kpiCard}>
            <span className={c.kpiLabel}>Overdue Tasks</span>
            <span className={c.kpiValue} style={{ color: followUps.overdue > 0 ? '#b54728' : '#193d30' }}>
              {followUps.overdue}
            </span>
            <span className={c.kpiSub}>Exceeded SLA deadline</span>
          </div>

          <div className={c.kpiCard}>
            <span className={c.kpiLabel}>Avg Resolution Time</span>
            <span className={c.kpiValue}>{followUps.avgCompletionHours}h</span>
            <span className={c.kpiSub}>From creation to completion</span>
          </div>
        </div>
      </section>

      {/* Team Workload & Distribution */}
      <section className={s.panel}>
        <h2>Team Workload Distribution</h2>
        {teamWorkload.length === 0 ? (
          <p style={{ color: '#718096' }}>No team members assigned.</p>
        ) : (
          <div className={c.tableWrap} style={{ marginTop: '1rem' }}>
            <table className={c.table}>
              <thead>
                <tr>
                  <th>Team Member</th>
                  <th>Leads Assigned</th>
                  <th>Completed Follow-ups</th>
                  <th>Pending Follow-ups</th>
                </tr>
              </thead>
              <tbody>
                {teamWorkload.map((m) => (
                  <tr key={m.userId}>
                    <td style={{ fontWeight: 600 }}>{m.userName}</td>
                    <td>{m.assignedLeads}</td>
                    <td>{m.completedFollowUps}</td>
                    <td>{m.pendingFollowUps}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Source & AI Priority Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        <section className={s.panel}>
          <h2>Enquiry Source Breakdown</h2>
          <div className={c.tableWrap} style={{ marginTop: '0.75rem' }}>
            <table className={c.table}>
              <thead>
                <tr>
                  <th>Intake Channel</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                {sourceBreakdown.map((sRow, idx) => (
                  <tr key={idx}>
                    <td>{sRow.formName}</td>
                    <td style={{ fontWeight: 600 }}>{sRow.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={s.panel}>
          <h2>AI Intelligence Priority</h2>
          <div className={c.tableWrap} style={{ marginTop: '0.75rem' }}>
            <table className={c.table}>
              <thead>
                <tr>
                  <th>Priority Level</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(priorityBreakdown).map(([lvl, cnt]) => (
                  <tr key={lvl}>
                    <td>{lvl}</td>
                    <td style={{ fontWeight: 600 }}>{cnt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
