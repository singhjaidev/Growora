import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { ReportsManager } from '@/components/crm/reports';

export default async function ReportsPage() {
  const { active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  return <ReportsManager workspaceId={active.id} />;
}
