import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, PermissionsAndroid, Platform, ScrollView, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Btn, Empty, Header, IconBtn, Input, Loading, MenuItem, Segmented, Sheet, Txt } from '../../components/ui';
import LiveKitView from '../../components/LiveKitView';
import Whiteboard from '../../components/Whiteboard';
import { RoomForm } from './RoomsScreen';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { resolveLivekitUrl } from '../../lib/config';
import { ReconnectingSocket } from '../../lib/ws';
import { confirm, toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

const ROLE_COLOR = { owner: '#F59E0B', admin: '#EF4444', moderator: '#3B82F6', member: '#64748B', guest: '#94A3B8' };

async function ensureMediaPermissions(audio, video) {
  if (Platform.OS !== 'android') return true;
  const need = [];
  if (audio) need.push(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (video) need.push(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (!need.length) return true;
  const res = await PermissionsAndroid.requestMultiple(need);
  return need.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export default function RoomDetailScreen({ route, navigation }) {
  const { t, c } = usePrefs();
  const { user } = useAuth();
  const roomId = Number(route.params.roomId);

  const [room, setRoom] = useState(null);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('video');
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [wsOpen, setWsOpen] = useState(false);
  const [call, setCall] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manage, setManage] = useState(null); // seçili katılımcı

  const sock = useRef(null);
  const boardListeners = useRef(new Set());
  const list = useRef(null);

  const me = people.find((p) => p.user_id === (user && user.id));
  const myRole = (me && me.role) || 'guest';
  const isOwner = myRole === 'owner';
  const isAdmin = isOwner || myRole === 'admin';
  const canMute = isAdmin || myRole === 'moderator';

  const loadPeople = useCallback(async () => {
    try { setPeople(await api.get(`/rooms/${roomId}/participants`)); } catch (e) { /* ignore */ }
  }, [roomId]);

  // Katılımcı değilsek (örn. davet bildiriminden geldik) önce odaya katıl
  useEffect(() => {
    (async () => {
      try {
        let ppl = await api.get(`/rooms/${roomId}/participants`);
        if (!ppl.some((p) => p.user_id === user.id)) {
          await api.post(`/rooms/${roomId}/join`);
          ppl = await api.get(`/rooms/${roomId}/participants`);
        }
        setPeople(ppl);
        setRoom(await api.get(`/rooms/${roomId}`));
      } catch (e) {
        toast(errText(e, t));
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    })();
  }, [roomId]); // eslint-disable-line react-hooks/exhaustive-deps

  const roomLoaded = !!room;
  useEffect(() => {
    if (!roomLoaded) return undefined;
    const s = new ReconnectingSocket(`/api/v1/rooms/ws/${roomId}`);
    sock.current = s;
    s.onStatus(setWsOpen);
    s.onMessage((ev) => {
      if (ev.type === 'chat') setMsgs((m) => [...m, { kind: 'chat', user: ev.user, message: ev.message, role: ev.role, ts: ev.timestamp }]);
      else if (ev.type === 'system') { setMsgs((m) => [...m, { kind: 'system', message: ev.message, ts: ev.timestamp }]); loadPeople(); }
      else if (ev.type === 'error') toast(ev.message);
      else if (ev.type === 'draw' || ev.type === 'cursor') boardListeners.current.forEach((l) => l(ev));
    });
    s.connect();
    return () => { s.close(); sock.current = null; };
  }, [roomLoaded, roomId, loadPeople]);

  useEffect(() => {
    if (tab === 'chat' && list.current && msgs.length) setTimeout(() => list.current && list.current.scrollToEnd({ animated: true }), 50);
  }, [msgs, tab]);

  const subscribeBoard = useCallback((fn) => {
    boardListeners.current.add(fn);
    return () => { boardListeners.current.delete(fn); };
  }, []);
  const sendWs = useCallback((o) => { if (sock.current) sock.current.send(o); }, []);

  function sendChat() {
    const text = input.trim();
    if (!text) return;
    sendWs({ type: 'chat', message: text });
    setInput('');
  }

  async function startCall(audio, video) {
    setConnecting(true);
    try {
      if (!(await ensureMediaPermissions(audio, video))) { toast(t('rooms.permDenied')); return; }
      const r = await api.get(`/rooms/${roomId}`); // taze token (rol değişmiş olabilir)
      const url = resolveLivekitUrl(r.livekit_url);
      if (!r.livekit_token || !url) throw new Error(t('rooms.noToken'));
      setCall({ token: r.livekit_token, url, audio, video });
    } catch (e) {
      toast(e.message === 'NETWORK' ? t('common.networkError') : e.message);
    } finally {
      setConnecting(false);
    }
  }

  async function act(fn, okMsg) {
    try { await fn(); if (okMsg) toast(okMsg); await loadPeople(); } catch (e) { toast(errText(e, t)); }
  }

  async function leave() {
    setMenu(false);
    if (!(await confirm(t('rooms.confirmLeave'), '', t('rooms.leave'), t('common.cancel')))) return;
    try { await api.post(`/rooms/${roomId}/leave`); navigation.goBack(); } catch (e) { toast(errText(e, t)); }
  }
  async function removeRoom() {
    setMenu(false);
    if (!(await confirm(t('rooms.confirmDelete'), '', t('common.delete'), t('common.cancel')))) return;
    try { await api.del(`/rooms/${roomId}`); navigation.goBack(); } catch (e) { toast(errText(e, t)); }
  }
  async function saveRoom(body) {
    setBusy(true);
    try {
      const r = await api.put(`/rooms/${roomId}`, body);
      setRoom((x) => ({ ...x, ...r }));
      setEditing(false);
      toast(t('common.saved'));
    } catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  if (loading || !room) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}><Loading /></SafeAreaView>;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <Header
        onBack={() => navigation.goBack()}
        title={room.name}
        subtitle={`${people.length}/${room.max_participants} · ${wsOpen ? t('rooms.live') : t('rooms.offline')}`}
        right={
          <>
            <IconBtn name="person-add-outline" onPress={() => setInviting(true)} />
            <IconBtn name="ellipsis-vertical" onPress={() => setMenu(true)} />
          </>
        }
      />
      <View style={{ paddingHorizontal: 16 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          items={[
            { id: 'video', label: t('rooms.tab.video'), icon: 'videocam-outline' },
            { id: 'chat', label: t('rooms.tab.chat'), icon: 'chatbubble-outline' },
            { id: 'board', label: t('rooms.tab.board'), icon: 'brush-outline' },
            { id: 'people', label: `${t('rooms.tab.people')} (${people.length})`, icon: 'people-outline' },
          ]}
        />
      </View>

      {/* Sekmeler gizlenir, sökülmez: görüşme ve çizim sekme değişince kopmasın */}
      <View style={{ flex: 1, display: tab === 'video' ? 'flex' : 'none' }}>
        {call ? (
          <LiveKitView
            url={call.url}
            token={call.token}
            audio={call.audio}
            video={call.video}
            onClose={() => setCall(null)}
            onError={(m) => { toast(m); }}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <Ionicons name="videocam" size={56} color={c.primary} />
            <Txt muted style={{ textAlign: 'center', marginVertical: 14 }}>{t('rooms.callHint')}</Txt>
            <Btn title={t('rooms.joinCall')} icon="videocam" loading={connecting} onPress={() => startCall(true, true)} style={{ alignSelf: 'stretch', marginBottom: 10 }} />
            <Btn title={t('rooms.joinVoice')} icon="mic" variant="secondary" disabled={connecting} onPress={() => startCall(true, false)} style={{ alignSelf: 'stretch', marginBottom: 10 }} />
            <Btn title={t('rooms.joinListen')} variant="ghost" disabled={connecting} onPress={() => startCall(false, false)} />
          </View>
        )}
      </View>

      <KeyboardAvoidingView style={{ flex: 1, display: tab === 'chat' ? 'flex' : 'none' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={<Txt muted style={{ textAlign: 'center', marginTop: 40 }}>{t('rooms.chatEmpty')}</Txt>}
          renderItem={({ item: m }) => {
            if (m.kind === 'system') return <Txt size={12} muted style={{ textAlign: 'center', marginVertical: 4 }}>{m.message}</Txt>;
            const mine = user && m.user === user.username;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', marginBottom: 8, padding: 10, borderRadius: 14, backgroundColor: mine ? c.primary : c.card }}>
                {!mine ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                    <Txt size={12} weight="700">{m.user}</Txt>
                    {m.role && m.role !== 'member' ? (
                      <View style={{ marginLeft: 6, paddingHorizontal: 5, borderRadius: 4, backgroundColor: ROLE_COLOR[m.role] || '#64748B' }}>
                        <Txt size={9} color="#fff">{m.role}</Txt>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <Txt color={mine ? '#fff' : c.text} selectable>{m.message}</Txt>
              </View>
            );
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 10, borderTopWidth: 1, borderTopColor: c.border, gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Input
              value={input}
              onChangeText={setInput}
              editable={!(me && me.is_muted)}
              placeholder={me && me.is_muted ? t('rooms.youAreMuted') : t('rooms.messagePlaceholder')}
              style={{ marginBottom: 0 }}
              onSubmitEditing={sendChat}
              returnKeyType="send"
            />
          </View>
          <TouchableOpacity
            onPress={sendChat}
            disabled={!wsOpen || !input.trim() || (me && me.is_muted)}
            style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', opacity: !wsOpen || !input.trim() ? 0.5 : 1 }}
          >
            <Ionicons name="send" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <ScrollView
        scrollEnabled={!drawing}
        style={{ flex: 1, display: tab === 'board' ? 'flex' : 'none' }}
        contentContainerStyle={{ padding: 16 }}
      >
        <Whiteboard me={(user && user.username) || ''} send={sendWs} subscribe={subscribeBoard} onDrawing={setDrawing} />
      </ScrollView>

      {tab === 'people' ? (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {people.map((p) => {
            const isMe = user && p.user_id === user.id;
            const manageable = !isMe && p.role !== 'owner' && (isOwner || (isAdmin && p.role !== 'admin'));
            return (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.8}
                onPress={() => (manageable ? setManage(p) : navigation.navigate('UserProfile', { id: p.user_id }))}
                onLongPress={() => navigation.navigate('UserProfile', { id: p.user_id })}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 12, marginBottom: 10 }}
              >
                <Avatar name={p.username} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Txt weight="600">{p.username}{isMe ? ` (${t('rooms.you')})` : ''}</Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                    <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: ROLE_COLOR[p.role] || '#64748B' }}>
                      <Txt size={10} color="#fff">{p.role}</Txt>
                    </View>
                    {p.is_muted ? <Ionicons name="mic-off" size={14} color={c.danger} style={{ marginLeft: 6 }} /> : null}
                  </View>
                </View>
                {manageable ? <Ionicons name="settings-outline" size={20} color={c.muted} /> : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Oda menüsü */}
      <Sheet visible={menu} onClose={() => setMenu(false)} title={room.name}>
        {isAdmin ? <MenuItem icon="settings-outline" label={t('rooms.edit')} onPress={() => { setMenu(false); setEditing(true); }} /> : null}
        <MenuItem icon="person-add-outline" label={t('rooms.invite')} onPress={() => { setMenu(false); setInviting(true); }} />
        <MenuItem icon="exit-outline" label={t('rooms.leave')} onPress={leave} />
        {isOwner ? <MenuItem icon="trash-outline" label={t('rooms.delete')} danger onPress={removeRoom} /> : null}
      </Sheet>

      {/* Katılımcı yönetimi */}
      <Sheet visible={!!manage} onClose={() => setManage(null)} title={manage ? manage.username : ''}>
        {manage ? (
          <ScrollView>
            <MenuItem icon="person-outline" label={t('profile.title')} onPress={() => { const id = manage.user_id; setManage(null); navigation.navigate('UserProfile', { id }); }} />
            {isAdmin ? (
              <>
                <Txt size={12} muted weight="600" style={{ marginTop: 10, marginBottom: 6 }}>{t('rooms.role')}</Txt>
                <Segmented
                  value={manage.role}
                  items={(isOwner ? ['admin', 'moderator', 'member', 'guest'] : ['moderator', 'member', 'guest']).map((r) => ({ id: r, label: r }))}
                  onChange={(role) => { const p = manage; setManage({ ...p, role }); act(() => api.put(`/rooms/${roomId}/role/${p.user_id}`, { role }), t('common.saved')); }}
                />
              </>
            ) : null}
            {canMute ? (
              <MenuItem
                icon={manage.is_muted ? 'mic-outline' : 'mic-off-outline'}
                label={manage.is_muted ? t('rooms.unmute') : t('rooms.mute')}
                onPress={() => { const p = manage; setManage(null); act(() => api.post(`/rooms/${roomId}/mute/${p.user_id}`, { is_muted: !p.is_muted })); }}
              />
            ) : null}
            {isAdmin ? (
              <MenuItem icon="person-remove-outline" label={t('rooms.kick')} onPress={async () => {
                const p = manage; setManage(null);
                if (await confirm(t('rooms.confirmKick'), p.username, t('rooms.kick'), t('common.cancel'))) act(() => api.post(`/rooms/${roomId}/kick/${p.user_id}`));
              }} />
            ) : null}
            {isAdmin ? (
              <MenuItem icon="ban-outline" danger label={t('rooms.ban')} onPress={async () => {
                const p = manage; setManage(null);
                if (await confirm(t('rooms.confirmBan'), p.username, t('rooms.ban'), t('common.cancel'))) act(() => api.post(`/rooms/${roomId}/ban/${p.user_id}`));
              }} />
            ) : null}
            {isOwner ? (
              <MenuItem icon="ribbon-outline" label={t('rooms.transfer')} onPress={async () => {
                const p = manage; setManage(null);
                if (await confirm(t('rooms.confirmTransfer'), p.username, t('rooms.transfer'), t('common.cancel'), false)) act(() => api.post(`/rooms/${roomId}/transfer/${p.user_id}`), t('common.saved'));
              }} />
            ) : null}
          </ScrollView>
        ) : null}
      </Sheet>

      <Sheet visible={editing} onClose={() => setEditing(false)} title={t('rooms.edit')} full>
        <RoomForm
          initial={{ name: room.name, description: room.description || '', room_type: room.room_type, max_participants: room.max_participants }}
          onSubmit={saveRoom}
          busy={busy}
          submitLabel={t('common.save')}
        />
      </Sheet>

      <InviteSheet visible={inviting} onClose={() => setInviting(false)} roomId={roomId} existing={people.map((p) => p.user_id)} />
    </SafeAreaView>
  );
}

function InviteSheet({ visible, onClose, roomId, existing }) {
  const { t, c } = usePrefs();
  const [friends, setFriends] = useState(null);
  const [sent, setSent] = useState([]);

  useEffect(() => {
    if (visible) api.get('/friends/').then(setFriends).catch((e) => toast(errText(e, t)));
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  async function invite(id) {
    try {
      await api.post(`/rooms/${roomId}/invite/${id}`);
      setSent((s) => [...s, id]);
      toast(t('rooms.inviteSent'));
    } catch (e) { toast(errText(e, t)); }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('rooms.invite')}>
      {!friends ? <Loading /> : friends.length === 0 ? <Empty icon="people-outline" title={t('friends.empty')} /> : (
        <ScrollView>
          {friends.map((f) => (
            <View key={f.user.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
              <Avatar name={f.user.full_name || f.user.username} online={f.user.is_online} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Txt weight="600" numberOfLines={1}>{f.user.full_name || f.user.username}</Txt>
                <Txt size={12} muted>@{f.user.username}</Txt>
              </View>
              {existing.includes(f.user.id) ? <Txt size={12} muted>{t('rooms.inRoom')}</Txt>
                : sent.includes(f.user.id) ? <Txt size={12} color={c.success}>{t('rooms.inviteSent')}</Txt>
                : <Btn small title={t('rooms.invite')} onPress={() => invite(f.user.id)} />}
            </View>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}
