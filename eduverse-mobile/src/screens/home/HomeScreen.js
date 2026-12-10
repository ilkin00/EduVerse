import React, { useCallback, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Header, IconBtn, Loading, ProgressBar, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../lib/api';
import { formatDate, plainText } from '../../lib/utils';

export default function HomeScreen({ navigation }) {
  const { t, c } = usePrefs();
  const { user } = useAuth();
  const { unreadMessages, unreadNotifications, refreshCounters } = useRealtime();
  const [stats, setStats] = useState(null);
  const [notes, setNotes] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [s, n, r] = await Promise.allSettled([
      api.get('/gamification/stats'),
      api.get('/notes/', { limit: 5 }),
      api.get('/rooms/', { limit: 5 }),
    ]);
    if (s.status === 'fulfilled') setStats(s.value);
    if (n.status === 'fulfilled') setNotes(n.value || []);
    if (r.status === 'fulfilled') setRooms(r.value || []);
    setLoading(false);
    refreshCounters();
  }, [refreshCounters]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const pct = stats ? Math.min(100, Math.round((stats.total_xp / Math.max(1, stats.next_level_xp)) * 100)) : 0;
  const quick = [
    { icon: 'create-outline', label: t('home.newNote'), go: () => navigation.navigate('NoteEditor', { type: 'text' }) },
    { icon: 'sparkles-outline', label: t('home.askAI'), go: () => navigation.navigate('AI') },
    { icon: 'videocam-outline', label: t('home.joinRoom'), go: () => navigation.navigate('Rooms') },
    { icon: 'people-outline', label: t('home.findFriends'), go: () => navigation.navigate('Social', { tab: 'search' }) },
  ];

  return (
    <Screen scroll onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ paddingTop: 0 }}>
      <Header
        title={t('home.welcome', { name: (user && (user.full_name || user.username)) || '' })}
        subtitle={t('home.subtitle')}
        right={<IconBtn name="notifications-outline" badge={unreadNotifications} onPress={() => navigation.navigate('Notifications')} />}
      />
      {loading ? <Loading /> : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8 }}>
              <View>
                <Txt size={13} muted>{t('ach.level')}</Txt>
                <Txt size={32} weight="800">{stats ? stats.level : 1}</Txt>
              </View>
              <Txt size={13} muted>{stats ? stats.total_xp : 0} / {stats ? stats.next_level_xp : 0} XP</Txt>
            </View>
            <ProgressBar value={pct} />
            <View style={{ flexDirection: 'row', marginTop: 14 }}>
              {[
                [stats ? stats.total_notes : 0, t('nav.notes')],
                [stats ? stats.total_friends : 0, t('home.friends')],
                [stats ? stats.total_messages : 0, t('home.messages')],
              ].map(([v, l], i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                  <Txt size={20} weight="700">{v}</Txt>
                  <Txt size={12} muted>{l}</Txt>
                </View>
              ))}
            </View>
          </Card>

          <Card onPress={() => navigation.navigate('Social', { tab: 'chats' })} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="chatbubbles" size={30} color={c.primary} />
            <View style={{ marginLeft: 14 }}>
              <Txt size={22} weight="800">{unreadMessages}</Txt>
              <Txt size={13} muted>{t('home.unread')}</Txt>
            </View>
          </Card>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            {quick.map((q, i) => (
              <TouchableOpacity
                key={i}
                onPress={q.go}
                style={{ width: '48%', flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 14 }}
              >
                <Ionicons name={q.icon} size={22} color={c.primary} />
                <Txt size={13} weight="600" style={{ marginLeft: 10, flex: 1 }} numberOfLines={2}>{q.label}</Txt>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, marginTop: 4 }}>
            <Txt weight="700">{t('home.recentNotes')}</Txt>
            <TouchableOpacity onPress={() => navigation.navigate('Notes')}><Txt size={13} color={c.primary}>{t('common.all')}</Txt></TouchableOpacity>
          </View>
          {notes.length === 0 ? <Txt size={13} muted style={{ marginBottom: 12 }}>{t('notes.empty')}</Txt> : null}
          {notes.map((n) => (
            <Card key={n.id} onPress={() => navigation.navigate('NoteEditor', { id: n.id })}>
              <Txt weight="600" numberOfLines={1}>{n.title}</Txt>
              <Txt size={13} muted numberOfLines={1}>
                {n.note_type === 'text' ? plainText(n.content).slice(0, 80) : t(`notes.type.${n.note_type}`)}
              </Txt>
              <Txt size={11} muted style={{ marginTop: 4 }}>{formatDate(n.created_at)}</Txt>
            </Card>
          ))}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, marginTop: 8 }}>
            <Txt weight="700">{t('home.activeRooms')}</Txt>
            <TouchableOpacity onPress={() => navigation.navigate('Rooms')}><Txt size={13} color={c.primary}>{t('common.all')}</Txt></TouchableOpacity>
          </View>
          {rooms.length === 0 ? <Txt size={13} muted>{t('rooms.empty')}</Txt> : null}
          {rooms.map((r) => (
            <Card key={r.id} onPress={() => navigation.navigate('RoomDetail', { roomId: r.id })} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Txt weight="600" numberOfLines={1}>{r.name}</Txt>
                <Txt size={13} muted>{r.participant_count}/{r.max_participants} · {t(`rooms.type.${r.room_type}`)}</Txt>
              </View>
              <Ionicons name="videocam-outline" size={20} color={c.muted} />
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
