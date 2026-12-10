import React, { useState } from 'react';
import { View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Avatar, Btn, Input, Screen } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { api, filePart } from '../../lib/api';
import { toast } from '../../lib/toast';
import { errText } from '../../lib/utils';

export default function EditProfileScreen({ navigation }) {
  const { t } = usePrefs();
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.full_name || '');
  const [bio, setBio] = useState(user.bio || '');
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      setUser(await api.put('/auth/me', { full_name: name.trim(), bio }));
      toast(t('common.saved'));
      navigation.goBack();
    } catch (e) { toast(errText(e, t)); } finally { setBusy(false); }
  }

  // Avatar 256x256 JPEG'e küçültülür (backend base64 olarak saklıyor, limit 1MB)
  async function pickAvatar() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast(t('perm.photos'));
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled || !r.assets || !r.assets[0]) return;
    setPhotoBusy(true);
    try {
      const small = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 256, height: 256 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
      const form = new FormData();
      form.append('file', filePart(small.uri, 'avatar.jpg', 'image/jpeg'));
      setUser(await api.upload('/auth/upload-avatar', form));
      toast(t('common.saved'));
    } catch (e) { toast(errText(e, t)); } finally { setPhotoBusy(false); }
  }

  async function removeAvatar() {
    setPhotoBusy(true);
    try { setUser(await api.put('/auth/me', { avatar: '' })); toast(t('common.saved')); }
    catch (e) { toast(errText(e, t)); } finally { setPhotoBusy(false); }
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']}>
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <Avatar name={user.full_name || user.username} uri={user.avatar} size={96} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Btn small variant="secondary" icon="image-outline" title={t('set.changePhoto')} onPress={pickAvatar} loading={photoBusy} />
          {user.avatar ? <Btn small variant="ghost" title={t('set.removePhoto')} onPress={removeAvatar} disabled={photoBusy} /> : null}
        </View>
      </View>
      <Input label={t('auth.fullName')} value={name} onChangeText={setName} />
      <Input label={t('set.bio')} value={bio} onChangeText={setBio} multiline maxLength={500} />
      <Btn title={t('common.save')} onPress={save} loading={busy} />
    </Screen>
  );
}
