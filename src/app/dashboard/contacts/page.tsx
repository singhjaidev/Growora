import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { listContacts } from '@/server/crm/contacts';
import { listCompanies } from '@/server/crm/companies';
import { ContactsManager } from '@/components/crm/contacts';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const { q, page } = await searchParams;

  const [contactData, companyData] = await Promise.all([
    listContacts(actor.id, active.id, {
      q,
      page: page ? Number(page) : 1,
      limit: 25,
    }),
    listCompanies(actor.id, active.id, { limit: 100 }),
  ]);

  return (
    <ContactsManager
      workspaceId={active.id}
      initialContacts={contactData.rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
      total={contactData.total}
      page={contactData.page}
      pages={contactData.pages}
      companies={companyData.rows.map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
