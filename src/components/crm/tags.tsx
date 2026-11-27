'use client';

import { useState, useEffect } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface Tag {
  id: string;
  name: string;
  color: string;
}

export function LeadTagsWidget({
  workspaceId,
  leadId,
}: {
  workspaceId: string;
  leadId: string;
}) {
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [leadTags, setLeadTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTagId, setSelectedTagId] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#3B82F6');
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    try {
      const [allRes, leadRes] = await Promise.all([
        fetch(`/api/crm/tags?workspaceId=${workspaceId}`),
        fetch(`/api/crm/tags?workspaceId=${workspaceId}&leadId=${leadId}`),
      ]);
      const allData = await allRes.json();
      const leadData = await leadRes.json();
      setAllTags(allData.tags ?? []);
      setLeadTags(leadData.tags ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [workspaceId, leadId]);

  async function handleAddTag(tagIdToAdd: string) {
    if (!tagIdToAdd || saving) return;
    const newIds = Array.from(new Set([...leadTags.map((t) => t.id), tagIdToAdd]));
    setSaving(true);
    try {
      const res = await fetch('/api/crm/tag-set-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          leadId,
          tagIds: newIds,
        }),
      });
      if (!res.ok) throw new Error();
      setSelectedTagId('');
      await loadData();
    } catch {
      alert('Failed to update lead tags.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveTag(tagIdToRemove: string) {
    if (saving) return;
    const newIds = leadTags.filter((t) => t.id !== tagIdToRemove).map((t) => t.id);
    setSaving(true);
    try {
      const res = await fetch('/api/crm/tag-set-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          leadId,
          tagIds: newIds,
        }),
      });
      if (!res.ok) throw new Error();
      await loadData();
    } catch {
      alert('Failed to remove tag.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTag(e: React.FormEvent) {
    e.preventDefault();
    if (!newTagName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/crm/tag-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: newTagName.trim(),
          color: newTagColor,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setNewTagName('');
      setShowCreate(false);
      // Auto attach to current lead
      await handleAddTag(data.tag.id);
    } catch {
      alert('Failed to create tag.');
      setSaving(false);
    }
  }

  const availableTags = allTags.filter((t) => !leadTags.some((lt) => lt.id === t.id));

  return (
    <section className={s.panel}>
      <h2>Lead Tags</h2>
      <p className={s.intro}>Categorize this lead with organization tags.</p>

      {loading ? (
        <p style={{ color: '#718096' }}>Loading tags…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className={c.tagList}>
            {leadTags.length === 0 ? (
              <span style={{ fontSize: '0.85rem', color: '#718096' }}>No tags assigned yet.</span>
            ) : (
              leadTags.map((t) => (
                <span key={t.id} className={c.tagPill} style={{ backgroundColor: t.color }}>
                  {t.name}
                  <button
                    type="button"
                    className={c.tagRemoveBtn}
                    onClick={() => handleRemoveTag(t.id)}
                    disabled={saving}
                    title="Remove tag"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {availableTags.length > 0 && (
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <select
                  value={selectedTagId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedTagId(val);
                    if (val) handleAddTag(val);
                  }}
                  disabled={saving}
                  style={{
                    padding: '0.35rem 0.65rem',
                    borderRadius: '6px',
                    border: '1px solid #d3ded1',
                    fontSize: '0.85rem',
                  }}
                >
                  <option value="">+ Add existing tag…</option>
                  {availableTags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              className={s.secondary}
              style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
              onClick={() => setShowCreate(!showCreate)}
            >
              {showCreate ? 'Cancel' : '+ New Tag'}
            </button>
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreateTag}
              style={{
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'center',
                padding: '0.75rem',
                border: '1px solid #d3ded1',
                borderRadius: '8px',
                background: '#fcfdf8',
                maxWidth: '400px',
              }}
            >
              <input
                type="text"
                placeholder="Tag name (e.g. VIP, Enterprise)"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                maxLength={40}
                required
                style={{
                  padding: '0.35rem 0.6rem',
                  borderRadius: '6px',
                  border: '1px solid #d3ded1',
                  flex: 1,
                  fontSize: '0.85rem',
                }}
              />
              <input
                type="color"
                value={newTagColor}
                onChange={(e) => setNewTagColor(e.target.value)}
                style={{ width: '36px', height: '32px', border: 'none', cursor: 'pointer' }}
                title="Select tag color"
              />
              <button
                type="submit"
                className={s.primary}
                disabled={saving || !newTagName.trim()}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
              >
                Create
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
