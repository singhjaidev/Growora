'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from './notifications.module.css';

type Notification = {
  id: string;
  eventType: string;
  title: string;
  message: string;
  link: string;
  readAt: string | Date | null;
  createdAt: string | Date;
};

export function NotificationCenter({
  workspaceId,
  initialData,
}: {
  workspaceId: string;
  initialData: {
    items: Notification[];
    total: number;
    unreadCount: number;
    page: number;
    pages: number;
  };
}) {
  const [data, setData] = useState(initialData);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function load(newPage: number, newUnreadOnly: boolean) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/notifications/list?workspaceId=${workspaceId}&page=${newPage}&unreadOnly=${newUnreadOnly}`,
      );
      if (res.ok) {
        const result = await res.json();
        setData(result);
        setPage(newPage);
        setUnreadOnly(newUnreadOnly);
      }
    } finally {
      setLoading(false);
    }
  }

  async function markRead(id: string) {
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, id }),
      });
      setData((prev) => ({
        ...prev,
        unreadCount: Math.max(0, prev.unreadCount - 1),
        items: prev.items.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      }));
    } catch {
      // Ignore
    }
  }

  async function markAllRead() {
    try {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      setData((prev) => ({
        ...prev,
        unreadCount: 0,
        items: prev.items.map((item) => ({ ...item, readAt: new Date().toISOString() })),
      }));
    } catch {
      // Ignore
    }
  }

  return (
    <div className={s.notificationCenter}>
      <div className={s.filterBar}>
        <div className={s.filterTabs}>
          <button
            type="button"
            className={`${s.filterTab} ${!unreadOnly ? s.active : ''}`}
            onClick={() => load(1, false)}
          >
            All notifications ({data.total})
          </button>
          <button
            type="button"
            className={`${s.filterTab} ${unreadOnly ? s.active : ''}`}
            onClick={() => load(1, true)}
          >
            Unread ({data.unreadCount})
          </button>
        </div>

        {data.unreadCount > 0 && (
          <button
            type="button"
            className={s.markAllBtn}
            onClick={markAllRead}
            disabled={loading}
          >
            Mark all as read
          </button>
        )}
      </div>

      {loading ? (
        <div className={s.emptyState}>Loading notifications…</div>
      ) : data.items.length === 0 ? (
        <div className={s.emptyState}>
          {unreadOnly ? 'You have no unread notifications.' : 'No notifications found.'}
        </div>
      ) : (
        <div className={s.cardList}>
          {data.items.map((item) => (
            <div
              key={item.id}
              className={`${s.notificationCard} ${!item.readAt ? s.unread : ''}`}
            >
              <div className={s.cardContent}>
                <div className={s.cardMeta}>
                  <span className={s.eventBadge}>
                    {item.eventType.replace(/_/g, ' ')}
                  </span>
                  <span className={s.cardTime}>
                    {new Date(item.createdAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <h3 className={s.cardTitle}>{item.title}</h3>
                <p className={s.cardMessage}>{item.message}</p>
                <Link href={item.link} className={s.cardAction}>
                  View details →
                </Link>
              </div>

              <div className={s.cardButtons}>
                {!item.readAt && (
                  <button
                    type="button"
                    className={s.readBtn}
                    onClick={() => markRead(item.id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px' }}>
          <button
            type="button"
            className={s.readBtn}
            disabled={page <= 1 || loading}
            onClick={() => load(page - 1, unreadOnly)}
          >
            Previous
          </button>
          <span style={{ alignSelf: 'center', fontSize: '0.85rem', color: '#56695f' }}>
            Page {page} of {data.pages}
          </span>
          <button
            type="button"
            className={s.readBtn}
            disabled={page >= data.pages || loading}
            onClick={() => load(page + 1, unreadOnly)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
