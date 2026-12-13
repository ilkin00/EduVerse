import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Atom, Check, Code2, Download, FlaskConical, Lock, Play, Trash2 } from 'lucide-react';
import { Empty, Loading, Modal, PageHeader, Spinner, Tabs } from '../components/ui';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { LabItem } from '../lib/lab';

const ICONS: Record<string, any> = { flask: FlaskConical, code: Code2, atom: Atom };
const ROUTES: Record<string, string> = { chemistry: '/labs/chemistry', programming: '/labs/programming' };

function LabIcon({ lab, size = 48 }: { lab: LabItem; size?: number }) {
  const I = ICONS[lab.icon] || FlaskConical;
  return <div className="flex shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: lab.color, width: size, height: size }}><I style={{ width: size * 0.55, height: size * 0.55 }} /></div>;
}

export default function Labs() {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const nav = useNavigate();
  const [labs, setLabs] = useState<LabItem[] | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [tab, setTab] = useState<'store' | 'mine'>('store');
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<LabItem | null>(null);

  const load = () => api.get('/labs', { lang }).then((r) => { setLabs(r.labs); setCats(r.categories); }).catch((e) => { toast.err(e.message); setLabs([]); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [lang]);

  const list = useMemo(() => (labs || []).filter((l) => (tab === 'store' || l.installed) && (!cat || l.category === cat) &&
    (!q || (l.name + l.tagline + l.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))), [labs, tab, cat, q]);

  async function install(l: LabItem) {
    setBusy(l.slug);
    try { await api.post(`/labs/${l.slug}/install`); toast.ok(t('lab.installedOk', { n: l.name })); await load(); setOpen((o) => (o && o.slug === l.slug ? { ...o, installed: true } : o)); }
    catch (e: any) { toast.err(e.message); } finally { setBusy(''); }
  }
  async function uninstall(l: LabItem) {
    if (!window.confirm(t('lab.confirmUninstall', { n: l.name }))) return;
    setBusy(l.slug);
    try { await api.del(`/labs/${l.slug}/install`); toast.ok(t('lab.uninstalledOk')); await load(); setOpen(null); }
    catch (e: any) { toast.err(e.message); } finally { setBusy(''); }
  }

  const Action = ({ l, full }: { l: LabItem; full?: boolean }) => {
    const cls = full ? 'w-full' : '';
    if (l.status !== 'available') return <button className={`btn-secondary ${cls}`} disabled>{t('lab.comingSoon')}</button>;
    if (l.locked_by_plan) return <Link to="/subscription" className={`btn-secondary ${cls}`}><Lock className="h-4 w-4" />{t('lab.needsPlan', { p: l.required_plan || '' })}</Link>;
    if (l.installed) return <button className={`btn-primary ${cls}`} onClick={() => nav(ROUTES[l.slug] || '/labs')}><Play className="h-4 w-4" />{t('lab.open')}</button>;
    return <button className={`btn-primary ${cls}`} disabled={busy === l.slug} onClick={() => install(l)}>{busy === l.slug ? <Spinner className="text-white" /> : <Download className="h-4 w-4" />}{t('lab.install')}</button>;
  };

  if (!labs) return <Loading />;
  const mineCount = labs.filter((l) => l.installed).length;
  return (
    <div>
      <PageHeader title={t('lab.storeTitle')} subtitle={t('lab.storeSubtitle')} />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'store', label: t('lab.tab.store') }, { id: 'mine', label: t('lab.tab.mine'), badge: mineCount || undefined }]} />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder={t('lab.searchLabs')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-44" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">{t('lab.allCategories')}</option>{cats.map((c) => <option key={c} value={c}>{t(`lab.category.${c}`)}</option>)}
        </select>
      </div>
      {list.length === 0 ? <Empty icon={<FlaskConical className="h-10 w-10" />} title={tab === 'mine' ? t('lab.noneInstalled') : t('lab.noneFound')} hint={tab === 'mine' ? t('lab.noneInstalledHint') : undefined}
        action={tab === 'mine' ? <button className="btn-primary" onClick={() => setTab('store')}>{t('lab.browse')}</button> : undefined} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((l) => (
            <div key={l.slug} className="card flex flex-col">
              <button className="flex gap-3 text-left" onClick={() => setOpen(l)}>
                <LabIcon lab={l} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{l.name}</h3>
                    {l.installed && <span className="flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 text-xs text-emerald-800"><Check className="h-3 w-3" />{t('lab.installedBadge')}</span>}
                    {l.status !== 'available' && <span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">{t('lab.comingSoon')}</span>}</div>
                  <p className="text-sm text-slate-500">{l.tagline}</p>
                </div>
              </button>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><span>{t(`lab.category.${l.category}`)}</span><span>·</span><span>v{l.version}</span>
                {!!l.installs && <><span>·</span><span>{t('lab.installs', { n: l.installs })}</span></>}</div>
              <div className="mt-auto pt-3"><Action l={l} full /></div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name || ''} wide>
        {open && (
          <div className="space-y-4">
            <div className="flex items-center gap-3"><LabIcon lab={open} size={64} /><div><div className="font-medium">{open.tagline}</div>
              <div className="text-xs text-slate-500">{open.author} · v{open.version} · {t(`lab.category.${open.category}`)}</div></div></div>
            <p className="text-sm leading-relaxed">{open.description}</p>
            <div><h4 className="mb-1 text-sm font-semibold">{t('lab.features')}</h4>
              <div className="flex flex-wrap gap-1.5">{open.features.map((f) => <span key={f} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-800">{t(`lab.feature.${f}`)}</span>)}</div></div>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[160px] flex-1"><Action l={open} full /></div>
              {open.installed && <button className="btn-secondary text-red-600" disabled={busy === open.slug} onClick={() => uninstall(open)}><Trash2 className="h-4 w-4" />{t('lab.uninstall')}</button>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
