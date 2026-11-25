import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { listTasks } from '@/server/notifications/tasks';
import { WorkspaceFollowUps } from '@/components/follow-ups/workspace-tasks';
import s from '@/components/dashboard/dashboard.module.css';

export const metadata = { title: 'Follow-ups — Growora' };

export default async function FollowUpsPage() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const tasks = await listTasks(actor.id, active.id, { status: 'PENDING' });

  return (
    <>
      <p className={s.kicker}>{active.name}</p>
      <h1>Follow-up Tasks</h1>
      <p className={s.intro}>
        Manage and track pending, upcoming, and completed follow-up milestones for your leads.
      </p>

      <section className={s.panel}>
        <WorkspaceFollowUps workspaceId={active.id} initialTasks={tasks} />
      </section>
    </>
  );
}
