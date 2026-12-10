// Tüm backend iletişimi burada. Access token 401 dönerse refresh token ile
// yenilenir ve istek bir kez tekrarlanır.

export const API_BASE: string = (import.meta as any).env?.VITE_API_URL || '/api/v1';

const ACCESS_KEY = 'ev_access';
const REFRESH_KEY = 'ev_refresh';

export const tokens = {
  get access(): string | null { try { return localStorage.getItem(ACCESS_KEY); } catch { return null; } },
  get refresh(): string | null { try { return localStorage.getItem(REFRESH_KEY); } catch { return null; } },
  set(access: string, refresh?: string | null) {
    try {
      localStorage.setItem(ACCESS_KEY, access);
      if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
    } catch { /* ignore */ }
  },
  clear() {
    try { localStorage.removeItem(ACCESS_KEY); localStorage.removeItem(REFRESH_KEY); } catch { /* ignore */ }
  },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function extractDetail(data: any, fallback: string): string {
  if (!data) return fallback;
  const d = data.detail ?? data.message;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x) => x?.msg || JSON.stringify(x)).join('; ');
  return fallback;
}

let refreshing: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const rt = tokens.refresh;
  if (!rt) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh?refresh_token=${encodeURIComponent(rt)}`, { method: 'POST' });
    if (!res.ok) return false;
    const data = await res.json();
    tokens.set(data.access_token);
    return true;
  } catch {
    return false;
  }
}

export function refreshAccessToken(): Promise<boolean> {
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

interface ReqOpts {
  params?: Record<string, any>;
  json?: any;
  form?: FormData;
  urlencoded?: Record<string, string>;
  auth?: boolean;
  as?: 'json' | 'blob' | 'text';
}

async function request<T = any>(method: string, path: string, opts: ReqOpts = {}, retried = false): Promise<T> {
  let url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  if (opts.params) {
    const qs = new URLSearchParams();
    Object.entries(opts.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
    });
    const s = qs.toString();
    if (s) url += (url.includes('?') ? '&' : '?') + s;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;
  if (opts.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.form) {
    body = opts.form; // tarayıcı boundary'yi kendisi ekler
  } else if (opts.urlencoded) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(opts.urlencoded).toString();
  }
  if (opts.auth !== false && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body });
  } catch {
    throw new ApiError(0, 'Sunucuya ulaşılamadı / Cannot reach server');
  }

  if (res.status === 401 && opts.auth !== false && !retried && tokens.refresh) {
    if (await refreshAccessToken()) return request<T>(method, path, opts, true);
    tokens.clear();
    window.dispatchEvent(new Event('ev:logout'));
  }

  if (!res.ok) {
    let data: any = null;
    try { data = await res.json(); } catch { /* ignore */ }
    throw new ApiError(res.status, extractDetail(data, `HTTP ${res.status}`));
  }

  if (res.status === 204) return null as T;
  if (opts.as === 'blob') return (await res.blob()) as T;
  if (opts.as === 'text') return (await res.text()) as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export const api = {
  get: <T = any>(path: string, params?: Record<string, any>) => request<T>('GET', path, { params }),
  post: <T = any>(path: string, json?: any, params?: Record<string, any>) =>
    request<T>('POST', path, { json: json === undefined ? undefined : json, params }),
  put: <T = any>(path: string, json?: any, params?: Record<string, any>) =>
    request<T>('PUT', path, { json: json === undefined ? undefined : json, params }),
  del: <T = any>(path: string, json?: any, params?: Record<string, any>) =>
    request<T>('DELETE', path, { json: json === undefined ? undefined : json, params }),
  upload: <T = any>(path: string, form: FormData) => request<T>('POST', path, { form }),
  blob: (path: string) => request<Blob>('GET', path, { as: 'blob' }),
  login: (username: string, password: string) =>
    request<{ access_token: string; refresh_token: string }>('POST', '/auth/login', {
      urlencoded: { username, password },
      auth: false,
    }),
};

/** Backend'in döndürdüğü file_path'ten (uploads/images/1/x.png) tarayıcı URL'si üretir. */
export function uploadUrl(filePath?: string | null): string {
  if (!filePath) return '';
  const norm = filePath.replace(/\\/g, '/');
  const i = norm.indexOf('uploads/');
  return '/' + (i >= 0 ? norm.slice(i) : norm.replace(/^\/+/, ''));
}

/** Auth gerektiren bir dosyayı indirip kaydettirir. */
export async function downloadFile(fileId: number, filename: string) {
  const blob = await api.blob(`/files/download/${fileId}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
