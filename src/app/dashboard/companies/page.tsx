import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { listCompanies } from '@/server/crm/companies';
import { CompaniesManager } from '@/components/crm/companies';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const { q, page } = await searchParams;

  const data = await listCompanies(actor.id, active.id, {
    q,
    page: page ? Number(page) : 1,
    limit: 25,
  });

  return (
    <CompaniesManager
      workspaceId={active.id}
      initialCompanies={data.rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
      total={data.total}
    />
  );
}
