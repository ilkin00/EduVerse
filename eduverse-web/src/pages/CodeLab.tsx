import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Clock, Play, Send, Store, TerminalSquare, XCircle } from 'lucide-react';
import CodeEditor from '../components/code/CodeEditor';
import { Empty, Loading, Modal, PageHeader, Spinner, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { LabItem } from '../lib/lab';
import { formatDate } from '../lib/utils';

type Tab = 'exercises' | 'playground' | 'history';
type Lang = 'python' | 'javascript';
const LANGS: { id: Lang; name: string }[] = [{ id: 'python', name: 'Python 3' }, { id: 'javascript', name: 'JavaScript' }];
const LEVEL_COLOR = ['', 'bg-emerald-100 text-emerald-800', 'bg-sky-100 text-sky-800', 'bg-amber-100 text-amber-800', 'bg-orange-100 text-orange-800', 'bg-rose-100 text-rose-800'];

const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* özel pencere vb. */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* */ } },
};

function VerdictBadge({ v }: { v: string }) {
  const { t } = usePrefs();
  const ok = v === 'accepted';
  return <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
    {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}{t(`lab.code.verdict.${v}`)}</span>;
}

function Pre({ children, title }: { children: any; title?: string }) {
  return (<div>{title && <div className="mb-0.5 text-xs text-slate-500">{title}</div>}
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">{children === '' ? ' ' : children}</pre></div>);
}

function RunOutput({ r }: { r: any }) {
  const { t } = usePrefs();
  const bad = r.status !== 'ok';
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm">
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${bad ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>{t(`lab.code.status.${r.status}`)}</span>
        <span className="flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3 w-3" />{r.time_ms} ms</span>
        {r.exit_code != null && r.exit_code !== 0 && <span className="text-xs text-slate-500">exit {r.exit_code}</span>}
        {r.truncated && <span className="text-xs text-amber-600">{t('lab.code.truncated')}</span>}
      </div>
      <Pre title="stdout">{r.stdout}</Pre>
      {r.stderr && <Pre title="stderr">{r.stderr}</Pre>}
    </div>
  );
}

function LangSelect({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  return <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
    {LANGS.map((l) => <button key={l.id} onClick={() => onChange(l.id)} className={`rounded-md px-3 py-1 text-sm ${value === l.id ? 'bg-white shadow dark:bg-slate-700' : 'text-slate-500'}`}>{l.name}</button>)}
  </div>;
}

function Playground({ starters }: { starters: Record<string, string> }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [lang, setLang] = useState<Lang>((store.get('lab.code.lang') as Lang) || 'python');
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [stdin, setStdin] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const code = codes[lang] ?? store.get(`lab.code.play.${lang}`) ?? starters[lang] ?? '';
  const setCode = (v: string) => { setCodes({ ...codes, [lang]: v }); store.set(`lab.code.play.${lang}`, v); };
  const pick = (l: Lang) => { setLang(l); store.set('lab.code.lang', l); setRes(null); };
  async function run() {
    setBusy(true);
    try { setRes(await api.post('/labs/programming/run', { language: lang, code, stdin, timeout: 5 })); } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-2">
        <div className="flex items-center justify-between"><LangSelect value={lang} onChange={pick} />
          <button className="btn-primary" onClick={run} disabled={busy}>{busy ? <Spinner className="text-white" /> : <Play className="h-4 w-4" />}{t('lab.code.run')}</button></div>
        <CodeEditor value={code} onChange={setCode} onRun={run} minRows={18} />
        <p className="text-xs text-slate-500">{t('lab.code.runHint')}</p>
      </div>
      <div className="space-y-3">
        <div><label className="label">stdin</label><textarea className="input font-mono text-sm" rows={5} value={stdin} onChange={(e) => setStdin(e.target.value)} /></div>
        <div className="card">{res ? <RunOutput r={res} /> : <p className="py-8 text-center text-sm text-slate-500">{t('lab.code.outputHint')}</p>}</div>
      </div>
    </div>
  );
}

function ExerciseView({ id, starters, onBack, onChanged }: { id: string; starters: Record<string, string>; onBack: () => void; onChanged: () => void }) {
  const { t, lang: ui } = usePrefs();
  const toast = useToast();
  const [d, setD] = useState<any>(null);
  const [lang, setLang] = useState<Lang>((store.get('lab.code.lang') as Lang) || 'python');
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [stdin, setStdin] = useState('');
  const [busy, setBusy] = useState('');
  const [run, setRun] = useState<any>(null);
  const [sub, setSub] = useState<any>(null);
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    setD(null); setRun(null); setSub(null); setShowHint(false);
    api.get(`/labs/programming/exercises/${id}`, { lang: ui }).then((r) => {
      setD(r); setStdin(r.examples?.[0]?.input ?? '');
      const init: Record<string, string> = {};
      (['python', 'javascript'] as Lang[]).forEach((l) => {
        init[l] = store.get(`lab.code.draft.${id}.${l}`) ?? (r.last_submission?.language === l ? r.last_submission.code : (r.starters?.[l] ?? starters[l] ?? ''));
      });
      setCodes(init);
      if (!store.get('lab.code.lang') && r.last_submission?.language) setLang(r.last_submission.language);
    }).catch((e) => { toast.err(e.message); onBack(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, ui]);
  if (!d) return <Loading />;
  const code = codes[lang] ?? '';
  const setCode = (v: string) => { setCodes({ ...codes, [lang]: v }); store.set(`lab.code.draft.${id}.${lang}`, v); };
  const pick = (l: Lang) => { setLang(l); store.set('lab.code.lang', l); setRun(null); };
  const reset = () => { if (!window.confirm(t('lab.code.resetConfirm'))) return; store.del(`lab.code.draft.${id}.${lang}`); setCodes({ ...codes, [lang]: d.starters?.[lang] ?? starters[lang] ?? '' }); };

  async function doRun() {
    setBusy('run'); setSub(null);
    try { setRun(await api.post('/labs/programming/run', { language: lang, code, stdin, timeout: 5 })); } catch (e: any) { toast.err(e.message); } finally { setBusy(''); }
  }
  async function doSubmit() {
    setBusy('submit'); setRun(null);
    try { const r = await api.post(`/labs/programming/exercises/${id}/submit`, { language: lang, code }); setSub(r); onChanged();
      if (r.verdict === 'accepted') toast.ok(t('lab.code.verdict.accepted'));
    } catch (e: any) { toast.err(e.message); } finally { setBusy(''); }
  }
  return (
    <div>
      <button className="btn-ghost mb-2 !px-2" onClick={onBack}><ArrowLeft className="h-4 w-4" />{t('lab.code.back')}</button>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-3">
          <div className="card">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{d.title}</h2>
              <span className={`rounded px-1.5 text-xs ${LEVEL_COLOR[d.level]}`}>{t('lab.level')} {d.level}</span>
              {d.solved && <span className="flex items-center gap-0.5 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" />{t('lab.code.solved')}</span>}</div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{d.statement.split('`').map((p: string, i: number) => (i % 2 ? <code key={i} className="rounded bg-slate-100 px-1 dark:bg-slate-800">{p}</code> : p))}</p>
            {d.examples?.map((ex: any, i: number) => (
              <div key={i} className="mt-3 grid grid-cols-2 gap-2"><Pre title={`${t('lab.code.example')} ${i + 1} — ${t('lab.code.input')}`}>{ex.input}</Pre><Pre title={t('lab.code.expected')}>{ex.output}</Pre></div>))}
            <div className="mt-3">{showHint ? <p className="rounded bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">💡 {d.hint}</p>
              : <button className="text-sm text-brand-600 underline" onClick={() => setShowHint(true)}>{t('lab.code.showHint')}</button>}</div>
            <div className="mt-2 text-xs text-slate-500">{t('lab.code.attempts')}: {d.attempts} · {t('lab.code.tests')}: {d.tests}</div>
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><LangSelect value={lang} onChange={pick} />
            <div className="flex gap-2"><button className="btn-secondary" onClick={reset}>{t('lab.reset')}</button>
              <button className="btn-secondary" onClick={doRun} disabled={!!busy}>{busy === 'run' ? <Spinner /> : <Play className="h-4 w-4" />}{t('lab.code.run')}</button>
              <button className="btn-primary" onClick={doSubmit} disabled={!!busy}>{busy === 'submit' ? <Spinner className="text-white" /> : <Send className="h-4 w-4" />}{t('lab.code.submit')}</button></div></div>
          <CodeEditor value={code} onChange={setCode} onRun={doRun} minRows={16} />
          <div className="grid gap-2 sm:grid-cols-[1fr_2fr]"><div><label className="label">stdin</label><textarea className="input font-mono text-sm" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} /></div>
            <div className="card min-h-[4rem]">{run ? <RunOutput r={run} /> : <p className="text-sm text-slate-500">{t('lab.code.outputHint')}</p>}</div></div>
          {sub && (
            <div className="card space-y-2">
              <div className="flex items-center gap-2"><VerdictBadge v={sub.verdict} /><span className="text-sm">{sub.passed}/{sub.total} {t('lab.code.testsPassed')}</span><span className="text-xs text-slate-500">{sub.time_ms} ms</span></div>
              <div className="space-y-1.5">
                {sub.results.map((r: any) => (
                  <details key={r.index} className="rounded border border-slate-200 p-2 text-sm dark:border-slate-700" open={r.visible && r.status !== 'pass'}>
                    <summary className="flex cursor-pointer items-center gap-2">{r.status === 'pass' ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-rose-600" />}
                      <span>{t('lab.code.test')} {r.index}{!r.visible && ` (${t('lab.code.hidden')})`}</span><span className="ml-auto text-xs text-slate-500">{t(`lab.code.status.${r.status}`)}</span></summary>
                    {r.visible && <div className="mt-2 grid gap-2 sm:grid-cols-3"><Pre title={t('lab.code.input')}>{r.input}</Pre><Pre title={t('lab.code.expected')}>{r.expected}</Pre><Pre title={t('lab.code.yourOutput')}>{r.actual}</Pre></div>}
                    {r.stderr && <div className="mt-2"><Pre title="stderr">{r.stderr}</Pre></div>}
                  </details>))}
              </div>
            </div>)}
        </div>
      </div>
    </div>
  );
}

function History({ onOpen }: { onOpen: (id: string) => void }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [items, setItems] = useState<any[] | null>(null);
  const [open, setOpen] = useState<any>(null);
  useEffect(() => { api.get('/labs/programming/submissions', { limit: 50 }).then((r) => setItems(r.submissions)).catch((e) => { toast.err(e.message); setItems([]); }); }, []);
  if (!items) return <Loading />;
  if (!items.length) return <Empty icon={<TerminalSquare className="h-10 w-10" />} title={t('lab.code.noSubmissions')} />;
  return (
    <>
      <div className="card overflow-x-auto !p-0"><table className="w-full text-sm">
        <thead className="bg-slate-100 text-left text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th className="px-3 py-2">{t('lab.code.exercise')}</th><th className="px-3 py-2">{t('lab.code.language')}</th><th className="px-3 py-2">{t('lab.code.verdict')}</th><th className="px-3 py-2">{t('lab.code.tests')}</th><th className="px-3 py-2">{t('lab.code.when')}</th><th /></tr></thead>
        <tbody>{items.map((s) => (
          <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800"><td className="px-3 py-1.5 font-medium">{s.exercise_id}</td><td className="px-3 py-1.5">{s.language}</td>
            <td className="px-3 py-1.5"><VerdictBadge v={s.verdict} /></td><td className="px-3 py-1.5">{s.passed}/{s.total}</td><td className="px-3 py-1.5 text-slate-500">{formatDate(s.created_at)}</td>
            <td className="px-3 py-1.5 text-right"><button className="btn-secondary !py-0.5" onClick={async () => { try { setOpen(await api.get(`/labs/programming/submissions/${s.id}`)); } catch (e: any) { toast.err(e.message); } }}>{t('lab.view')}</button></td></tr>))}</tbody></table></div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.exercise_id || ''} wide>
        {open && <div className="space-y-3"><div className="flex items-center gap-2"><VerdictBadge v={open.verdict} /><span className="text-sm">{open.passed}/{open.total} · {open.language}</span></div>
          <Pre>{open.code}</Pre><button className="btn-primary" onClick={() => { onOpen(open.exercise_id); setOpen(null); }}>{t('lab.code.openExercise')}</button></div>}
      </Modal>
    </>
  );
}

export default function CodeLab() {
  const { t, lang } = usePrefs();
  const { user } = useAuth();
  const nav = useNavigate();
  const [lab, setLab] = useState<LabItem | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('exercises');
  const [cur, setCur] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [topic, setTopic] = useState('');

  const loadList = () => api.get('/labs/programming/exercises', { lang }).then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    (async () => {
      try {
        const d = await api.get<LabItem>('/labs/programming', { lang });
        setLab(d);
        if (!d.installed && user?.role !== 'admin') return;
        const [m] = await Promise.all([api.get('/labs/programming/meta'), loadList()]);
        setMeta(m);
        if (d.installed) api.post('/labs/programming/open').catch(() => {});
      } catch (e: any) { setError(e.message); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const list = useMemo(() => (data?.exercises || []).filter((e: any) => (!level || e.level === level) && (!topic || e.topic === topic)), [data, level, topic]);
  const starters = useMemo(() => Object.fromEntries((meta?.languages || []).map((l: any) => [l.id, l.template])), [meta]);

  if (error) return <Empty icon={<TerminalSquare className="h-10 w-10" />} title={error} action={<Link to="/labs" className="btn-primary"><Store className="h-4 w-4" />{t('lab.toStore')}</Link>} />;
  if (!lab) return <Loading />;
  if (!lab.installed && user?.role !== 'admin') {
    return <Empty icon={<TerminalSquare className="h-12 w-12 text-indigo-500" />} title={t('lab.notInstalled')} hint={t('lab.notInstalledHint')}
      action={<button className="btn-primary" onClick={() => nav('/labs')}><Store className="h-4 w-4" />{t('lab.toStore')}</button>} />;
  }
  if (!meta || !data) return <Loading />;
  const pct = data.total ? Math.round((data.solved / data.total) * 100) : 0;

  return (
    <div>
      <PageHeader title={lab.name} subtitle={lab.tagline} actions={<Link to="/labs" className="btn-secondary"><Store className="h-4 w-4" />{t('lab.store')}</Link>} />
      {!meta.sandbox.available && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">⚠ {t('lab.code.sandboxDown')}</div>}
      {cur ? <ExerciseView id={cur} starters={starters} onBack={() => setCur(null)} onChanged={loadList} /> : (<>
        <Tabs<Tab> value={tab} onChange={setTab} items={[{ id: 'exercises', label: t('lab.code.exercises') }, { id: 'playground', label: t('lab.code.playground') }, { id: 'history', label: t('lab.code.history') }]} />
        {tab === 'exercises' && (<>
          <div className="card mb-4"><div className="mb-1 flex justify-between text-sm"><span className="font-medium">{t('lab.code.progress')}</span><span>{data.solved} / {data.total}</span></div>
            <div className="h-2 overflow-hidden rounded bg-slate-200 dark:bg-slate-800"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} /></div></div>
          <div className="mb-3 flex flex-wrap gap-2">
            <select className="input !w-40" value={level} onChange={(e) => setLevel(+e.target.value)}><option value={0}>{t('lab.code.allLevels')}</option>{[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{t('lab.level')} {l}</option>)}</select>
            <select className="input !w-44" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">{t('lab.code.allTopics')}</option>{data.topics.map((x: string) => <option key={x} value={x}>{x}</option>)}</select>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((e: any) => (
              <button key={e.id} onClick={() => setCur(e.id)} className="card text-left transition hover:border-brand-400">
                <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{e.title}</h3>{e.solved && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span className={`rounded px-1.5 py-0.5 ${LEVEL_COLOR[e.level]}`}>{t('lab.level')} {e.level}</span><span className="text-slate-500">{e.topic}</span>
                  {e.attempts > 0 && <span className="ml-auto text-slate-500">{e.attempts}× · {e.best}/{e.tests}</span>}</div>
              </button>))}
          </div>
        </>)}
        {tab === 'playground' && <Playground starters={starters} />}
        {tab === 'history' && <History onOpen={(id) => { setCur(id); setTab('exercises'); }} />}
      </>)}
    </div>
  );
}
