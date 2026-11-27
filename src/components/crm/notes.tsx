'use client';

import { useState, useEffect } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface NoteItem {
  id: string;
  authorId: string;
  authorName: string | null;
  content: string;
  createdAt: string;
}

export function LeadNotesWidget({
  workspaceId,
  leadId,
  currentUserId,
}: {
  workspaceId: string;
  leadId: string;
  currentUserId: string;
}) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function loadNotes() {
    try {
      const res = await fetch(`/api/crm/notes?workspaceId=${workspaceId}&leadId=${leadId}`);
      if (!res.ok) throw new Error('Failed to load notes');
      const data = await res.json();
      setNotes(data.notes ?? []);
    } catch {
      setError('Unable to load internal notes.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, [workspaceId, leadId]);

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/crm/note-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          leadId,
          content: content.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message ?? 'Failed to save note');
      }

      setContent('');
      await loadNotes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add note');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!confirm('Are you sure you want to delete this internal note?')) return;
    try {
      const res = await fetch('/api/crm/note-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, noteId }),
      });
      if (!res.ok) throw new Error();
      await loadNotes();
    } catch {
      alert('Could not delete note.');
    }
  }

  return (
    <section className={s.panel}>
      <h2>Internal CRM Notes</h2>
      <p className={s.intro}>
        Private collaboration notes for your team. Never visible to customers.
      </p>

      {error && <p style={{ color: '#b54728', fontSize: '0.85rem' }}>{error}</p>}

      <form onSubmit={handleAddNote} className={c.noteInputArea}>
        <textarea
          className={c.noteTextarea}
          placeholder="Write a note (e.g. called prospect, agreed on budget, follow-up next Monday)..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={saving}
          maxLength={10000}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className={s.primary} disabled={saving || !content.trim()}>
            {saving ? 'Adding note…' : 'Add Note'}
          </button>
        </div>
      </form>

      {loading ? (
        <p style={{ fontSize: '0.88rem', color: '#718096' }}>Loading notes…</p>
      ) : notes.length === 0 ? (
        <p style={{ fontSize: '0.88rem', color: '#718096' }}>No internal notes recorded yet.</p>
      ) : (
        <div className={c.noteList} style={{ marginTop: '1rem' }}>
          {notes.map((n) => (
            <div key={n.id} className={c.noteCard}>
              <div className={c.noteCardHeader}>
                <strong>{n.authorName ?? 'Team Member'}</strong>
                <span>
                  {new Date(n.createdAt).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC
                  {n.authorId === currentUserId && (
                    <button
                      type="button"
                      className={c.deleteBtn}
                      onClick={() => handleDeleteNote(n.id)}
                      style={{ marginLeft: '0.75rem' }}
                    >
                      Delete
                    </button>
                  )}
                </span>
              </div>
              <div style={{ fontSize: '0.88rem', color: '#2d3748', whiteSpace: 'pre-wrap' }}>
                {n.content}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
