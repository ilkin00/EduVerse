import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AtSign, Bell, CheckCheck, MessageCircle, Trash2, UserPlus, Video } from 'lucide-react';
import { api } from '../lib/api';
import type { AppNotification } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import { Empty, Loading, PageHeader } from '../components/ui';
import { cn, timeAgo } from '../lib/utils';

const ICON: Record<string, any> = { message: MessageCircle, friend_request: UserPlus, room_invite: Video, mention: AtSign };

export default function Notifications() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const { refreshCounters } = useRealtime();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    try { setItems(await api.get<AppNotification[]>('/notifications/', { limit: 100 })); }
    catch (e: any) { toast.err(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function open(n: AppNotification) {
    if (!n.is_read) {
      api.put(`/notifications/${n.id}/read`).then(() => { setItems((x) => x.map((i) => i.id === n.id ? { ...i, is_read: true } : i)); refreshCounters(); }).catch(() => {});
    }
    if (n.type === 'friend_request') nav('/friends?tab=requests');
    else if (n.type === 'message') nav('/chats');
    else if (n.type === 'room_invite' && n.data?.room_id) nav(`/rooms/${n.data.room_id}`);
  }

  async function readAll() {
    try { await api.put('/notifications/read-all'); setItems((x) => x.map((i) => ({ ...i, is_read: true }))); refreshCounters(); }
    catch (e: any) { toast.err(e.message); }
  }

  async function remove(n: AppNotification) {
    try { await api.del(`/notifications/${n.id}`); setItems((x) => x.filter((i) => i.id !== n.id)); refreshCounters(); }
    catch (e: any) { toast.err(e.message); }
  }

  return (
    <div>
      <PageHeader title={t('nav.notifications')} actions={
        items.some((i) => !i.is_read) && <button className="btn-secondary" onClick={readAll}><CheckCheck className="h-4 w-4" /> {t('notif.readAll')}</button>
      } />
      {loading ? <Loading /> : items.length === 0 ? <Empty icon={<Bell className="h-10 w-10" />} title={t('notif.empty')} /> : (
        <div className="space-y-2">
          {items.map((n) => {
            const I = ICON[n.type] || Bell;
            return (
              <div key={n.id} className={cn('card flex cursor-pointer items-center gap-3 !p-3 hover:border-brand-500', !n.is_read && 'border-brand-500/60 bg-brand-50 dark:bg-brand-900/20')} onClick={() => open(n)}>
                <div className="rounded-full bg-brand-100 p-2 text-brand-600 dark:bg-brand-900/50"><I className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{n.title}</div>
                  <div className="truncate text-sm text-slate-500">{n.body}</div>
                </div>
                <div className="text-xs text-slate-400">{timeAgo(n.created_at)}</div>
                <button className="btn-ghost !p-1.5 text-slate-400" onClick={(e) => { e.stopPropagation(); remove(n); }}><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
