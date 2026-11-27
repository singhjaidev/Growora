'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface ContactRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  jobTitle: string | null;
  companyId: string | null;
  companyName: string | null;
  source: string | null;
  createdAt: string;
}

export function ContactsManager({
  workspaceId,
  initialContacts,
  total,
  page,
  pages,
  companies,
}: {
  workspaceId: string;
  initialContacts: ContactRow[];
  total: number;
  page: number;
  pages: number;
  companies: Array<{ id: string; name: string }>;
}) {
  const [contacts, setContacts] = useState<ContactRow[]>(initialContacts);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [source, setSource] = useState('DIRECT');
  const [notes, setNotes] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || saving) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/crm/contact-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          jobTitle: jobTitle.trim() || undefined,
          companyId: companyId || undefined,
          source: source || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.message ?? 'Failed to create contact');
      }

      setShowModal(false);
      window.location.reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error creating contact');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className={c.headerBar}>
        <div>
          <h1>Contacts</h1>
          <p className={s.intro}>
            Manage individual customer contacts, leads, and decision makers.
          </p>
        </div>
        <div>
          <button type="button" className={s.primary} onClick={() => setShowModal(true)}>
            + Add Contact
          </button>
        </div>
      </div>

      <section className={s.panel}>
        <form className={c.filters} method="GET">
          <input name="q" placeholder="Search contacts by name or email…" maxLength={80} />
          <button type="submit" className={s.secondary}>
            Search
          </button>
          <Link href="/dashboard/contacts" style={{ fontSize: '0.85rem', color: '#193d30' }}>
            Reset
          </Link>
        </form>

        <h2>
          {total} {total === 1 ? 'contact' : 'contacts'}
        </h2>

        {contacts.length === 0 ? (
          <p style={{ color: '#718096', padding: '1rem 0' }}>
            No contacts found. Create a contact or capture leads to populate your directory.
          </p>
        ) : (
          <div className={c.tableWrap}>
            <table className={c.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Job Title</th>
                  <th>Company</th>
                  <th>Source</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/dashboard/contacts/${row.id}`} style={{ fontWeight: 600 }}>
                        {row.name}
                      </Link>
                    </td>
                    <td>{row.email}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{row.jobTitle || '—'}</td>
                    <td>
                      {row.companyId ? (
                        <Link href={`/dashboard/companies/${row.companyId}`}>
                          {row.companyName ?? 'View Company'}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '0.78rem', color: '#718096' }}>
                        {row.source ?? 'INBOUND'}
                      </span>
                    </td>
                    <td>
                      {new Date(row.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showModal && (
        <div className={c.modalBackdrop}>
          <div className={c.modalBox}>
            <h2>Add New Contact</h2>
            <p className={s.intro}>Create a contact profile associated with your workspace.</p>

            {error && <p style={{ color: '#b54728', fontSize: '0.85rem' }}>{error}</p>}

            <form onSubmit={handleCreate} className={c.formGrid}>
              <label>
                Full Name *
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                />
              </label>

              <label>
                Email Address *
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. sarah@acme.corp"
                />
              </label>

              <label>
                Phone Number
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +1 555-0199"
                />
              </label>

              <label>
                Job Title
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Head of Procurement"
                />
              </label>

              <label>
                Company
                <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                  <option value="">-- No company / Individual --</option>
                  {companies.map((co) => (
                    <option key={co.id} value={co.id}>
                      {co.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Initial Notes
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Background notes about this contact..."
                  rows={3}
                />
              </label>

              <div className={c.modalActions}>
                <button
                  type="button"
                  className={s.secondary}
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className={s.primary} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
