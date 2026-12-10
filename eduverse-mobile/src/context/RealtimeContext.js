import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../lib/api';
import { ReconnectingSocket } from '../lib/ws';
import { registerForPush } from '../lib/push';
import { useAuth } from './AuthContext';

const Ctx = createContext(null);

/**
 * Giriş yapılınca /api/v1/ws/chat bağlantısını açar, olayları (private_message, typing) abonelere
 * dağıtır, okunmamış sayaçlarını güncel tutar ve push token'ı kaydeder.
 * Mesaj GÖNDERİMİ REST ile yapılır (POST /chats/{id}): backend hem DB'ye yazar hem WS push eder.
 */
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set());
  const sock = useRef(null);

  const refreshCounters = useCallback(async () => {
    try {
      const [m, n, r] = await Promise.all([
        api.get('/chats/unread/count'),
        api.get('/notifications/unread/count'),
        api.get('/friends/requests'),
      ]);
      setUnreadMessages(m.count || 0);
      setUnreadNotifications(n.unread_count || 0);
      setPendingRequests(Array.isArray(r) ? r.length : 0);
    } catch (e) { /* ignore */ }
  }, []);

  const userId = user ? user.id : null;
  useEffect(() => {
    if (!userId) return undefined;
    refreshCounters();
    registerForPush();
    const iv = setInterval(refreshCounters, 30000);

    const s = new ReconnectingSocket('/api/v1/ws/chat');
    sock.current = s;
    s.onStatus(setConnected);
    s.onMessage((ev) => {
      listeners.current.forEach((l) => l(ev));
      if (ev.type === 'private_message') refreshCounters();
    });
    s.connect();

    // Uygulama arka plandan dönünce bağlantı ve sayaçları tazele
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        refreshCounters();
        if (sock.current && !sock.current.isOpen) { sock.current.retry = 0; sock.current.connect(); }
      }
    });

    return () => {
      clearInterval(iv);
      sub.remove();
      s.close();
      sock.current = null;
      setConnected(false);
    };
  }, [userId, refreshCounters]);

  const subscribe = useCallback((l) => {
    listeners.current.add(l);
    return () => { listeners.current.delete(l); };
  }, []);

  const sendTyping = useCallback((receiverId, isTyping) => {
    if (sock.current) sock.current.send({ type: 'typing', receiver_id: receiverId, is_typing: isTyping });
  }, []);

  return (
    <Ctx.Provider
      value={{ unreadMessages, unreadNotifications, pendingRequests, refreshCounters, subscribe, sendTyping, connected }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useRealtime = () => useContext(Ctx);
