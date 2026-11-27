'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface DuplicateLead {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subject: string;
  status: string;
  createdAt: string;
}

interface DuplicateCluster {
  clusterKey: string;
  matchType: 'EMAIL' | 'PHONE' | 'NAME_DOMAIN';
  confidenceScore: number;
  reason: string;
  leads: DuplicateLead[];
}

export function DuplicatesManager({
  workspaceId,
  initialClusters,
}: {
  workspaceId: string;
  initialClusters: DuplicateCluster[];
}) {
  const [clusters, setClusters] = useState<DuplicateCluster[]>(initialClusters);
  const [merging, setMerging] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState<DuplicateCluster | null>(null);
  const [primaryId, setPrimaryId] = useState<string>('');
  const [secondaryId, setSecondaryId] = useState<string>('');

  function openMergeDialog(cluster: DuplicateCluster) {
    setSelectedCluster(cluster);
    if (cluster.leads.length >= 2) {
      setPrimaryId(cluster.leads[0].id);
      setSecondaryId(cluster.leads[1].id);
    }
  }

  async function handleConfirmMerge() {
    if (!primaryId || !secondaryId || primaryId === secondaryId || merging) return;

    if (
      !confirm(
        'Are you sure you want to merge these leads? Notes, tasks, and tags from the secondary lead will be transferred to the primary lead, and the secondary lead will be closed and marked as merged.',
      )
    ) {
      return;
    }

    setMerging(true);
    try {
      const res = await fetch('/api/crm/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          primaryLeadId: primaryId,
          secondaryLeadId: secondaryId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message ?? 'Merge failed');
      }

      alert('Leads successfully merged.');
      setSelectedCluster(null);
      window.location.reload();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to merge leads.');
    } finally {
      setMerging(false);
    }
  }

  return (
    <>
      <div className={c.headerBar}>
        <div>
          <h1>Duplicate Detection & Merging</h1>
          <p className={s.intro}>
            Identify duplicate enquiries matching on email or phone, compare them side-by-side, and
            safely consolidate history.
          </p>
        </div>
      </div>

      <section className={s.panel}>
        <h2>
          {clusters.length} {clusters.length === 1 ? 'duplicate group' : 'duplicate groups'} identified
        </h2>

        {clusters.length === 0 ? (
          <p style={{ color: '#718096', padding: '1.5rem 0' }}>
            ✓ No duplicate leads detected. Your pipeline is clean and deduplicated.
          </p>
        ) : (
          <div>
            {clusters.map((cluster) => (
              <div key={cluster.clusterKey} className={c.duplicateCluster}>
                <div className={c.duplicateHeader}>
                  <div>
                    <strong style={{ fontSize: '1rem', color: '#193d30' }}>
                      {cluster.reason}
                    </strong>
                    <div style={{ fontSize: '0.8rem', color: '#718096', marginTop: '2px' }}>
                      {cluster.leads.length} records involved
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className={c.confidenceBadge}>
                      {cluster.confidenceScore}% Confidence Match
                    </span>
                    <button
                      type="button"
                      className={s.primary}
                      style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem' }}
                      onClick={() => openMergeDialog(cluster)}
                    >
                      Review & Merge
                    </button>
                  </div>
                </div>

                <div className={c.sideBySide}>
                  {cluster.leads.map((l, idx) => (
                    <div key={l.id} className={c.leadColumn}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginBottom: '0.5rem',
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 700,
                            color: idx === 0 ? '#193d30' : '#4a5568',
                            fontSize: '0.82rem',
                          }}
                        >
                          Record #{idx + 1}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: '#718096' }}>
                          Status: {l.status}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '0.95rem', margin: '0 0 0.4rem 0' }}>
                        <Link href={`/dashboard/leads/${l.id}`}>{l.customerName}</Link>
                      </h3>
                      <div style={{ fontSize: '0.84rem', color: '#4a5568', lineHeight: '1.4' }}>
                        <div>
                          <strong>Email:</strong> {l.customerEmail}
                        </div>
                        <div>
                          <strong>Phone:</strong> {l.customerPhone || 'Not provided'}
                        </div>
                        <div>
                          <strong>Subject:</strong> {l.subject}
                        </div>
                        <div>
                          <strong>Received:</strong>{' '}
                          {new Date(l.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedCluster && (
        <div className={c.modalBackdrop}>
          <div className={c.modalBox}>
            <h2>Consolidate & Merge Leads</h2>
            <p className={s.intro}>
              Choose which lead to keep as the primary record. All notes, tags, and follow-ups from
              the secondary lead will be safely preserved.
            </p>

            <div className={c.formGrid}>
              <label>
                Keep as Primary (Active Record):
                <select value={primaryId} onChange={(e) => setPrimaryId(e.target.value)}>
                  {selectedCluster.leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.customerName} ({l.customerEmail}) - Created{' '}
                      {new Date(l.createdAt).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Secondary (To be closed & merged):
                <select value={secondaryId} onChange={(e) => setSecondaryId(e.target.value)}>
                  {selectedCluster.leads
                    .filter((l) => l.id !== primaryId)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.customerName} ({l.customerEmail}) - Created{' '}
                        {new Date(l.createdAt).toLocaleDateString()}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <div className={c.modalActions}>
              <button
                type="button"
                className={s.secondary}
                onClick={() => setSelectedCluster(null)}
                disabled={merging}
              >
                Cancel
              </button>
              <button
                type="button"
                className={s.primary}
                onClick={handleConfirmMerge}
                disabled={merging || !primaryId || !secondaryId || primaryId === secondaryId}
              >
                {merging ? 'Merging…' : 'Execute Safe Merge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
