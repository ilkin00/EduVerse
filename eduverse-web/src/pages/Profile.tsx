import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, ShieldBan, UserMinus, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import type { PublicProfile } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Loading } from '../components/ui';
import { formatDate, timeAgo } from '../lib/utils';

export default function Profile() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const id = Number(useParams().id);
  const [p, setP] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try { setP(await api.get<PublicProfile>(`/friends/profile/${id}`)); }
    catch (e: any) { toast.err(e.message); nav(-1); } finally { setLoading(false); }
  }
  useEffect(() => { setLoading(true); load(); }, [id]);

  async function run(fn: () => Promise<any>, ok: string) {
    try { await fn(); toast.ok(ok); load(); } catch (e: any) { toast.err(e.message); }
  }

  if (loading || !p) return <Loading />;
  const hidden = !p.full_name && !p.bio && !p.created_at && p.friendship_status !== 'self';

  return (
    <div className="mx-auto max-w-xl">
      <button className="btn-ghost mb-4" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4" /> {t('common.back')}</button>
      <div className="card flex flex-col items-center gap-3 py-8 text-center">
        <Avatar name={p.full_name || p.username} src={p.avatar} size={96} online={p.is_online} />
        <div>
          <h1 className="text-xl font-bold">{p.full_name || p.username}</h1>
          <p className="text-sm text-slate-500">@{p.username}</p>
        </div>
        {p.is_online !== null && p.is_online !== undefined && (
          <p className="text-sm text-slate-500">{p.is_online ? t('friends.online') : p.last_seen ? t('friends.lastSeen', { t: timeAgo(p.last_seen) }) : ''}</p>
        )}
        {hidden ? <p className="text-sm text-slate-500">{t('profile.private')}</p> : (
          <>
            {p.bio && <p className="max-w-md text-sm">{p.bio}</p>}
            {p.created_at && <p className="text-xs text-slate-400">{t('profile.joined', { d: formatDate(p.created_at, false) })}</p>}
          </>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {p.friendship_status === 'self' && <Link to="/settings" className="btn-primary">{t('profile.edit')}</Link>}
          {p.friendship_status === 'friends' && <>
            <button className="btn-primary" onClick={() => nav(`/chats/${p.id}`)}><MessageCircle className="h-4 w-4" /> {t('friends.message')}</button>
          </>}
          {p.friendship_status === 'none' && <button className="btn-primary" onClick={() => run(() => api.post(`/friends/request/${p.id}`), t('friends.requestSent'))}><UserPlus className="h-4 w-4" /> {t('friends.add')}</button>}
          {p.friendship_status === 'pending_sent' && <span className="text-sm text-slate-500">{t('friends.pending')}</span>}
          {p.friendship_status === 'pending_received' && <Link to="/friends?tab=requests" className="btn-primary">{t('friends.incoming')}</Link>}
          {p.friendship_status !== 'self' && (
            <button className="btn-ghost text-red-500" onClick={() => confirm(t('friends.confirmBlock')) && run(() => api.post(`/friends/block/${p.id}`), t('friends.blocked')).then(() => nav('/friends'))}>
              <ShieldBan className="h-4 w-4" /> {t('friends.block')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
