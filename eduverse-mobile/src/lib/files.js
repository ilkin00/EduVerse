import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { apiBase } from './config';
import { tokens, refreshAccessToken } from './api';

function safeName(name) {
  return String(name || 'file').replace(/[^\w.\-() ]+/g, '_');
}

/** Kimlik doğrulamalı bir API yolunu (örn. /files/download/5) önbelleğe indirir; yerel uri döner. */
export async function downloadApi(path, filename) {
  const dest = `${FileSystem.cacheDirectory}${Date.now()}-${safeName(filename)}`;
  const go = () =>
    FileSystem.downloadAsync(`${apiBase()}${path}`, dest, {
      headers: tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {},
    });
  let res = await go();
  if (res.status === 401) {
    await refreshAccessToken();
    res = await go();
  }
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.uri;
}

export async function shareFile(uri, mimeType) {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, mimeType ? { mimeType } : undefined);
    return true;
  }
  return false;
}

/** Herkese açık (statik) bir URL'yi önbelleğe indirir; yerel uri döner. */
export async function downloadUrl(url, filename) {
  const dest = `${FileSystem.cacheDirectory}${Date.now()}-${safeName(filename)}`;
  const res = await FileSystem.downloadAsync(url, dest);
  if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
  return res.uri;
}
