import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Avatar, Card, Loading, ProgressBar, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';

export default function AchievementsScreen() {
  const { t, c } = usePrefs();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [all, setAll] = useState([]);
  const [mine, setMine] = useState([]);
  const [board, setBoard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [s, a, m, l] = await Promise.allSettled([
      api.get('/gamification/stats'),
      api.get('/gamification/achievements'),
      api.get('/gamification/my-achievements'),
      api.get('/gamification/leaderboard', { limit: 10 }),
    ]);
    if (s.status === 'fulfilled') setStats(s.value);
    if (a.status === 'fulfilled') setAll(a.value || []);
    if (m.status === 'fulfilled') setMine(m.value || []);
    if (l.status === 'fulfilled') setBoard(l.value || []);
    setLoading(false);
    setRefreshing(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <Screen edges={['left', 'right']}><Loading /></Screen>;
  const earned = new Set(mine.map((x) => x.achievement_id));
  const pct = stats ? Math.min(100, Math.round((stats.total_xp / Math.max(1, stats.next_level_xp)) * 100)) : 0;

  return (
    <Screen scroll edges={['left', 'right']} refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
          <View>
            <Txt size={13} muted>{t('ach.level')}</Txt>
            <Txt size={34} weight="800">{stats ? stats.level : 1}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt size={13} muted>{stats ? stats.total_xp : 0} / {stats ? stats.next_level_xp : 0} XP</Txt>
            {stats ? <Txt size={12} muted>{t('ach.toNext', { n: stats.xp_to_next_level })}</Txt> : null}
          </View>
        </View>
        <ProgressBar value={pct} />
      </Card>

      <Txt weight="700" style={{ marginVertical: 8 }}>{t('ach.badges')} ({mine.length}/{all.length})</Txt>
      {all.map((a) => {
        const got = earned.has(a.id);
        return (
          <Card key={a.id} style={{ flexDirection: 'row', alignItems: 'center', opacity: got ? 1 : 0.55 }}>
            <Txt size={30} style={{ marginRight: 12 }}>{a.badge_icon || '🏅'}</Txt>
            <View style={{ flex: 1 }}>
              <Txt weight="700">{a.name}</Txt>
              <Txt size={13} muted>{a.description}</Txt>
            </View>
            <Txt size={12} color={got ? c.success : c.muted} weight="700">+{a.xp_reward} XP</Txt>
          </Card>
        );
      })}

      <Txt weight="700" style={{ marginVertical: 8 }}>{t('ach.leaderboard')}</Txt>
      {board.map((r) => (
        <Card key={r.user_id} style={{ flexDirection: 'row', alignItems: 'center', borderColor: user && r.user_id === user.id ? c.primary : c.border }}>
          <Txt weight="800" style={{ width: 30 }}>{r.rank}</Txt>
          <Avatar name={r.username} size={34} uri={r.avatar} />
          <Txt weight="600" style={{ flex: 1, marginLeft: 10 }} numberOfLines={1}>{r.username}</Txt>
          <Txt size={13} muted>{t('ach.level')} {r.level} · {r.total_xp} XP</Txt>
        </Card>
      ))}
    </Screen>
  );
}
