import { useMemo, useState } from 'react';
import { FlaskConical, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { ReagentRow, fmt, newReagent, pretty, reagentToRequest } from '../../lib/lab';
import { Spinner } from '../ui';
import Beaker from './Beaker';
import { ChemCtx, HazardChips, PhBar, SubstancePicker, Stat, Swatch } from './shared';

export interface BenchState { reagents: ReagentRow[]; temp: string; indicator: string }
export const emptyBench = (): BenchState => ({ reagents: [newReagent('HCl'), newReagent('NaOH')], temp: '25', indicator: 'universal' });

function ReagentEditor({ ctx, r, onChange, onRemove }: { ctx: ChemCtx; r: ReagentRow; onChange: (p: Partial<ReagentRow>) => void; onRemove: () => void }) {
  const { t } = usePrefs();
  const s = ctx.byId[r.substance];
  const forms = s?.forms || ['solution'];
  const pick = (id: string) => {
    const n = ctx.byId[id];
    const form = n?.forms.includes(r.form) ? r.form : (n?.forms[0] || 'solution');
    onChange({ substance: id, form });
  };
  const num = (k: keyof ReagentRow, step = 'any', min = '0') => (
    <input className="input" type="number" min={min} step={step} value={r[k] as string} onChange={(e) => onChange({ [k]: e.target.value } as any)} />
  );
  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><SubstancePicker ctx={ctx} value={r.substance} onChange={pick} /></div>
        <button className="btn-ghost !p-2 text-red-500" onClick={onRemove} title={t('common.delete')}><Trash2 className="h-4 w-4" /></button>
      </div>
      {s && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label className="label">{t('lab.form')}</label>
            <select className="input" value={r.form} onChange={(e) => onChange({ form: e.target.value })}>
              {forms.map((f) => <option key={f} value={f}>{t(`lab.form.${f}`)}</option>)}
            </select>
          </div>
          {r.form === 'solution' && (<>
            <div><label className="label">{t('lab.volume')} (mL)</label>{num('volume_ml')}</div>
            <div><label className="label">{t('lab.conc')} (mol/L)</label>{num('concentration_m')}</div>
            <div className="flex items-end pb-2 text-xs text-slate-500">≤ {s.max_conc_mol_l} M · M = {fmt(s.molar_mass, 2)} g/mol</div>
          </>)}
          {r.form === 'liquid' && <div><label className="label">{t('lab.volume')} (mL)</label>{num('volume_ml')}</div>}
          {r.form === 'solid' && (<>
            <div><label className="label">{t('lab.mass')} (g)</label>{num('mass_g')}</div>
            <div className="flex items-end pb-2 text-xs text-slate-500">M = {fmt(s.molar_mass, 2)} g/mol</div>
          </>)}
          {r.form === 'gas' && <div><label className="label">{t('lab.moles')} (mol)</label>{num('moles')}</div>}
        </div>
      )}
      {s && (s.hazards?.length > 0 || s.note) && (
        <div className="mt-2 space-y-1"><HazardChips codes={s.hazards} meta={ctx.meta} />{s.note && <p className="text-xs text-slate-500">{s.note}</p>}</div>
      )}
    </div>
  );
}

export function MixResult({ res, ctx, bench }: { res: any; ctx: ChemCtx; bench?: BenchState }) {
  const { t } = usePrefs();
  const sol = res.solution || {};
  const precip = [
    ...(res.precipitates || []).map((p: any) => ({ hex: p.hex, amount: Math.min(1, (p.mass_g || 0) / 3) })),
    ...(res.deposits || []).map((p: any) => ({ hex: p.hex, amount: Math.min(1, (p.mass_g || 0) / 3) })),
    ...(res.undissolved_solids || []).map((p: any) => ({ hex: p.hex || '#d6d3d1', amount: Math.min(1, (p.mass_g || 0) / 3) })),
  ];
  const fill = 0.28 + 0.6 * Math.min(1, (res.total_volume_ml || 0) / 500);
  const dissolved = (res.dissolved || []).filter((d: any) => d.species !== 'H^+' || true).slice(0, 14);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <div className="card">
          <Beaker fill={fill} color={sol.visible_hex || sol.color_hex || '#e0f2fe'} opacity={sol.color_hex === '#FFFFFF' && !res.precipitates?.length ? 0.35 : 0.85}
            precip={precip} gas={!!res.gases?.length} tempC={res.temperature_end_c} volumeMl={res.total_volume_ml} />
          <div className="mt-2 text-center text-sm">
            <Swatch hex={sol.visible_hex || sol.color_hex} /> <span className="font-medium">{sol.color_name}</span>
            <div className="text-xs text-slate-500">{t(`lab.clarity.${sol.clarity || 'clear'}`)}</div>
          </div>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="pH" value={fmt(res.ph, 2)} />
            <Stat label="ΔT" value={`${res.delta_t_c > 0 ? '+' : ''}${fmt(res.delta_t_c, 2)}`} unit="°C" />
            <Stat label="ΔH" value={fmt(res.enthalpy_kj, 3)} unit="kJ" hint={res.heat_estimated ? t('lab.heatEstimated') : undefined} />
            <Stat label={t('lab.ionic')} value={fmt(res.ionic_strength, 3)} unit="M" />
          </div>
          {res.heat_estimated && <p className="text-xs text-amber-600">⚠ {t('lab.heatEstimated')}</p>}
          <div className="card"><PhBar ph={res.ph} hex={res.indicator?.hex} />
            {res.indicator && <div className="mt-1 text-xs text-slate-500">{t('lab.indicator')}: {res.indicator.id}</div>}</div>
          <HazardChips codes={res.hazards} meta={ctx.meta} />
          {res.warnings?.map((w: string, i: number) => <div key={i} className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">⚠ {w}</div>)}
        </div>
      </div>

      <div className="card">
        <h3 className="mb-2 font-semibold">{t('lab.observations')}</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">{res.observations?.map((o: any, i: number) => <li key={i}>{o.text}</li>)}</ul>
      </div>

      {res.reactions?.length > 0 && (
        <div className="card">
          <h3 className="mb-2 font-semibold">{t('lab.reactions')}</h3>
          <div className="space-y-2 text-sm">
            {res.reactions.map((r: any, i: number) => (
              <div key={i} className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                <span className="mr-2 rounded bg-brand-100 px-1.5 py-0.5 text-xs text-brand-800 dark:bg-brand-900/50 dark:text-brand-200">{r.type}</span>
                <span className="font-mono">{r.net_ionic || r.molecular}</span>
                {r.delta_e_cell_v != null && <span className="ml-2 text-xs text-slate-500">E°cell = {r.delta_e_cell_v} V</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {(res.precipitates?.length > 0 || res.deposits?.length > 0 || res.gases?.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {(res.precipitates?.length > 0 || res.deposits?.length > 0) && (
            <div className="card">
              <h3 className="mb-2 font-semibold">{t('lab.solids')}</h3>
              {[...(res.precipitates || []), ...(res.deposits || [])].map((p: any, i: number) => (
                <div key={i} className="flex items-center gap-2 border-b border-slate-100 py-1 text-sm last:border-0 dark:border-slate-800">
                  <Swatch hex={p.hex} /><span className="font-medium">{p.formula_pretty || pretty(p.formula)}</span>
                  <span className="text-slate-500">{p.name}</span><span className="ml-auto">{fmt(p.mass_g)} g · {fmt(p.moles, 4)} mol</span>
                </div>
              ))}
            </div>
          )}
          {res.gases?.length > 0 && (
            <div className="card">
              <h3 className="mb-2 font-semibold">{t('lab.gases')}</h3>
              {res.gases.map((g: any, i: number) => (
                <div key={i} className="border-b border-slate-100 py-1 text-sm last:border-0 dark:border-slate-800">
                  <div className="flex gap-2"><span className="font-medium">{g.formula_pretty}</span><span className="text-slate-500">{g.name}</span>
                    <span className="ml-auto">{fmt(g.volume_ml, 1)} mL · {fmt(g.moles, 4)} mol</span></div>
                  {g.test && <div className="text-xs text-slate-500">{g.test}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {dissolved.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">{t('lab.dissolved')}</summary>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            {dissolved.map((d: any) => <div key={d.species} className="flex justify-between"><span>{d.formula_pretty}</span><span className="text-slate-500">{fmt(d.molarity, 4)} M</span></div>)}
          </div>
        </details>
      )}
      <details className="card text-sm">
        <summary className="cursor-pointer font-semibold">{t('lab.model')}</summary>
        <p className="mt-2 text-slate-500">{res.model?.name} · {res.model?.activity}</p>
        <ul className="mt-1 list-disc pl-5 text-slate-500">{res.model?.assumptions?.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
        {!res.converged && <p className="mt-1 text-amber-600">⚠ {t('lab.notConverged')}</p>}
      </details>
    </div>
  );
}

export default function Bench({ ctx, state, setState, onSaved }: { ctx: ChemCtx; state: BenchState; setState: (s: BenchState) => void; onSaved: () => void }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState('');
  const upd = (key: number, p: Partial<ReagentRow>) => setState({ ...state, reagents: state.reagents.map((r) => (r.key === key ? { ...r, ...p } : r)) });
  const request = useMemo(() => ({
    reagents: state.reagents.filter((r) => r.substance).map(reagentToRequest),
    temperature_c: +state.temp || 25, indicator: state.indicator || undefined,
  }), [state]);
  const preview = useMemo(() => {
    const v = state.reagents.reduce((a, r) => a + ((r.form === 'solution' || r.form === 'liquid') && r.substance ? +r.volume_ml || 0 : 0), 0);
    return v;
  }, [state.reagents]);

  async function run() {
    setBusy(true); setErr('');
    try { setRes(await api.post('/labs/chemistry/mix', request, { lang })); }
    catch (e: any) { setErr(e.message); setRes(null); }
    finally { setBusy(false); }
  }
  async function save() {
    const title = window.prompt(t('lab.saveTitle'), request.reagents.map((r: any) => pretty(r.substance)).join(' + '));
    if (!title) return;
    try { await api.post('/labs/chemistry/experiments', { title, kind: 'mix', payload: request, result: res }); toast.ok(t('lab.saved')); onSaved(); }
    catch (e: any) { toast.err(e.message); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{t('lab.reagents')}</h3>
          <button className="btn-secondary !py-1" onClick={() => setState({ ...state, reagents: [...state.reagents, newReagent('')] })} disabled={state.reagents.length >= 12}><Plus className="h-4 w-4" />{t('lab.add')}</button>
        </div>
        {state.reagents.map((r) => <ReagentEditor key={r.key} ctx={ctx} r={r} onChange={(p) => upd(r.key, p)}
          onRemove={() => setState({ ...state, reagents: state.reagents.filter((x) => x.key !== r.key) })} />)}
        <div className="card grid grid-cols-2 gap-3">
          <div><label className="label">{t('lab.temp')} (°C)</label>
            <input className="input" type="number" min="0" max="90" value={state.temp} onChange={(e) => setState({ ...state, temp: e.target.value })} /></div>
          <div><label className="label">{t('lab.indicator')}</label>
            <select className="input" value={state.indicator} onChange={(e) => setState({ ...state, indicator: e.target.value })}>
              <option value="universal">{t('lab.universal')}</option><option value="">{t('lab.none')}</option>
              {ctx.indicators.map((i: any) => <option key={i.id} value={i.id}>{i.name?.[lang] || i.name?.en}</option>)}
            </select></div>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={run} disabled={busy || !request.reagents.length}>{busy ? <Spinner className="text-white" /> : <FlaskConical className="h-4 w-4" />}{t('lab.mix')}</button>
          <button className="btn-secondary" onClick={() => { setState(emptyBench()); setRes(null); setErr(''); }} title={t('lab.reset')}><RotateCcw className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="min-w-0">
        {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-200">{err}</div>}
        {res ? (
          <>
            <div className="mb-3 flex justify-end"><button className="btn-secondary" onClick={save}><Save className="h-4 w-4" />{t('lab.save')}</button></div>
            <MixResult res={res} ctx={ctx} bench={state} />
          </>
        ) : (
          <div className="card flex flex-col items-center py-10 text-center text-slate-500">
            <Beaker fill={0.15 + 0.6 * Math.min(1, preview / 500)} color="#bae6fd" opacity={0.35} volumeMl={preview || null} tempC={+state.temp || 25} />
            <p className="mt-2 text-sm">{t('lab.benchHint')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
