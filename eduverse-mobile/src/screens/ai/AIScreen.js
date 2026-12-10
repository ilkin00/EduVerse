import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator } from 'react-native';
import { Btn, Header, IconBtn, Input, MenuItem, Screen, Segmented, Sheet, Txt } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { errText, escapeHtml } from '../../lib/utils';

const TOOLS = [
  { id: 'chat', icon: 'chatbubble-ellipses-outline' },
  { id: 'explain', icon: 'school-outline' },
  { id: 'math', icon: 'calculator-outline' },
  { id: 'summarize', icon: 'document-text-outline' },
  { id: 'quiz', icon: 'help-circle-outline' },
  { id: 'translate', icon: 'language-outline' },
  { id: 'flashcards', icon: 'layers-outline' },
];
// Backend'in beklediği değerler (Türkçe); görünen etiketler çeviriden gelir
const LEVELS = ['ilkokul', 'ortaokul', 'lise', 'üniversite'];
const DIFFS = ['kolay', 'orta', 'zor'];
const TARGETS = ['İngilizce', 'Türkçe', 'Rusça', 'Almanca', 'Fransızca', 'İspanyolca', 'Arapça'];

export default function AIScreen() {
  const { t, c } = usePrefs();
  const [tool, setTool] = useState('chat');
  const [models, setModels] = useState([]);
  const [model, setModel] = useState('');
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    api.get('/ai/models').then((m) => setModels(Array.isArray(m) ? m : [])).catch(() => {});
  }, []);

  const modelName = model ? (models.find((m) => m.id === model) || {}).name || model : t('ai.defaultModel');

  return (
    <Screen>
      <Header
        title={t('nav.ai')}
        subtitle={t('ai.subtitle')}
        right={models.length > 0 ? <IconBtn name="hardware-chip-outline" onPress={() => setMenu(true)} color={model ? c.primary : c.text} /> : null}
      />
      <View style={{ paddingHorizontal: 16 }}>
        <Segmented value={tool} onChange={setTool} items={TOOLS.map((x) => ({ id: x.id, icon: x.icon, label: t(`ai.tool.${x.id}`) }))} />
      </View>
      <View style={{ flex: 1 }}>
        {tool === 'chat' ? <Chat model={model} modelName={modelName} /> : <ToolForm key={tool} tool={tool} model={model} />}
      </View>
      <Sheet visible={menu} onClose={() => setMenu(false)} title={t('ai.model')}>
        <ScrollView>
          <MenuItem icon="flash-outline" label={t('ai.defaultModel')} right={!model ? <Ionicons name="checkmark" size={20} color={c.primary} /> : <View />} onPress={() => { setModel(''); setMenu(false); }} />
          {models.map((m) => (
            <MenuItem key={m.id} icon="hardware-chip-outline" label={m.name || m.id} right={model === m.id ? <Ionicons name="checkmark" size={20} color={c.primary} /> : <View />} onPress={() => { setModel(m.id); setMenu(false); }} />
          ))}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

function Chat({ model }) {
  const { t, c } = usePrefs();
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);

  useEffect(() => {
    if (list.current && msgs.length) setTimeout(() => list.current && list.current.scrollToEnd({ animated: true }), 50);
  }, [msgs, busy]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    const history = msgs.slice(-6);
    setMsgs((m) => [...m, { role: 'user', text }]);
    setBusy(true);
    // Backend tek mesaj alıyor; sürekliliği için son birkaç tur mesaja eklenir.
    const message = history.length
      ? `${history.map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`).join('\n')}\nUser: ${text}`
      : text;
    try {
      const res = await api.post('/ai/chat', { message, model: model || undefined });
      setMsgs((m) => [...m, { role: 'assistant', text: String((res && res.response) || '') }]);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        ref={list}
        data={msgs}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        ListEmptyComponent={<Txt muted style={{ textAlign: 'center', marginTop: 60 }}>{t('ai.chatHint')}</Txt>}
        ListFooterComponent={busy ? <View style={{ alignSelf: 'flex-start', backgroundColor: c.card, borderRadius: 16, padding: 12 }}><ActivityIndicator color={c.primary} /></View> : null}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.9}
            onLongPress={async () => { await Clipboard.setStringAsync(item.text); toast(t('common.copied')); }}
            style={{
              alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', marginBottom: 10, padding: 12, borderRadius: 16,
              backgroundColor: item.role === 'user' ? c.primary : c.card,
            }}
          >
            <Txt color={item.role === 'user' ? '#fff' : c.text} selectable>{item.text}</Txt>
          </TouchableOpacity>
        )}
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', padding: 10, borderTopWidth: 1, borderTopColor: c.border, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Input value={input} onChangeText={setInput} placeholder={t('ai.placeholder')} multiline style={{ marginBottom: 0 }} inputStyle={{ minHeight: 44, maxHeight: 120 }} />
        </View>
        {msgs.length > 0 ? <IconBtn name="trash-outline" onPress={() => setMsgs([])} /> : null}
        <TouchableOpacity
          onPress={send}
          disabled={busy || !input.trim()}
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', opacity: busy || !input.trim() ? 0.5 : 1 }}
        >
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function ToolForm({ tool, model }) {
  const { t, c } = usePrefs();
  const [text, setText] = useState('');
  const [level, setLevel] = useState('üniversite');
  const [diff, setDiff] = useState('orta');
  const [count, setCount] = useState(5);
  const [target, setTarget] = useState('İngilizce');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setOut('');
    try {
      let res;
      const m = model || undefined;
      switch (tool) {
        case 'explain': res = (await api.post('/ai/explain', { topic: text, level, model: m })).explanation; break;
        case 'math': res = (await api.post('/ai/solve-math', { problem: text, model: m })).solution; break;
        case 'summarize': res = (await api.post('/ai/summarize', { text, model: m })).summary; break;
        case 'quiz': res = (await api.post('/ai/generate-quiz', { topic: text, num_questions: count, difficulty: diff, model: m })).quiz; break;
        case 'translate': res = (await api.post('/ai/translate', { text, target_lang: target, model: m })).translation; break;
        case 'flashcards': res = (await api.post('/ai/flashcards', { topic: text, num_cards: count, model: m })).flashcards; break;
        default: break;
      }
      setOut(String(res === undefined || res === null ? '' : res));
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setBusy(false);
    }
  }

  async function saveAsNote() {
    try {
      const title = `${t(`ai.tool.${tool}`)}: ${text.slice(0, 40)}`;
      const content = `<p>${escapeHtml(out).split('\n').join('<br>')}</p>`;
      await api.post('/notes/', { title, content, note_type: 'text', is_public: false });
      toast(t('common.saved'));
    } catch (e) { toast(errText(e, t)); }
  }

  const long = tool === 'summarize' || tool === 'translate';

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Input label={t(`ai.input.${tool}`)} value={text} onChangeText={setText} multiline inputStyle={{ minHeight: long ? 180 : 100 }} />

      {tool === 'explain' ? (
        <>
          <Txt size={12} muted weight="600" style={{ marginBottom: 6 }}>{t('ai.level')}</Txt>
          <Segmented value={level} onChange={setLevel} items={LEVELS.map((l) => ({ id: l, label: t(`ai.levels.${l}`) }))} />
        </>
      ) : null}
      {tool === 'quiz' ? (
        <>
          <Txt size={12} muted weight="600" style={{ marginBottom: 6 }}>{t('ai.difficulty')}</Txt>
          <Segmented value={diff} onChange={setDiff} items={DIFFS.map((l) => ({ id: l, label: t(`ai.diff.${l}`) }))} />
        </>
      ) : null}
      {tool === 'translate' ? (
        <>
          <Txt size={12} muted weight="600" style={{ marginBottom: 6 }}>{t('ai.targetLang')}</Txt>
          <Segmented value={target} onChange={setTarget} items={TARGETS.map((l) => ({ id: l, label: l }))} />
        </>
      ) : null}
      {tool === 'quiz' || tool === 'flashcards' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
          <Txt size={12} muted weight="600" style={{ flex: 1 }}>{t('ai.count')}</Txt>
          <IconBtn name="remove-circle-outline" onPress={() => setCount((n) => Math.max(1, n - 1))} />
          <Txt size={18} weight="700" style={{ minWidth: 32, textAlign: 'center' }}>{count}</Txt>
          <IconBtn name="add-circle-outline" onPress={() => setCount((n) => Math.min(20, n + 1))} />
        </View>
      ) : null}

      <Btn title={t('ai.run')} icon="send" onPress={run} loading={busy} disabled={!text.trim()} />

      <View style={{ marginTop: 20, backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 14, minHeight: 120 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Txt weight="700" style={{ flex: 1 }}>{t('ai.result')}</Txt>
          {out ? (
            <>
              <IconBtn name="copy-outline" size={20} onPress={async () => { await Clipboard.setStringAsync(out); toast(t('common.copied')); }} />
              <IconBtn name="save-outline" size={20} onPress={saveAsNote} />
            </>
          ) : null}
        </View>
        {busy ? <ActivityIndicator color={c.primary} style={{ marginVertical: 24 }} /> : out ? <Txt selectable style={{ lineHeight: 22 }}>{out}</Txt> : <Txt size={13} muted>{t('ai.resultHint')}</Txt>}
      </View>
    </ScrollView>
  );
}
