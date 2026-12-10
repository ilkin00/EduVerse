import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Mic, Pencil, Plus, Search, StickyNote, Trash2, Type } from 'lucide-react';
import { api } from '../lib/api';
import type { Note, NoteType } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Empty, Loading, PageHeader, Tabs } from '../components/ui';
import { formatDate, plainText } from '../lib/utils';

const ICONS: Record<string, any> = { text: Type, drawing: Pencil, audio: Mic };

export default function Notes() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | NoteType>('all');
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);

  async function load() {
    try {
      const all: Note[] = [];
      for (let skip = 0; skip < 1000; skip += 100) {
        const page = await api.get<Note[]>('/notes/', { skip, limit: 100 });
        all.push(...page);
        if (page.length < 100) break;
      }
      setNotes(all);
    } catch (e: any) { toast.err(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => notes.filter((n) =>
    (filter === 'all' || n.note_type === filter) &&
    (!q || n.title.toLowerCase().includes(q.toLowerCase()) || (n.note_type === 'text' && plainText(n.content).toLowerCase().includes(q.toLowerCase())))
  ), [notes, filter, q]);

  async function remove(n: Note) {
    if (!confirm(t('notes.confirmDelete'))) return;
    try { await api.del(`/notes/${n.id}`); setNotes((x) => x.filter((i) => i.id !== n.id)); toast.ok(t('common.deleted')); }
    catch (e: any) { toast.err(e.message); }
  }

  return (
    <div>
      <PageHeader title={t('nav.notes')} subtitle={t('notes.count', { n: notes.length })} actions={
        <div className="relative">
          <button className="btn-primary" onClick={() => setMenu(!menu)}><Plus className="h-4 w-4" /> {t('notes.new')}</button>
          {menu && (
            <div className="absolute right-0 z-10 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900" onMouseLeave={() => setMenu(false)}>
              {(['text', 'drawing', 'audio'] as const).map((k) => {
                const I = ICONS[k];
                return <button key={k} className="btn-ghost w-full !justify-start" onClick={() => nav(`/notes/new/${k}`)}><I className="h-4 w-4" /> {t(`notes.type.${k}`)}</button>;
              })}
            </div>
          )}
        </div>
      } />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input !pl-9" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <Tabs value={filter} onChange={setFilter} items={[
        { id: 'all', label: t('common.all') },
        { id: 'text', label: t('notes.type.text') },
        { id: 'drawing', label: t('notes.type.drawing') },
        { id: 'audio', label: t('notes.type.audio') },
      ]} />

      {loading ? <Loading /> : shown.length === 0 ? (
        <Empty icon={<StickyNote className="h-10 w-10" />} title={t('notes.empty')} hint={t('notes.emptyHint')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((n) => {
            const I = ICONS[n.note_type] || Type;
            return (
              <div key={n.id} className="card group relative flex flex-col hover:border-brand-500">
                <Link to={`/notes/${n.id}`} className="flex-1">
                  <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                    <I className="h-4 w-4 text-brand-500" /> {t(`notes.type.${n.note_type}`)}
                    {n.is_public && <span className="flex items-center gap-1"><Globe className="h-3 w-3" /> {t('notes.public')}</span>}
                  </div>
                  <h3 className="mb-1 font-semibold">{n.title}</h3>
                  {n.note_type === 'text' && <p className="line-clamp-3 text-sm text-slate-500">{plainText(n.content)}</p>}
                  {n.note_type === 'drawing' && n.content && <img src={n.content} alt="" className="h-28 w-full rounded-lg bg-white object-contain" />}
                </Link>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>{formatDate(n.updated_at || n.created_at)}</span>
                  <button className="btn-ghost !p-1 text-red-500" onClick={() => remove(n)} title={t('common.delete')}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
