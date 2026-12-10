import React from 'react';
import Constants from 'expo-constants';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Screen, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { getServer } from '../../lib/config';

export default function AboutScreen() {
  const { t, c } = usePrefs();
  const version = (Constants.expoConfig && Constants.expoConfig.version) || '2.0.0';
  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <View style={{ alignItems: 'center', marginVertical: 24 }}>
        <View style={{ width: 84, height: 84, borderRadius: 24, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="school" size={46} color={c.primary} />
        </View>
        <Txt size={26} weight="800" style={{ marginTop: 12 }}>EduVerse</Txt>
        <Txt muted>v{version}</Txt>
      </View>
      <Card>
        <Txt size={13} muted>{t('about.desc')}</Txt>
      </Card>
      <Card>
        <Txt size={12} muted>{t('server.url')}</Txt>
        <Txt selectable>{getServer()}</Txt>
      </Card>
    </Screen>
  );
}
