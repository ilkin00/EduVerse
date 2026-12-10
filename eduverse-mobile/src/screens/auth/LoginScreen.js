import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { Btn, Input, Txt } from '../../components/ui';
import { LANGS } from '../../lib/i18n';
import { errText } from '../../lib/utils';
import { getServer } from '../../lib/config';

export default function LoginScreen({ navigation }) {
  const { t, c, lang, setLang } = usePrefs();
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!username.trim() || !password) return;
    setBusy(true);
    setError('');
    try {
      await login(username.trim(), password);
    } catch (e) {
      setError(e.status === 401 ? t('auth.badCredentials') : errText(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginBottom: 28 }}>
            <View style={{ width: 84, height: 84, borderRadius: 24, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="school" size={46} color={c.primary} />
            </View>
            <Txt size={30} weight="800" style={{ marginTop: 12 }}>EduVerse</Txt>
            <Txt size={13} muted style={{ marginTop: 4, textAlign: 'center' }}>{t('auth.tagline')}</Txt>
          </View>

          <Input label={t('auth.username')} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
          <Input label={t('auth.password')} value={password} onChangeText={setPassword} secure autoCapitalize="none" autoComplete="password" onSubmitEditing={submit} />
          {error ? <Txt size={13} color={c.danger} style={{ marginBottom: 12 }}>{error}</Txt> : null}
          <Btn title={t('auth.login')} onPress={submit} loading={busy} disabled={!username.trim() || !password} />

          <TouchableOpacity onPress={() => navigation.navigate('Register')} style={{ marginTop: 18, alignItems: 'center' }}>
            <Txt size={14} muted>
              {t('auth.noAccount')} <Txt size={14} weight="700" color={c.primary}>{t('auth.register')}</Txt>
            </Txt>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('ServerSettings')}
            style={{ marginTop: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10 }}
          >
            <Ionicons name="server-outline" size={16} color={c.muted} />
            <Txt size={12} muted style={{ marginLeft: 6 }} numberOfLines={1}>{t('server.current', { url: getServer() })}</Txt>
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 8 }}>
            {LANGS.map((l) => (
              <TouchableOpacity
                key={l.code}
                onPress={() => setLang(l.code)}
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: lang === l.code ? c.primary : 'transparent' }}
              >
                <Txt size={12} color={lang === l.code ? '#fff' : c.muted}>{l.label}</Txt>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
