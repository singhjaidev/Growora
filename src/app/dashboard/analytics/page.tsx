import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { getBusinessAnalytics } from '@/server/crm/analytics';
import { AnalyticsDashboard } from '@/components/crm/analytics';

export default async function AnalyticsPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const initialData = await getBusinessAnalytics(actor.id, active.id, { rangeDays: 30 });

  return <AnalyticsDashboard workspaceId={active.id} initialData={initialData} />;
}
