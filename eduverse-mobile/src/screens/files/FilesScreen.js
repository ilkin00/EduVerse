import React, { useCallback, useState } from 'react';
import { Image, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { Btn, Card, Empty, IconBtn, List, Loading, ProgressBar, Screen, Segmented, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api, filePart } from '../../lib/api';
import { resolveUrl } from '../../lib/config';
import { downloadApi, shareFile } from '../../lib/files';
import { confirm, toast } from '../../lib/toast';
import { errText, formatBytes, formatDate } from '../../lib/utils';

const ICON = { image: 'image-outline', document: 'document-text-outline', audio: 'musical-notes-outline', video: 'film-outline', other: 'document-outline' };

export default function FilesScreen() {
  const { t, c } = usePrefs();
  const [files, setFiles] = useState([]);
  const [usage, setUsage] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [f, u] = await Promise.all([
        api.get('/files/', { limit: 100, file_type: filter === 'all' ? undefined : filter }),
        api.get('/storage/usage'),
      ]);
      setFiles(f || []);
      setUsage(u);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, t]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  async function upload() {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (r.canceled || !r.assets) return;
    setUploading(true);
    let ok = 0;
    for (const a of r.assets) {
      try {
        const form = new FormData();
        form.append('file', filePart(a.uri, a.name, a.mimeType || 'application/octet-stream'));
        await api.upload('/files/upload', form);
        ok += 1;
      } catch (e) {
        toast(`${a.name}: ${errText(e, t)}`);
      }
    }
    setUploading(false);
    if (ok) { toast(t('files.uploaded', { n: ok })); load(); }
  }

  async function download(f) {
    setBusyId(f.id);
    try {
      const uri = await downloadApi(`/files/download/${f.id}`, f.original_filename || `file-${f.id}`);
      if (!(await shareFile(uri, f.mime_type))) toast(uri);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(f) {
    if (!(await confirm(t('files.confirmDelete'), f.original_filename, t('common.delete'), t('common.cancel')))) return;
    try { await api.del(`/files/${f.id}`); toast(t('common.deleted')); load(); } catch (e) { toast(errText(e, t)); }
  }

  const types = ['all', 'image', 'document', 'audio', 'video', 'other'];

  return (
    <Screen edges={['left', 'right']}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <Btn title={t('files.upload')} icon="cloud-upload-outline" onPress={upload} loading={uploading} style={{ marginBottom: 12 }} />
        {usage ? (
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Txt size={13}>{t('files.storage')}</Txt>
              <Txt size={13} muted>{formatBytes(usage.used)} / {formatBytes(usage.limit)}</Txt>
            </View>
            <ProgressBar value={usage.percentage} color={usage.percentage > 90 ? c.danger : c.primary} />
          </Card>
        ) : null}
        <Segmented value={filter} onChange={setFilter} items={types.map((x) => ({ id: x, label: x === 'all' ? t('common.all') : t(`files.type.${x}`) }))} />
      </View>
      {loading ? <Loading /> : (
        <List
          data={files}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          empty={<Empty icon="cloud-upload-outline" title={t('files.empty')} hint={t('files.hint')} />}
          renderItem={({ item: f }) => (
            <Card style={{ flexDirection: 'row', alignItems: 'center', padding: 10 }}>
              <View style={{ width: 54, height: 54, borderRadius: 10, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginRight: 12 }}>
                {f.file_type === 'image' ? (
                  <Image source={{ uri: resolveUrl(f.file_path) }} style={{ width: 54, height: 54 }} />
                ) : (
                  <Ionicons name={ICON[f.file_type] || ICON.other} size={26} color={c.muted} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="600" numberOfLines={1}>{f.original_filename}</Txt>
                <Txt size={12} muted>{formatBytes(f.file_size)} · {formatDate(f.created_at, false)}</Txt>
              </View>
              <IconBtn name={busyId === f.id ? 'hourglass-outline' : 'download-outline'} onPress={() => download(f)} disabled={busyId === f.id} />
              <IconBtn name="trash-outline" color={c.danger} onPress={() => remove(f)} />
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
