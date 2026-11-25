import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { getAutomationSettings } from '@/server/notifications/automation';
import { FollowUpAutomationForm } from '@/components/notifications/automation-form';
import s from '@/components/dashboard/dashboard.module.css';

export const metadata = { title: 'Follow-up Automation — Growora' };

export default async function FollowUpAutomationPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const settings = await getAutomationSettings(actor.id, active.id);

  return (
    <>
      <p className={s.kicker}>{active.name}</p>
      <h1>Follow-up Automation</h1>
      <p className={s.intro}>
        Configure automatic SLA alerts, reminder cadences, and overdue escalations for your team.
      </p>

      <section className={s.panel}>
        <FollowUpAutomationForm
          workspaceId={active.id}
          initialSettings={settings}
          isOwner={active.role === 'OWNER'}
        />
      </section>
    </>
  );
}
