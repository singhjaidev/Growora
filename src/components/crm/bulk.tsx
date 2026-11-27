'use client';

import { useState } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import { leadStatuses, type LeadStatus } from '@/lib/lead-policy';

export function BulkLeadsToolbar({
  workspaceId,
  selectedLeadIds,
  assignees,
  tags,
  onClearSelection,
  onComplete,
}: {
  workspaceId: string;
  selectedLeadIds: string[];
  assignees: Array<{ id: string; name: string | null }>;
  tags: Array<{ id: string; name: string }>;
  onClearSelection: () => void;
  onComplete: () => void;
}) {
  const [actionType, setActionType] = useState<string>('');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedTagId, setSelectedTagId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  if (selectedLeadIds.length === 0) return null;

  async function handleExecute() {
    if (!actionType || busy) return;
    setBusy(true);

    try {
      const body: Record<string, unknown> = {
        workspaceId,
        leadIds: selectedLeadIds,
      };

      if (actionType === 'ASSIGN') {
        body.operation = 'ASSIGN';
        body.assignToUserId = selectedAssignee || null;
      } else if (actionType === 'STATUS') {
        body.operation = 'STATUS';
        body.status = selectedStatus;
      } else if (actionType === 'ADD_TAG') {
        body.operation = 'ADD_TAGS';
        body.tagIds = [selectedTagId];
      }

      const res = await fetch('/api/crm/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.message ?? 'Bulk action failed');
      }

      onClearSelection();
      onComplete();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to execute bulk operation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        padding: '0.75rem 1.25rem',
        background: '#193d30',
        color: '#ffffff',
        borderRadius: '10px',
        marginBottom: '1rem',
        boxShadow: '0 4px 14px rgba(25, 61, 48, 0.2)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <strong>
          {selectedLeadIds.length} {selectedLeadIds.length === 1 ? 'lead' : 'leads'} selected
        </strong>
        <button
          type="button"
          onClick={onClearSelection}
          style={{
            background: 'none',
            border: 'none',
            color: '#b7c9b8',
            cursor: 'pointer',
            fontSize: '0.8rem',
            textDecoration: 'underline',
          }}
        >
          Deselect all
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <select
          value={actionType}
          onChange={(e) => setActionType(e.target.value)}
          style={{
            padding: '0.4rem 0.65rem',
            borderRadius: '6px',
            border: 'none',
            fontSize: '0.85rem',
            color: '#193d30',
          }}
        >
          <option value="">Choose bulk action…</option>
          <option value="ASSIGN">Reassign Leads</option>
          <option value="STATUS">Update Status</option>
          {tags.length > 0 && <option value="ADD_TAG">Add Tag</option>}
        </select>

        {actionType === 'ASSIGN' && (
          <select
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            style={{
              padding: '0.4rem 0.65rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.85rem',
              color: '#193d30',
            }}
          >
            <option value="">Unassign</option>
            {assignees.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name ?? 'Team Member'}
              </option>
            ))}
          </select>
        )}

        {actionType === 'STATUS' && (
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            style={{
              padding: '0.4rem 0.65rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.85rem',
              color: '#193d30',
            }}
          >
            <option value="">Select status…</option>
            {leadStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        {actionType === 'ADD_TAG' && (
          <select
            value={selectedTagId}
            onChange={(e) => setSelectedTagId(e.target.value)}
            style={{
              padding: '0.4rem 0.65rem',
              borderRadius: '6px',
              border: 'none',
              fontSize: '0.85rem',
              color: '#193d30',
            }}
          >
            <option value="">Select tag…</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={handleExecute}
          disabled={busy || !actionType || (actionType === 'STATUS' && !selectedStatus) || (actionType === 'ADD_TAG' && !selectedTagId)}
          style={{
            padding: '0.4rem 0.85rem',
            borderRadius: '6px',
            border: 'none',
            background: '#ffffff',
            color: '#193d30',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
          }}
        >
          {busy ? 'Applying…' : 'Apply to Selected'}
        </button>
      </div>
    </div>
  );
}
