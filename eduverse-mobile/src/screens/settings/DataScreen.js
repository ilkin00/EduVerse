import React, { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Btn, Card, Input, ProgressBar, Screen, Sheet, Txt } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { confirm, toast } from '../../lib/toast';
import { errText, formatBytes } from '../../lib/utils';

export default function DataScreen() {
  const { t, c } = usePrefs();
  const { forceLogout } = useAuth();
  const [usage, setUsage] = useState(null);
  const [busy, setBusy] = useState('');
  const [delOpen, setDelOpen] = useState(false);
  const [pw, setPw] = useState('');

  const load = () => api.get('/storage/usage').then(setUsage).catch(() => {});
  useEffect(() => { load(); }, []);

  async function clearCache() {
    setBusy('cache');
    try {
      const r = await api.post('/storage/clear-cache');
      toast(`${r.message || t('common.saved')}${r.cleaned_files !== undefined ? ` (${r.cleaned_files})` : ''}`);
      load();
    } catch (e) { toast(errText(e, t)); } finally { setBusy(''); }
  }

  async function exportData() {
    setBusy('export');
    try {
      const data = await api.get('/storage/export');
      const dest = `${FileSystem.cacheDirectory}eduverse-export.json`;
      await FileSystem.writeAsStringAsync(dest, JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dest, { mimeType: 'application/json', dialogTitle: 'eduverse-export.json' });
      else toast(dest);
    } catch (e) { toast(errText(e, t)); } finally { setBusy(''); }
  }

  async function deleteNotes() {
    if (!(await confirm(t('set.data.confirmNotes'), '', t('common.delete'), t('common.cancel')))) return;
    setBusy('notes');
    try { const r = await api.del('/storage/all-notes'); toast(r.message || t('common.deleted')); load(); }
    catch (e) { toast(errText(e, t)); } finally { setBusy(''); }
  }

  async function deleteAccount() {
    if (!pw) return;
    setBusy('account');
    try {
      await api.del('/auth/me', { password: pw });
      setDelOpen(false);
      await forceLogout();
    } catch (e) { toast(errText(e, t)); } finally { setBusy(''); }
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      {usage ? (
        <Card>
          <ProgressBar value={usage.percentage} color={usage.percentage > 90 ? c.danger : c.primary} />
          <Txt size={13} muted style={{ marginTop: 8 }}>
            {formatBytes(usage.used)} / {formatBytes(usage.limit)} · {usage.files_count} {t('nav.files').toLowerCase()} · {usage.notes_count} {t('nav.notes').toLowerCase()}
          </Txt>
        </Card>
      ) : null}
      <Btn variant="secondary" icon="download-outline" title={t('set.data.export')} onPress={exportData} loading={busy === 'export'} style={{ marginBottom: 10 }} />
      <Btn variant="secondary" icon="refresh-outline" title={t('set.data.clearCache')} onPress={clearCache} loading={busy === 'cache'} style={{ marginBottom: 24 }} />

      <Card style={{ borderColor: c.danger }}>
        <Txt weight="700" color={c.danger} style={{ marginBottom: 10 }}>{t('set.data.danger')}</Txt>
        <Btn variant="secondary" icon="trash-outline" title={t('set.data.deleteNotes')} onPress={deleteNotes} loading={busy === 'notes'} style={{ marginBottom: 10 }} />
        <Btn variant="danger" icon="warning-outline" title={t('set.data.deleteAccount')} onPress={() => { setPw(''); setDelOpen(true); }} />
      </Card>

      <Sheet visible={delOpen} onClose={() => setDelOpen(false)} title={t('set.data.deleteAccount')}>
        <Txt size={13} muted style={{ marginBottom: 12 }}>{t('set.data.deleteWarn')}</Txt>
        <Input label={t('set.data.deleteConfirm')} value={pw} onChangeText={setPw} secure autoCapitalize="none" />
        <Btn variant="danger" title={t('set.data.deleteAccount')} onPress={deleteAccount} loading={busy === 'account'} disabled={!pw} />
      </Sheet>
    </Screen>
  );
}
