import { useState } from 'react';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { fmt, pretty } from '../../lib/lab';
import { Spinner } from '../ui';

function useCall<T = any>() {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<T | null>(null);
  const [err, setErr] = useState('');
  const call = async (path: string, body: any) => {
    setBusy(true); setErr('');
    try { setRes(await api.post(path, body)); } catch (e: any) { setErr(e.message); setRes(null); } finally { setBusy(false); }
  };
  return { busy, res, err, call };
}
const Err = ({ e }: { e: string }) => (e ? <div className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-200">{e}</div> : null);
const split = (s: string) => s.split(/\s*\+\s*/).map((x) => x.trim()).filter(Boolean);

function Balance() {
  const { t } = usePrefs();
  const [l, setL] = useState('Fe + O2'); const [r, setR] = useState('Fe2O3');
  const { busy, res, err, call } = useCall<any>();
  return (
    <div className="card">
      <h3 className="mb-1 font-semibold">{t('lab.tool.balance')}</h3><p className="mb-3 text-xs text-slate-500">{t('lab.tool.balanceHint')}</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]">
        <input className="input font-mono" value={l} onChange={(e) => setL(e.target.value)} /><span className="self-center text-center">→</span>
        <input className="input font-mono" value={r} onChange={(e) => setR(e.target.value)} />
      </div>
      <button className="btn-primary mt-2" onClick={() => call('/labs/chemistry/balance', { reactants: split(l), products: split(r) })} disabled={busy}>{busy && <Spinner className="text-white" />}{t('lab.tool.run')}</button>
      {res && <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-lg dark:bg-emerald-900/30">{res.equation}</div>}<Err e={err} />
    </div>
  );
}

function MolarMass() {
  const { t } = usePrefs();
  const [f, setF] = useState('CuSO4.5H2O');
  const { busy, res, err, call } = useCall<any>();
  return (
    <div className="card">
      <h3 className="mb-1 font-semibold">{t('lab.tool.molar')}</h3><p className="mb-3 text-xs text-slate-500">{t('lab.tool.molarHint')}</p>
      <div className="flex gap-2"><input className="input font-mono" value={f} onChange={(e) => setF(e.target.value)} />
        <button className="btn-primary" onClick={() => call('/labs/chemistry/molar-mass', { formula: f })} disabled={busy}>{busy ? <Spinner className="text-white" /> : t('lab.tool.run')}</button></div>
      {res && (<div className="mt-3 text-sm"><div className="text-lg font-semibold">{res.formula} — {fmt(res.molar_mass, 3)} g/mol</div>
        {res.composition.map((c: any) => (
          <div key={c.symbol} className="mt-1 flex items-center gap-2"><span className="w-10 font-medium">{c.symbol}×{c.count}</span>
            <div className="h-2 flex-1 overflow-hidden rounded bg-slate-200 dark:bg-slate-800"><div className="h-full bg-brand-500" style={{ width: `${c.mass_fraction * 100}%` }} /></div>
            <span className="w-14 text-right text-slate-500">{fmt(c.mass_fraction * 100, 2)}%</span></div>))}</div>)}<Err e={err} />
    </div>
  );
}

function Stoich() {
  const { t } = usePrefs();
  const [l, setL] = useState('Al + H2SO4'); const [r, setR] = useState('Al2(SO4)3 + H2');
  const [amt, setAmt] = useState<Record<string, { v: string; u: string }>>({ Al: { v: '5.4', u: 'g' }, H2SO4: { v: '0.2', u: 'mol' } });
  const { busy, res, err, call } = useCall<any>();
  const reactants = split(l);
  const run = () => {
    const amounts: any = {};
    reactants.forEach((x) => { const a = amt[x] || { v: '1', u: 'g' }; amounts[x] = { [a.u]: +a.v }; });
    call('/labs/chemistry/stoichiometry', { reactants, products: split(r), amounts });
  };
  return (
    <div className="card lg:col-span-2">
      <h3 className="mb-1 font-semibold">{t('lab.tool.stoich')}</h3><p className="mb-3 text-xs text-slate-500">{t('lab.tool.stoichHint')}</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]"><input className="input font-mono" value={l} onChange={(e) => setL(e.target.value)} /><span className="self-center text-center">→</span><input className="input font-mono" value={r} onChange={(e) => setR(e.target.value)} /></div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {reactants.map((x) => { const a = amt[x] || { v: '1', u: 'g' };
          return (<div key={x}><label className="label">{pretty(x)}</label><div className="flex gap-1">
            <input className="input" type="number" step="any" value={a.v} onChange={(e) => setAmt({ ...amt, [x]: { ...a, v: e.target.value } })} />
            <select className="input !w-20" value={a.u} onChange={(e) => setAmt({ ...amt, [x]: { ...a, u: e.target.value } })}><option value="g">g</option><option value="mol">mol</option></select></div></div>); })}
      </div>
      <button className="btn-primary mt-2" onClick={run} disabled={busy}>{busy && <Spinner className="text-white" />}{t('lab.tool.run')}</button><Err e={err} />
      {res && (
        <div className="mt-3 space-y-2 text-sm">
          <div className="rounded-lg bg-emerald-50 p-3 text-lg dark:bg-emerald-900/30">{res.balanced}</div>
          <div><b>{t('lab.tool.limiting')}:</b> {pretty(res.limiting_reagent)} <span className="text-slate-500">(ξ = {fmt(res.extent_mol, 5)} mol)</span></div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800"><b>{t('lab.tool.theoretical')}</b>
              {Object.entries(res.theoretical_yield).map(([k, v]: any) => <div key={k}>{pretty(k)}: {fmt(v.mass_g, 4)} g · {fmt(v.moles, 5)} mol</div>)}</div>
            <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800"><b>{t('lab.tool.excess')}</b>
              {Object.entries(res.excess_remaining).map(([k, v]: any) => <div key={k}>{pretty(k)}: {fmt(v.mass_g, 4)} g · {fmt(v.moles, 5)} mol</div>)}</div>
          </div>
        </div>)}
    </div>
  );
}

function Dilution() {
  const { t } = usePrefs();
  const [v, setV] = useState({ c1: '12', v1: '10', c2: '1', v2: '' });
  const { busy, res, err, call } = useCall<any>();
  const f = (k: keyof typeof v, label: string) => <div><label className="label">{label}</label><input className="input" type="number" step="any" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>;
  return (
    <div className="card">
      <h3 className="mb-1 font-semibold">{t('lab.tool.dilution')}</h3><p className="mb-3 text-xs text-slate-500">C₁V₁ = C₂V₂ — {t('lab.tool.dilutionHint')}</p>
      <div className="grid grid-cols-2 gap-2">{f('c1', 'C₁ (M)')}{f('v1', 'V₁ (mL)')}{f('c2', 'C₂ (M)')}{f('v2', 'V₂ (mL)')}</div>
      <button className="btn-primary mt-2" onClick={() => call('/labs/chemistry/dilution', Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '').map(([k, x]) => [k, +x])))} disabled={busy}>{busy && <Spinner className="text-white" />}{t('lab.tool.run')}</button>
      {res && <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-900/30">{t('lab.tool.solved')}: <b>{res.solved}</b> = {fmt(res[res.solved], 4)} · {t('lab.tool.water')}: <b>{fmt(res.water_to_add, 2)} mL</b></div>}<Err e={err} />
    </div>
  );
}

function Prep() {
  const { t } = usePrefs();
  const [f, setF] = useState('NaCl'); const [m, setM] = useState('0.5'); const [vol, setVol] = useState('250');
  const { busy, res, err, call } = useCall<any>();
  return (
    <div className="card">
      <h3 className="mb-1 font-semibold">{t('lab.tool.prep')}</h3><p className="mb-3 text-xs text-slate-500">{t('lab.tool.prepHint')}</p>
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label">{t('lab.formula')}</label><input className="input font-mono" value={f} onChange={(e) => setF(e.target.value)} /></div>
        <div><label className="label">{t('lab.conc')} (M)</label><input className="input" type="number" step="any" value={m} onChange={(e) => setM(e.target.value)} /></div>
        <div><label className="label">{t('lab.volume')} (mL)</label><input className="input" type="number" value={vol} onChange={(e) => setVol(e.target.value)} /></div>
      </div>
      <button className="btn-primary mt-2" onClick={() => call('/labs/chemistry/solution-prep', { formula: f, molarity: +m, volume_ml: +vol })} disabled={busy}>{busy && <Spinner className="text-white" />}{t('lab.tool.run')}</button>
      {res && <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm dark:bg-emerald-900/30"><div className="text-lg font-semibold">{fmt(res.mass_g, 4)} g {pretty(res.formula)}</div><div>{fmt(res.moles, 5)} mol · M = {fmt(res.molar_mass, 3)} g/mol</div><div className="mt-1 text-slate-600 dark:text-slate-300">{res.procedure}</div></div>}<Err e={err} />
    </div>
  );
}

export default function Tools() {
  return <div className="grid gap-4 lg:grid-cols-2"><Balance /><MolarMass /><Stoich /><Dilution /><Prep /></div>;
}
