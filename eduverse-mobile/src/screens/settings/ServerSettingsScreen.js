import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Input, Screen, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { DEFAULT_SERVER, getLivekitOverride, getServer, normalizeServer, saveServerConfig } from '../../lib/config';
import { toast } from '../../lib/toast';

export default function ServerSettingsScreen({ navigation }) {
  const { t, c } = usePrefs();
  const [url, setUrl] = useState(getServer());
  const [lk, setLk] = useState(getLivekitOverride());
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null); // true | false | null

  async function test() {
    const norm = normalizeServer(url);
    if (!norm) return;
    setTesting(true);
    setResult(null);
    setResult(await api.ping(norm));
    setTesting(false);
  }

  async function save() {
    const norm = normalizeServer(url);
    if (!norm) return;
    await saveServerConfig(norm, lk);
    toast(t('common.saved'));
    navigation.goBack();
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Txt size={13} muted style={{ marginBottom: 14 }}>{t('server.hint')}</Txt>
      <Input
        label={t('server.url')}
        value={url}
        onChangeText={(v) => { setUrl(v); setResult(null); }}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.1.10:8000"
      />
      <Input
        label={t('server.livekit')}
        value={lk}
        onChangeText={setLk}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="ws://192.168.1.10:7880"
      />
      <Txt size={12} muted style={{ marginTop: -6, marginBottom: 14 }}>{t('server.livekitHint')}</Txt>

      {result !== null ? (
        <Txt size={14} weight="600" color={result ? c.success : c.danger} style={{ marginBottom: 12 }}>
          {result ? t('server.ok') : t('server.fail')}
        </Txt>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn title={t('server.test')} variant="secondary" onPress={test} loading={testing} style={{ flex: 1 }} />
        <Btn title={t('common.save')} onPress={save} style={{ flex: 1 }} />
      </View>

      <Card style={{ marginTop: 24 }}>
        <Txt weight="700" style={{ marginBottom: 6 }}>{t('server.tipsTitle')}</Txt>
        <Txt size={13} muted>{t('server.tips')}</Txt>
        <Btn title={t('server.useDetected', { url: DEFAULT_SERVER })} variant="ghost" small onPress={() => { setUrl(DEFAULT_SERVER); setResult(null); }} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </Card>
    </Screen>
  );
}
