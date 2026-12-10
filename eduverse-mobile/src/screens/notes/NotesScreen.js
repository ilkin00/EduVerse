import React, { useCallback, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Empty, Header, IconBtn, List, Loading, Screen, Segmented, Sheet, Txt, MenuItem } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { confirm, toast } from '../../lib/toast';
import { errText, formatDate, plainText } from '../../lib/utils';

const ICON = { text: 'document-text', drawing: 'brush', audio: 'mic', handwriting: 'create', image: 'image' };

export default function NotesScreen({ navigation }) {
  const { t, c } = usePrefs();
  const [notes, setNotes] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menu, setMenu] = useState(false);

  const load = useCallback(async () => {
    try {
      setNotes((await api.get('/notes/', { limit: 100 })) || []);
    } catch (e) {
      toast(errText(e, t));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function remove(n) {
    if (!(await confirm(t('notes.confirmDelete'), n.title, t('common.delete'), t('common.cancel')))) return;
    try {
      await api.del(`/notes/${n.id}`);
      setNotes((x) => x.filter((i) => i.id !== n.id));
      toast(t('common.deleted'));
    } catch (e) { toast(errText(e, t)); }
  }

  const items = [
    { id: 'all', label: t('common.all') },
    { id: 'text', label: t('notes.type.text') },
    { id: 'drawing', label: t('notes.type.drawing') },
    { id: 'audio', label: t('notes.type.audio') },
  ];
  const shown = filter === 'all' ? notes : notes.filter((n) => n.note_type === filter);

  return (
    <Screen>
      <Header title={t('nav.notes')} subtitle={t('notes.count', { n: notes.length })} right={<IconBtn name="add-circle" size={30} color={c.primary} onPress={() => setMenu(true)} />} />
      <View style={{ paddingHorizontal: 16 }}>
        <Segmented value={filter} onChange={setFilter} items={items} />
      </View>
      {loading ? <Loading /> : (
        <List
          data={shown}
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          empty={<Empty icon="document-text-outline" title={t('notes.empty')} hint={t('notes.emptyHint')} />}
          renderItem={({ item: n }) => (
            <Card onPress={() => navigation.navigate('NoteEditor', { id: n.id })} onLongPress={() => remove(n)}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name={ICON[n.note_type] || 'document'} size={20} color={c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="600" numberOfLines={1}>{n.title}</Txt>
                  <Txt size={13} muted numberOfLines={1}>
                    {n.note_type === 'text' ? plainText(n.content).slice(0, 80) || '—' : t(`notes.type.${n.note_type}`)}
                  </Txt>
                  <Txt size={11} muted style={{ marginTop: 2 }}>{formatDate(n.created_at)}{n.is_public ? ` · ${t('notes.public')}` : ''}</Txt>
                </View>
                <TouchableOpacity onPress={() => remove(n)} hitSlop={8} style={{ padding: 6 }}>
                  <Ionicons name="trash-outline" size={19} color={c.muted} />
                </TouchableOpacity>
              </View>
            </Card>
          )}
        />
      )}
      <Sheet visible={menu} onClose={() => setMenu(false)} title={t('notes.new')}>
        {[['text', 'document-text'], ['drawing', 'brush'], ['audio', 'mic']].map(([type, icon]) => (
          <MenuItem key={type} icon={icon} label={t(`notes.type.${type}`)} onPress={() => { setMenu(false); navigation.navigate('NoteEditor', { type }); }} />
        ))}
      </Sheet>
    </Screen>
  );
}
