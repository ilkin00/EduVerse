import React from 'react';
import { View } from 'react-native';
import { Avatar, Card, Header, MenuItem, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { useRealtime } from '../../context/RealtimeContext';
import { confirm } from '../../lib/toast';

export default function MoreScreen({ navigation }) {
  const { t } = usePrefs();
  const { user, logout } = useAuth();
  const { unreadNotifications } = useRealtime();
  const go = (n) => () => navigation.navigate(n);

  async function doLogout() {
    if (await confirm(t('auth.logout'), '', t('auth.logout'), t('common.cancel'))) logout();
  }

  return (
    <Screen scroll contentStyle={{ paddingTop: 0 }}>
      <Header title={t('nav.more')} />
      <Card onPress={() => navigation.navigate('UserProfile', { id: user.id })} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar name={user.full_name || user.username} uri={user.avatar} size={56} />
        <View style={{ marginLeft: 14, flex: 1 }}>
          <Txt size={17} weight="700" numberOfLines={1}>{user.full_name || user.username}</Txt>
          <Txt size={13} muted numberOfLines={1}>@{user.username} · {user.email}</Txt>
        </View>
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <MenuItem icon="notifications-outline" label={t('nav.notifications')} badge={unreadNotifications} onPress={go('Notifications')} />
        <MenuItem icon="trophy-outline" label={t('nav.achievements')} onPress={go('Achievements')} />
        <MenuItem icon="folder-outline" label={t('nav.files')} onPress={go('Files')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <MenuItem icon="person-outline" label={t('set.profile')} onPress={go('EditProfile')} />
        <MenuItem icon="color-palette-outline" label={t('set.appearance')} onPress={go('Appearance')} />
        <MenuItem icon="notifications-circle-outline" label={t('set.notifications')} onPress={go('NotificationSettings')} />
        <MenuItem icon="eye-outline" label={t('set.privacy')} onPress={go('Privacy')} />
        <MenuItem icon="shield-checkmark-outline" label={t('set.security')} onPress={go('Security')} />
        <MenuItem icon="server-outline" label={t('server.title')} onPress={go('ServerSettings')} />
        <MenuItem icon="cloud-outline" label={t('set.data')} onPress={go('Data')} />
        <MenuItem icon="information-circle-outline" label={t('about.title')} onPress={go('About')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <MenuItem icon="log-out-outline" label={t('auth.logout')} danger onPress={doLogout} right={<View />} />
      </Card>
    </Screen>
  );
}
