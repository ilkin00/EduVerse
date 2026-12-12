import { useState } from 'react';
import { usePrefs } from '../../context/PrefsContext';
import { fmt } from '../../lib/lab';

const CAT: Record<string, string> = {
  'alkali metal': 'bg-red-200 text-red-900 dark:bg-red-900/60 dark:text-red-100',
  'alkaline earth metal': 'bg-orange-200 text-orange-900 dark:bg-orange-900/60 dark:text-orange-100',
  'transition metal': 'bg-yellow-200 text-yellow-900 dark:bg-yellow-900/50 dark:text-yellow-100',
  'post-transition metal': 'bg-lime-200 text-lime-900 dark:bg-lime-900/50 dark:text-lime-100',
  metalloid: 'bg-teal-200 text-teal-900 dark:bg-teal-900/60 dark:text-teal-100',
  nonmetal: 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100',
  halogen: 'bg-cyan-200 text-cyan-900 dark:bg-cyan-900/60 dark:text-cyan-100',
  'noble gas': 'bg-indigo-200 text-indigo-900 dark:bg-indigo-900/60 dark:text-indigo-100',
  lanthanide: 'bg-pink-200 text-pink-900 dark:bg-pink-900/60 dark:text-pink-100',
  actinide: 'bg-fuchsia-200 text-fuchsia-900 dark:bg-fuchsia-900/60 dark:text-fuchsia-100',
};

export default function Periodic({ elements }: { elements: any[] }) {
  const { t, lang } = usePrefs();
  const [sel, setSel] = useState<any>(elements.find((e) => e.symbol === 'Fe') || elements[0]);
  const [cat, setCat] = useState('');
  const pos = (e: any): [number, number] => {
    if (e.group) return [e.period, e.group];
    const f = e.category === 'lanthanide' ? 57 : 89;
    return [e.category === 'lanthanide' ? 9 : 10, 3 + (e.number - f)];
  };
  const name = (e: any) => (lang === 'tr' ? e.name_tr : e.name_en);
  const cell = (e: any) => {
    const [r, c] = pos(e);
    const dim = cat && e.category !== cat;
    return (
      <button key={e.number} onClick={() => setSel(e)} style={{ gridRow: r, gridColumn: c }} title={name(e)}
        className={`flex aspect-square min-w-0 flex-col items-center justify-center rounded text-[9px] leading-none transition sm:text-xs ${CAT[e.category] || ''} ${dim ? 'opacity-20' : ''} ${sel?.number === e.number ? 'ring-2 ring-slate-900 dark:ring-white' : ''} hover:scale-110`}>
        <span className="hidden text-[8px] opacity-70 sm:block">{e.number}</span>
        <span className="text-[11px] font-bold sm:text-sm">{e.symbol}</span>
      </button>
    );
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
      <div className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap gap-1">
          {Object.keys(CAT).map((k) => (
            <button key={k} onClick={() => setCat(cat === k ? '' : k)} className={`rounded px-2 py-0.5 text-[11px] ${CAT[k]} ${cat && cat !== k ? 'opacity-40' : ''}`}>{t(`lab.cat.${k.replace(/ /g, '_')}`)}</button>
          ))}
        </div>
        <div className="grid min-w-[560px] gap-[3px]" style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))', gridTemplateRows: 'repeat(7, auto) 10px repeat(2, auto)' }}>
          {elements.map(cell)}
          <div style={{ gridRow: 6, gridColumn: 3 }} className="flex items-center justify-center rounded bg-pink-100/60 text-[9px] text-pink-800 dark:bg-pink-900/20 dark:text-pink-200">57–71</div>
          <div style={{ gridRow: 7, gridColumn: 3 }} className="flex items-center justify-center rounded bg-fuchsia-100/60 text-[9px] text-fuchsia-800 dark:bg-fuchsia-900/20 dark:text-fuchsia-200">89–103</div>
        </div>
      </div>
      {sel && (
        <div className="card h-fit">
          <div className="flex items-start justify-between">
            <div><div className="text-4xl font-bold">{sel.symbol}</div><div className="text-lg">{name(sel)}</div></div>
            <div className="text-right text-sm text-slate-500">Z = {sel.number}</div>
          </div>
          <dl className="mt-3 space-y-1 text-sm">
            {[
              [t('lab.el.mass'), `${fmt(sel.atomic_mass, 4)} u`],
              [t('lab.el.cat'), t(`lab.cat.${sel.category.replace(/ /g, '_')}`)],
              [t('lab.el.group'), sel.group ?? '—'], [t('lab.el.period'), sel.period],
              [t('lab.el.en'), sel.electronegativity ?? '—'],
              [t('lab.el.state'), t(`lab.state.${sel.state_stp}`)],
              [t('lab.el.config'), sel.electron_configuration],
              ...(sel.radioactive ? [[t('lab.el.radio'), '☢']] : []),
            ].map(([k, v]: any) => <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1 dark:border-slate-800"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
          </dl>
        </div>
      )}
    </div>
  );
}
