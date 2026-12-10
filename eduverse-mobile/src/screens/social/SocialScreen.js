import React, { useCallback, useEffect, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Btn, Card, Empty, Header, IconBtn, Input, List, Loading, Screen, Segmented, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../lib/api';
import { confirm, toast } from '../../lib/toast';
import { errText, timeAgo } from '../../lib/utils';

export default function SocialScreen({ navigation, route }) {
  const { t, c } = usePrefs();
  const { subscribe, refreshCounters, pendingRequests, unreadMessages } = useRealtime();
  const [tab, setTab] = useState('chats');
  const [chats, setChats] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [sent, setSent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Bildirim / ana sayfadan gelen hedef sekme
  const paramTab = route.params && route.params.tab;
  useEffect(() => { if (paramTab) setTab(paramTab); }, [paramTab, route.params]);

  const load = useCallback(async () => {
    const [ch, f, i, s] = await Promise.allSettled([
      api.get('/chats/'),
      api.get('/friends/'),
      api.get('/friends/requests'),
      api.get('/friends/requests/sent'),
    ]);
    if (ch.status === 'fulfilled') setChats(ch.value || []);
    if (f.status === 'fulfilled') setFriends(f.value || []);
    if (i.status === 'fulfilled') setIncoming(i.value || []);
    if (s.status === 'fulfilled') setSent(s.value || []);
    if ([ch, f, i, s].every((x) => x.status === 'rejected')) toast(errText(ch.reason, t));
    setLoading(false);
    setRefreshing(false);
    refreshCounters();
  }, [refreshCounters, t]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => subscribe((ev) => { if (ev.type === 'private_message') load(); }), [subscribe, load]);

  const search = useCallback(async (query) => {
    if (query.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    try { setResults(await api.get('/friends/search', { q: query.trim() })); }
    catch (e) { toast(errText(e, t)); } finally { setSearching(false); }
  }, [t]);
  useEffect(() => { const id = setTimeout(() => search(q), 400); return () => clearTimeout(id); }, [q, search]);

  async function run(fn, ok) {
    try { await fn(); if (ok) toast(ok); await load(); if (q) search(q); } catch (e) { toast(errText(e, t)); }
  }

  const lastSeen = (u) => (u.is_online ? t('friends.online') : u.last_seen ? t('friends.lastSeen', { t: timeAgo(u.last_seen) }) : '');
  const sortedChats = [...chats].sort((a, b) => (b.last_message_time || '').localeCompare(a.last_message_time || ''));
  const name = (u) => u.full_name || u.username;

  const tabs = [
    { id: 'chats', label: t('nav.chats'), icon: 'chatbubbles-outline', badge: unreadMessages || undefined },
    { id: 'friends', label: `${t('friends.tab.friends')} (${friends.length})`, icon: 'people-outline' },
    { id: 'requests', label: t('friends.tab.requests'), icon: 'person-add-outline', badge: pendingRequests || undefined },
    { id: 'search', label: t('friends.tab.search'), icon: 'search-outline' },
  ];

  let body;
  if (loading) body = <Loading />;
  else if (tab === 'chats') {
    body = (
      <List
        data={sortedChats}
        keyExtractor={(x) => String(x.user.id)}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); load(); }}
        empty={<Empty icon="chatbubbles-outline" title={t('chats.empty')} hint={t('chats.emptyHint')}><Btn title={t('chats.new')} onPress={() => setTab('friends')} /></Empty>}
        renderItem={({ item: ch }) => (
          <Card onPress={() => navigation.navigate('Chat', { peerId: ch.user.id })} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Avatar name={name(ch.user)} online={ch.user.is_online} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt weight="600" numberOfLines={1} style={{ flex: 1 }}>{name(ch.user)}</Txt>
                <Txt size={11} muted>{timeAgo(ch.last_message_time)}</Txt>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt size={13} muted numberOfLines={1} style={{ flex: 1 }}>{ch.last_message}</Txt>
                {ch.unread_count > 0 ? (
                  <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, marginLeft: 8 }}>
                    <Txt size={11} weight="700" color="#fff">{ch.unread_count}</Txt>
                  </View>
                ) : null}
              </View>
            </View>
          </Card>
        )}
      />
    );
  } else if (tab === 'friends') {
    body = (
      <List
        data={friends}
        keyExtractor={(x) => String(x.friendship_id)}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); load(); }}
        empty={<Empty icon="people-outline" title={t('friends.empty')} hint={t('friends.emptyHint')}><Btn title={t('friends.tab.search')} onPress={() => setTab('search')} /></Empty>}
        renderItem={({ item: f }) => (
          <Card onPress={() => navigation.navigate('UserProfile', { id: f.user.id })} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Avatar name={name(f.user)} online={f.user.is_online} size={44} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt weight="600" numberOfLines={1}>{name(f.user)}</Txt>
              <Txt size={12} muted numberOfLines={1}>@{f.user.username}{lastSeen(f.user) ? ` · ${lastSeen(f.user)}` : ''}</Txt>
            </View>
            <IconBtn name="chatbubble-outline" onPress={() => navigation.navigate('Chat', { peerId: f.user.id })} />
            <IconBtn name="person-remove-outline" onPress={async () => {
              if (await confirm(t('friends.confirmRemove'), name(f.user), t('friends.remove'), t('common.cancel'))) run(() => api.del(`/friends/${f.friendship_id}`), t('common.deleted'));
            }} />
          </Card>
        )}
      />
    );
  } else if (tab === 'requests') {
    body = (
      <List
        data={[...incoming.map((r) => ({ ...r, _k: 'in' })), ...sent.map((r) => ({ ...r, _k: 'out' }))]}
        keyExtractor={(x) => `${x._k}${x.id}`}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); load(); }}
        header={incoming.length ? <Txt weight="700" style={{ marginBottom: 8 }}>{t('friends.incoming')}</Txt> : null}
        empty={<Empty icon="person-add-outline" title={t('friends.noRequests')} />}
        renderItem={({ item: r, index }) => (
          <View>
            {r._k === 'out' && (index === 0 || incoming.length === index) ? <Txt weight="700" style={{ marginVertical: 8 }}>{t('friends.sent')}</Txt> : null}
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity onPress={() => navigation.navigate('UserProfile', { id: r.user.id })} style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Avatar name={name(r.user)} />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Txt weight="600" numberOfLines={1}>{name(r.user)}</Txt>
                  <Txt size={12} muted>@{r.user.username}</Txt>
                </View>
              </TouchableOpacity>
              {r._k === 'in' ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Btn small title={t('friends.accept')} onPress={() => run(() => api.post(`/friends/accept/${r.id}`), t('friends.accepted'))} />
                  <Btn small variant="secondary" icon="close" onPress={() => run(() => api.post(`/friends/reject/${r.id}`))} />
                </View>
              ) : (
                <Btn small variant="secondary" title={t('common.cancel')} onPress={() => run(() => api.del(`/friends/${r.id}`), t('friends.cancelled'))} />
              )}
            </Card>
          </View>
        )}
      />
    );
  } else {
    body = (
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16 }}>
          <Input value={q} onChangeText={setQ} placeholder={t('friends.searchPlaceholder')} autoCapitalize="none" autoCorrect={false} />
        </View>
        {searching ? <Loading /> : (
          <List
            data={results}
            keyExtractor={(x) => String(x.user.id)}
            empty={q.trim().length >= 2 ? <Txt muted style={{ textAlign: 'center' }}>{t('friends.noResults')}</Txt> : null}
            renderItem={({ item: r }) => (
              <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity onPress={() => navigation.navigate('UserProfile', { id: r.user.id })} style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Avatar name={name(r.user)} />
                  <View style={{ marginLeft: 12, flex: 1 }}>
                    <Txt weight="600" numberOfLines={1}>{name(r.user)}</Txt>
                    <Txt size={12} muted>@{r.user.username}</Txt>
                  </View>
                </TouchableOpacity>
                {r.is_blocked ? (
                  <Btn small variant="secondary" title={t('friends.unblock')} onPress={() => run(() => api.post(`/friends/unblock/${r.user.id}`), t('friends.unblocked'))} />
                ) : r.friendship_status === 'accepted' ? (
                  <Btn small variant="secondary" title={t('friends.message')} onPress={() => navigation.navigate('Chat', { peerId: r.user.id })} />
                ) : r.friendship_status === 'pending' ? (
                  <Txt size={13} muted>{t('friends.pending')}</Txt>
                ) : (
                  <Btn small icon="person-add" title={t('friends.add')} onPress={() => run(() => api.post(`/friends/request/${r.user.id}`), t('friends.requestSent'))} />
                )}
              </Card>
            )}
          />
        )}
      </View>
    );
  }

  return (
    <Screen>
      <Header title={t('nav.social')} subtitle={t('friends.subtitle')} />
      <View style={{ paddingHorizontal: 16 }}>
        <Segmented value={tab} onChange={setTab} items={tabs} />
      </View>
      {body}
    </Screen>
  );
}
