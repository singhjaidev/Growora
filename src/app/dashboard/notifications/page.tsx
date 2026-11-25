import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { listNotifications } from '@/server/notifications/service';
import { NotificationCenter } from '@/components/notifications/center';
import s from '@/components/dashboard/dashboard.module.css';

export const metadata = { title: 'Notifications — Growora' };

export default async function NotificationsPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const initialData = await listNotifications(actor.id, active.id);

  return (
    <>
      <p className={s.kicker}>{active.name}</p>
      <h1>Notifications</h1>
      <p className={s.intro}>
        Review alerts, enquiry status updates, and team notifications across your workspace.
      </p>

      <section className={s.panel}>
        <NotificationCenter workspaceId={active.id} initialData={initialData} />
      </section>
    </>
  );
}
