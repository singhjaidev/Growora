'use client';

import { useState } from 'react';
import Link from 'next/link';
import s from '@/components/dashboard/dashboard.module.css';
import c from './crm.module.css';

interface CompanyRow {
  id: string;
  name: string;
  domain: string | null;
  website: string | null;
  industry: string | null;
  size: string | null;
  location: string | null;
  createdAt: string;
}

export function CompaniesManager({
  workspaceId,
  initialCompanies,
  total,
}: {
  workspaceId: string;
  initialCompanies: CompanyRow[];
  total: number;
}) {
  const [companies, setCompanies] = useState<CompanyRow[]>(initialCompanies);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [size, setSize] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/crm/company-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: name.trim(),
          website: website.trim() || undefined,
          industry: industry.trim() || undefined,
          size: size.trim() || undefined,
          location: location.trim() || undefined,
          description: description.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.message ?? 'Failed to create company');
      }

      setShowModal(false);
      window.location.reload();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error creating company');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className={c.headerBar}>
        <div>
          <h1>Companies</h1>
          <p className={s.intro}>
            Manage organizations, client accounts, and enterprise relationships.
          </p>
        </div>
        <div>
          <button type="button" className={s.primary} onClick={() => setShowModal(true)}>
            + Add Company
          </button>
        </div>
      </div>

      <section className={s.panel}>
        <form className={c.filters} method="GET">
          <input name="q" placeholder="Search companies by name or industry…" maxLength={80} />
          <button type="submit" className={s.secondary}>
            Search
          </button>
          <Link href="/dashboard/companies" style={{ fontSize: '0.85rem', color: '#193d30' }}>
            Reset
          </Link>
        </form>

        <h2>
          {total} {total === 1 ? 'company' : 'companies'}
        </h2>

        {companies.length === 0 ? (
          <p style={{ color: '#718096', padding: '1rem 0' }}>
            No companies registered yet. Add companies to organize your client accounts.
          </p>
        ) : (
          <div className={c.tableWrap}>
            <table className={c.table}>
              <thead>
                <tr>
                  <th>Company Name</th>
                  <th>Website / Domain</th>
                  <th>Industry</th>
                  <th>Size</th>
                  <th>Location</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((co) => (
                  <tr key={co.id}>
                    <td>
                      <Link href={`/dashboard/companies/${co.id}`} style={{ fontWeight: 600 }}>
                        {co.name}
                      </Link>
                    </td>
                    <td>{co.website ? <a href={co.website} target="_blank" rel="noopener noreferrer">{co.domain ?? co.website}</a> : '—'}</td>
                    <td>{co.industry || '—'}</td>
                    <td>{co.size || '—'}</td>
                    <td>{co.location || '—'}</td>
                    <td>
                      {new Date(co.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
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
            <h2>Add New Company</h2>
            <p className={s.intro}>Create a company profile for your CRM workspace.</p>

            {error && <p style={{ color: '#b54728', fontSize: '0.85rem' }}>{error}</p>}

            <form onSubmit={handleCreate} className={c.formGrid}>
              <label>
                Company Name *
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Acme Corporation"
                />
              </label>

              <label>
                Website URL
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="e.g. https://acme.corp"
                />
              </label>

              <label>
                Industry
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Financial Services, SaaS, Healthcare"
                />
              </label>

              <label>
                Company Size
                <input
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="e.g. 50-200 employees"
                />
              </label>

              <label>
                Location / Headquarters
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. London, UK"
                />
              </label>

              <label>
                Description / Overview
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview of company operations..."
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
                  {saving ? 'Saving…' : 'Save Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
