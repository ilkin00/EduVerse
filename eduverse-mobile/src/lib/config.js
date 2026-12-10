import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const KEY_SERVER = '@ev_server';
const KEY_LIVEKIT = '@ev_livekit';
const FALLBACK = 'http://10.0.2.2:8000'; // Android emülatöründen bilgisayarın localhost'u

/** Expo dev sunucusunun çalıştığı bilgisayarın IP'sinden varsayılan backend adresi üretir. */
export function guessDefaultServer() {
  try {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      Constants.expoGoConfig?.debuggerHost ||
      Constants.manifest2?.extra?.expoGo?.debuggerHost ||
      '';
    const host = String(hostUri).split(':')[0];
    if (host && /^[\d.]+$/.test(host)) return `http://${host}:8000`;
  } catch (e) {
    /* ignore */
  }
  return FALLBACK;
}

export const DEFAULT_SERVER = guessDefaultServer();

let server = DEFAULT_SERVER;
let livekitOverride = '';

/** "192.168.1.5:8000", "http://x/api/v1/" gibi girişleri http://host:port biçimine çevirir. */
export function normalizeServer(input) {
  let s = String(input || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  s = s.replace(/\/+$/, '').replace(/\/api\/v1$/i, '').replace(/\/+$/, '');
  return s;
}

export async function loadServerConfig() {
  try {
    const [s, l] = await Promise.all([AsyncStorage.getItem(KEY_SERVER), AsyncStorage.getItem(KEY_LIVEKIT)]);
    if (s) server = normalizeServer(s) || DEFAULT_SERVER;
    livekitOverride = l || '';
  } catch (e) {
    /* ignore */
  }
}

export async function saveServerConfig(serverUrl, livekitUrl) {
  server = normalizeServer(serverUrl) || DEFAULT_SERVER;
  livekitOverride = String(livekitUrl || '').trim();
  try {
    await AsyncStorage.setItem(KEY_SERVER, server);
    await AsyncStorage.setItem(KEY_LIVEKIT, livekitOverride);
  } catch (e) {
    /* ignore */
  }
}

export const getServer = () => server;
export const getLivekitOverride = () => livekitOverride;
export const apiBase = () => `${server}/api/v1`;
export const wsBase = () => server.replace(/^http/i, 'ws');

/** Backend'den gelen göreli yolları (/uploads/...) tam URL'ye çevirir. */
export function resolveUrl(u) {
  if (!u) return '';
  if (/^(https?:|data:|file:|content:)/i.test(u)) return u;
  const norm = String(u).replace(/\\/g, '/');
  const i = norm.indexOf('uploads/');
  const path = i >= 0 ? norm.slice(i) : norm.replace(/^\/+/, '');
  return `${server}/${path}`;
}

/** Backend, file_path'i "uploads/images/1/x.png" gibi döndürür; mesajlarda göreli saklarız. */
export function relativeUploadPath(filePath) {
  if (!filePath) return '';
  const norm = String(filePath).replace(/\\/g, '/');
  const i = norm.indexOf('uploads/');
  return '/' + (i >= 0 ? norm.slice(i) : norm.replace(/^\/+/, ''));
}

/**
 * LiveKit adresi: elle girilen > backend'in döndürdüğü. Backend localhost/127.0.0.1 döndürürse
 * (telefondan erişilemez) host, backend sunucusunun host'u ile değiştirilir.
 */
export function resolveLivekitUrl(fromBackend) {
  let url = livekitOverride || fromBackend || '';
  if (!url) return '';
  if (!/^wss?:\/\//i.test(url)) {
    url = url.replace(/^https?:\/\//i, (m) => (m.toLowerCase() === 'https://' ? 'wss://' : 'ws://'));
    if (!/^wss?:\/\//i.test(url)) url = `ws://${url}`;
  }
  try {
    const m = url.match(/^(wss?:\/\/)([^/:]+)(:\d+)?(.*)$/i);
    if (m && /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(m[2])) {
      const serverHost = server.replace(/^https?:\/\//i, '').split(/[:/]/)[0];
      url = `${m[1]}${serverHost}${m[3] || ''}${m[4] || ''}`;
    }
  } catch (e) {
    /* ignore */
  }
  return url;
}
