import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { WorkspaceError } from '@/server/workspace/access';
import { getCompany } from '@/server/crm/companies';
import s from '@/components/dashboard/dashboard.module.css';

export default async function CompanyDetailPage({
  params,
}: {
  params: Promise<{ companyId: string }>;
}) {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const { companyId } = await params;
  let data: Awaited<ReturnType<typeof getCompany>>;

  try {
    data = await getCompany(actor.id, active.id, companyId);
  } catch (e) {
    if (e instanceof WorkspaceError && [400, 403, 404].includes(e.status)) notFound();
    throw e;
  }

  const { company: co, contacts, leads } = data;

  return (
    <>
      <Link href="/dashboard/companies">← All companies</Link>
      <p className={s.kicker}>{active.name}</p>
      <h1>{co.name}</h1>
      <p className={s.intro}>
        {co.industry ? `${co.industry} · ` : ''}
        {co.location ? `${co.location}` : 'Company Account'}
      </p>

      <section className={s.panel}>
        <h2>Company Details</h2>
        <dl className={s.facts}>
          <div>
            <dt>Website</dt>
            <dd>
              {co.website ? (
                <a href={co.website} target="_blank" rel="noopener noreferrer">
                  {co.domain ?? co.website}
                </a>
              ) : (
                'Not provided'
              )}
            </dd>
          </div>
          <div>
            <dt>Industry</dt>
            <dd>{co.industry || '—'}</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{co.size || '—'}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{co.location || '—'}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{new Date(co.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</dd>
          </div>
          <div>
            <dt>Updated</dt>
            <dd>{new Date(co.updatedAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</dd>
          </div>
        </dl>
        {co.description && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Overview</h3>
            <p style={{ whiteSpace: 'pre-wrap', color: '#4a5568', fontSize: '0.9rem' }}>
              {co.description}
            </p>
          </div>
        )}
      </section>

      {/* Associated Contacts */}
      <section className={s.panel}>
        <h2>Contacts ({contacts.length})</h2>
        {contacts.length === 0 ? (
          <p style={{ color: '#718096' }}>No contacts linked to this company yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {contacts.map((c) => (
              <li
                key={c.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.85rem',
                  background: '#fbfdf9',
                  border: '1px solid #d3ded1',
                  borderRadius: '8px',
                }}
              >
                <div>
                  <Link href={`/dashboard/contacts/${c.id}`} style={{ fontWeight: 600 }}>
                    {c.name}
                  </Link>
                  <div style={{ fontSize: '0.78rem', color: '#718096' }}>
                    {c.jobTitle ? `${c.jobTitle} · ` : ''}
                    {c.email}
                  </div>
                </div>
                <span>{c.phone || '—'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Associated Leads */}
      <section className={s.panel}>
        <h2>Lead Enquiries ({leads.length})</h2>
        {leads.length === 0 ? (
          <p style={{ color: '#718096' }}>No enquiries linked to this company.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {leads.map((l) => (
              <li
                key={l.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.85rem',
                  background: '#fbfdf9',
                  border: '1px solid #d3ded1',
                  borderRadius: '8px',
                }}
              >
                <div>
                  <Link href={`/dashboard/leads/${l.id}`} style={{ fontWeight: 600 }}>
                    {l.subject}
                  </Link>
                  <div style={{ fontSize: '0.78rem', color: '#718096' }}>
                    From {l.customerName} · Received{' '}
                    {new Date(l.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                  </div>
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{l.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
