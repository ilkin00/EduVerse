import React, { useState } from 'react';
import { ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { Btn, Input, Txt } from '../../components/ui';
import { errText } from '../../lib/utils';

export default function RegisterScreen({ navigation }) {
  const { t, c } = usePrefs();
  const { register } = useAuth();
  const [f, setF] = useState({ full_name: '', username: '', email: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  async function submit() {
    setError('');
    if (f.username.trim().length < 3) return setError(t('auth.usernameShort'));
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError(t('auth.emailInvalid'));
    if (f.password.length < 6) return setError(t('auth.passwordShort'));
    if (f.password !== f.confirm) return setError(t('auth.passwordMismatch'));
    setBusy(true);
    try {
      await register({
        email: f.email.trim(),
        username: f.username.trim(),
        full_name: f.full_name.trim() || undefined,
        password: f.password,
      });
    } catch (e) {
      setError(errText(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Txt size={28} weight="800" style={{ marginBottom: 20 }}>{t('auth.register')}</Txt>
        <Input label={t('auth.fullName')} value={f.full_name} onChangeText={set('full_name')} />
        <Input label={t('auth.username')} value={f.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} maxLength={50} />
        <Input label={t('auth.email')} value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
        <Input label={t('auth.password')} value={f.password} onChangeText={set('password')} secure autoCapitalize="none" />
        <Input label={t('auth.confirmPassword')} value={f.confirm} onChangeText={set('confirm')} secure autoCapitalize="none" />
        {error ? <Txt size={13} color={c.danger} style={{ marginBottom: 12 }}>{error}</Txt> : null}
        <Btn title={t('auth.register')} onPress={submit} loading={busy} />
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 18, alignItems: 'center' }}>
          <Txt size={14} muted>
            {t('auth.haveAccount')} <Txt size={14} weight="700" color={c.primary}>{t('auth.login')}</Txt>
          </Txt>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
