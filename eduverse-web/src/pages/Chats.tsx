import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, MessageCircle, Paperclip, Plus, Send, Trash2 } from 'lucide-react';
import { api, uploadUrl } from '../lib/api';
import type { ChatListItem, FileItem, FriendItem, FriendUser, Message, PublicProfile } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Empty, Loading, Modal, Spinner } from '../components/ui';
import { cn, timeAgo } from '../lib/utils';

export default function Chats() {
  const t = useT();
  const nav = useNavigate();
  const { subscribe } = useRealtime();
  const peerId = useParams().userId ? Number(useParams().userId) : null;
  const [list, setList] = useState<ChatListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(false);

  const loadList = useCallback(async () => {
    try { setList(await api.get<ChatListItem[]>('/chats/')); } catch { /* ignore */ } finally { setLoading(false); }
  }, []);
  useEffect(() => { loadList(); }, [loadList, peerId]);
  useEffect(() => subscribe((ev) => { if (ev.type === 'private_message') loadList(); }), [subscribe, loadList]);

  const sorted = [...list].sort((a, b) => (b.last_message_time || '').localeCompare(a.last_message_time || ''));

  return (
    <div className="flex h-[calc(100vh-6rem)] gap-4 md:h-[calc(100vh-4rem)]">
      <aside className={cn('card flex w-full shrink-0 flex-col !p-0 md:w-80', peerId && 'hidden md:flex')}>
        <div className="flex items-center justify-between border-b border-slate-200 p-3 dark:border-slate-800">
          <h1 className="font-bold">{t('nav.chats')}</h1>
          <button className="btn-primary !p-2" onClick={() => setPicking(true)} title={t('chats.new')}><Plus className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? <Loading /> : sorted.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">{t('chats.empty')}</p> : sorted.map((c) => (
            <Link key={c.user.id} to={`/chats/${c.user.id}`}
              className={cn('flex items-center gap-3 border-b border-slate-100 p-3 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/50', peerId === c.user.id && 'bg-brand-50 dark:bg-slate-800')}>
              <Avatar name={c.user.full_name || c.user.username} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between"><span className="truncate font-medium">{c.user.full_name || c.user.username}</span><span className="text-xs text-slate-400">{timeAgo(c.last_message_time)}</span></div>
                <div className="flex justify-between gap-2"><span className="truncate text-sm text-slate-500">{c.last_message}</span>
                  {c.unread_count > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs text-white">{c.unread_count}</span>}</div>
              </div>
            </Link>
          ))}
        </div>
      </aside>

      <section className={cn('card flex min-w-0 flex-1 flex-col !p-0', !peerId && 'hidden md:flex')}>
        {peerId ? <Conversation key={peerId} peerId={peerId} onChanged={loadList} onDeleted={() => { loadList(); nav('/chats'); }} />
          : <Empty icon={<MessageCircle className="h-12 w-12" />} title={t('chats.select')} />}
      </section>

      <NewChat open={picking} onClose={() => setPicking(false)} onPick={(id) => { setPicking(false); nav(`/chats/${id}`); }} />
    </div>
  );
}

function Conversation({ peerId, onChanged, onDeleted }: { peerId: number; onChanged: () => void; onDeleted: () => void }) {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const { user } = useAuth();
  const { subscribe, sendTyping, refreshCounters } = useRealtime();
  const [peer, setPeer] = useState<PublicProfile | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<any>(null);
  const iTyping = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      // Backend en eskiden yeniye sıralı ve sayfalı döner; hepsini sırayla çek.
      const all: Message[] = [];
      for (let offset = 0; offset < 2000; offset += 100) {
        const page = await api.get<Message[]>(`/chats/${peerId}`, { limit: 100, offset });
        all.push(...page);
        if (page.length < 100) break;
      }
      setMsgs(all);
      const unread = all.filter((m) => m.receiver_id === user?.id && !m.is_read);
      if (unread.length) {
        await Promise.allSettled(unread.map((m) => api.put(`/chats/read/${m.id}`)));
        refreshCounters(); onChanged();
      }
    } catch (e: any) { toast.err(e.message); nav('/chats'); } finally { setLoading(false); }
  }, [peerId, user?.id]);

  useEffect(() => {
    api.get<PublicProfile>(`/friends/profile/${peerId}`).then(setPeer).catch(() => {});
    load();
  }, [peerId]);

  useEffect(() => subscribe((ev) => {
    if (ev.sender_id !== peerId) return;
    if (ev.type === 'private_message') { load(); setTyping(false); }
    if (ev.type === 'typing') {
      setTyping(!!ev.is_typing);
      clearTimeout(typingTimer.current);
      if (ev.is_typing) typingTimer.current = setTimeout(() => setTyping(false), 4000);
    }
  }), [subscribe, peerId, load]);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length, typing]);
  useEffect(() => () => { if (iTyping.current) sendTyping(peerId, false); }, [peerId]);

  function onInput(v: string) {
    setText(v);
    if (!iTyping.current) { iTyping.current = true; sendTyping(peerId, true); }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => { iTyping.current = false; sendTyping(peerId, false); }, 2000);
  }

  async function post(body: { content: string; message_type?: string; file_url?: string }) {
    setSending(true);
    try {
      const m = await api.post<Message>(`/chats/${peerId}`, body);
      setMsgs((x) => [...x, m]);
      iTyping.current = false; sendTyping(peerId, false);
      onChanged();
    } catch (e: any) { toast.err(e.message); } finally { setSending(false); }
  }

  async function send() {
    const c = text.trim();
    if (!c || sending) return;
    setText('');
    await post({ content: c });
  }

  async function attach(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setSending(true);
    try {
      const form = new FormData();
      form.append('file', f);
      const up = await api.upload<FileItem>('/files/upload', form);
      // Alıcı /files/download'a erişemez (sadece sahibi indirebilir); statik /uploads yolu kullanılır.
      await post({ content: f.name, message_type: up.file_type === 'image' ? 'image' : 'file', file_url: uploadUrl(up.file_path) });
    } catch (err: any) { toast.err(err.message); setSending(false); }
  }

  async function del(m: Message) {
    try { await api.del(`/chats/message/${m.id}`); setMsgs((x) => x.filter((i) => i.id !== m.id)); onChanged(); }
    catch (e: any) { toast.err(e.message); }
  }

  async function delChat() {
    if (!confirm(t('chats.confirmDelete'))) return;
    try { await api.del(`/chats/${peerId}`); onDeleted(); } catch (e: any) { toast.err(e.message); }
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
        <button className="btn-ghost !p-2 md:hidden" onClick={() => nav('/chats')}><ArrowLeft className="h-5 w-5" /></button>
        <Link to={`/users/${peerId}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={peer?.full_name || peer?.username} src={peer?.avatar} online={peer?.is_online} />
          <div className="min-w-0">
            <div className="truncate font-semibold">{peer?.full_name || peer?.username || '…'}</div>
            <div className="truncate text-xs text-slate-500">{typing ? t('chats.typing') : peer?.is_online ? t('friends.online') : peer?.last_seen ? t('friends.lastSeen', { t: timeAgo(peer.last_seen) }) : ''}</div>
          </div>
        </Link>
        <button className="btn-ghost !p-2 text-red-500" onClick={delChat} title={t('chats.delete')}><Trash2 className="h-4 w-4" /></button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {loading ? <Loading /> : msgs.length === 0 ? <p className="mt-10 text-center text-sm text-slate-500">{t('chats.startHint')}</p> : msgs.map((m) => {
          const mine = m.sender_id === user?.id;
          return (
            <div key={m.id} className={cn('group flex items-end gap-1', mine ? 'justify-end' : 'justify-start')}>
              {mine && <button className="btn-ghost !p-1 opacity-0 group-hover:opacity-100" onClick={() => del(m)}><Trash2 className="h-3.5 w-3.5 text-slate-400" /></button>}
              <div className={cn('max-w-[75%] rounded-2xl px-3 py-2 text-sm', mine ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800')}>
                {m.message_type === 'image' && m.file_url ? (
                  <a href={m.file_url} target="_blank" rel="noreferrer"><img src={m.file_url} alt={m.content} className="mb-1 max-h-60 rounded-lg" /></a>
                ) : m.message_type === 'file' && m.file_url ? (
                  <a href={m.file_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline"><FileText className="h-4 w-4" /> {m.content}</a>
                ) : <div className="whitespace-pre-wrap break-words">{m.content}</div>}
                <div className={cn('mt-1 text-right text-[10px]', mine ? 'text-white/70' : 'text-slate-400')}>
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine && (m.is_read ? ' ✓✓' : ' ✓')}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <div className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
        <input ref={fileInput} type="file" hidden onChange={attach} />
        <button className="btn-ghost !p-2" onClick={() => fileInput.current?.click()} disabled={sending}><Paperclip className="h-5 w-5" /></button>
        <input className="input" placeholder={t('chats.placeholder')} value={text} maxLength={1000}
          onChange={(e) => onInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()} />
        <button className="btn-primary" onClick={send} disabled={sending || !text.trim()}>{sending ? <Spinner className="text-white" /> : <Send className="h-4 w-4" />}</button>
      </div>
    </>
  );
}

function NewChat({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: number) => void }) {
  const t = useT();
  const [friends, setFriends] = useState<FriendItem[] | null>(null);
  useEffect(() => { if (open) api.get<FriendItem[]>('/friends/').then(setFriends).catch(() => setFriends([])); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={t('chats.new')}>
      {!friends ? <Loading /> : friends.length === 0 ? <p className="text-sm text-slate-500">{t('friends.empty')}</p> : (
        <div className="space-y-1">
          {friends.map((f: { user: FriendUser }) => (
            <button key={f.user.id} onClick={() => onPick(f.user.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800">
              <Avatar name={f.user.full_name || f.user.username} online={f.user.is_online} />
              <div><div className="text-sm font-medium">{f.user.full_name || f.user.username}</div><div className="text-xs text-slate-500">@{f.user.username}</div></div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
