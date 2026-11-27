'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import l from './leads.module.css';
import s from '@/components/dashboard/dashboard.module.css';
import { BulkLeadsToolbar } from '@/components/crm/bulk';

interface LeadRow {
  id: string;
  customerName: string;
  subject: string;
  status: string;
  assignedName: string | null;
  assignmentOrigin: string;
  routingState: string;
  createdAt: Date | string;
  priority: string | null;
  priorityScore: number | null;
  aiStatus: string | null;
}

interface SavedView {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  isShared: boolean;
}

export function LeadInteractiveTable({
  workspaceId,
  rows,
  assignees,
  tags,
  savedViews,
  canManage,
}: {
  workspaceId: string;
  rows: LeadRow[];
  assignees: Array<{ id: string; name: string | null }>;
  tags: Array<{ id: string; name: string }>;
  savedViews: SavedView[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewName, setViewName] = useState('');
  const [savingView, setSavingView] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const allSelected = rows.length > 0 && selectedIds.length === rows.length;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.id));
    }
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSaveCurrentView(e: React.FormEvent) {
    e.preventDefault();
    if (!viewName.trim() || savingView) return;
    setSavingView(true);

    try {
      const currentParams = new URLSearchParams(window.location.search);
      const filters: Record<string, string> = {};
      currentParams.forEach((val, key) => {
        filters[key] = val;
      });

      const res = await fetch('/api/crm/saved-view-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: viewName.trim(),
          filters,
          isShared: false,
        }),
      });

      if (!res.ok) throw new Error();
      setShowSaveModal(false);
      setViewName('');
      router.refresh();
    } catch {
      alert('Failed to save view.');
    } finally {
      setSavingView(false);
    }
  }

  function handleSelectSavedView(viewId: string) {
    if (!viewId) {
      router.push('/dashboard/leads');
      return;
    }
    const view = savedViews.find((v) => v.id === viewId);
    if (!view || !view.filters) return;

    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(view.filters)) {
      if (typeof v === 'string') params.set(k, v);
    }
    router.push(`/dashboard/leads?${params.toString()}`);
  }

  return (
    <>
      {/* Saved Views Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#193d30' }}>
            Saved Views:
          </label>
          <select
            onChange={(e) => handleSelectSavedView(e.target.value)}
            style={{
              padding: '0.35rem 0.65rem',
              borderRadius: '6px',
              border: '1px solid #d3ded1',
              fontSize: '0.85rem',
              background: '#ffffff',
            }}
            defaultValue=""
          >
            <option value="">Default View</option>
            {savedViews.map((sv) => (
              <option key={sv.id} value={sv.id}>
                {sv.name} {sv.isShared ? '(Shared)' : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className={s.secondary}
          style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
          onClick={() => setShowSaveModal(true)}
        >
          Save Current Filter As View
        </button>
      </div>

      {/* Bulk Toolbar */}
      <BulkLeadsToolbar
        workspaceId={workspaceId}
        selectedLeadIds={selectedIds}
        assignees={assignees}
        tags={tags}
        onClearSelection={() => setSelectedIds([])}
        onComplete={() => {
          setSelectedIds([]);
          router.refresh();
        }}
      />

      <div className={l.tableWrap}>
        <table className={l.table}>
          <thead>
            <tr>
              <th scope="col" style={{ width: '40px', textAlign: 'center' }}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all leads on page"
                />
              </th>
              {['Customer', 'Subject', 'Status', 'Assigned to', 'Received', 'AI priority'].map(
                (c) => (
                  <th scope="col" key={c}>
                    {c}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isChecked = selectedIds.includes(row.id);
              return (
                <tr
                  key={row.id}
                  style={{
                    backgroundColor: isChecked ? '#f4f8f2' : undefined,
                  }}
                >
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleRow(row.id)}
                      aria-label={`Select lead ${row.customerName}`}
                    />
                  </td>
                  <td>
                    <Link href={'/dashboard/leads/' + row.id}>{row.customerName}</Link>
                  </td>
                  <td>{row.subject}</td>
                  <td>
                    <span className={l.badge}>{row.status}</span>
                  </td>
                  <td>
                    {row.assignedName ?? 'Unassigned'}
                    <small>
                      {row.assignmentOrigin} · {row.routingState}
                    </small>
                  </td>
                  <td>
                    {new Date(row.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                  </td>
                  <td>
                    {row.priority
                      ? `${row.priority} · ${row.priorityScore}/100`
                      : (row.aiStatus ?? 'Not analyzed')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showSaveModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              padding: '1.5rem',
              borderRadius: '12px',
              maxWidth: '400px',
              width: '100%',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            }}
          >
            <h2>Save Filtered View</h2>
            <p className={s.intro}>Save current search, status, and sort filters for fast access.</p>
            <form onSubmit={handleSaveCurrentView} style={{ marginTop: '1rem' }}>
              <input
                type="text"
                placeholder="View Name (e.g. High Priority Inbound)"
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                required
                maxLength={40}
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  border: '1px solid #d3ded1',
                  borderRadius: '6px',
                  marginBottom: '1rem',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button
                  type="button"
                  className={s.secondary}
                  onClick={() => setShowSaveModal(false)}
                  disabled={savingView}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={s.primary}
                  disabled={savingView || !viewName.trim()}
                >
                  {savingView ? 'Saving…' : 'Save View'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
