'use client';

import { useState } from 'react';

type AutomationSettings = {
  workspaceId: string;
  enabled: boolean;
  uncontactedDelayHours: number;
  upcomingNoticeHours: number;
  overdueReminderEnabled: boolean;
  escalationDelayHours: number | null;
  escalateToRole: 'OWNER' | 'ADMIN';
  version: number;
};

export function FollowUpAutomationForm({
  workspaceId,
  initialSettings,
  isOwner,
}: {
  workspaceId: string;
  initialSettings: AutomationSettings;
  isOwner: boolean;
}) {
  const [settings, setSettings] = useState<AutomationSettings>(initialSettings);
  const [enableEscalation, setEnableEscalation] = useState<boolean>(
    initialSettings.escalationDelayHours !== null,
  );
  const [escalationHours, setEscalationHours] = useState<number>(
    initialSettings.escalationDelayHours ?? 48,
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner) return;

    setSaving(true);
    setMessage('');
    setError('');

    try {
      const payload = {
        workspaceId,
        enabled: settings.enabled,
        uncontactedDelayHours: settings.uncontactedDelayHours,
        upcomingNoticeHours: settings.upcomingNoticeHours,
        overdueReminderEnabled: settings.overdueReminderEnabled,
        escalationDelayHours: enableEscalation ? escalationHours : null,
        escalateToRole: settings.escalateToRole,
        version: settings.version,
      };

      const res = await fetch('/api/follow-ups/automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update automation settings.');
      }

      setSettings(data.settings);
      setEnableEscalation(data.settings.escalationDelayHours !== null);
      if (data.settings.escalationDelayHours !== null) {
        setEscalationHours(data.settings.escalationDelayHours);
      }
      setMessage('Follow-up automation rules updated successfully.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update automation rules.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} style={{ maxWidth: '680px' }}>
      <p style={{ color: '#56695f', fontSize: '0.9rem', marginBottom: '20px' }}>
        Configure proactive follow-up rules and overdue escalations for your workspace.
        Automation rules are disabled by default until explicitly enabled by the workspace owner.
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

      <div style={{ padding: '20px', background: '#ffffff', border: '1px solid #d3ded1', borderRadius: '12px', marginBottom: '20px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', fontWeight: 600, fontSize: '1rem', color: '#193d30' }}>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
            disabled={!isOwner}
            style={{ width: '20px', height: '20px', accentColor: '#17432b' }}
          />
          Enable Follow-up Automation Rules
        </label>
        <p style={{ margin: '8px 0 0 32px', color: '#56695f', fontSize: '0.82rem' }}>
          When active, Growora automatically alerts your team on uncontacted leads, upcoming follow-ups, and overdue tasks.
        </p>
      </div>

      <div style={{ opacity: settings.enabled ? 1 : 0.6, pointerEvents: settings.enabled && isOwner ? 'auto' : 'none' }}>
        {/* Rule A */}
        <div style={{ padding: '18px', background: '#fcfdf8', border: '1px solid #d3ded1', borderRadius: '12px', marginBottom: '16px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', color: '#193d30' }}>
            Rule A: Uncontacted Lead Alert
          </h3>
          <p style={{ margin: '0 0 12px', color: '#56695f', fontSize: '0.82rem' }}>
            Alert the assigned team member (or workspace owner) if an incoming lead remains in &apos;NEW&apos; status without initial contact.
          </p>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#193d30' }}>
            Alert delay (hours):
            <input
              type="number"
              min={1}
              max={720}
              value={settings.uncontactedDelayHours}
              onChange={(e) =>
                setSettings({ ...settings, uncontactedDelayHours: Number(e.target.value) })
              }
              style={{ display: 'block', marginTop: '6px', width: '120px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
            />
          </label>
        </div>

        {/* Rule B */}
        <div style={{ padding: '18px', background: '#fcfdf8', border: '1px solid #d3ded1', borderRadius: '12px', marginBottom: '16px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', color: '#193d30' }}>
            Rule B: Upcoming Follow-up Notice
          </h3>
          <p style={{ margin: '0 0 12px', color: '#56695f', fontSize: '0.82rem' }}>
            Notify the assigned member before a scheduled follow-up task becomes due.
          </p>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#193d30' }}>
            Notice window (hours before due):
            <input
              type="number"
              min={1}
              max={72}
              value={settings.upcomingNoticeHours}
              onChange={(e) =>
                setSettings({ ...settings, upcomingNoticeHours: Number(e.target.value) })
              }
              style={{ display: 'block', marginTop: '6px', width: '120px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
            />
          </label>
        </div>

        {/* Rule C */}
        <div style={{ padding: '18px', background: '#fcfdf8', border: '1px solid #d3ded1', borderRadius: '12px', marginBottom: '16px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', color: '#193d30' }}>
            Rule C: Overdue Follow-up Reminder
          </h3>
          <p style={{ margin: '0 0 12px', color: '#56695f', fontSize: '0.82rem' }}>
            Automatically notify the assignee as soon as a scheduled follow-up is overdue.
          </p>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 500, color: '#193d30' }}>
            <input
              type="checkbox"
              checked={settings.overdueReminderEnabled}
              onChange={(e) =>
                setSettings({ ...settings, overdueReminderEnabled: e.target.checked })
              }
              style={{ width: '18px', height: '18px', accentColor: '#17432b' }}
            />
            Send overdue notification when task passes due date
          </label>
        </div>

        {/* Rule D */}
        <div style={{ padding: '18px', background: '#fcfdf8', border: '1px solid #d3ded1', borderRadius: '12px', marginBottom: '24px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', color: '#193d30' }}>
            Rule D: Overdue Task Escalation
          </h3>
          <p style={{ margin: '0 0 12px', color: '#56695f', fontSize: '0.82rem' }}>
            Escalate persistently overdue tasks to workspace leadership.
          </p>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 500, color: '#193d30', marginBottom: '12px' }}>
            <input
              type="checkbox"
              checked={enableEscalation}
              onChange={(e) => setEnableEscalation(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#17432b' }}
            />
            Enable overdue escalation
          </label>

          {enableEscalation && (
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginTop: '12px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#193d30' }}>
                Escalate after overdue by (hours):
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={escalationHours}
                  onChange={(e) => setEscalationHours(Number(e.target.value))}
                  style={{ display: 'block', marginTop: '6px', width: '120px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8' }}
                />
              </label>

              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: '#193d30' }}>
                Escalate to role:
                <select
                  value={settings.escalateToRole}
                  onChange={(e) =>
                    setSettings({ ...settings, escalateToRole: e.target.value as 'OWNER' | 'ADMIN' })
                  }
                  style={{ display: 'block', marginTop: '6px', width: '160px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #b7c9b8', background: '#fffffb' }}
                >
                  <option value="OWNER">Workspace Owner only</option>
                  <option value="ADMIN">Owner & Admins</option>
                </select>
              </label>
            </div>
          )}
        </div>
      </div>

      {isOwner ? (
        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '10px 24px',
            borderRadius: '8px',
            background: '#17432b',
            color: '#ffffff',
            border: 0,
            fontWeight: 600,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving changes…' : 'Save automation settings'}
        </button>
      ) : (
        <p style={{ color: '#56695f', fontSize: '0.85rem' }}>
          Only the workspace owner can modify automation settings.
        </p>
      )}
    </form>
  );
}
