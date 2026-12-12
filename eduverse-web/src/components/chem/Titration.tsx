import { useState } from 'react';
import { Save } from 'lucide-react';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { fmt, pretty } from '../../lib/lab';
import { Spinner } from '../ui';
import { ChemCtx, Stat, SubstancePicker, Swatch } from './shared';

export interface TitState { analyte: string; va: string; ca: string; titrant: string; ct: string; indicator: string; observed: string }
export const defaultTit = (): TitState => ({ analyte: 'HCl', va: '25', ca: '0.1', titrant: 'NaOH', ct: '0.1', indicator: 'phenolphthalein', observed: '' });

export function TitrationChart({ data }: { data: any }) {
  const { t } = usePrefs();
  const W = 640, H = 340, L = 44, R = 14, T = 14, B = 38;
  const curve: any[] = data.curve;
  const vmax = curve[curve.length - 1].v_ml || 1;
  const X = (v: number) => L + (v / vmax) * (W - L - R);
  const Y = (p: number) => T + (1 - Math.max(0, Math.min(14, p)) / 14) * (H - T - B);
  const d = curve.map((p, i) => `${i ? 'L' : 'M'}${X(p.v_ml).toFixed(1)},${Y(p.ph).toFixed(1)}`).join(' ');
  const [hover, setHover] = useState<any>(null);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-slate-500"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const v = ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * vmax;
          if (v < 0 || v > vmax) return setHover(null);
          setHover(curve.reduce((a, b) => (Math.abs(b.v_ml - v) < Math.abs(a.v_ml - v) ? b : a)));
        }} onMouseLeave={() => setHover(null)}>
        {[0, 2, 4, 6, 8, 10, 12, 14].map((p) => (
          <g key={p}><line x1={L} x2={W - R} y1={Y(p)} y2={Y(p)} stroke="currentColor" strokeOpacity=".15" /><text x={L - 6} y={Y(p) + 4} textAnchor="end" fontSize="11" fill="currentColor">{p}</text></g>
        ))}
        {Array.from({ length: 6 }, (_, i) => (vmax * i) / 5).map((v) => (
          <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke="currentColor" strokeOpacity=".1" /><text x={X(v)} y={H - B + 16} textAnchor="middle" fontSize="11" fill="currentColor">{fmt(v, 1)}</text></g>
        ))}
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="currentColor">{t('lab.titrantVolume')} (mL)</text>
        <text x="12" y={H / 2} transform={`rotate(-90 12 ${H / 2})`} textAnchor="middle" fontSize="12" fill="currentColor">pH</text>
        {/* indikatör rengi şeridi */}
        {curve.slice(1).map((p, i) => <rect key={i} x={X(curve[i].v_ml)} y={H - B - 7} width={Math.max(1, X(p.v_ml) - X(curve[i].v_ml) + 0.6)} height="7" fill={p.indicator_hex} />)}
        <path d={d} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinejoin="round" />
        {data.half_equivalence?.map((h: any, i: number) => <g key={'h' + i}><circle cx={X(h.v_ml)} cy={Y(h.ph)} r="4" fill="#f59e0b" /><title>{`pH ≈ pKa: ${fmt(h.ph, 2)}`}</title></g>)}
        {data.equivalence_points?.map((e: any, i: number) => (
          <g key={'e' + i}>
            <line x1={X(e.v_ml)} x2={X(e.v_ml)} y1={T} y2={H - B} stroke="#ef4444" strokeDasharray="4 3" strokeOpacity={e.sharp ? 0.8 : 0.3} />
            <circle cx={X(e.v_ml)} cy={Y(e.ph)} r="5" fill="#ef4444" />
          </g>
        ))}
        {hover && <g><circle cx={X(hover.v_ml)} cy={Y(hover.ph)} r="4" fill="#fff" stroke="#6366f1" strokeWidth="2" /></g>}
      </svg>
      {hover && <div className="absolute right-2 top-2 rounded bg-slate-900/80 px-2 py-1 text-xs text-white">{fmt(hover.v_ml, 2)} mL · pH {fmt(hover.ph, 2)} <Swatch hex={hover.indicator_hex} size={10} /></div>}
      <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
        <span><span className="inline-block h-2 w-2 rounded-full bg-red-500" /> {t('lab.eqPoint')}</span>
        <span><span className="inline-block h-2 w-2 rounded-full bg-amber-500" /> {t('lab.halfEq')}</span>
        <span>{t('lab.indStrip')}</span>
      </div>
    </div>
  );
}

export default function Titration({ ctx, state, setState, onSaved }: { ctx: ChemCtx; state: TitState; setState: (s: TitState) => void; onSaved: () => void }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState('');
  const set = (p: Partial<TitState>) => setState({ ...state, ...p });
  const solOnly = (s: any) => s.forms.includes('solution') && ['acid', 'base', 'salt'].includes(s.kind);
  const strong = (s: any) => s.forms.includes('solution') && ['acid', 'base'].includes(s.kind);
  const body = () => ({
    analyte: { substance: state.analyte, volume_ml: +state.va, concentration_m: +state.ca },
    titrant: { substance: state.titrant, concentration_m: +state.ct },
    indicator: state.indicator || undefined, points: 120, observed_endpoint_ml: state.observed ? +state.observed : undefined,
  });
  async function run() {
    setBusy(true); setErr('');
    try { setRes(await api.post('/labs/chemistry/titration', body())); } catch (e: any) { setErr(e.message); setRes(null); } finally { setBusy(false); }
  }
  async function save() {
    const title = window.prompt(t('lab.saveTitle'), `${pretty(state.analyte)} / ${pretty(state.titrant)}`);
    if (!title) return;
    try { await api.post('/labs/chemistry/experiments', { title, kind: 'titration', payload: body(), result: { ...res, curve: res.curve.filter((_: any, i: number) => i % 2 === 0) } }); toast.ok(t('lab.saved')); onSaved(); }
    catch (e: any) { toast.err(e.message); }
  }
  const ea = res?.endpoint_analysis;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="card space-y-3">
        <div><label className="label">{t('lab.analyte')} ({t('lab.inFlask')})</label><SubstancePicker ctx={ctx} value={state.analyte} onChange={(v) => set({ analyte: v })} filter={solOnly} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">{t('lab.volume')} (mL)</label><input className="input" type="number" value={state.va} onChange={(e) => set({ va: e.target.value })} /></div>
          <div><label className="label">{t('lab.conc')} (M)</label><input className="input" type="number" step="any" value={state.ca} onChange={(e) => set({ ca: e.target.value })} /></div>
        </div>
        <div><label className="label">{t('lab.titrant')} ({t('lab.inBurette')})</label><SubstancePicker ctx={ctx} value={state.titrant} onChange={(v) => set({ titrant: v })} filter={strong} /></div>
        <div><label className="label">{t('lab.conc')} (M)</label><input className="input" type="number" step="any" value={state.ct} onChange={(e) => set({ ct: e.target.value })} /></div>
        <div><label className="label">{t('lab.indicator')}</label>
          <select className="input" value={state.indicator} onChange={(e) => set({ indicator: e.target.value })}>
            <option value="">{t('lab.none')}</option><option value="universal">{t('lab.universal')}</option>
            {ctx.indicators.map((i: any) => <option key={i.id} value={i.id}>{i.name?.[lang] || i.name?.en} (pKa {i.pka})</option>)}
          </select></div>
        <div><label className="label">{t('lab.observedEnd')} (mL)</label><input className="input" type="number" step="any" placeholder={t('lab.optional')} value={state.observed} onChange={(e) => set({ observed: e.target.value })} /></div>
        <button className="btn-primary w-full" onClick={run} disabled={busy}>{busy && <Spinner className="text-white" />}{t('lab.titrate')}</button>
        {err && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-200">{err}</div>}
      </div>

      <div className="min-w-0 space-y-4">
        {res ? (<>
          <div className="card">
            <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">{t('lab.curve')} <span className="text-xs font-normal text-slate-500">({res.type})</span></h3>
              <button className="btn-secondary !py-1" onClick={save}><Save className="h-4 w-4" />{t('lab.save')}</button></div>
            <TitrationChart data={res} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={t('lab.initialPh')} value={fmt(res.initial_ph, 2)} />
            <Stat label={t('lab.eqVolume')} value={fmt(res.equivalence_volume_ml, 2)} unit="mL" />
            <Stat label={t('lab.analyteMoles')} value={fmt(res.analyte.moles, 5)} unit="mol" />
            <Stat label={t('lab.protons')} value={res.analyte.proton_equivalents_per_mol} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card">
              <h3 className="mb-2 font-semibold">{t('lab.eqPoints')}</h3>
              {res.equivalence_points.map((e: any) => (
                <div key={e.index} className="flex justify-between border-b border-slate-100 py-1 text-sm last:border-0 dark:border-slate-800">
                  <span>#{e.index} — {fmt(e.v_ml, 2)} mL</span><span>pH {fmt(e.ph, 2)} {!e.sharp && <em className="text-xs text-slate-500">({t('lab.notSharp')})</em>}</span>
                </div>
              ))}
              {res.half_equivalence?.length > 0 && <>
                <h4 className="mb-1 mt-3 text-sm font-semibold">{t('lab.halfEq')}</h4>
                {res.half_equivalence.map((h: any, i: number) => <div key={i} className="flex justify-between text-sm"><span>{fmt(h.v_ml, 2)} mL</span><span>pH ≈ pKa = {fmt(h.ph, 2)}</span></div>)}
              </>}
            </div>
            <div className="card">
              <h3 className="mb-2 font-semibold">{t('lab.recInd')}</h3>
              <div className="flex flex-wrap gap-2">
                {res.recommended_indicators.map((id: string) => {
                  const ind = ctx.indicators.find((x: any) => x.id === id);
                  return <button key={id} className="btn-secondary !py-1 text-xs" onClick={() => set({ indicator: id })}><Swatch hex={ind?.acid_color} size={10} /><Swatch hex={ind?.base_color} size={10} />{ind?.name?.[lang] || id}</button>;
                })}
              </div>
              {ea && (
                <div className="mt-3 rounded-lg bg-slate-100 p-2 text-sm dark:bg-slate-800">
                  <div className="font-medium">{t('lab.endpointAnalysis')}</div>
                  <div>{t('lab.calcConc')}: {fmt(ea.calculated_analyte_molarity, 4)} M</div>
                  <div>{t('lab.trueConc')}: {fmt(ea.true_analyte_molarity, 4)} M</div>
                  <div>{t('lab.relError')}: {fmt(ea.relative_error_percent, 2)} %</div>
                </div>
              )}
            </div>
          </div>
        </>) : <div className="card py-16 text-center text-sm text-slate-500">{t('lab.titHint')}</div>}
      </div>
    </div>
  );
}
