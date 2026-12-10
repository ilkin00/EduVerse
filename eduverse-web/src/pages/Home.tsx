import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, MessageCircle, Sparkles, Users, Video } from 'lucide-react';
import { api } from '../lib/api';
import type { Note, Room, Stats } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';
import { useRealtime } from '../context/RealtimeContext';
import { Loading, PageHeader } from '../components/ui';
import { formatDate, plainText } from '../lib/utils';

export default function Home() {
  const t = useT();
  const { user } = useAuth();
  const { unreadMessages } = useRealtime();
  const [stats, setStats] = useState<Stats | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.get<Stats>('/gamification/stats'),
      api.get<Note[]>('/notes/', { limit: 5 }),
      api.get<Room[]>('/rooms/', { limit: 5 }),
    ]).then(([s, n, r]) => {
      if (s.status === 'fulfilled') setStats(s.value);
      if (n.status === 'fulfilled') setNotes(n.value);
      if (r.status === 'fulfilled') setRooms(r.value);
      setLoading(false);
    });
  }, []);

  if (loading) return <Loading />;
  const pct = stats ? Math.min(100, Math.round((stats.total_xp / Math.max(1, stats.next_level_xp)) * 100)) : 0;

  const quick = [
    { to: '/notes/new/text', icon: FilePlus2, label: t('home.newNote') },
    { to: '/ai', icon: Sparkles, label: t('home.askAI') },
    { to: '/rooms', icon: Video, label: t('home.joinRoom') },
    { to: '/friends', icon: Users, label: t('home.findFriends') },
  ];

  return (
    <div>
      <PageHeader title={t('home.welcome', { name: user?.full_name || user?.username || '' })} subtitle={t('home.subtitle')} />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="card md:col-span-2">
          <div className="mb-2 flex items-end justify-between">
            <div>
              <div className="text-sm text-slate-500">{t('ach.level')}</div>
              <div className="text-3xl font-bold">{stats?.level ?? 1}</div>
            </div>
            <div className="text-sm text-slate-500">{stats?.total_xp ?? 0} / {stats?.next_level_xp ?? 0} XP</div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div><div className="text-xl font-semibold">{stats?.total_notes ?? 0}</div><div className="text-slate-500">{t('nav.notes')}</div></div>
            <div><div className="text-xl font-semibold">{stats?.total_friends ?? 0}</div><div className="text-slate-500">{t('home.friends')}</div></div>
            <div><div className="text-xl font-semibold">{stats?.total_messages ?? 0}</div><div className="text-slate-500">{t('home.messages')}</div></div>
          </div>
        </div>
        <Link to="/chats" className="card flex flex-col items-center justify-center gap-1 hover:border-brand-500">
          <MessageCircle className="h-8 w-8 text-brand-500" />
          <div className="text-3xl font-bold">{unreadMessages}</div>
          <div className="text-sm text-slate-500">{t('home.unread')}</div>
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {quick.map((q) => (
          <Link key={q.to} to={q.to} className="card flex items-center gap-3 hover:border-brand-500">
            <q.icon className="h-6 w-6 text-brand-500" />
            <span className="text-sm font-medium">{q.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{t('home.recentNotes')}</h2><Link to="/notes" className="text-sm text-brand-500">{t('common.all')}</Link></div>
          <div className="space-y-2">
            {notes.length === 0 && <p className="text-sm text-slate-500">{t('notes.empty')}</p>}
            {notes.map((n) => (
              <Link key={n.id} to={`/notes/${n.id}`} className="card block hover:border-brand-500">
                <div className="font-medium">{n.title}</div>
                <div className="truncate text-sm text-slate-500">{n.note_type === 'text' ? plainText(n.content).slice(0, 80) : t(`notes.type.${n.note_type}`)}</div>
                <div className="mt-1 text-xs text-slate-400">{formatDate(n.created_at)}</div>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{t('home.activeRooms')}</h2><Link to="/rooms" className="text-sm text-brand-500">{t('common.all')}</Link></div>
          <div className="space-y-2">
            {rooms.length === 0 && <p className="text-sm text-slate-500">{t('rooms.empty')}</p>}
            {rooms.map((r) => (
              <Link key={r.id} to="/rooms" className="card flex items-center justify-between hover:border-brand-500">
                <div><div className="font-medium">{r.name}</div><div className="text-sm text-slate-500">{r.participant_count}/{r.max_participants} · {t(`rooms.type.${r.room_type}`)}</div></div>
                <Video className="h-5 w-5 text-slate-400" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
