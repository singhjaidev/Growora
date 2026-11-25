'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from '../notifications/notifications.module.css';

type Task = {
  id: string;
  leadId: string;
  title: string;
  dueAt: string | Date;
  notes: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  version: number;
  customerName?: string | null;
  leadSubject?: string | null;
  assignedName?: string | null;
};

export function WorkspaceFollowUps({
  workspaceId,
  initialTasks,
}: {
  workspaceId: string;
  initialTasks: Task[];
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED' | 'CANCELLED'>('PENDING');
  const [loading, setLoading] = useState(false);
  const [now] = useState(() => Date.now());

  async function loadFiltered(filter: 'ALL' | 'PENDING' | 'COMPLETED' | 'CANCELLED') {
    setStatusFilter(filter);
    setLoading(true);
    try {
      const statusQuery = filter === 'ALL' ? '' : `&status=${filter}`;
      const res = await fetch(`/api/follow-ups/tasks?workspaceId=${workspaceId}${statusQuery}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks ?? []);
      }
    } finally {
      setLoading(false);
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
    <div>
      <div className={s.filterBar}>
        <div className={s.filterTabs}>
          {(['PENDING', 'ALL', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`${s.filterTab} ${statusFilter === st ? s.active : ''}`}
              onClick={() => loadFiltered(st)}
            >
              {st === 'ALL' ? 'All Tasks' : st === 'PENDING' ? 'Pending & Due' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className={s.emptyState}>Loading tasks…</div>
      ) : tasks.length === 0 ? (
        <div className={s.emptyState}>
          No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} follow-up tasks found.
        </div>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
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
                    <h3 className={s.taskTitle}>{task.title}</h3>
                  </div>

                  <div className={`${s.taskDue} ${isOverdue ? s.overdue : ''}`}>
                    Due:{' '}
                    {new Date(task.dueAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {task.assignedName && ` • Assignee: ${task.assignedName}`}
                  </div>

                  {task.customerName && (
                    <div style={{ margin: '8px 0 4px', fontSize: '0.85rem' }}>
                      Lead:{' '}
                      <Link
                        href={`/dashboard/leads/${task.leadId}`}
                        style={{ color: '#17432b', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        {task.customerName}
                        {task.leadSubject ? ` (${task.leadSubject})` : ''}
                      </Link>
                    </div>
                  )}

                  {task.notes && <p className={s.taskNotes}>{task.notes}</p>}
                </div>

                {task.status === 'PENDING' && (
                  <div className={s.taskActions}>
                    <button
                      type="button"
                      className={s.completeBtn}
                      onClick={() => handleComplete(task.id, task.version)}
                    >
                      Complete ✓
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
    </div>
  );
}
