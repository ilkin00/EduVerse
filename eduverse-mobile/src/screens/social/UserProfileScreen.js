import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Avatar, Btn, Card, Loading, Screen, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { resolveUrl } from '../../lib/config';
import { confirm, toast } from '../../lib/toast';
import { errText, formatDate, timeAgo } from '../../lib/utils';

export default function UserProfileScreen({ route, navigation }) {
  const { t, c } = usePrefs();
  const id = Number(route.params.id);
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setP(await api.get(`/friends/profile/${id}`)); }
    catch (e) { toast(errText(e, t)); navigation.goBack(); } finally { setLoading(false); }
  }, [id, t, navigation]);
  useEffect(() => { setLoading(true); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(fn, ok) {
    try { await fn(); toast(ok); load(); } catch (e) { toast(errText(e, t)); }
  }

  if (loading || !p) return <Screen edges={['left', 'right']}><Loading /></Screen>;
  const hidden = !p.full_name && !p.bio && !p.created_at && p.friendship_status !== 'self';

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
        <Avatar name={p.full_name || p.username} uri={p.avatar ? resolveUrl(p.avatar) : null} size={96} online={p.is_online} />
        <Txt size={22} weight="800" style={{ marginTop: 12 }}>{p.full_name || p.username}</Txt>
        <Txt size={14} muted>@{p.username}</Txt>
        {p.is_online !== null && p.is_online !== undefined ? (
          <Txt size={13} muted style={{ marginTop: 6 }}>{p.is_online ? t('friends.online') : p.last_seen ? t('friends.lastSeen', { t: timeAgo(p.last_seen) }) : ''}</Txt>
        ) : null}
        {hidden ? <Txt size={13} muted style={{ marginTop: 10 }}>{t('profile.private')}</Txt> : (
          <>
            {p.bio ? <Txt style={{ marginTop: 10, textAlign: 'center' }}>{p.bio}</Txt> : null}
            {p.created_at ? <Txt size={12} muted style={{ marginTop: 8 }}>{t('profile.joined', { d: formatDate(p.created_at, false) })}</Txt> : null}
          </>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 18 }}>
          {p.friendship_status === 'self' ? <Btn title={t('profile.edit')} onPress={() => navigation.navigate('EditProfile')} /> : null}
          {p.friendship_status === 'friends' ? <Btn icon="chatbubble" title={t('friends.message')} onPress={() => navigation.navigate('Chat', { peerId: p.id })} /> : null}
          {p.friendship_status === 'none' ? <Btn icon="person-add" title={t('friends.add')} onPress={() => run(() => api.post(`/friends/request/${p.id}`), t('friends.requestSent'))} /> : null}
          {p.friendship_status === 'pending_sent' ? <Txt muted>{t('friends.pending')}</Txt> : null}
          {p.friendship_status === 'pending_received' ? <Btn title={t('friends.incoming')} onPress={() => navigation.navigate('Main', { screen: 'Social', params: { tab: 'requests' } })} /> : null}
          {p.friendship_status !== 'self' ? (
            <Btn variant="ghost" icon="ban" title={t('friends.block')} onPress={async () => {
              if (!(await confirm(t('friends.confirmBlock'), '', t('friends.block'), t('common.cancel')))) return;
              try { await api.post(`/friends/block/${p.id}`); toast(t('friends.blocked')); navigation.goBack(); } catch (e) { toast(errText(e, t)); }
            }} />
          ) : null}
        </View>
      </Card>
    </Screen>
  );
}
