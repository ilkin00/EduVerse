import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Linking, Platform, TouchableOpacity, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, IconBtn, Input, Loading, Sheet, MenuItem, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api, filePart } from '../../lib/api';
import { relativeUploadPath, resolveUrl } from '../../lib/config';
import { confirm, toast } from '../../lib/toast';
import { errText, timeAgo } from '../../lib/utils';

export default function ChatScreen({ route, navigation }) {
  const { t, c } = usePrefs();
  const { user } = useAuth();
  const { subscribe, sendTyping, refreshCounters } = useRealtime();
  const peerId = Number(route.params.peerId);
  const [peer, setPeer] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const [attachMenu, setAttachMenu] = useState(false);
  const [msgMenu, setMsgMenu] = useState(null);
  const list = useRef(null);
  const typingTimer = useRef(null);
  const stopTimer = useRef(null);
  const iTyping = useRef(false);

  const load = useCallback(async () => {
    try {
      // Backend en eskiden yeniye sıralı ve sayfalı döner; hepsini sırayla çek.
      const all = [];
      for (let offset = 0; offset < 2000; offset += 100) {
        const page = await api.get(`/chats/${peerId}`, { limit: 100, offset });
        all.push(...page);
        if (page.length < 100) break;
      }
      setMsgs(all);
      const unread = all.filter((m) => user && m.receiver_id === user.id && !m.is_read);
      if (unread.length) {
        await Promise.allSettled(unread.map((m) => api.put(`/chats/read/${m.id}`)));
        refreshCounters();
      }
    } catch (e) {
      toast(errText(e, t));
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [peerId, user, refreshCounters, t, navigation]);

  useEffect(() => {
    api.get(`/friends/profile/${peerId}`).then(setPeer).catch(() => {});
    load();
  }, [peerId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => subscribe((ev) => {
    if (ev.sender_id !== peerId) return;
    if (ev.type === 'private_message') { load(); setTyping(false); }
    if (ev.type === 'typing') {
      setTyping(!!ev.is_typing);
      clearTimeout(typingTimer.current);
      if (ev.is_typing) typingTimer.current = setTimeout(() => setTyping(false), 4000);
    }
  }), [subscribe, peerId, load]);

  useEffect(() => {
    if (list.current && msgs.length) setTimeout(() => list.current && list.current.scrollToEnd({ animated: true }), 60);
  }, [msgs.length, typing]);

  useEffect(() => () => {
    clearTimeout(typingTimer.current);
    clearTimeout(stopTimer.current);
    if (iTyping.current) sendTyping(peerId, false);
  }, [peerId]); // eslint-disable-line react-hooks/exhaustive-deps

  function onInput(v) {
    setText(v);
    if (!iTyping.current) { iTyping.current = true; sendTyping(peerId, true); }
    clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(() => { iTyping.current = false; sendTyping(peerId, false); }, 2000);
  }

  async function post(body) {
    setSending(true);
    try {
      const m = await api.post(`/chats/${peerId}`, body);
      setMsgs((x) => [...x, m]);
      iTyping.current = false;
      sendTyping(peerId, false);
    } catch (e) {
      toast(errText(e, t));
      return false;
    } finally {
      setSending(false);
    }
    return true;
  }

  async function send() {
    const content = text.trim();
    if (!content || sending) return;
    setText('');
    const ok = await post({ content });
    if (!ok) setText(content);
  }

  async function uploadAndSend(uri, name, type, isImage) {
    setSending(true);
    try {
      const form = new FormData();
      form.append('file', filePart(uri, name, type));
      const up = await api.upload('/files/upload', form);
      // Alıcı /files/download'a erişemez (yalnız sahibi); herkese açık /uploads yolu kullanılır.
      await post({ content: name, message_type: isImage || up.file_type === 'image' ? 'image' : 'file', file_url: relativeUploadPath(up.file_path) });
    } catch (e) {
      toast(errText(e, t));
      setSending(false);
    }
  }

  async function pickImage() {
    setAttachMenu(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast(t('perm.photos'));
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (r.canceled || !r.assets || !r.assets[0]) return;
    const a = r.assets[0];
    uploadAndSend(a.uri, a.fileName || `photo-${Date.now()}.jpg`, a.mimeType || 'image/jpeg', true);
  }
  async function takePhoto() {
    setAttachMenu(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return toast(t('perm.camera'));
    const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (r.canceled || !r.assets || !r.assets[0]) return;
    const a = r.assets[0];
    uploadAndSend(a.uri, a.fileName || `photo-${Date.now()}.jpg`, a.mimeType || 'image/jpeg', true);
  }
  async function pickFile() {
    setAttachMenu(false);
    const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (r.canceled || !r.assets || !r.assets[0]) return;
    const a = r.assets[0];
    uploadAndSend(a.uri, a.name, a.mimeType || 'application/octet-stream', false);
  }

  async function delMsg(m) {
    setMsgMenu(null);
    try { await api.del(`/chats/message/${m.id}`); setMsgs((x) => x.filter((i) => i.id !== m.id)); }
    catch (e) { toast(errText(e, t)); }
  }
  async function delChat() {
    if (!(await confirm(t('chats.confirmDelete'), '', t('common.delete'), t('common.cancel')))) return;
    try { await api.del(`/chats/${peerId}`); navigation.goBack(); } catch (e) { toast(errText(e, t)); }
  }

  const peerName = (peer && (peer.full_name || peer.username)) || '…';
  const status = typing ? t('chats.typing') : peer && peer.is_online ? t('friends.online') : peer && peer.last_seen ? t('friends.lastSeen', { t: timeAgo(peer.last_seen) }) : '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <IconBtn name="chevron-back" size={26} onPress={() => navigation.goBack()} />
        <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => navigation.navigate('UserProfile', { id: peerId })}>
          <Avatar name={peerName} uri={peer && peer.avatar} online={peer && peer.is_online} size={38} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Txt weight="700" numberOfLines={1}>{peerName}</Txt>
            <Txt size={12} color={typing ? c.primary : c.muted} numberOfLines={1}>{status}</Txt>
          </View>
        </TouchableOpacity>
        <IconBtn name="trash-outline" color={c.danger} onPress={delChat} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {loading ? <Loading /> : (
          <FlatList
            ref={list}
            data={msgs}
            keyExtractor={(m) => String(m.id)}
            contentContainerStyle={{ padding: 12, flexGrow: 1 }}
            ListEmptyComponent={<Txt size={13} muted style={{ textAlign: 'center', marginTop: 40 }}>{t('chats.startHint')}</Txt>}
            renderItem={({ item: m }) => {
              const mine = user && m.sender_id === user.id;
              const url = m.file_url ? resolveUrl(m.file_url) : '';
              return (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onLongPress={() => mine && setMsgMenu(m)}
                  style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', marginBottom: 8, padding: 10, borderRadius: 16, backgroundColor: mine ? c.primary : c.card }}
                >
                  {m.message_type === 'image' && url ? (
                    <TouchableOpacity onPress={() => Linking.openURL(url).catch(() => {})}>
                      <Image source={{ uri: url }} style={{ width: 200, height: 200, borderRadius: 10, marginBottom: 4 }} resizeMode="cover" />
                    </TouchableOpacity>
                  ) : m.message_type === 'file' && url ? (
                    <TouchableOpacity onPress={() => Linking.openURL(url).catch(() => {})} style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="document-outline" size={18} color={mine ? '#fff' : c.text} />
                      <Txt color={mine ? '#fff' : c.text} style={{ marginLeft: 6, textDecorationLine: 'underline' }}>{m.content}</Txt>
                    </TouchableOpacity>
                  ) : (
                    <Txt color={mine ? '#fff' : c.text} selectable>{m.content}</Txt>
                  )}
                  <Txt size={10} color={mine ? 'rgba(255,255,255,0.7)' : c.muted} style={{ textAlign: 'right', marginTop: 2 }}>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine ? (m.is_read ? ' ✓✓' : ' ✓') : ''}
                  </Txt>
                </TouchableOpacity>
              );
            }}
          />
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8, borderTopWidth: 1, borderTopColor: c.border, gap: 6 }}>
          <IconBtn name="attach" size={24} onPress={() => setAttachMenu(true)} disabled={sending} />
          <View style={{ flex: 1 }}>
            <Input value={text} onChangeText={onInput} placeholder={t('chats.placeholder')} multiline style={{ marginBottom: 0 }} inputStyle={{ minHeight: 42, maxHeight: 110 }} />
          </View>
          <TouchableOpacity
            onPress={send}
            disabled={!text.trim() || sending}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() || sending ? 0.5 : 1 }}
          >
            <Ionicons name="send" size={19} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Sheet visible={attachMenu} onClose={() => setAttachMenu(false)} title={t('chats.attach')}>
        <MenuItem icon="image-outline" label={t('chats.photo')} onPress={pickImage} />
        <MenuItem icon="camera-outline" label={t('chats.camera')} onPress={takePhoto} />
        <MenuItem icon="document-outline" label={t('chats.file')} onPress={pickFile} />
      </Sheet>
      <Sheet visible={!!msgMenu} onClose={() => setMsgMenu(null)} title={t('chats.message')}>
        <MenuItem icon="trash-outline" danger label={t('common.delete')} onPress={() => delMsg(msgMenu)} />
      </Sheet>
    </SafeAreaView>
  );
}
