'use client';
import { useState } from 'react';
import { Sparkles, Shield, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';

type AISettingsData = {
  configured: boolean;
  provider: string;
  model: string;
  policy: {
    enabled: boolean;
    policyAccepted: boolean;
    policyReference: string;
    acceptedBy: string | null;
    acceptedAt: Date | string | null;
    version: number;
  };
  usage: {
    requests: number;
    inputTokens: number;
    outputTokens: number;
  };
  canConfigure: boolean;
};

export function AISettingsForm({
  initial,
  workspaceId,
}: {
  initial: AISettingsData;
  workspaceId: string;
}) {
  const [data, setData] = useState(initial);
  const [enabled, setEnabled] = useState(initial.policy.enabled);
  const [accepted, setAccepted] = useState(initial.policy.policyAccepted);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data.canConfigure) return;
    if (enabled && !accepted) {
      setMessage({
        type: 'error',
        text: 'You must accept the AI Data Processing Policy before enabling AI processing.',
      });
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/intelligence/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          enabled,
          policyAccepted: accepted,
          version: data.policy.version,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 409) {
          setMessage({
            type: 'error',
            text: 'Settings were modified by another session. Please refresh and try again.',
          });
        } else {
          setMessage({
            type: 'error',
            text: err.message || 'Failed to update AI settings.',
          });
        }
        return;
      }

      // Refresh local settings state
      const ref = await fetch(`/api/intelligence/settings?workspaceId=${workspaceId}`);
      if (ref.ok) {
        const updated = await ref.json();
        setData(updated);
        setEnabled(updated.policy.enabled);
        setAccepted(updated.policy.policyAccepted);
      }
      setMessage({
        type: 'success',
        text: enabled
          ? 'AI processing enabled successfully for this workspace.'
          : 'AI processing disabled. In-flight jobs cancelled safely.',
      });
    } catch {
      setMessage({ type: 'error', text: 'Network error updating settings.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: '780px', display: 'grid', gap: '24px' }}>
      {/* System status overview card */}
      <section
        style={{
          background: '#fcfdf8',
          border: '1px solid var(--line, #d3ded1)',
          borderRadius: '12px',
          padding: '24px',
          display: 'grid',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                background: data.policy.enabled ? '#e1ebdd' : '#f0f0eb',
                display: 'grid',
                placeItems: 'center',
                color: data.policy.enabled ? '#17432b' : '#56695f',
              }}
            >
              <Sparkles size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 650, margin: 0 }}>
                Live AI Lead Qualification
              </h2>
              <p style={{ margin: '2px 0 0', color: 'var(--muted, #56695f)', fontSize: '0.875rem' }}>
                Automated extraction, explainable scoring and priority routing powered by Google Gemini.
              </p>
            </div>
          </div>
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '0.8125rem',
                fontWeight: 600,
                background: data.policy.enabled ? '#e1ebdd' : '#f0f0eb',
                color: data.policy.enabled ? '#17432b' : '#56695f',
              }}
            >
              {data.policy.enabled ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              {data.policy.enabled ? 'Workspace AI Active' : 'AI Processing Disabled'}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '12px',
            paddingTop: '12px',
            borderTop: '1px solid var(--line, #d3ded1)',
          }}
        >
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted, #56695f)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Provider</span>
            <p style={{ margin: '4px 0 0', fontWeight: 600, textTransform: 'capitalize' }}>{data.provider}</p>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted, #56695f)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Model</span>
            <p style={{ margin: '4px 0 0', fontWeight: 600 }}>{data.model}</p>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted, #56695f)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Today&apos;s Requests</span>
            <p style={{ margin: '4px 0 0', fontWeight: 600 }}>{data.usage.requests}</p>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted, #56695f)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Tokens Processed</span>
            <p style={{ margin: '4px 0 0', fontWeight: 600 }}>
              {(data.usage.inputTokens + data.usage.outputTokens).toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {/* Configuration Form */}
      <form onSubmit={handleSubmit}>
        <section
          style={{
            background: '#fcfdf8',
            border: '1px solid var(--line, #d3ded1)',
            borderRadius: '12px',
            padding: '24px',
            display: 'grid',
            gap: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Shield size={18} style={{ color: '#17432b' }} />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 650 }}>
              Workspace AI Processing Policy & Opt-in
            </h3>
          </div>

          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--muted, #56695f)', lineHeight: 1.5 }}>
            To safeguard customer privacy, AI processing is disabled by default for all workspaces.
            Enabling AI allows Growora to submit minimized enquiry text (excluding direct personal phone numbers and emails)
            to Google Gemini for intent extraction and qualification scoring.
          </p>

          <div
            style={{
              padding: '16px',
              borderRadius: '8px',
              background: '#f5f6ef',
              fontSize: '0.8125rem',
              color: 'var(--ink, #193d30)',
              lineHeight: 1.5,
              display: 'grid',
              gap: '8px',
            }}
          >
            <strong>Data Processing Terms Summary:</strong>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li>Enquiry inputs are strictly minimized before transmission.</li>
              <li>No customer data is used for model training or retained permanently by the AI provider.</li>
              <li>Verbatim excerpt groundings prevent hallucinated facts and numbers.</li>
              <li>You may disable AI processing at any time, instantly cancelling all pending jobs.</li>
            </ul>
          </div>

          {!data.canConfigure && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px',
                borderRadius: '8px',
                background: '#fff9e6',
                border: '1px solid #ffd880',
                color: '#805b00',
                fontSize: '0.875rem',
              }}
            >
              <Lock size={16} />
              <span>Only workspace owners can enable or modify AI configuration for this workspace.</span>
            </div>
          )}

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              cursor: data.canConfigure ? 'pointer' : 'not-allowed',
              opacity: data.canConfigure ? 1 : 0.6,
            }}
          >
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              disabled={!data.canConfigure || busy}
              style={{ marginTop: '3px', width: '16px', height: '16px' }}
            />
            <span style={{ fontSize: '0.875rem', lineHeight: 1.4 }}>
              I am an authorized workspace administrator and accept the{' '}
              <strong>Growora AI Data Processing Policy (v1)</strong> on behalf of this workspace.
            </span>
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              cursor: data.canConfigure ? 'pointer' : 'not-allowed',
              opacity: data.canConfigure ? 1 : 0.6,
            }}
          >
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              disabled={!data.canConfigure || busy}
              style={{ marginTop: '3px', width: '16px', height: '16px' }}
            />
            <div>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Enable Live AI Lead Intelligence</span>
              <p style={{ margin: '2px 0 0', fontSize: '0.8125rem', color: 'var(--muted, #56695f)' }}>
                Automatically qualify incoming leads using structured Gemini extraction and scoring.
              </p>
            </div>
          </label>

          {message && (
            <div
              style={{
                padding: '12px',
                borderRadius: '8px',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: message.type === 'success' ? '#e1ebdd' : '#fde8e8',
                color: message.type === 'success' ? '#17432b' : '#9b1c1c',
                border: message.type === 'success' ? '1px solid #c3d9bc' : '1px solid #f8b4b4',
              }}
            >
              {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              <span>{message.text}</span>
            </div>
          )}

          {data.canConfigure && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '12px', borderTop: '1px solid var(--line, #d3ded1)' }}>
              <button
                type="submit"
                disabled={busy}
                style={{
                  background: '#17432b',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 20px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: busy ? 'default' : 'pointer',
                  opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? 'Saving…' : 'Save AI Settings'}
              </button>
            </div>
          )}
        </section>
      </form>
    </div>
  );
}
