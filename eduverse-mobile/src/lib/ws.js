import { api, tokens } from './api';
import { wsBase } from './config';

/**
 * Otomatik yeniden bağlanan WebSocket.
 * Her bağlanmadan önce /auth/me çağrılır: süresi dolmuş access token (30 dk) refresh token ile
 * yenilenir, böylece WS'e her zaman geçerli token gider.
 */
export class ReconnectingSocket {
  constructor(path) {
    this.path = path;
    this.ws = null;
    this.closed = false;
    this.retry = 0;
    this.timer = null;
    this.handlers = new Set();
    this.statusHandlers = new Set();
    this.queue = [];
  }

  onMessage(h) { this.handlers.add(h); return () => this.handlers.delete(h); }
  onStatus(h) { this.statusHandlers.add(h); return () => this.statusHandlers.delete(h); }
  get isOpen() { return !!this.ws && this.ws.readyState === 1; }

  async connect() {
    if (this.closed || this.connecting) return;
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    this.connecting = true;
    clearTimeout(this.timer);
    try { await api.get('/auth/me'); } catch (e) { /* 401 ise çıkış zaten tetiklenir */ }
    this.connecting = false;
    const token = tokens.access;
    if (!token || this.closed) return;
    const url = `${wsBase()}${this.path}${this.path.indexOf('?') >= 0 ? '&' : '?'}token=${encodeURIComponent(token)}`;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { this.scheduleRetry(); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.statusHandlers.forEach((h) => h(true));
      const q = this.queue;
      this.queue = [];
      q.forEach((m) => { try { ws.send(m); } catch (e) { /* ignore */ } });
    };
    ws.onmessage = (ev) => {
      try {
        const d = JSON.parse(ev.data);
        this.handlers.forEach((h) => h(d));
      } catch (e) { /* ignore */ }
    };
    ws.onclose = () => {
      this.statusHandlers.forEach((h) => h(false));
      if (!this.closed) this.scheduleRetry();
    };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
  }

  scheduleRetry() {
    const delay = Math.min(15000, 1000 * Math.pow(2, this.retry++));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), delay);
  }

  send(obj) {
    const s = JSON.stringify(obj);
    if (this.isOpen) {
      try { this.ws.send(s); } catch (e) { /* ignore */ }
    } else if (this.queue.length < 50) {
      this.queue.push(s);
    }
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    try { if (this.ws) this.ws.close(); } catch (e) { /* ignore */ }
    this.handlers.clear();
    this.statusHandlers.clear();
  }
}
