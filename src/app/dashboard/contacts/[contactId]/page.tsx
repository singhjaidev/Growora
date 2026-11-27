import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { WorkspaceError } from '@/server/workspace/access';
import { getContact } from '@/server/crm/contacts';
import { UnifiedTimelineWidget } from '@/components/crm/timeline';
import s from '@/components/dashboard/dashboard.module.css';

export default async function ContactDetailPage({
  params,
}: {
  params: Promise<{ contactId: string }>;
}) {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const { contactId } = await params;
  let data: Awaited<ReturnType<typeof getContact>>;

  try {
    data = await getContact(actor.id, active.id, contactId);
  } catch (e) {
    if (e instanceof WorkspaceError && [400, 403, 404].includes(e.status)) notFound();
    throw e;
  }

  const { contact: c, leads } = data;

  return (
    <>
      <Link href="/dashboard/contacts">← All contacts</Link>
      <p className={s.kicker}>{active.name}</p>
      <h1>{c.name}</h1>
      <p className={s.intro}>
        {c.jobTitle ? `${c.jobTitle} · ` : ''}
        {c.companyName ? `at ${c.companyName}` : 'Individual Contact'}
      </p>

      <section className={s.panel}>
        <h2>Contact Information</h2>
        <dl className={s.facts}>
          <div>
            <dt>Email</dt>
            <dd>{c.email}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{c.phone || 'Not provided'}</dd>
          </div>
          <div>
            <dt>Company</dt>
            <dd>
              {c.companyId ? (
                <Link href={`/dashboard/companies/${c.companyId}`}>{c.companyName}</Link>
              ) : (
                'None'
              )}
            </dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{c.source || 'Direct'}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{new Date(c.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</dd>
          </div>
          <div>
            <dt>Last Updated</dt>
            <dd>{new Date(c.updatedAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}</dd>
          </div>
        </dl>
        {c.notes && (
          <div style={{ marginTop: '1rem' }}>
            <h3>Background Notes</h3>
            <p style={{ whiteSpace: 'pre-wrap', color: '#4a5568', fontSize: '0.9rem' }}>
              {c.notes}
            </p>
          </div>
        )}
      </section>

      {/* Associated Leads */}
      <section className={s.panel}>
        <h2>Associated Enquiries & Leads ({leads.length})</h2>
        {leads.length === 0 ? (
          <p style={{ color: '#718096' }}>No lead enquiries linked to this contact yet.</p>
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
                    Received {new Date(l.createdAt).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                  </div>
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{l.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Timeline */}
      <UnifiedTimelineWidget workspaceId={active.id} contactId={contactId} />
    </>
  );
}
