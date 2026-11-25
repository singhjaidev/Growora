'use client';

import { useState, useEffect } from 'react';
import s from '../notifications/notifications.module.css';

type Task = {
  id: string;
  leadId: string;
  title: string;
  dueAt: string;
  notes: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  version: number;
  assignedName?: string;
  creatorName?: string;
};

export function LeadFollowUpTasks({
  workspaceId,
  leadId,
  assignees = [],
}: {
  workspaceId: string;
  leadId: string;
  assignees?: Array<{ id: string; name: string }>;
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [now] = useState(() => Date.now());
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [notes, setNotes] = useState('');
  const [assignedToUserId, setAssignedToUserId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Default to tomorrow 10:00 AM local time
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);
    setDueAt(tomorrow.toISOString().slice(0, 16));

    async function loadTasks() {
      try {
        const res = await fetch(
          `/api/follow-ups/tasks?workspaceId=${workspaceId}&leadId=${leadId}`,
        );
        if (res.ok) {
          const data = await res.json();
          setTasks(data.tasks ?? []);
        }
      } finally {
        setLoading(false);
      }
    }

    loadTasks();
  }, [workspaceId, leadId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !dueAt) return;

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/follow-ups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          leadId,
          title: title.trim(),
          dueAt: new Date(dueAt).toISOString(),
          notes: notes.trim(),
          assignedToUserId: assignedToUserId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not schedule task.');

      setTasks((prev) => [...prev, data.task]);
      setTitle('');
      setNotes('');
      setShowForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not schedule follow-up.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete(taskId: string, version: number) {
    try {
      const res = await fetch('/api/follow-ups/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          taskId,
          version,
          status: 'COMPLETED',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...data.task } : t)),
        );
      }
    } catch {
      // Ignore
    }
  }

  async function handleCancel(taskId: string, version: number) {
    try {
      const res = await fetch('/api/follow-ups/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          taskId,
          version,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...data.task } : t)),
        );
      }
    } catch {
      // Ignore
    }
  }

  return (
    <section style={{ margin: '24px 0', padding: '24px', background: '#fffffb', border: '1px solid #d3ded1', borderRadius: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.2rem', margin: 0, color: '#193d30' }}>Follow-up Tasks</h2>
          <p style={{ margin: '4px 0 0', color: '#56695f', fontSize: '0.85rem' }}>
            Schedule and track communication milestones with this lead.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          style={{
            padding: '8px 16px',
            borderRadius: '8px',
            background: showForm ? '#f0f2eb' : '#17432b',
            color: showForm ? '#193d30' : '#ffffff',
            border: showForm ? '1px solid #d3ded1' : 0,
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {showForm ? 'Cancel' : '+ Schedule Follow-up'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className={s.formBox}>
          <h3 style={{ margin: '0 0 12px', fontSize: '0.95rem', color: '#193d30' }}>New Follow-up Task</h3>
          {error && <p style={{ color: '#b54728', fontSize: '0.85rem', margin: '0 0 10px' }}>{error}</p>}
          <div style={{ display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#193d30', marginBottom: '4px' }}>
                Task Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Call client regarding proposal"
                style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#193d30', marginBottom: '4px' }}>
                Due Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
              />
            </div>
            {assignees.length > 0 && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#193d30', marginBottom: '4px' }}>
                  Assign To
                </label>
                <select
                  value={assignedToUserId}
                  onChange={(e) => setAssignedToUserId(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8', background: '#fffffb' }}
                >
                  <option value="">Default (Lead Assignee / You)</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#193d30', marginBottom: '4px' }}>
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Context or talking points..."
              style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              background: '#17432b',
              color: '#ffffff',
              border: 0,
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? 'Scheduling…' : 'Save Task'}
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ color: '#56695f', fontSize: '0.88rem' }}>Loading follow-ups…</p>
      ) : tasks.length === 0 ? (
        <p style={{ color: '#56695f', fontSize: '0.88rem', margin: '12px 0 0' }}>
          No follow-up tasks scheduled for this lead.
        </p>
      ) : (
        <div className={s.taskGrid}>
          {tasks.map((task) => {
            const isOverdue =
              task.status === 'PENDING' && new Date(task.dueAt).getTime() < now;
            return (
              <div
                key={task.id}
                className={`${s.taskCard} ${isOverdue ? s.overdue : ''} ${task.status === 'COMPLETED' ? s.completed : ''}`}
              >
                <div className={s.taskInfo}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background:
                          task.status === 'COMPLETED'
                            ? '#d7eed7'
                            : task.status === 'CANCELLED'
                              ? '#eee'
                              : isOverdue
                                ? '#fbe7e2'
                                : '#e2ebdf',
                        color:
                          task.status === 'COMPLETED'
                            ? '#1b5e20'
                            : task.status === 'CANCELLED'
                              ? '#666'
                              : isOverdue
                                ? '#b54728'
                                : '#17432b',
                      }}
                    >
                      {task.status === 'PENDING' && isOverdue ? 'OVERDUE' : task.status}
                    </span>
                    <h4 className={s.taskTitle}>{task.title}</h4>
                  </div>
                  <div className={`${s.taskDue} ${isOverdue ? s.overdue : ''}`}>
                    Due:{' '}
                    {new Date(task.dueAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {task.assignedName && ` • Assignee: ${task.assignedName}`}
                  </div>
                  {task.notes && <p className={s.taskNotes}>{task.notes}</p>}
                </div>

                {task.status === 'PENDING' && (
                  <div className={s.taskActions}>
                    <button
                      type="button"
                      className={s.completeBtn}
                      onClick={() => handleComplete(task.id, task.version)}
                    >
                      Done ✓
                    </button>
                    <button
                      type="button"
                      className={s.cancelBtn}
                      onClick={() => handleCancel(task.id, task.version)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
