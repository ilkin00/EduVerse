import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Empty, IconBtn, List, Loading, Screen, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { errText, timeAgo } from '../../lib/utils';

const ICON = { friend_request: 'person-add', message: 'chatbubble', room_invite: 'videocam', achievement: 'trophy', ai_complete: 'sparkles' };

export default function NotificationsScreen({ navigation }) {
  const { t, c } = usePrefs();
  const { refreshCounters } = useRealtime();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setItems((await api.get('/notifications/', { limit: 100 })) || []); }
    catch (e) { toast(errText(e, t)); } finally { setLoading(false); setRefreshing(false); }
  }, [t]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function open(n) {
    if (!n.is_read) {
      api.put(`/notifications/${n.id}/read`).then(refreshCounters).catch(() => {});
      setItems((x) => x.map((i) => (i.id === n.id ? { ...i, is_read: true } : i)));
    }
    if (n.type === 'friend_request') navigation.navigate('Main', { screen: 'Social', params: { tab: 'requests' } });
    else if (n.type === 'message') navigation.navigate('Main', { screen: 'Social', params: { tab: 'chats' } });
    else if (n.type === 'room_invite' && n.data && n.data.room_id) navigation.navigate('RoomDetail', { roomId: n.data.room_id });
  }

  async function readAll() {
    try { await api.put('/notifications/read-all'); setItems((x) => x.map((i) => ({ ...i, is_read: true }))); refreshCounters(); }
    catch (e) { toast(errText(e, t)); }
  }
  async function remove(n) {
    try { await api.del(`/notifications/${n.id}`); setItems((x) => x.filter((i) => i.id !== n.id)); refreshCounters(); }
    catch (e) { toast(errText(e, t)); }
  }

  return (
    <Screen edges={['left', 'right']}>
      {loading ? <Loading /> : (
        <List
          data={items}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          header={items.some((i) => !i.is_read) ? <Btn small variant="secondary" icon="checkmark-done" title={t('notif.readAll')} onPress={readAll} style={{ alignSelf: 'flex-end', marginBottom: 10 }} /> : null}
          empty={<Empty icon="notifications-outline" title={t('notif.empty')} />}
          renderItem={({ item: n }) => (
            <Card onPress={() => open(n)} style={{ flexDirection: 'row', alignItems: 'center', borderColor: n.is_read ? c.border : c.primary }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                <Ionicons name={ICON[n.type] || 'notifications'} size={19} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight={n.is_read ? '500' : '700'} numberOfLines={1}>{n.title}</Txt>
                <Txt size={13} muted numberOfLines={2}>{n.body}</Txt>
                <Txt size={11} muted style={{ marginTop: 2 }}>{timeAgo(n.created_at)}</Txt>
              </View>
              <IconBtn name="close" size={18} onPress={() => remove(n)} />
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
