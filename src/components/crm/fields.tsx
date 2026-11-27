'use client';

import { useState, useEffect } from 'react';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface CustomFieldItem {
  definition: {
    id: string;
    name: string;
    key: string;
    fieldType: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT' | 'MULTI_SELECT';
    options: string[] | null;
    required: boolean;
  };
  value: unknown;
}

export function LeadCustomFieldsWidget({
  workspaceId,
  leadId,
}: {
  workspaceId: string;
  leadId: string;
}) {
  const [fields, setFields] = useState<CustomFieldItem[]>([]);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  async function loadFields() {
    try {
      const res = await fetch(
        `/api/crm/custom-fields?workspaceId=${workspaceId}&leadId=${leadId}`,
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      const list: CustomFieldItem[] = data.fields ?? [];
      setFields(list);

      const initial: Record<string, unknown> = {};
      for (const item of list) {
        initial[item.definition.key] = item.value ?? '';
      }
      setFormValues(initial);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFields();
  }, [workspaceId, leadId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const res = await fetch('/api/crm/custom-field-set-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          leadId,
          values: formValues,
        }),
      });

      if (!res.ok) throw new Error();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
      await loadFields();
    } catch {
      alert('Failed to save custom field values.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className={s.panel}>
        <h2>Custom CRM Fields</h2>
        <p style={{ color: '#718096' }}>Loading custom fields…</p>
      </section>
    );
  }

  if (fields.length === 0) {
    return null; // Don't show panel if workspace has no custom field definitions
  }

  return (
    <section className={s.panel}>
      <h2>Custom CRM Fields</h2>
      <p className={s.intro}>Configured workspace business fields for this enquiry.</p>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          {fields.map(({ definition: def }) => {
            const val = formValues[def.key];

            return (
              <div key={def.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#193d30' }}>
                  {def.name}
                  {def.required && <span style={{ color: '#b54728', marginLeft: '2px' }}>*</span>}
                </label>

                {def.fieldType === 'TEXT' && (
                  <input
                    type="text"
                    value={typeof val === 'string' || typeof val === 'number' ? val : ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    style={{
                      padding: '0.45rem 0.65rem',
                      border: '1px solid #d3ded1',
                      borderRadius: '6px',
                    }}
                  />
                )}

                {def.fieldType === 'NUMBER' && (
                  <input
                    type="number"
                    value={typeof val === 'number' || typeof val === 'string' ? val : ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    style={{
                      padding: '0.45rem 0.65rem',
                      border: '1px solid #d3ded1',
                      borderRadius: '6px',
                    }}
                  />
                )}

                {def.fieldType === 'DATE' && (
                  <input
                    type="date"
                    value={val ? String(val).slice(0, 10) : ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    style={{
                      padding: '0.45rem 0.65rem',
                      border: '1px solid #d3ded1',
                      borderRadius: '6px',
                    }}
                  />
                )}

                {def.fieldType === 'BOOLEAN' && (
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [def.key]: e.target.checked }))
                      }
                    />
                    Enabled
                  </label>
                )}

                {def.fieldType === 'SELECT' && (
                  <select
                    value={typeof val === 'string' ? val : ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    style={{
                      padding: '0.45rem 0.65rem',
                      border: '1px solid #d3ded1',
                      borderRadius: '6px',
                    }}
                  >
                    <option value="">-- Select option --</option>
                    {(def.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
          <button type="submit" className={s.primary} disabled={saving}>
            {saving ? 'Saving…' : 'Save Custom Fields'}
          </button>
          {savedSuccess && (
            <span style={{ color: '#193d30', fontWeight: 600, fontSize: '0.85rem' }}>
              ✓ Saved successfully!
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
