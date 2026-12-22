import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { EFFORTS, LIMITS, MODELS, aiSettings } from '@/lib/aiSettings';
import { getWaiterNotes } from '@/lib/chats';
import { person, when } from '@/lib/owner/format';
import { Instructions, Limits, Models, TestWaiter, WaiterSwitch } from '@/components/admin/Ai';
import { Page } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'AI waiter — Skypark admin', robots: { index: false, follow: false } };

export default async function AiPage() {
  const admin = await requireOwner('manager');
  const [s, notes] = await Promise.all([aiSettings(true), getWaiterNotes()]);
  const canSave = admin.role === 'owner';
  const models = MODELS.map(m => ({ id: m.id, label: m.label, note: m.note }));
  const current = { botModel: s.botModel, botEffort: s.botEffort, memoryModel: s.memoryModel };
  return (
    <Page narrow title="AI waiter" sub={<>{s.updatedAt ? `Settings changed ${when(s.updatedAt)} by ${person(s.updatedBy)}. ` : ''}{canSave ? 'Changes reach guests within 30 seconds.' : 'You can edit the instructions and run tests. Only owners can change the rest.'}</>}>
      <WaiterSwitch off={s.waiterOff} canSave={canSave} />
      <Instructions initial={notes.text} changed={notes.updatedAt ? when(notes.updatedAt) : undefined} />
      <TestWaiter model={current.botModel} label={models.find(m => m.id === current.botModel)?.label ?? current.botModel} effort={current.botEffort} />
      <Limits current={{ perTable: s.perTable, perAddress: s.perAddress }} limits={LIMITS} canSave={canSave} />
      <Models models={models} efforts={[...EFFORTS]} current={current} canSave={canSave} />
    </Page>
  );
}
