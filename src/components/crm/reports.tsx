'use client';

import { useState } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

export function ReportsManager({ workspaceId }: { workspaceId: string }) {
  const [leadStatus, setLeadStatus] = useState('');
  const [analyticsDays, setAnalyticsDays] = useState('30');
  const [downloading, setDownloading] = useState<string | null>(null);

  function triggerDownload(url: string, key: string) {
    setDownloading(key);
    window.location.href = url;
    setTimeout(() => setDownloading(null), 1500);
  }

  return (
    <>
      <div className={c.headerBar}>
        <div>
          <h1>Reports & CSV Exports</h1>
          <p className={s.intro}>
            Download sanitized data exports for external reporting, compliance, and spreadsheets.
          </p>
        </div>
      </div>

      <div
        style={{
          background: '#fcfdf8',
          border: '1px solid #b7c9b8',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          fontSize: '0.88rem',
          color: '#193d30',
        }}
      >
        <strong>🛡️ Security Hardening (CSV Formula Injection Protection):</strong>
        <p style={{ margin: '0.4rem 0 0 0', lineHeight: 1.4 }}>
          All exports automatically sanitize text fields starting with spreadsheet calculation triggers
          (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>) by prepending a safe apostrophe
          prefix, preventing remote code execution or formula injection exploits in Microsoft Excel and Google Sheets.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {/* Leads Export */}
        <section className={s.panel}>
          <h2>Enquiries & Leads Export</h2>
          <p className={s.intro}>
            Full lead history including customer contact info, status, assigned member, and AI priority score.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '1rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Filter by Status:
              <select
                value={leadStatus}
                onChange={(e) => setLeadStatus(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: '0.25rem',
                  padding: '0.45rem',
                  border: '1px solid #d3ded1',
                  borderRadius: '6px',
                }}
              >
                <option value="">All Statuses (Active Pipeline)</option>
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </label>

            <button
              type="button"
              className={s.primary}
              disabled={downloading === 'leads'}
              onClick={() => {
                const params = new URLSearchParams({ workspaceId, type: 'leads' });
                if (leadStatus) params.set('status', leadStatus);
                triggerDownload(`/api/crm/export?${params}`, 'leads');
              }}
            >
              {downloading === 'leads' ? 'Preparing CSV…' : 'Download Leads CSV'}
            </button>
          </div>
        </section>

        {/* Contacts Export */}
        <section className={s.panel}>
          <h2>Contacts Directory Export</h2>
          <p className={s.intro}>
            Complete directory of customer profiles, email addresses, phone numbers, and associated companies.
          </p>
          <div style={{ marginTop: '2.5rem' }}>
            <button
              type="button"
              className={s.primary}
              disabled={downloading === 'contacts'}
              onClick={() =>
                triggerDownload(
                  `/api/crm/export?workspaceId=${workspaceId}&type=contacts`,
                  'contacts',
                )
              }
            >
              {downloading === 'contacts' ? 'Preparing CSV…' : 'Download Contacts CSV'}
            </button>
          </div>
        </section>

        {/* Companies Export */}
        <section className={s.panel}>
          <h2>Companies Export</h2>
          <p className={s.intro}>
            Organization records, websites, domains, industries, and locations registered in this workspace.
          </p>
          <div style={{ marginTop: '2.5rem' }}>
            <button
              type="button"
              className={s.primary}
              disabled={downloading === 'companies'}
              onClick={() =>
                triggerDownload(
                  `/api/crm/export?workspaceId=${workspaceId}&type=companies`,
                  'companies',
                )
              }
            >
              {downloading === 'companies' ? 'Preparing CSV…' : 'Download Companies CSV'}
            </button>
          </div>
        </section>

        {/* Analytics Summary Export */}
        <section className={s.panel}>
          <h2>Business Analytics Summary</h2>
          <p className={s.intro}>
            Executive metrics summary, follow-up SLA rates, and team workload breakdown over selected period.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '1rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>
              Reporting Time Window:
              <select
                value={analyticsDays}
                onChange={(e) => setAnalyticsDays(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: '0.25rem',
                  padding: '0.45rem',
                  border: '1px solid #d3ded1',
                  borderRadius: '6px',
                }}
              >
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
                <option value="90">Last 90 Days</option>
                <option value="365">Last 365 Days</option>
              </select>
            </label>

            <button
              type="button"
              className={s.primary}
              disabled={downloading === 'analytics'}
              onClick={() =>
                triggerDownload(
                  `/api/crm/export?workspaceId=${workspaceId}&type=analytics&rangeDays=${analyticsDays}`,
                  'analytics',
                )
              }
            >
              {downloading === 'analytics' ? 'Preparing CSV…' : 'Download Analytics Report CSV'}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
