import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { fmt, pretty } from '../../lib/lab';
import { Loading, Tabs } from '../ui';
import { ChemCtx, HazardChips, PhBar, Swatch } from './shared';

type Sub = 'substances' | 'ksp' | 'acids' | 'complex' | 'potentials' | 'indicators' | 'flame';

function Table({ head, rows }: { head: string[]; rows: any[][] }) {
  return (
    <div className="card overflow-x-auto !p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-left text-xs uppercase text-slate-500 dark:bg-slate-800"><tr>{head.map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800">{r.map((c, j) => <td key={j} className="px-3 py-1.5">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function IndicatorLab({ ind }: { ind: any }) {
  const { lang, t } = usePrefs();
  const [ph, setPh] = useState(7);
  const [hex, setHex] = useState('');
  useEffect(() => {
    const id = setTimeout(() => api.get(`/labs/chemistry/indicators/${ind.id}/color`, { ph }).then((r) => setHex(r.hex)).catch(() => {}), 120);
    return () => clearTimeout(id);
  }, [ph, ind.id]);
  return (
    <div className="card">
      <div className="flex items-center justify-between"><h4 className="font-semibold">{ind.name?.[lang] || ind.name?.en}</h4><span className="text-xs text-slate-500">pKa {ind.pka} · {ind.transition_range?.join(' – ')}</span></div>
      <div className="my-2 flex items-center gap-2 text-sm"><Swatch hex={ind.acid_color} size={18} /> {ind.acid_name} <span className="text-slate-400">→</span> <Swatch hex={ind.base_color} size={18} /> {ind.base_name}</div>
      <p className="text-xs text-slate-500">{ind.best_for}</p>
      <div className="mt-3 flex items-center gap-3"><input type="range" min="0" max="14" step="0.1" value={ph} onChange={(e) => setPh(+e.target.value)} className="flex-1" />
        <span className="w-16 text-right text-sm">pH {ph.toFixed(1)}</span><span className="h-8 w-8 rounded-full border border-slate-300 dark:border-slate-600" style={{ background: hex || '#fff' }} /></div>
    </div>
  );
}

export default function Library({ ctx, initialSub }: { ctx: ChemCtx; initialSub?: Sub }) {
  const { t, lang } = usePrefs();
  const [sub, setSub] = useState<Sub>(initialSub || 'substances');
  const [consts, setConsts] = useState<any>(null);
  const [flame, setFlame] = useState<any[] | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  useEffect(() => {
    if (['ksp', 'acids', 'complex', 'potentials'].includes(sub) && !consts) api.get('/labs/chemistry/constants').then(setConsts).catch(() => {});
    if (sub === 'flame' && !flame) api.get('/labs/chemistry/flame-tests').then((r) => setFlame(r.flame_tests)).catch(() => {});
  }, [sub]);
  const subs = useMemo(() => ctx.substances.filter((s) => (!kind || s.kind === kind) &&
    (!q || s.id.toLowerCase().includes(q.toLowerCase()) || Object.values(s.names).some((n) => n.toLowerCase().includes(q.toLowerCase())))), [ctx.substances, q, kind]);
  const kinds = Array.from(new Set(ctx.substances.map((s) => s.kind)));
  return (
    <div>
      <Tabs<Sub> value={sub} onChange={setSub} items={[
        { id: 'substances', label: t('lab.lib.substances') }, { id: 'ksp', label: 'Ksp' }, { id: 'acids', label: 'pKa' },
        { id: 'complex', label: t('lab.lib.complex') }, { id: 'potentials', label: t('lab.lib.potentials') },
        { id: 'indicators', label: t('lab.lib.indicators') }, { id: 'flame', label: t('lab.lib.flame') }]} />
      {sub === 'substances' && (<>
        <div className="mb-3 flex gap-2"><input className="input" placeholder={t('lab.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input !w-40" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">{t('lab.all')}</option>{kinds.map((k) => <option key={k} value={k}>{t(`lab.kind.${k}`)}</option>)}</select></div>
        <Table head={[t('lab.formula'), t('lab.name'), t('lab.type'), 'M (g/mol)', t('lab.solubility'), t('lab.hazard')]}
          rows={subs.map((s) => [<b key="f">{pretty(s.id)}</b>, s.names[lang] || s.name, t(`lab.kind.${s.kind}`), fmt(s.molar_mass, 2),
            s.solubility_g_per_100g_water != null ? `${fmt(s.solubility_g_per_100g_water, 2)} g/100 g` : '—', <HazardChips key="h" codes={s.hazards} meta={ctx.meta} />])} />
      </>)}
      {['ksp', 'acids', 'complex', 'potentials'].includes(sub) && !consts && <Loading />}
      {sub === 'ksp' && consts && <><p className="mb-2 text-xs text-slate-500">{consts.note}</p>
        <Table head={[t('lab.solid'), 'Ksp', 'log Ksp', t('lab.basis'), t('lab.color')]} rows={consts.ksp.map((k: any) => [<b key="a">{pretty(k.solid)}</b>, k.ksp.toExponential(2), k.log_ksp, k.basis, <span key="c" className="flex items-center gap-2"><Swatch hex={k.hex} />{k.color}</span>])} /></>}
      {sub === 'acids' && consts && <Table head={[t('lab.acid'), 'pKa']} rows={consts.acid_pKa.map((a: any) => [<b key="a">{pretty(a.acid)}</b>, a.pKa])} />}
      {sub === 'complex' && consts && <Table head={[t('lab.species'), 'log β']} rows={consts.complex_formation.map((c: any) => [<b key="a">{pretty(c.species)}</b>, c.log_beta])} />}
      {sub === 'potentials' && consts && <Table head={[t('lab.couple'), 'E° (V)']} rows={consts.standard_potentials.map((p: any) => [<b key="a">{p.couple}</b>, p.E0_V])} />}
      {sub === 'indicators' && <div className="grid gap-3 md:grid-cols-2">{ctx.indicators.map((i: any) => <IndicatorLab key={i.id} ind={i} />)}</div>}
      {sub === 'flame' && (flame ? <Table head={[t('lab.element'), t('lab.color'), 'λ (nm)']} rows={flame.map((f) => [<b key="a">{f.element}</b>, <span key="c" className="flex items-center gap-2"><Swatch hex={f.hex} size={18} />{f.color?.[lang] || f.color?.en}</span>, f.dominant_wavelength_nm])} /> : <Loading />)}
    </div>
  );
}
