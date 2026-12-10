import React, { useEffect, useState } from 'react';
import { Btn, Card, Loading, Screen, Segmented, Toggle, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

export default function PrivacyScreen() {
  const { t } = usePrefs();
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/settings/privacy').then(setS).catch((e) => toast(errText(e, t))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return <Screen edges={['left', 'right']}><Loading /></Screen>;

  async function save() {
    setBusy(true);
    try { setS(await api.put('/settings/privacy', s)); toast(t('common.saved')); }
    catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <Card>
        <Txt weight="700" style={{ marginBottom: 10 }}>{t('set.privacy.visibility')}</Txt>
        <Segmented
          value={s.profile_visibility}
          onChange={(v) => setS({ ...s, profile_visibility: v })}
          items={['public', 'friends', 'private'].map((x) => ({ id: x, label: t(`set.privacy.${x}`) }))}
        />
        <Toggle label={t('set.privacy.lastSeen')} value={s.show_last_seen} onValueChange={(v) => setS({ ...s, show_last_seen: v })} />
        <Toggle label={t('set.privacy.online')} value={s.show_online_status} onValueChange={(v) => setS({ ...s, show_online_status: v })} />
      </Card>
      <Btn title={t('common.save')} onPress={save} loading={busy} />
    </Screen>
  );
}
