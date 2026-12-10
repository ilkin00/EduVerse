import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiBase } from './config';

const ACCESS_KEY = '@ev_access';
const REFRESH_KEY = '@ev_refresh';

// Bellekte tutulan token'lar (her istekte AsyncStorage okumamak için)
let accessToken = null;
let refreshToken = null;
let onLogout = null;

export const tokens = {
  get access() { return accessToken; },
  get refresh() { return refreshToken; },
  async load() {
    try {
      accessToken = await AsyncStorage.getItem(ACCESS_KEY);
      refreshToken = await AsyncStorage.getItem(REFRESH_KEY);
    } catch (e) { /* ignore */ }
  },
  async set(access, refresh) {
    accessToken = access || null;
    if (refresh) refreshToken = refresh;
    try {
      if (access) await AsyncStorage.setItem(ACCESS_KEY, access);
      if (refresh) await AsyncStorage.setItem(REFRESH_KEY, refresh);
    } catch (e) { /* ignore */ }
  },
  async clear() {
    accessToken = null;
    refreshToken = null;
    try { await AsyncStorage.multiRemove([ACCESS_KEY, REFRESH_KEY]); } catch (e) { /* ignore */ }
  },
};

export function setLogoutHandler(fn) { onLogout = fn; }

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function extractDetail(data, fallback) {
  if (!data) return fallback;
  const d = data.detail !== undefined ? data.detail : data.message;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x) => (x && x.msg) || JSON.stringify(x)).join('; ');
  return fallback;
}

// React Native'in URLSearchParams.toString() desteği güvenilir olmadığı için elle kodlanır
export function qs(params) {
  if (!params) return '';
  const parts = [];
  Object.keys(params).forEach((k) => {
    const v = params[k];
    if (v === undefined || v === null || v === '') return;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  });
  return parts.length ? `?${parts.join('&')}` : '';
}

function formEncode(obj) {
  return Object.keys(obj).map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(obj[k])}`).join('&');
}

let refreshing = null;
async function doRefresh() {
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${apiBase()}/auth/refresh${qs({ refresh_token: refreshToken })}`, { method: 'POST' });
    if (!res.ok) return false;
    const data = await res.json();
    await tokens.set(data.access_token);
    return true;
  } catch (e) {
    return false;
  }
}
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function request(method, path, opts = {}, retried = false) {
  const url = (/^https?:/i.test(path) ? path : `${apiBase()}${path}`) + qs(opts.params);
  const headers = { Accept: 'application/json' };
  let body;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = opts.form; // Content-Type'ı (boundary ile) RN kendisi ekler
  } else if (opts.urlencoded) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = formEncode(opts.urlencoded);
  }
  if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl && ctrl.abort(), opts.timeout || (opts.form ? 120000 : 30000));
  let res;
  try {
    res = await fetch(url, { method, headers, body, signal: ctrl ? ctrl.signal : undefined });
  } catch (e) {
    throw new ApiError(0, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 && opts.auth !== false && !retried && refreshToken) {
    if (await refreshAccessToken()) return request(method, path, opts, true);
    await tokens.clear();
    if (onLogout) onLogout();
  }

  if (!res.ok) {
    let data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    throw new ApiError(res.status, extractDetail(data, `HTTP ${res.status}`));
  }
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return text; }
}

export const api = {
  get: (path, params) => request('GET', path, { params }),
  post: (path, json, params) => request('POST', path, { json, params }),
  put: (path, json, params) => request('PUT', path, { json, params }),
  del: (path, json, params) => request('DELETE', path, { json, params }),
  upload: (path, form) => request('POST', path, { form }),
  login: (username, password) =>
    request('POST', '/auth/login', { urlencoded: { username, password }, auth: false }),
  /** Sunucuya ulaşılabiliyor mu? (kimlik doğrulama gerekmez) */
  ping: async (serverUrl) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 8000);
    try {
      const res = await fetch(`${serverUrl}/api/v1/openapi.json`, { signal: ctrl ? ctrl.signal : undefined });
      return res.ok;
    } catch (e) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  },
};

/** React Native FormData için dosya alanı */
export function filePart(uri, name, type) {
  return { uri, name, type };
}
