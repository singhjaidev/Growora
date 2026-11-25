'use client';

import { useState } from 'react';
import s from './notifications.module.css';

type Pref = {
  eventType: string;
  inApp: boolean;
  email: boolean;
};

export function NotificationPreferencesForm({
  workspaceId,
  initialPreferences,
}: {
  workspaceId: string;
  initialPreferences: Pref[];
}) {
  const [prefs, setPrefs] = useState<Pref[]>(initialPreferences);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function toggle(eventType: string, channel: 'inApp' | 'email') {
    setPrefs((prev) =>
      prev.map((p) =>
        p.eventType === eventType ? { ...p, [channel]: !p[channel] } : p,
      ),
    );
  }

  async function handleSave() {
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const flattened = prefs.flatMap((p) => [
        { eventType: p.eventType, channel: 'IN_APP', enabled: p.inApp },
        { eventType: p.eventType, channel: 'EMAIL', enabled: p.email },
      ]);

      const res = await fetch('/api/notifications/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, preferences: flattened }),
      });

      if (!res.ok) throw new Error('Could not save preferences.');
      setMessage('Notification preferences updated successfully.');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: '780px' }}>
      <p style={{ color: '#56695f', fontSize: '0.9rem', marginBottom: '20px' }}>
        Configure how and when you want to be notified about workspace activities.
      </p>

      {message && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', background: '#e4f1e4', color: '#17432b', marginBottom: '16px', fontSize: '0.88rem' }}>
          {message}
        </div>
      )}

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', background: '#fdf2f0', color: '#b54728', marginBottom: '16px', fontSize: '0.88rem' }}>
          {error}
        </div>
      )}

      <table className={s.prefTable}>
        <thead>
          <tr>
            <th>Notification Event</th>
            <th style={{ textAlign: 'center', width: '100px' }}>In-App</th>
            <th style={{ textAlign: 'center', width: '100px' }}>Email</th>
          </tr>
        </thead>
        <tbody>
          {prefs.map((p) => (
            <tr key={p.eventType}>
              <td>
                <strong style={{ display: 'block', color: '#193d30', fontSize: '0.9rem' }}>
                  {p.eventType.replace(/_/g, ' ')}
                </strong>
              </td>
              <td style={{ textAlign: 'center' }}>
                <input
                  type="checkbox"
                  checked={p.inApp}
                  onChange={() => toggle(p.eventType, 'inApp')}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#17432b' }}
                />
              </td>
              <td style={{ textAlign: 'center' }}>
                <input
                  type="checkbox"
                  checked={p.email}
                  onChange={() => toggle(p.eventType, 'email')}
                  style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#17432b' }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: '24px' }}>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            background: '#17432b',
            color: '#ffffff',
            border: 0,
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving…' : 'Save preferences'}
        </button>
      </div>
    </div>
  );
}
