import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { api } from '../lib/api';
import { ReconnectingSocket } from '../lib/ws';
import { useAuth } from './AuthContext';

type Listener = (ev: any) => void;

interface Realtime {
  unreadMessages: number;
  unreadNotifications: number;
  refreshCounters: () => void;
  subscribe: (l: Listener) => () => void;
  sendTyping: (receiverId: number, isTyping: boolean) => void;
  connected: boolean;
}

const Ctx = createContext<Realtime>(null as any);

/**
 * Giriş yapılınca /api/v1/ws/chat bağlantısını açar. Gelen olayları (private_message,
 * typing) abonelere dağıtır ve okunmamış sayaçlarını güncel tutar.
 * Mesaj GÖNDERİMİ REST ile yapılır (POST /chats/{id}): backend hem DB'ye yazar hem WS push eder.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set<Listener>());
  const sock = useRef<ReconnectingSocket | null>(null);

  const refreshCounters = useCallback(async () => {
    try {
      const [m, n] = await Promise.all([
        api.get<{ count: number }>('/chats/unread/count'),
        api.get<{ unread_count: number }>('/notifications/unread/count'),
      ]);
      setUnreadMessages(m.count);
      setUnreadNotifications(n.unread_count);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshCounters();
    const iv = setInterval(refreshCounters, 30000);

    const s = new ReconnectingSocket('/api/v1/ws/chat');
    sock.current = s;
    s.onStatus(setConnected);
    s.onMessage((ev) => {
      listeners.current.forEach((l) => l(ev));
      if (ev.type === 'private_message') {
        refreshCounters();
        // Sekme arka plandayken tarayıcı bildirimi (izin Ayarlar > Bildirimler'den verilir)
        try {
          if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('EduVerse', { body: String(ev.content || '').slice(0, 100) });
          }
        } catch { /* ignore */ }
      }
    });
    s.connect();

    return () => { clearInterval(iv); s.close(); sock.current = null; setConnected(false); };
  }, [user?.id, refreshCounters]);

  const subscribe = useCallback((l: Listener) => {
    listeners.current.add(l);
    return () => { listeners.current.delete(l); };
  }, []);

  const sendTyping = useCallback((receiverId: number, isTyping: boolean) => {
    sock.current?.send({ type: 'typing', receiver_id: receiverId, is_typing: isTyping });
  }, []);

  return (
    <Ctx.Provider value={{ unreadMessages, unreadNotifications, refreshCounters, subscribe, sendTyping, connected }}>
      {children}
    </Ctx.Provider>
  );
}

export const useRealtime = () => useContext(Ctx);
