import { redirect } from 'next/navigation';
import { workspaceContext } from '@/server/workspace/context';
import { getAISettings } from '@/server/intelligence/service';
import { AISettingsForm } from '@/components/intelligence/settings-form';
import s from '@/components/dashboard/dashboard.module.css';

export default async function Page() {
  const { actor, active } = await workspaceContext();
  if (!active) redirect('/dashboard/workspace');

  const settings = await getAISettings(actor.id, active.id);

  return (
    <>
      <p className={s.kicker}>{active.name}</p>
      <h1>AI Intelligence Settings</h1>
      <AISettingsForm initial={settings} workspaceId={active.id} />
    </>
  );
}
