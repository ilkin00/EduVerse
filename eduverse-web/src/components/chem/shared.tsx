import { useMemo, useState } from 'react';
import { usePrefs } from '../../context/PrefsContext';
import { HAZARD_ICON, KIND_ORDER, Substance, pretty } from '../../lib/lab';

export interface ChemCtx {
  substances: Substance[];
  byId: Record<string, Substance>;
  indicators: any[];
  meta: any;
}

export function HazardChips({ codes, meta }: { codes: string[]; meta?: any }) {
  if (!codes?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {codes.map((c) => (
        <span key={c} title={meta?.hazard_labels?.[c] || c} className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
          {HAZARD_ICON[c] || '⚠'} {meta?.hazard_labels?.[c] || c}
        </span>
      ))}
    </div>
  );
}

/** Aranabilir madde seçici (kategoriye göre gruplu). */
export function SubstancePicker({ ctx, value, onChange, filter }: {
  ctx: ChemCtx; value: string; onChange: (id: string) => void; filter?: (s: Substance) => boolean;
}) {
  const { t } = usePrefs();
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const list = ctx.substances.filter((s) => (!filter || filter(s)) &&
      (!ql || s.id.toLowerCase().includes(ql) || s.name.toLowerCase().includes(ql) || Object.values(s.names || {}).some((n) => n.toLowerCase().includes(ql))));
    const m: Record<string, Substance[]> = {};
    list.forEach((s) => { (m[s.kind] ||= []).push(s); });
    return KIND_ORDER.filter((k) => m[k]).map((k) => ({ kind: k, items: m[k] }));
  }, [ctx.substances, q, filter]);
  return (
    <div className="flex gap-1">
      <input className="input !w-24 shrink-0" placeholder={t('lab.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {!value && <option value="">{t('lab.pick')}</option>}
        {value && !groups.some((g) => g.items.some((s) => s.id === value)) && <option value={value}>{pretty(value)}</option>}
        {groups.map((g) => (
          <optgroup key={g.kind} label={t(`lab.kind.${g.kind}`)}>
            {g.items.map((s) => <option key={s.id} value={s.id}>{pretty(s.id)} — {s.name}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

export function Stat({ label, value, unit, hint }: { label: string; value: any; unit?: string; hint?: string }) {
  return (
    <div className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800" title={hint}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-lg font-semibold">{value}{unit && <span className="ml-1 text-xs font-normal text-slate-500">{unit}</span>}</div>
    </div>
  );
}

export function Swatch({ hex, size = 14 }: { hex: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full border border-slate-300 align-middle dark:border-slate-600" style={{ background: hex, width: size, height: size }} />;
}

/** 0–14 pH şeridi + işaretçi */
export function PhBar({ ph, hex }: { ph: number; hex?: string }) {
  const stops = ['#e60026', '#f05a28', '#f7941d', '#f9c622', '#d7df23', '#8dc63f', '#39b54a', '#00a79d', '#0072bc', '#2e3192', '#662d91', '#4b1c6f'];
  const pos = Math.max(0, Math.min(14, ph)) / 14 * 100;
  return (
    <div>
      <div className="relative h-4 rounded-full" style={{ background: `linear-gradient(90deg, ${stops.join(',')})` }}>
        <div className="absolute -top-1 h-6 w-1.5 rounded bg-slate-900 ring-2 ring-white dark:bg-white dark:ring-slate-900" style={{ left: `calc(${pos}% - 3px)` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-500">{[0, 2, 4, 6, 8, 10, 12, 14].map((n) => <span key={n}>{n}</span>)}</div>
      {hex && <div className="mt-2 flex items-center gap-2 text-xs"><Swatch hex={hex} size={16} /><span>{hex}</span></div>}
    </div>
  );
}
