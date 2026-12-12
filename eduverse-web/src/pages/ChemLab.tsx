import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Beaker, BookOpen, Calculator, FlaskConical, Grid3x3, Library as LibIcon, Save, Store, TestTube2, X } from 'lucide-react';
import Bench, { BenchState, emptyBench } from '../components/chem/Bench';
import Curriculum from '../components/chem/Curriculum';
import Library from '../components/chem/Library';
import Periodic from '../components/chem/Periodic';
import Saved from '../components/chem/Saved';
import { ChemCtx } from '../components/chem/shared';
import Titration, { TitState, defaultTit } from '../components/chem/Titration';
import Tools from '../components/chem/Tools';
import { Empty, Loading, PageHeader, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { LabItem, reagentFromRequest } from '../lib/lab';

type Tab = 'bench' | 'titration' | 'tools' | 'periodic' | 'library' | 'curriculum' | 'saved';

export default function ChemLab() {
  const { t, lang } = usePrefs();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [lab, setLab] = useState<LabItem | null>(null);
  const [ctx, setCtx] = useState<ChemCtx | null>(null);
  const [elements, setElements] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('bench');
  const [bench, setBench] = useState<BenchState>(emptyBench());
  const [tit, setTit] = useState<TitState>(defaultTit());
  const [exp, setExp] = useState<any>(null);          // aktif müfredat deneyi
  const [libSub, setLibSub] = useState<any>(undefined);
  const [savedKey, setSavedKey] = useState(0);
  const opened = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const d = await api.get<LabItem>('/labs/chemistry', { lang });
        setLab(d);
        if (!d.installed && user?.role !== 'admin') return;
        const [subs, inds, els, meta] = await Promise.all([
          api.get('/labs/chemistry/substances', { lang }), api.get('/labs/chemistry/indicators'),
          api.get('/labs/chemistry/elements'), api.get('/labs/chemistry/meta', { lang })]);
        const list = subs.substances || subs.items || subs;
        setCtx({ substances: list, byId: Object.fromEntries(list.map((s: any) => [s.id, s])), indicators: inds.indicators, meta });
        setElements(els.elements);
        if (!opened.current && d.installed) { opened.current = true; api.post('/labs/chemistry/open').catch(() => {}); }
      } catch (e: any) { setError(e.message); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  function applyRequest(kind: string, rq: any) {
    if (kind === 'mix') { setBench({ reagents: rq.reagents.map(reagentFromRequest), temp: String(rq.temperature_c ?? 25), indicator: rq.indicator ?? 'universal' }); setTab('bench'); }
    else if (kind === 'titration') {
      setTit({ analyte: rq.analyte.substance, va: String(rq.analyte.volume_ml), ca: String(rq.analyte.concentration_m), titrant: rq.titrant.substance, ct: String(rq.titrant.concentration_m),
        indicator: rq.indicator || '', observed: rq.observed_endpoint_ml ? String(rq.observed_endpoint_ml) : '' });
      setTab('titration');
    } else if (kind === 'flame') { setLibSub('flame'); setTab('library'); }
  }
  const startExperiment = (e: any) => { setExp({ ...e, step: 1 }); applyRequest(e.kind, e.request || {}); };
  const replay = (e: any) => { if (e.kind === 'mix' || e.kind === 'titration') applyRequest(e.kind, e.payload); };

  if (error) return <Empty icon={<FlaskConical className="h-10 w-10" />} title={error} action={<Link to="/labs" className="btn-primary"><Store className="h-4 w-4" />{t('lab.toStore')}</Link>} />;
  if (!lab) return <Loading />;
  if (!lab.installed && user?.role !== 'admin') {
    return (
      <Empty icon={<FlaskConical className="h-12 w-12 text-teal-500" />} title={t('lab.notInstalled')} hint={t('lab.notInstalledHint')}
        action={<button className="btn-primary" onClick={() => nav('/labs')}><Store className="h-4 w-4" />{t('lab.toStore')}</button>} />
    );
  }
  if (!ctx) return <Loading />;

  return (
    <div>
      <PageHeader title={lab.name} subtitle={lab.tagline}
        actions={<Link to="/labs" className="btn-secondary"><Store className="h-4 w-4" />{t('lab.store')}</Link>} />
      {exp && (
        <div className="card mb-4 border-brand-300 bg-brand-50 dark:border-brand-700 dark:bg-brand-900/20">
          <div className="flex items-start gap-2">
            <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{exp.title}</div>
              <p className="text-sm">{exp.goal}</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-slate-600 dark:text-slate-300">{exp.questions?.map((q: string, i: number) => <li key={i}>{q}</li>)}</ul>
              {exp.follow_up && <button className="btn-secondary mt-2 !py-1" onClick={() => { applyRequest(exp.kind, exp.follow_up); setExp({ ...exp, step: 2 }); toast.ok(t('lab.step2Loaded')); }}>{t('lab.nextStep')}</button>}
            </div>
            <button className="btn-ghost !p-1" onClick={() => setExp(null)}><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}
      <Tabs<Tab> value={tab} onChange={(v) => { setTab(v); if (v !== 'library') setLibSub(undefined); }} items={[
        { id: 'bench', label: t('lab.tab.bench') }, { id: 'titration', label: t('lab.tab.titration') }, { id: 'tools', label: t('lab.tab.tools') },
        { id: 'periodic', label: t('lab.tab.periodic') }, { id: 'library', label: t('lab.tab.library') },
        { id: 'curriculum', label: t('lab.tab.curriculum') }, { id: 'saved', label: t('lab.tab.saved') }]} />
      {tab === 'bench' && <Bench ctx={ctx} state={bench} setState={setBench} onSaved={() => setSavedKey((k) => k + 1)} />}
      {tab === 'titration' && <Titration ctx={ctx} state={tit} setState={setTit} onSaved={() => setSavedKey((k) => k + 1)} />}
      {tab === 'tools' && <Tools />}
      {tab === 'periodic' && <Periodic elements={elements} />}
      {tab === 'library' && <Library key={libSub || 'x'} ctx={ctx} initialSub={libSub} />}
      {tab === 'curriculum' && <Curriculum onLoad={startExperiment} />}
      {tab === 'saved' && <Saved ctx={ctx} refreshKey={savedKey} onReplay={replay} />}
    </div>
  );
}
