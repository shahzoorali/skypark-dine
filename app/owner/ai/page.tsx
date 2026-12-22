import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { EFFORTS, LIMITS, MODELS, aiSettings, modelLabel } from '@/lib/aiSettings';
import { OwnerNav } from '@/components/OwnerNav';
import { AiLimitsForm, AiSettingsForm } from '@/components/OwnerAi';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'AI settings — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : undefined);

export default async function OwnerAiPage() {
  const admin = await requireOwner('manager');
  const s = await aiSettings(true);
  const changed = when(s.updatedAt);
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/ai" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">AI settings</h1>
          <p className="owner__sub">
            {changed ? `Last changed ${changed} by ${s.updatedBy}.` : 'Using the defaults.'} Defaults: {modelLabel(s.defaults.botModel)} ({s.defaults.botEffort}) for the waiter, {modelLabel(s.defaults.memoryModel)} for memory.
          </p>
        </div>
      </header>
      <AiSettingsForm
        models={MODELS.map(m => ({ id: m.id, label: m.label, note: m.note }))}
        efforts={[...EFFORTS]}
        current={{ botModel: s.botModel, botEffort: s.botEffort, memoryModel: s.memoryModel, waiterOff: s.waiterOff }}
        canSave={admin.role === 'owner'}
      />
      <AiLimitsForm current={{ perTable: s.perTable, perAddress: s.perAddress }} limits={LIMITS} canSave={admin.role === 'owner'} />
    </main>
  );
}
