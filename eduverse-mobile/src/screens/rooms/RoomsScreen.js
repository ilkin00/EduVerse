import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Empty, Header, IconBtn, Input, List, Loading, Screen, Segmented, Sheet, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

const TYPE_ICON = { public: 'globe-outline', private: 'lock-closed-outline', course: 'school-outline' };

export function RoomForm({ initial, onSubmit, busy, submitLabel }) {
  const { t } = usePrefs();
  const [f, setF] = useState(initial || { name: '', description: '', room_type: 'public', max_participants: 10 });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <View>
      <Input label={t('rooms.name')} value={f.name} onChangeText={set('name')} maxLength={100} />
      <Input label={t('rooms.description')} value={f.description || ''} onChangeText={set('description')} multiline />
      <Txt size={12} muted weight="600" style={{ marginBottom: 6 }}>{t('rooms.type')}</Txt>
      <Segmented
        value={f.room_type}
        onChange={set('room_type')}
        items={['public', 'private', 'course'].map((x) => ({ id: x, label: t(`rooms.type.${x}`), icon: TYPE_ICON[x] }))}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
        <Txt size={12} muted weight="600" style={{ flex: 1 }}>{t('rooms.maxParticipants')}</Txt>
        <IconBtn name="remove-circle-outline" onPress={() => set('max_participants')(Math.max(2, f.max_participants - 1))} />
        <Txt size={18} weight="700" style={{ minWidth: 36, textAlign: 'center' }}>{f.max_participants}</Txt>
        <IconBtn name="add-circle-outline" onPress={() => set('max_participants')(Math.min(100, f.max_participants + 1))} />
      </View>
      <Btn
        title={submitLabel}
        loading={busy}
        disabled={!f.name.trim()}
        onPress={() => onSubmit({ ...f, name: f.name.trim(), description: (f.description || '').trim() || null })}
      />
    </View>
  );
}

export default function RoomsScreen({ navigation }) {
  const { t, c } = usePrefs();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(null);
  const first = useRef(true);

  const load = useCallback(async () => {
    try {
      setRooms((await api.get('/rooms/', { search: q || undefined, room_type: type === 'all' ? undefined : type, limit: 100 })) || []);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [q, type, t]);

  // Arama kutusunda gecikmeli yükleme
  useEffect(() => {
    const id = setTimeout(load, first.current ? 0 : 300);
    first.current = false;
    return () => clearTimeout(id);
  }, [load]);

  useFocusEffect(useCallback(() => { if (!first.current) load(); }, [load]));

  async function join(r) {
    setJoining(r.id);
    try {
      await api.post(`/rooms/${r.id}/join`);
      navigation.navigate('RoomDetail', { roomId: r.id });
    } catch (e) {
      // Zaten katılımcıysa backend hata verebilir; yine de odayı aç
      if (e.status === 400 && /already|zaten/i.test(e.message)) navigation.navigate('RoomDetail', { roomId: r.id });
      else toast(errText(e, t));
    } finally {
      setJoining(null);
    }
  }

  async function create(body) {
    setBusy(true);
    try {
      const r = await api.post('/rooms/', body);
      setCreating(false);
      navigation.navigate('RoomDetail', { roomId: r.id });
    } catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <Header title={t('nav.rooms')} subtitle={t('rooms.subtitle')} right={<IconBtn name="add-circle" size={30} color={c.primary} onPress={() => setCreating(true)} />} />
      <View style={{ paddingHorizontal: 16 }}>
        <Input value={q} onChangeText={setQ} placeholder={t('common.search')} style={{ marginBottom: 10 }} returnKeyType="search" />
        <Segmented
          value={type}
          onChange={setType}
          items={[{ id: 'all', label: t('common.all') }, ...['public', 'private', 'course'].map((x) => ({ id: x, label: t(`rooms.type.${x}`) }))]}
        />
      </View>
      {loading ? <Loading /> : (
        <List
          data={rooms}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          empty={<Empty icon="videocam-outline" title={t('rooms.empty')} hint={t('rooms.emptyHint')} />}
          renderItem={({ item: r }) => {
            const full = r.participant_count >= r.max_participants;
            return (
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Ionicons name={TYPE_ICON[r.room_type] || 'globe-outline'} size={16} color={c.primary} />
                  <Txt size={12} muted style={{ marginLeft: 6 }}>{t(`rooms.type.${r.room_type}`)}</Txt>
                </View>
                <Txt weight="700" size={16}>{r.name}</Txt>
                <Txt size={13} muted numberOfLines={2} style={{ marginVertical: 6 }}>{r.description || '—'}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="people-outline" size={16} color={c.muted} />
                    <Txt size={13} muted style={{ marginLeft: 4 }}>{r.participant_count}/{r.max_participants}</Txt>
                  </View>
                  <Btn small title={full ? t('rooms.full') : t('rooms.join')} onPress={() => join(r)} loading={joining === r.id} disabled={full} />
                </View>
              </Card>
            );
          }}
        />
      )}
      <Sheet visible={creating} onClose={() => setCreating(false)} title={t('rooms.create')} full>
        <RoomForm busy={busy} onSubmit={create} submitLabel={t('rooms.create')} />
      </Sheet>
    </Screen>
  );
}
