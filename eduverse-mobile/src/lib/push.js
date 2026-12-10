import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { api } from './api';

const KEY = '@ev_push_token';

// Uygulama açıkken de bildirim banner'ı göster
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Expo push token'ı alır ve backend'e kaydeder. Hiçbir hata uygulamayı bozmaz:
 * emülatör, izin reddi veya FCM kurulu olmayan build'lerde sessizce atlanır.
 * Dönüş: kaydedilen token ya da null.
 */
export async function registerForPush() {
  try {
    if (Platform.OS !== 'android' || !Device.isDevice) return null;

    await Notifications.setNotificationChannelAsync('default', {
      name: 'EduVerse',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#6366F1',
    });

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') return null;

    const projectId =
      (Constants.expoConfig && Constants.expoConfig.extra && Constants.expoConfig.extra.eas && Constants.expoConfig.extra.eas.projectId) ||
      (Constants.easConfig && Constants.easConfig.projectId);
    const res = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    const token = res && res.data;
    if (!token) return null;

    await api.post('/notifications/push-token', {
      token,
      platform: 'android',
      device_name: Device.modelName || 'Android',
    });
    await AsyncStorage.setItem(KEY, token);
    return token;
  } catch (e) {
    return null;
  }
}

/** Çıkış yaparken bu cihazın token'ını sunucudan sil. */
export async function unregisterPush() {
  try {
    const token = await AsyncStorage.getItem(KEY);
    if (token) {
      await api.del('/notifications/push-token', { token });
      await AsyncStorage.removeItem(KEY);
    }
  } catch (e) {
    /* ignore */
  }
}
