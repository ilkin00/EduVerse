import { Alert, Platform, ToastAndroid } from 'react-native';

export function toast(msg) {
  if (!msg) return;
  if (Platform.OS === 'android') ToastAndroid.show(String(msg), ToastAndroid.SHORT);
  else Alert.alert('', String(msg));
}

/** Evet/Hayır onayı; onaylanırsa true döner. */
export function confirm(title, message, okText, cancelText, destructive = true) {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message || undefined,
      [
        { text: cancelText || 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: okText || 'OK', style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
