import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Btn, IconBtn, Input, Loading, Toggle, Txt } from '../../components/ui';
import RichEditor from '../../components/RichEditor';
import DrawingCanvas from '../../components/DrawingCanvas';
import { AudioPlayer, AudioRecorder } from '../../components/Audio';
import { usePrefs } from '../../context/PrefsContext';
import { api, filePart } from '../../lib/api';
import { downloadApi } from '../../lib/files';
import { confirm, toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

export default function NoteEditorScreen({ route, navigation }) {
  const { t, c } = usePrefs();
  const { id, type: newType } = route.params || {};
  const isNew = !id;
  const [type, setType] = useState(newType || 'text');
  const [note, setNote] = useState(null);
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [html, setHtml] = useState('');
  const [recording, setRecording] = useState(null);
  const [audioUri, setAudioUri] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const canvas = useRef(null);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (isNew) return;
    (async () => {
      try {
        const n = await api.get(`/notes/${id}`);
        setNote(n); setType(n.note_type); setTitle(n.title); setIsPublic(n.is_public); setHtml(n.content || '');
        if (n.note_type === 'audio' && n.content) {
          try {
            const meta = JSON.parse(n.content);
            const dest = await downloadApi(`/files/download/${meta.fileId}`, `note-audio-${meta.fileId}.m4a`);
            setAudioUri(dest);
          } catch (e) { /* dosya silinmiş olabilir */ }
        }
      } catch (e) {
        toast(errText(e, t));
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    })();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(async () => {
    if (!title.trim()) return toast(t('notes.titleRequired'));
    setSaving(true);
    try {
      let saved;
      if (type === 'audio') {
        if (isNew) {
          if (!recording) { toast(t('audio.recordFirst')); return; }
          const up = new FormData();
          up.append('file', filePart(recording.uri, `voice-${Date.now()}.m4a`, 'audio/m4a'));
          const file = await api.upload('/files/upload', up);
          const form = new FormData();
          form.append('title', title.trim());
          form.append('file_id', String(file.id));
          form.append('duration', String(recording.duration));
          form.append('is_public', String(isPublic));
          saved = await api.upload('/notes/audio', form);
        } else {
          saved = await api.put(`/notes/${note.id}`, { title: title.trim(), is_public: isPublic });
        }
      } else {
        let content = html;
        if (type === 'drawing') {
          content = canvas.current ? await canvas.current.getDataUri() : null;
          if (!content) { toast(t('common.error')); return; }
        }
        const body = { title: title.trim(), content, is_public: isPublic };
        saved = isNew
          ? await api.post('/notes/', { ...body, note_type: type })
          : await api.put(`/notes/${note.id}`, body);
      }
      setDirty(false);
      dirtyRef.current = false;
      toast(t('common.saved'));
      if (isNew) navigation.replace('NoteEditor', { id: saved.id });
      else setNote(saved);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setSaving(false);
    }
  }, [title, type, isNew, recording, isPublic, html, note, navigation, t]);

  async function tryLeave() {
    if (!dirtyRef.current) { navigation.goBack(); return; }
    if (await confirm(t('notes.discard'), '', t('common.back'), t('common.cancel'))) {
      dirtyRef.current = false;
      navigation.goBack();
    }
  }

  // Donanım geri tuşu ve başlık kaydet butonu
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dirtyRef.current) { tryLeave(); return true; }
      return false;
    });
    return () => sub.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    navigation.setOptions({
      title: title || t(`notes.type.${type}`),
      headerLeft: () => <IconBtn name="arrow-back" onPress={tryLeave} />,
      headerRight: () => <IconBtn name={saving ? 'hourglass-outline' : 'checkmark'} size={26} color={c.primary} onPress={save} disabled={saving} />,
    });
  }, [navigation, title, type, saving, save, c.primary]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />;

  const change = () => setDirty(true);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <Input placeholder={t('notes.title')} value={title} onChangeText={(v) => { setTitle(v); change(); }} style={{ marginBottom: 4 }} inputStyle={{ fontWeight: '700' }} />
        <Toggle label={t('notes.public')} hint={t('notes.publicHint')} value={isPublic} onValueChange={(v) => { setIsPublic(v); change(); }} />
      </View>

      {type === 'text' ? (
        <View style={{ flex: 1 }}>
          <RichEditor initialHtml={note ? note.content : ''} onChange={(h) => { setHtml(h); change(); }} placeholder={t('notes.contentPlaceholder')} />
        </View>
      ) : null}

      {type === 'drawing' ? (
        <ScrollView scrollEnabled={!drawing} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <DrawingCanvas ref={canvas} initial={note ? note.content : null} onChange={change} onDrawStart={() => setDrawing(true)} onDrawEnd={() => setDrawing(false)} />
        </ScrollView>
      ) : null}

      {type === 'audio' ? (
        <View style={{ padding: 16 }}>
          {isNew ? (
            <AudioRecorder onDone={(r) => { setRecording(r); if (r) change(); }} />
          ) : audioUri ? (
            <AudioPlayer uri={audioUri} />
          ) : (
            <Txt muted>{t('audio.missing')}</Txt>
          )}
        </View>
      ) : null}

      {type !== 'text' ? (
        <View style={{ padding: 16 }}>
          <Btn title={t('common.save')} onPress={save} loading={saving} icon="save-outline" />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
