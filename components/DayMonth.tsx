'use client';

export type DM = { day: number; month: number };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Day and month pickers; we never ask for the year. */
export function DayMonth({ value, onChange, label }: { value?: DM; onChange: (v: DM) => void; label: string }) {
  const month = value?.month ?? 0, day = value?.day ?? 0;
  return (
    <div className="pj__dm" role="group" aria-label={label}>
      <select value={day} onChange={e => onChange({ day: Number(e.target.value), month })} aria-label="Day">
        <option value={0} disabled>Day</option>
        {Array.from({ length: month ? DAYS_IN[month - 1] : 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
      </select>
      <select value={month} onChange={e => { const m = Number(e.target.value); onChange({ month: m, day: Math.min(day, DAYS_IN[m - 1]) }); }} aria-label="Month">
        <option value={0} disabled>Month</option>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
    </div>
  );
}
