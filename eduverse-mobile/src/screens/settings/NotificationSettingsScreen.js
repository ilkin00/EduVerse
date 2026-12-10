import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Input, Loading, Screen, Toggle, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { registerForPush } from '../../lib/push';
import { toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function NotificationSettingsScreen() {
  const { t } = usePrefs();
  const [s, setS] = useState(null);
  const [dnd, setDnd] = useState({ start: '', end: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/settings/notifications').then((r) => {
      setS(r);
      setDnd({ start: (r.do_not_disturb && r.do_not_disturb.start) || '', end: (r.do_not_disturb && r.do_not_disturb.end) || '' });
    }).catch((e) => toast(errText(e, t)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return <Screen edges={['left', 'right']}><Loading /></Screen>;
  const set = (k) => (v) => setS({ ...s, [k]: v });

  async function save() {
    const has = dnd.start || dnd.end;
    if (has && !(HHMM.test(dnd.start) && HHMM.test(dnd.end))) return toast(t('set.notif.dndFormat'));
    setBusy(true);
    try {
      const r = await api.put('/settings/notifications', { ...s, do_not_disturb: { start: has ? dnd.start : null, end: has ? dnd.end : null } });
      setS(r);
      if (r.enabled) registerForPush();
      toast(t('common.saved'));
    } catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Card>
        <Toggle label={t('set.notif.enabled')} value={s.enabled} onValueChange={set('enabled')} />
        <Toggle label={t('set.notif.message')} value={s.new_message} onValueChange={set('new_message')} />
        <Toggle label={t('set.notif.friend')} value={s.friend_request} onValueChange={set('friend_request')} />
        <Toggle label={t('set.notif.room')} value={s.room_invite} onValueChange={set('room_invite')} />
        <Toggle label={t('set.notif.ai')} value={s.ai_complete} onValueChange={set('ai_complete')} />
        <Toggle label={t('set.notif.sound')} value={s.sound} onValueChange={set('sound')} />
        <Toggle label={t('set.notif.vibration')} value={s.vibration} onValueChange={set('vibration')} />
      </Card>
      <Card>
        <Txt weight="700" style={{ marginBottom: 4 }}>{t('set.notif.dnd')}</Txt>
        <Txt size={12} muted style={{ marginBottom: 10 }}>{t('set.notif.dndHint')}</Txt>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Input label={t('set.notif.dndStart')} value={dnd.start} onChangeText={(v) => setDnd({ ...dnd, start: v })} placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5} style={{ flex: 1 }} />
          <Input label={t('set.notif.dndEnd')} value={dnd.end} onChangeText={(v) => setDnd({ ...dnd, end: v })} placeholder="07:00" keyboardType="numbers-and-punctuation" maxLength={5} style={{ flex: 1 }} />
        </View>
      </Card>
      <Btn title={t('common.save')} onPress={save} loading={busy} />
    </Screen>
  );
}
