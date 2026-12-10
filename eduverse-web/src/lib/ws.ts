import { api, tokens } from './api';

function wsBase(): string {
  const env = (import.meta as any).env?.VITE_WS_URL as string | undefined;
  if (env) return env.replace(/\/$/, '');
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}`;
}

type Handler = (data: any) => void;

/**
 * Otomatik yeniden bağlanan WebSocket.
 * Her bağlantıdan önce /auth/me çağrılır; bu, süresi dolmuş access token'ı
 * (30 dk) refresh token ile yeniler ve WS'e her zaman taze token gider.
 */
export class ReconnectingSocket {
  private ws: WebSocket | null = null;
  private closed = false;
  private retry = 0;
  private timer: any = null;
  private handlers = new Set<Handler>();
  private statusHandlers = new Set<(open: boolean) => void>();
  private queue: string[] = [];

  constructor(private path: string) {}

  onMessage(h: Handler) { this.handlers.add(h); return () => this.handlers.delete(h); }
  onStatus(h: (open: boolean) => void) { this.statusHandlers.add(h); return () => this.statusHandlers.delete(h); }
  get isOpen() { return this.ws?.readyState === WebSocket.OPEN; }

  async connect() {
    if (this.closed) return;
    try { await api.get('/auth/me'); } catch { /* 401 ise logout event'i zaten tetiklenir */ }
    const token = tokens.access;
    if (!token || this.closed) return;
    const url = `${wsBase()}${this.path}${this.path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.statusHandlers.forEach((h) => h(true));
      const q = this.queue; this.queue = [];
      q.forEach((m) => ws.send(m));
    };
    ws.onmessage = (ev) => {
      try { const d = JSON.parse(ev.data); this.handlers.forEach((h) => h(d)); } catch { /* ignore */ }
    };
    ws.onclose = () => {
      this.statusHandlers.forEach((h) => h(false));
      if (this.closed) return;
      const delay = Math.min(15000, 1000 * 2 ** this.retry++);
      this.timer = setTimeout(() => this.connect(), delay);
    };
    ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
  }

  send(obj: any) {
    const s = JSON.stringify(obj);
    if (this.isOpen) this.ws!.send(s);
    else if (this.queue.length < 50) this.queue.push(s);
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    try { this.ws?.close(); } catch { /* ignore */ }
    this.handlers.clear();
    this.statusHandlers.clear();
  }
}
