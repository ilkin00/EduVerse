import { useEffect, useState } from 'react';
import { FileText, Pencil, Play, Trash2 } from 'lucide-react';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Empty, Loading, Modal } from '../ui';
import { MixResult } from './Bench';
import { TitrationChart } from './Titration';
import { ChemCtx } from './shared';

export default function Saved({ ctx, refreshKey, onReplay }: { ctx: ChemCtx; refreshKey: number; onReplay: (e: any) => void }) {
  const { t } = usePrefs();
  const toast = useToast();
  const [items, setItems] = useState<any[] | null>(null);
  const [open, setOpen] = useState<any>(null);
  const load = () => api.get('/labs/chemistry/experiments', { limit: 100 }).then((r) => setItems(r.experiments || r.items || r)).catch((e) => { toast.err(e.message); setItems([]); });
  useEffect(() => { load(); }, [refreshKey]);
  if (!items) return <Loading />;
  async function view(id: number) { try { setOpen(await api.get(`/labs/chemistry/experiments/${id}`)); } catch (e: any) { toast.err(e.message); } }
  async function rename(e: any) {
    const title = window.prompt(t('lab.saveTitle'), e.title); if (!title) return;
    const notes = window.prompt(t('lab.notes'), e.notes || '') ?? e.notes;
    try { await api.put(`/labs/chemistry/experiments/${e.id}`, { title, notes }); load(); } catch (x: any) { toast.err(x.message); }
  }
  async function del(e: any) {
    if (!window.confirm(t('lab.confirmDelete'))) return;
    try { await api.del(`/labs/chemistry/experiments/${e.id}`); load(); } catch (x: any) { toast.err(x.message); }
  }
  if (!items.length) return <Empty icon={<FileText className="h-10 w-10" />} title={t('lab.noSaved')} hint={t('lab.noSavedHint')} />;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((e) => (
          <div key={e.id} className="card">
            <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{e.title}</h3><span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-800">{e.kind}</span></div>
            <div className="text-xs text-slate-500">{formatDate(e.created_at)}</div>
            {e.notes && <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{e.notes}</p>}
            <div className="mt-3 flex gap-1">
              <button className="btn-secondary !py-1" onClick={() => view(e.id)}>{t('lab.view')}</button>
              <button className="btn-secondary !py-1" onClick={async () => onReplay(await api.get(`/labs/chemistry/experiments/${e.id}`))}><Play className="h-4 w-4" />{t('lab.replay')}</button>
              <button className="btn-ghost !p-2" onClick={() => rename(e)}><Pencil className="h-4 w-4" /></button>
              <button className="btn-ghost !p-2 text-red-500" onClick={() => del(e)}><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title || ''} wide>
        {open?.notes && <p className="mb-3 text-sm">{open.notes}</p>}
        {open?.result && (open.kind === 'mix' ? <MixResult res={open.result} ctx={ctx} /> : open.kind === 'titration' && open.result.curve ? <TitrationChart data={open.result} /> : <pre className="text-xs">{JSON.stringify(open.result, null, 2)}</pre>)}
      </Modal>
    </>
  );
}
