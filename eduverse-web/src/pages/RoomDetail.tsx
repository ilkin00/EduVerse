import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import '@livekit/components-styles';
import { ArrowLeft, Ban, Crown, LogOut, MessageSquare, MicOff, Pencil, PenTool, Send, Settings2, Trash2, UserMinus, UserPlus, Users, Video, Volume2 } from 'lucide-react';
import { api } from '../lib/api';
import { ReconnectingSocket } from '../lib/ws';
import type { FriendItem, Participant, Room } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Field, Loading, Modal, Spinner, Tabs } from '../components/ui';
import Whiteboard from '../components/Whiteboard';
import { cn } from '../lib/utils';

interface ChatMsg { kind: 'chat' | 'system'; user?: string; message: string; role?: string; ts: string }
type Tab = 'video' | 'chat' | 'board' | 'people';

const ROLE_COLOR: Record<string, string> = {
  owner: 'bg-amber-500', admin: 'bg-red-500', moderator: 'bg-blue-500', member: 'bg-slate-500', guest: 'bg-slate-400',
};

export default function RoomDetail() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const { user } = useAuth();
  const roomId = Number(useParams().id);

  const [room, setRoom] = useState<Room | null>(null);
  const [people, setPeople] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('video');
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [wsOpen, setWsOpen] = useState(false);
  const [call, setCall] = useState<null | { token: string; url: string; audio: boolean; video: boolean }>(null);
  const [connecting, setConnecting] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(false);

  const sock = useRef<ReconnectingSocket | null>(null);
  const boardListeners = useRef(new Set<(ev: any) => void>());
  const end = useRef<HTMLDivElement>(null);

  const me = people.find((p) => p.user_id === user?.id);
  const myRole = me?.role || 'guest';
  const isOwner = myRole === 'owner';
  const isAdmin = isOwner || myRole === 'admin';
  const canMute = isAdmin || myRole === 'moderator';

  const loadPeople = useCallback(async () => {
    try { setPeople(await api.get<Participant[]>(`/rooms/${roomId}/participants`)); } catch { /* ignore */ }
  }, [roomId]);

  // Oda bilgisi; kullanıcı katılımcı değilse (örn. davet bildiriminden geldi) önce odaya katıl
  useEffect(() => {
    (async () => {
      try {
        let list = await api.get<Participant[]>(`/rooms/${roomId}/participants`);
        if (!list.some((p) => p.user_id === user?.id)) {
          await api.post(`/rooms/${roomId}/join`);
          list = await api.get<Participant[]>(`/rooms/${roomId}/participants`);
        }
        setPeople(list);
        setRoom(await api.get<Room>(`/rooms/${roomId}`));
      } catch (e: any) { toast.err(e.message); nav('/rooms'); } finally { setLoading(false); }
    })();
  }, [roomId]);

  // Oda WebSocket'i (chat + çizim + imleç)
  useEffect(() => {
    if (!room) return;
    const s = new ReconnectingSocket(`/api/v1/rooms/ws/${roomId}`);
    sock.current = s;
    s.onStatus(setWsOpen);
    s.onMessage((ev) => {
      if (ev.type === 'chat') setMsgs((m) => [...m, { kind: 'chat', user: ev.user, message: ev.message, role: ev.role, ts: ev.timestamp }]);
      else if (ev.type === 'system') { setMsgs((m) => [...m, { kind: 'system', message: ev.message, ts: ev.timestamp }]); loadPeople(); }
      else if (ev.type === 'error') toast.err(ev.message);
      else if (ev.type === 'draw' || ev.type === 'cursor') boardListeners.current.forEach((l) => l(ev));
    });
    s.connect();
    return () => { s.close(); sock.current = null; };
  }, [room?.id]);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, tab]);

  const subscribeBoard = useCallback((fn: (ev: any) => void) => {
    boardListeners.current.add(fn);
    return () => { boardListeners.current.delete(fn); };
  }, []);
  const sendWs = useCallback((o: any) => sock.current?.send(o), []);

  function sendChat() {
    const text = input.trim();
    if (!text) return;
    sock.current?.send({ type: 'chat', message: text });
    setInput('');
  }

  async function startCall(audio: boolean, video: boolean) {
    setConnecting(true);
    try {
      // Taze token (rol değişmiş olabilir)
      const r = await api.get<Room>(`/rooms/${roomId}`);
      if (!r.livekit_token) throw new Error(t('rooms.noToken'));
      const url = (import.meta as any).env?.VITE_LIVEKIT_URL || r.livekit_url;
      if (!url) throw new Error(t('rooms.noToken'));
      setCall({ token: r.livekit_token, url, audio, video });
    } catch (e: any) { toast.err(e.message); } finally { setConnecting(false); }
  }

  async function act(fn: () => Promise<any>, okMsg?: string) {
    try { await fn(); if (okMsg) toast.ok(okMsg); await loadPeople(); } catch (e: any) { toast.err(e.message); }
  }

  async function leave() {
    if (!confirm(t('rooms.confirmLeave'))) return;
    try { await api.post(`/rooms/${roomId}/leave`); nav('/rooms'); } catch (e: any) { toast.err(e.message); }
  }

  async function removeRoom() {
    if (!confirm(t('rooms.confirmDelete'))) return;
    try { await api.del(`/rooms/${roomId}`); nav('/rooms'); } catch (e: any) { toast.err(e.message); }
  }

  if (loading || !room) return <Loading />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn-ghost !p-2" onClick={() => nav('/rooms')}><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{room.name}</h1>
          <p className="truncate text-sm text-slate-500">{room.description || t(`rooms.type.${room.room_type}`)} · {people.length}/{room.max_participants}
            <span className={cn('ml-2 inline-block h-2 w-2 rounded-full', wsOpen ? 'bg-emerald-500' : 'bg-slate-400')} /></p>
        </div>
        <button className="btn-secondary" onClick={() => setInviting(true)}><UserPlus className="h-4 w-4" /> {t('rooms.invite')}</button>
        {isAdmin && <button className="btn-secondary" onClick={() => setEditing(true)}><Settings2 className="h-4 w-4" /></button>}
        {isOwner && <button className="btn-ghost text-red-500" onClick={removeRoom} title={t('rooms.delete')}><Trash2 className="h-4 w-4" /></button>}
        <button className="btn-secondary" onClick={leave}><LogOut className="h-4 w-4" /> {t('rooms.leave')}</button>
      </div>

      <Tabs value={tab} onChange={setTab} items={[
        { id: 'video', label: t('rooms.tab.video') }, { id: 'chat', label: t('rooms.tab.chat') },
        { id: 'board', label: t('rooms.tab.board') }, { id: 'people', label: `${t('rooms.tab.people')} (${people.length})` },
      ]} />

      {/* Sekmeler arasında geçerken görüşme/çizim kopmasın diye gizlenir, sökülmez */}
      <div className={tab === 'video' ? '' : 'hidden'}>
        {call ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800" style={{ height: '70vh' }}>
            <LiveKitRoom token={call.token} serverUrl={call.url} connect audio={call.audio} video={call.video}
              data-lk-theme="default" style={{ height: '100%' }}
              onDisconnected={() => setCall(null)}
              onError={(e) => toast.err(e.message)}>
              <VideoConference />
            </LiveKitRoom>
          </div>
        ) : (
          <div className="card flex flex-col items-center gap-4 py-16">
            <Video className="h-12 w-12 text-brand-500" />
            <p className="text-slate-500">{t('rooms.callHint')}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn-primary" disabled={connecting} onClick={() => startCall(true, true)}>
                {connecting ? <Spinner className="text-white" /> : <Video className="h-4 w-4" />} {t('rooms.joinCall')}
              </button>
              <button className="btn-secondary" disabled={connecting} onClick={() => startCall(false, false)}>{t('rooms.joinListen')}</button>
            </div>
          </div>
        )}
      </div>

      <div className={tab === 'chat' ? '' : 'hidden'}>
        <div className="card flex h-[60vh] flex-col !p-0">
          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {msgs.length === 0 && <p className="mt-10 text-center text-slate-500">{t('rooms.chatEmpty')}</p>}
            {msgs.map((m, i) => m.kind === 'system' ? (
              <div key={i} className="text-center text-xs text-slate-400">{m.message}</div>
            ) : (
              <div key={i} className={cn('flex', m.user === user?.username ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[80%] rounded-2xl px-3 py-2 text-sm', m.user === user?.username ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800')}>
                  {m.user !== user?.username && (
                    <div className="mb-0.5 flex items-center gap-1 text-xs font-semibold">
                      {m.user} {m.role && m.role !== 'member' && <span className={cn('rounded px-1 text-[10px] text-white', ROLE_COLOR[m.role] || 'bg-slate-500')}>{m.role}</span>}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.message}</div>
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
            <input className="input" value={input} placeholder={me?.is_muted ? t('rooms.youAreMuted') : t('rooms.messagePlaceholder')} disabled={me?.is_muted}
              onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendChat()} />
            <button className="btn-primary" onClick={sendChat} disabled={!wsOpen || !input.trim() || me?.is_muted}><Send className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      <div className={tab === 'board' ? '' : 'hidden'}>
        <Whiteboard me={user?.username || ''} send={sendWs} subscribe={subscribeBoard} />
      </div>

      {tab === 'people' && (
        <div className="space-y-2">
          {people.map((p) => (
            <PersonRow key={p.id} p={p} isMe={p.user_id === user?.id} myRole={myRole} canMute={canMute} isAdmin={isAdmin} isOwner={isOwner}
              onProfile={() => nav(`/users/${p.user_id}`)}
              onRole={(role) => act(() => api.put(`/rooms/${roomId}/role/${p.user_id}`, { role }), t('common.saved'))}
              onMute={() => act(() => api.post(`/rooms/${roomId}/mute/${p.user_id}`, { is_muted: !p.is_muted }))}
              onKick={() => confirm(t('rooms.confirmKick')) && act(() => api.post(`/rooms/${roomId}/kick/${p.user_id}`))}
              onBan={() => confirm(t('rooms.confirmBan')) && act(() => api.post(`/rooms/${roomId}/ban/${p.user_id}`))}
              onTransfer={() => confirm(t('rooms.confirmTransfer')) && act(() => api.post(`/rooms/${roomId}/transfer/${p.user_id}`), t('common.saved'))} />
          ))}
        </div>
      )}

      <InviteModal open={inviting} onClose={() => setInviting(false)} roomId={roomId} existing={people.map((p) => p.user_id)} />
      {editing && <EditRoom room={room} onClose={() => setEditing(false)} onSaved={(r) => { setRoom({ ...room, ...r }); setEditing(false); }} />}
    </div>
  );
}

function PersonRow(props: {
  p: Participant; isMe: boolean; myRole: string; canMute: boolean; isAdmin: boolean; isOwner: boolean;
  onProfile: () => void; onRole: (r: string) => void; onMute: () => void; onKick: () => void; onBan: () => void; onTransfer: () => void;
}) {
  const t = useT();
  const { p, isMe, canMute, isAdmin, isOwner } = props;
  const manageable = !isMe && p.role !== 'owner' && (isOwner || (isAdmin && p.role !== 'admin'));
  const roles = isOwner ? ['admin', 'moderator', 'member', 'guest'] : ['moderator', 'member', 'guest'];
  return (
    <div className="card flex flex-wrap items-center gap-3 !p-3">
      <button onClick={props.onProfile}><Avatar name={p.username} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 font-medium">
          {p.username} {isMe && <span className="text-xs text-slate-400">({t('rooms.you')})</span>}
          <span className={cn('rounded px-1.5 py-0.5 text-[10px] text-white', ROLE_COLOR[p.role] || 'bg-slate-500')}>
            {p.role === 'owner' && <Crown className="mr-0.5 inline h-3 w-3" />}{p.role}
          </span>
          {p.is_muted && <MicOff className="h-4 w-4 text-red-500" />}
        </div>
      </div>
      {manageable && (
        <div className="flex flex-wrap items-center gap-1">
          {isAdmin && (
            <select className="input !w-auto !py-1 text-xs" value={p.role} onChange={(e) => props.onRole(e.target.value)}>
              {[...roles, ...(roles.includes(p.role) ? [] : [p.role])].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
          {canMute && <button className="btn-ghost !p-1.5" title={p.is_muted ? t('rooms.unmute') : t('rooms.mute')} onClick={props.onMute}>{p.is_muted ? <Volume2 className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}</button>}
          {isAdmin && <button className="btn-ghost !p-1.5" title={t('rooms.kick')} onClick={props.onKick}><UserMinus className="h-4 w-4" /></button>}
          {isAdmin && <button className="btn-ghost !p-1.5 text-red-500" title={t('rooms.ban')} onClick={props.onBan}><Ban className="h-4 w-4" /></button>}
          {isOwner && <button className="btn-ghost !p-1.5 text-amber-500" title={t('rooms.transfer')} onClick={props.onTransfer}><Crown className="h-4 w-4" /></button>}
        </div>
      )}
    </div>
  );
}

function InviteModal({ open, onClose, roomId, existing }: { open: boolean; onClose: () => void; roomId: number; existing: number[] }) {
  const t = useT();
  const toast = useToast();
  const [friends, setFriends] = useState<FriendItem[] | null>(null);
  const [sent, setSent] = useState<number[]>([]);
  useEffect(() => { if (open) api.get<FriendItem[]>('/friends/').then(setFriends).catch((e) => toast.err(e.message)); }, [open]);

  async function invite(id: number) {
    try { await api.post(`/rooms/${roomId}/invite/${id}`); setSent((s) => [...s, id]); toast.ok(t('rooms.inviteSent')); }
    catch (e: any) { toast.err(e.message); }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('rooms.invite')}>
      {!friends ? <Loading /> : friends.length === 0 ? <p className="text-sm text-slate-500">{t('friends.empty')}</p> : (
        <div className="space-y-2">
          {friends.map((f) => (
            <div key={f.user.id} className="flex items-center gap-3">
              <Avatar name={f.user.full_name || f.user.username} online={f.user.is_online} />
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{f.user.full_name || f.user.username}</div><div className="text-xs text-slate-500">@{f.user.username}</div></div>
              {existing.includes(f.user.id) ? <span className="text-xs text-slate-400">{t('rooms.inRoom')}</span>
                : sent.includes(f.user.id) ? <span className="text-xs text-emerald-500">{t('rooms.inviteSent')}</span>
                : <button className="btn-primary !py-1" onClick={() => invite(f.user.id)}>{t('rooms.invite')}</button>}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function EditRoom({ room, onClose, onSaved }: { room: Room; onClose: () => void; onSaved: (r: Room) => void }) {
  const t = useT();
  const toast = useToast();
  const [f, setF] = useState({ name: room.name, description: room.description || '', room_type: room.room_type, max_participants: room.max_participants });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { onSaved(await api.put<Room>(`/rooms/${room.id}`, { ...f, description: f.description || null })); toast.ok(t('common.saved')); }
    catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={t('rooms.edit')}>
      <div className="space-y-3">
        <Field label={t('rooms.name')}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={t('rooms.description')}><textarea className="input" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('rooms.type')}>
            <select className="input" value={f.room_type} onChange={(e) => setF({ ...f, room_type: e.target.value })}>
              <option value="public">{t('rooms.type.public')}</option><option value="private">{t('rooms.type.private')}</option><option value="course">{t('rooms.type.course')}</option>
            </select>
          </Field>
          <Field label={t('rooms.maxParticipants')}><input type="number" min={2} className="input" value={f.max_participants} onChange={(e) => setF({ ...f, max_participants: Math.max(2, +e.target.value || 2) })} /></Field>
        </div>
        <button className="btn-primary w-full" onClick={save} disabled={busy}>{busy ? <Spinner className="text-white" /> : t('common.save')}</button>
      </div>
    </Modal>
  );
}
