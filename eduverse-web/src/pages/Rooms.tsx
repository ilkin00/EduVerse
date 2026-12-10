import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, GraduationCap, Lock, Plus, Search, Users, Video } from 'lucide-react';
import { api } from '../lib/api';
import type { Room } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Empty, Field, Loading, Modal, PageHeader, Spinner, Tabs } from '../components/ui';

const TYPE_ICON: Record<string, any> = { public: Globe, private: Lock, course: GraduationCap };

export default function Rooms() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'public' | 'private' | 'course'>('all');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState<number | null>(null);

  async function load() {
    try {
      setRooms(await api.get<Room[]>('/rooms/', { search: q || undefined, room_type: type === 'all' ? undefined : type, limit: 100 }));
    } catch (e: any) { toast.err(e.message); } finally { setLoading(false); }
  }
  useEffect(() => {
    const id = setTimeout(load, 300);
    return () => clearTimeout(id);
  }, [q, type]);

  async function join(r: Room) {
    setJoining(r.id);
    try { await api.post(`/rooms/${r.id}/join`); nav(`/rooms/${r.id}`); }
    catch (e: any) { toast.err(e.message); } finally { setJoining(null); }
  }

  return (
    <div>
      <PageHeader title={t('nav.rooms')} subtitle={t('rooms.subtitle')} actions={
        <button className="btn-primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> {t('rooms.create')}</button>
      } />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input className="input !pl-9" placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Tabs value={type} onChange={setType} items={[
        { id: 'all', label: t('common.all') }, { id: 'public', label: t('rooms.type.public') },
        { id: 'private', label: t('rooms.type.private') }, { id: 'course', label: t('rooms.type.course') },
      ]} />

      {loading ? <Loading /> : rooms.length === 0 ? (
        <Empty icon={<Video className="h-10 w-10" />} title={t('rooms.empty')} hint={t('rooms.emptyHint')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => {
            const I = TYPE_ICON[r.room_type] || Globe;
            const full = r.participant_count >= r.max_participants;
            return (
              <div key={r.id} className="card flex flex-col">
                <div className="mb-2 flex items-center gap-2 text-xs text-slate-500"><I className="h-4 w-4 text-brand-500" /> {t(`rooms.type.${r.room_type}`)}</div>
                <h3 className="font-semibold">{r.name}</h3>
                <p className="mb-3 line-clamp-2 flex-1 text-sm text-slate-500">{r.description || '—'}</p>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-sm text-slate-500"><Users className="h-4 w-4" /> {r.participant_count}/{r.max_participants}</span>
                  <button className="btn-primary !py-1.5" disabled={joining === r.id || full} onClick={() => join(r)}>
                    {joining === r.id ? <Spinner className="text-white" /> : full ? t('rooms.full') : t('rooms.join')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateRoom open={creating} onClose={() => setCreating(false)} onCreated={(r) => { setCreating(false); nav(`/rooms/${r.id}`); }} />
    </div>
  );
}

function CreateRoom({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (r: Room) => void }) {
  const t = useT();
  const toast = useToast();
  const [f, setF] = useState({ name: '', description: '', room_type: 'public', max_participants: 10 });
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post<Room>('/rooms/', { ...f, name: f.name.trim(), description: f.description.trim() || null });
      setF({ name: '', description: '', room_type: 'public', max_participants: 10 });
      onCreated(r);
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('rooms.create')}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('rooms.name')}><input className="input" required maxLength={100} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={t('rooms.description')}><textarea className="input" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('rooms.type')}>
            <select className="input" value={f.room_type} onChange={(e) => setF({ ...f, room_type: e.target.value })}>
              <option value="public">{t('rooms.type.public')}</option>
              <option value="private">{t('rooms.type.private')}</option>
              <option value="course">{t('rooms.type.course')}</option>
            </select>
          </Field>
          <Field label={t('rooms.maxParticipants')}>
            <input type="number" min={2} max={100} className="input" value={f.max_participants} onChange={(e) => setF({ ...f, max_participants: Math.max(2, +e.target.value || 2) })} />
          </Field>
        </div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner className="text-white" /> : t('rooms.create')}</button>
      </form>
    </Modal>
  );
}
