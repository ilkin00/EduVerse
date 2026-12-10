import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Input, Loading, Screen, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { confirm, toast } from '../../lib/toast';
import { errText, timeAgo } from '../../lib/utils';

export default function SecurityScreen() {
  const { t, c } = usePrefs();
  const { logout, forceLogout } = useAuth();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState(null);
  const [sessErr, setSessErr] = useState(false);

  const loadSessions = useCallback(async () => {
    try { setSessions(await api.get('/settings/sessions')); setSessErr(false); } catch (e) { setSessErr(true); }
  }, []);
  useEffect(() => { loadSessions(); }, [loadSessions]);

  async function change() {
    if (f.next.length < 6) return toast(t('auth.passwordShort'));
    if (f.next !== f.confirm) return toast(t('auth.passwordMismatch'));
    setBusy(true);
    try {
      await api.post('/auth/change-password', { current_password: f.current, new_password: f.next });
      setF({ current: '', next: '', confirm: '' });
      toast(t('set.security.changed'));
      loadSessions();
    } catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  async function endSession(id) {
    try { await api.del(`/settings/sessions/${id}`); loadSessions(); } catch (e) { toast(errText(e, t)); }
  }
  async function endOthers() {
    try { await api.del('/settings/sessions'); toast(t('common.saved')); loadSessions(); } catch (e) { toast(errText(e, t)); }
  }
  async function logoutAll() {
    if (!(await confirm(t('set.security.confirmLogoutAll'), '', t('set.security.logoutAll'), t('common.cancel')))) return;
    try { await api.post('/auth/logout/all'); await forceLogout(); } catch (e) { toast(errText(e, t)); }
  }

  const others = (sessions && sessions.other_sessions) || [];
  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Card>
        <Txt weight="700" style={{ marginBottom: 10 }}>{t('set.security.changePassword')}</Txt>
        <Input label={t('set.security.current')} value={f.current} onChangeText={(v) => setF({ ...f, current: v })} secure autoCapitalize="none" />
        <Input label={t('set.security.new')} value={f.next} onChangeText={(v) => setF({ ...f, next: v })} secure autoCapitalize="none" />
        <Input label={t('auth.confirmPassword')} value={f.confirm} onChangeText={(v) => setF({ ...f, confirm: v })} secure autoCapitalize="none" />
        <Btn title={t('set.security.changePassword')} onPress={change} loading={busy} disabled={!f.current || !f.next} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          <Txt weight="700" style={{ flex: 1 }}>{t('set.security.sessions')}</Txt>
          {others.length > 0 ? <Btn small variant="secondary" title={t('set.security.endOthers')} onPress={endOthers} /> : null}
        </View>
        {sessErr ? <Txt muted>—</Txt> : !sessions ? <Loading style={{ paddingVertical: 12 }} /> : (
          <>
            {sessions.current_session ? (
              <View style={{ paddingVertical: 8 }}>
                <Txt weight="600">{sessions.current_session.device_name || sessions.current_session.device_type || '—'} <Txt size={12} color={c.success}>({t('set.security.thisDevice')})</Txt></Txt>
                <Txt size={12} muted>{sessions.current_session.ip_address || ''}</Txt>
              </View>
            ) : null}
            {others.map((s) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border }}>
                <View style={{ flex: 1 }}>
                  <Txt weight="600">{s.device_name || s.device_type || '—'}</Txt>
                  <Txt size={12} muted>{s.ip_address || ''} · {timeAgo(s.last_active)}</Txt>
                </View>
                <Btn small variant="ghost" title={t('set.security.end')} onPress={() => endSession(s.id)} />
              </View>
            ))}
          </>
        )}
      </Card>

      <Btn variant="danger" icon="log-out-outline" title={t('set.security.logoutAll')} onPress={logoutAll} />
    </Screen>
  );
}
