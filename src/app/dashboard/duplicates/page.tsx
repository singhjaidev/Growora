import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { findDuplicates } from '@/server/crm/duplicates';
import { DuplicatesManager } from '@/components/crm/duplicates';

export default async function DuplicatesPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const clusters = await findDuplicates(actor.id, active.id);

  const serialized = clusters.map((c) => ({
    ...c,
    leads: c.leads.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  }));

  return <DuplicatesManager workspaceId={active.id} initialClusters={serialized} />;
}
