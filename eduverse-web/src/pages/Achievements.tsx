import { useEffect, useState } from 'react';
import { Award, Lock } from 'lucide-react';
import { api } from '../lib/api';
import type { Achievement, LeaderboardRow, Stats, UserAchievement } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';
import { Avatar, Loading, PageHeader } from '../components/ui';
import { cn, formatDate } from '../lib/utils';

export default function Achievements() {
  const t = useT();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [all, setAll] = useState<Achievement[]>([]);
  const [mine, setMine] = useState<UserAchievement[]>([]);
  const [board, setBoard] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.get<Stats>('/gamification/stats'),
      api.get<Achievement[]>('/gamification/achievements'),
      api.get<UserAchievement[]>('/gamification/my-achievements'),
      api.get<LeaderboardRow[]>('/gamification/leaderboard', { limit: 10 }),
    ]).then(([s, a, m, b]) => {
      if (s.status === 'fulfilled') setStats(s.value);
      if (a.status === 'fulfilled') setAll(a.value);
      if (m.status === 'fulfilled') setMine(m.value);
      if (b.status === 'fulfilled') setBoard(b.value);
      setLoading(false);
    });
  }, []);

  if (loading) return <Loading />;
  const earned = new Map(mine.map((m) => [m.achievement_id, m]));
  const prev = stats ? (stats.level - 1) * (stats.next_level_xp / Math.max(1, stats.level)) : 0;
  const pct = stats ? Math.min(100, Math.max(0, Math.round(((stats.total_xp - prev) / Math.max(1, stats.next_level_xp - prev)) * 100))) : 0;

  return (
    <div>
      <PageHeader title={t('nav.achievements')} subtitle={t('ach.subtitle')} />

      {stats && (
        <div className="card mb-6">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-3xl font-bold text-white">{stats.level}</div>
            <div className="min-w-[200px] flex-1">
              <div className="mb-1 flex justify-between text-sm"><span>{t('ach.level')} {stats.level}</span><span>{stats.total_xp} XP · {t('ach.toNext', { n: stats.xp_to_next_level })}</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
              <Stat label={t('nav.notes')} v={stats.total_notes} /><Stat label={t('home.friends')} v={stats.total_friends} />
              <Stat label={t('home.messages')} v={stats.total_messages} /><Stat label={t('nav.rooms')} v={stats.total_rooms_created} />
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 font-semibold">{t('ach.badges')} ({mine.length}/{all.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {all.map((a) => {
              const e = earned.get(a.id);
              return (
                <div key={a.id} className={cn('card flex items-center gap-3 !p-3', !e && 'opacity-60')}>
                  <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl', e ? 'bg-amber-100 dark:bg-amber-900/40' : 'bg-slate-200 dark:bg-slate-800')}>
                    {e ? (a.badge_icon && a.badge_icon.length <= 4 ? a.badge_icon : <Award className="h-6 w-6 text-amber-500" />) : <Lock className="h-5 w-5 text-slate-400" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium">{a.name}</div>
                    <div className="text-xs text-slate-500">{a.description}</div>
                    <div className="text-xs text-brand-500">+{a.xp_reward} XP{e && ` · ${formatDate(e.earned_at, false)}`}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-semibold">{t('ach.leaderboard')}</h2>
          <div className="card !p-0">
            {board.map((r) => (
              <div key={r.user_id} className={cn('flex items-center gap-3 border-b border-slate-100 p-3 last:border-0 dark:border-slate-800', r.user_id === user?.id && 'bg-brand-50 dark:bg-brand-900/20')}>
                <span className="w-6 text-center font-bold text-slate-500">{r.rank}</span>
                <Avatar name={r.username} src={r.avatar} size={32} />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{r.username}</div><div className="text-xs text-slate-500">{t('ach.level')} {r.level}</div></div>
                <span className="text-sm font-semibold">{r.total_xp} XP</span>
              </div>
            ))}
            {board.length === 0 && <p className="p-4 text-sm text-slate-500">—</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, v }: { label: string; v: number }) {
  return <div><span className="font-semibold">{v}</span> <span className="text-slate-500">{label}</span></div>;
}
