import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { getPreferences } from '@/server/notifications/service';
import { NotificationPreferencesForm } from '@/components/notifications/preferences';
import s from '@/components/dashboard/dashboard.module.css';

export const metadata = { title: 'Notification Preferences — Growora' };

export default async function NotificationPreferencesPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const preferences = await getPreferences(actor.id, active.id);

  return (
    <>
      <p className={s.kicker}>{active.name}</p>
      <h1>Notification Preferences</h1>
      <p className={s.intro}>
        Control your in-app and email notification channels for workspace events.
      </p>

      <section className={s.panel}>
        <NotificationPreferencesForm
          workspaceId={active.id}
          initialPreferences={preferences}
        />
      </section>
    </>
  );
}
