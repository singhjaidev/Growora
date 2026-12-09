'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import s from './notifications.module.css';

type NotificationItem = {
  id: string;
  eventType: string;
  title: string;
  message: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};

export function NotificationBell({ workspaceId }: { workspaceId?: string }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!workspaceId) return;

    let mounted = true;
    async function fetchUnread() {
      try {
        const res = await fetch(`/api/notifications/unread-count?workspaceId=${workspaceId}`);
        if (res.ok) {
          const data = await res.json();
          if (mounted) setUnreadCount(data.unreadCount ?? 0);
        }
      } catch {
        // Ignore network polling failure
      }
    }

    fetchUnread();
    const interval = setInterval(() => {
      if (!document.hidden) fetchUnread();
    }, 30000);
    const onVisible = () => {
      if (!document.hidden) fetchUnread();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mounted = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [workspaceId]);

  useEffect(() => {
    if (!open || !workspaceId) return;

    let mounted = true;
    async function loadRecent() {
      setLoading(true);
      try {
        const res = await fetch(`/api/notifications/list?workspaceId=${workspaceId}&limit=5`);
        if (res.ok) {
          const data = await res.json();
          if (mounted) {
            setItems(data.items ?? []);
            setUnreadCount(data.unreadCount ?? 0);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadRecent();
    return () => {
      mounted = false;
    };
  }, [open, workspaceId]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  async function handleMarkAllAsRead() {
    if (!workspaceId) return;
    try {
      const res = await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      if (res.ok) {
        setUnreadCount(0);
        setItems((prev) =>
          prev.map((item) => ({ ...item, readAt: new Date().toISOString() })),
        );
      }
    } catch {
      // Ignore failure
    }
  }

  async function handleItemClick(notificationId: string) {
    if (!workspaceId) return;
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, id: notificationId }),
      });
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setItems((prev) =>
        prev.map((item) =>
          item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
    } catch {
      // Ignore failure
    }
    setOpen(false);
  }

  if (!workspaceId) return null;

  return (
    <div style={{ position: 'relative' }} ref={popoverRef}>
      <button
        type="button"
        className={s.bellButton}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className={s.badge}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className={s.popover}>
          <div className={s.popoverHeader}>
            <h3>Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                className={s.markAllBtn}
                onClick={handleMarkAllAsRead}
              >
                Mark all read
              </button>
            )}
          </div>

          <div className={s.popoverList}>
            {loading ? (
              <div className={s.emptyState}>Loading notifications…</div>
            ) : items.length === 0 ? (
              <div className={s.emptyState}>No notifications yet.</div>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.link}
                  className={`${s.popoverItem} ${!item.readAt ? s.unread : ''}`}
                  onClick={() => handleItemClick(item.id)}
                >
                  <div className={s.itemHeader}>
                    <span className={s.itemTitle}>{item.title}</span>
                    <span className={s.itemTime}>
                      {new Date(item.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className={s.itemMessage}>{item.message}</p>
                </Link>
              ))
            )}
          </div>

          <div className={s.popoverFooter}>
            <Link
              href="/dashboard/notifications"
              onClick={() => setOpen(false)}
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
