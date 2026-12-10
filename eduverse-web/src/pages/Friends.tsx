import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, MessageCircle, Search, ShieldBan, ShieldCheck, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { api } from '../lib/api';
import type { FriendItem, FriendRequest, SearchResult } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Empty, Loading, PageHeader, Tabs } from '../components/ui';
import { timeAgo } from '../lib/utils';

type Tab = 'friends' | 'requests' | 'search';

export default function Friends() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') as Tab) || 'friends';
  const setTab = (x: Tab) => setSp({ tab: x });

  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [sent, setSent] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  async function load() {
    try {
      const [f, i, s] = await Promise.all([
        api.get<FriendItem[]>('/friends/'),
        api.get<FriendRequest[]>('/friends/requests'),
        api.get<FriendRequest[]>('/friends/requests/sent'),
      ]);
      setFriends(f); setIncoming(i); setSent(s);
    } catch (e: any) { toast.err(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); const iv = setInterval(load, 30000); return () => clearInterval(iv); }, []);

  async function search(query: string) {
    if (query.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    try { setResults(await api.get<SearchResult[]>('/friends/search', { q: query.trim() })); }
    catch (e: any) { toast.err(e.message); } finally { setSearching(false); }
  }
  useEffect(() => { const id = setTimeout(() => search(q), 400); return () => clearTimeout(id); }, [q]);

  async function run(fn: () => Promise<any>, ok?: string) {
    try { await fn(); if (ok) toast.ok(ok); await load(); if (q) search(q); } catch (e: any) { toast.err(e.message); }
  }

  const lastSeen = (f: FriendItem['user']) =>
    f.is_online ? t('friends.online') : f.last_seen ? t('friends.lastSeen', { t: timeAgo(f.last_seen) }) : '';

  return (
    <div>
      <PageHeader title={t('nav.social')} subtitle={t('friends.subtitle')} />
      <Tabs value={tab} onChange={setTab} items={[
        { id: 'friends', label: `${t('friends.tab.friends')} (${friends.length})` },
        { id: 'requests', label: t('friends.tab.requests'), badge: incoming.length },
        { id: 'search', label: t('friends.tab.search') },
      ]} />

      {loading ? <Loading /> : tab === 'friends' ? (
        friends.length === 0 ? (
          <Empty icon={<Users className="h-10 w-10" />} title={t('friends.empty')} hint={t('friends.emptyHint')}
            action={<button className="btn-primary" onClick={() => setTab('search')}>{t('friends.tab.search')}</button>} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {friends.map((f) => (
              <div key={f.friendship_id} className="card flex items-center gap-3 !p-3">
                <Link to={`/users/${f.user.id}`}><Avatar name={f.user.full_name || f.user.username} online={f.user.is_online} size={44} /></Link>
                <Link to={`/users/${f.user.id}`} className="min-w-0 flex-1">
                  <div className="truncate font-medium">{f.user.full_name || f.user.username}</div>
                  <div className="truncate text-xs text-slate-500">@{f.user.username} {lastSeen(f.user) && `· ${lastSeen(f.user)}`}</div>
                </Link>
                <button className="btn-ghost !p-2" title={t('friends.message')} onClick={() => nav(`/chats/${f.user.id}`)}><MessageCircle className="h-4 w-4" /></button>
                <button className="btn-ghost !p-2" title={t('friends.remove')} onClick={() => confirm(t('friends.confirmRemove')) && run(() => api.del(`/friends/${f.friendship_id}`), t('common.deleted'))}><UserMinus className="h-4 w-4" /></button>
                <button className="btn-ghost !p-2 text-red-500" title={t('friends.block')} onClick={() => confirm(t('friends.confirmBlock')) && run(() => api.post(`/friends/block/${f.user.id}`), t('friends.blocked'))}><ShieldBan className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'requests' ? (
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 font-semibold">{t('friends.incoming')}</h2>
            {incoming.length === 0 ? <p className="text-sm text-slate-500">{t('friends.noRequests')}</p> : (
              <div className="space-y-2">
                {incoming.map((r) => (
                  <div key={r.id} className="card flex items-center gap-3 !p-3">
                    <Avatar name={r.user.full_name || r.user.username} />
                    <Link to={`/users/${r.user.id}`} className="min-w-0 flex-1"><div className="truncate font-medium">{r.user.full_name || r.user.username}</div><div className="text-xs text-slate-500">@{r.user.username}</div></Link>
                    <button className="btn-primary !py-1" onClick={() => run(() => api.post(`/friends/accept/${r.id}`), t('friends.accepted'))}><Check className="h-4 w-4" /> {t('friends.accept')}</button>
                    <button className="btn-secondary !py-1" onClick={() => run(() => api.post(`/friends/reject/${r.id}`))}><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section>
            <h2 className="mb-2 font-semibold">{t('friends.sent')}</h2>
            {sent.length === 0 ? <p className="text-sm text-slate-500">{t('friends.noSent')}</p> : (
              <div className="space-y-2">
                {sent.map((r) => (
                  <div key={r.id} className="card flex items-center gap-3 !p-3">
                    <Avatar name={r.user.full_name || r.user.username} />
                    <div className="min-w-0 flex-1"><div className="truncate font-medium">{r.user.full_name || r.user.username}</div><div className="text-xs text-slate-500">@{r.user.username}</div></div>
                    <button className="btn-secondary !py-1" onClick={() => run(() => api.del(`/friends/${r.id}`), t('friends.cancelled'))}>{t('common.cancel')}</button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input className="input !pl-9" autoFocus placeholder={t('friends.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {searching ? <Loading /> : q.trim().length >= 2 && results.length === 0 ? (
            <p className="text-center text-slate-500">{t('friends.noResults')}</p>
          ) : (
            <div className="space-y-2">
              {results.map((r) => (
                <div key={r.user.id} className="card flex items-center gap-3 !p-3">
                  <Link to={`/users/${r.user.id}`}><Avatar name={r.user.full_name || r.user.username} /></Link>
                  <Link to={`/users/${r.user.id}`} className="min-w-0 flex-1"><div className="truncate font-medium">{r.user.full_name || r.user.username}</div><div className="text-xs text-slate-500">@{r.user.username}</div></Link>
                  {r.is_blocked ? (
                    <button className="btn-secondary !py-1" onClick={() => run(() => api.post(`/friends/unblock/${r.user.id}`), t('friends.unblocked'))}><ShieldCheck className="h-4 w-4" /> {t('friends.unblock')}</button>
                  ) : r.friendship_status === 'accepted' ? (
                    <button className="btn-secondary !py-1" onClick={() => nav(`/chats/${r.user.id}`)}><MessageCircle className="h-4 w-4" /> {t('friends.message')}</button>
                  ) : r.friendship_status === 'pending' ? (
                    <span className="text-sm text-slate-500">{t('friends.pending')}</span>
                  ) : (
                    <button className="btn-primary !py-1" onClick={() => run(() => api.post(`/friends/request/${r.user.id}`), t('friends.requestSent'))}><UserPlus className="h-4 w-4" /> {t('friends.add')}</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
