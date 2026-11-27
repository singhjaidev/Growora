'use client';

import { useState, useEffect } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface TimelineEvent {
  id: string;
  type: 'ACTIVITY' | 'NOTE' | 'TASK' | 'NOTIFICATION';
  title: string;
  description: string;
  actorName?: string | null;
  timestamp: string;
}

export function UnifiedTimelineWidget({
  workspaceId,
  leadId,
  contactId,
}: {
  workspaceId: string;
  leadId?: string;
  contactId?: string;
}) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    let ignore = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ workspaceId });
        if (leadId) params.set('leadId', leadId);
        if (contactId) params.set('contactId', contactId);
        const res = await fetch(`/api/crm/timeline?${params}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!ignore) setEvents(data.events ?? []);
      } catch {
        if (!ignore) setEvents([]);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [workspaceId, leadId, contactId]);

  const filteredEvents =
    filter === 'ALL' ? events : events.filter((e) => e.type === filter);

  return (
    <section className={s.panel}>
      <div className={c.headerBar}>
        <div>
          <h2>Unified Activity Timeline</h2>
          <p className={s.intro}>
            Chronological audit of status changes, assignments, notes, follow-up tasks, and alerts.
          </p>
        </div>
        <div className={c.filters}>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">All Events ({events.length})</option>
            <option value="ACTIVITY">Status & Routing</option>
            <option value="NOTE">Notes</option>
            <option value="TASK">Follow-up Tasks</option>
            <option value="NOTIFICATION">Alerts</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#718096' }}>Loading timeline…</p>
      ) : filteredEvents.length === 0 ? (
        <p style={{ color: '#718096' }}>No timeline events recorded yet.</p>
      ) : (
        <div className={c.timelineFeed}>
          {filteredEvents.map((evt) => (
            <div key={evt.id} className={c.timelineItem}>
              <div className={c.timelineDot} />
              <div className={c.timelineItemHeader}>
                <span className={c.timelineTitle}>{evt.title}</span>
                <span className={c.timelineDate}>
                  {new Date(evt.timestamp).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC
                </span>
              </div>
              <div className={c.timelineBody}>{evt.description}</div>
              {evt.actorName && (
                <span className={c.timelineActor}>By: {evt.actorName}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
