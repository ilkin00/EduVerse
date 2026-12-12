import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Bell, FlaskConical, Folder, GraduationCap, Home, LogOut, Menu, MessageCircle, Settings, Shield, Sparkles, CreditCard, StickyNote, Trophy, Users, Video, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useRealtime } from '../context/RealtimeContext';
import { api } from '../lib/api';
import type { Settings as SettingsT } from '../lib/types';
import { Avatar } from './ui';
import { cn } from '../lib/utils';

export default function Layout() {
  const { user, logout } = useAuth();
  const { t, setLang, setTheme, setFontSize } = usePrefs();
  const { unreadMessages, unreadNotifications, connected } = useRealtime();
  const [open, setOpen] = useState(false);

  // Sunucudaki tercihleri (tema/dil/yazı boyutu) bir kez uygula
  useEffect(() => {
    api.get<SettingsT>('/settings/').then((s) => {
      if (s.language === 'tr' || s.language === 'en' || s.language === 'ru') setLang(s.language);
      if (s.theme === 'dark' || s.theme === 'light' || s.theme === 'system') setTheme(s.theme);
      if (s.font_size === 'small' || s.font_size === 'medium' || s.font_size === 'large') setFontSize(s.font_size);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const items: { to: string; icon: any; label: string; end?: boolean; badge?: number }[] = [
    { to: '/', icon: Home, label: t('nav.home'), end: true },
    { to: '/notes', icon: StickyNote, label: t('nav.notes') },
    { to: '/ai', icon: Sparkles, label: t('nav.ai') },
    { to: '/rooms', icon: Video, label: t('nav.rooms') },
    { to: '/friends', icon: Users, label: t('nav.social') },
    { to: '/chats', icon: MessageCircle, label: t('nav.chats'), badge: unreadMessages },
    { to: '/files', icon: Folder, label: t('nav.files') },
    { to: '/labs', icon: FlaskConical, label: t('nav.labs') },
    { to: '/notifications', icon: Bell, label: t('nav.notifications'), badge: unreadNotifications },
    { to: '/achievements', icon: Trophy, label: t('nav.achievements') },
    { to: '/subscription', icon: CreditCard, label: t('nav.subscription') },
    { to: '/settings', icon: Settings, label: t('nav.settings') },
    ...(user?.role === 'admin' ? [{ to: '/admin', icon: Shield, label: t('nav.admin') }] : []),
  ];

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} onClick={() => setOpen(false)}
          className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
            isActive ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800')}>
          <i.icon className="h-5 w-5" />
          <span className="flex-1">{i.label}</span>
          {!!i.badge && <span className="rounded-full bg-red-500 px-1.5 text-xs text-white">{i.badge > 99 ? '99+' : i.badge}</span>}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      {/* masaüstü kenar çubuğu */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="flex items-center gap-2 p-4 text-lg font-bold"><GraduationCap className="h-6 w-6 text-brand-500" /> EduVerse</div>
        {nav}
        <UserBox onLogout={logout} />
      </aside>

      {/* mobil çekmece */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <aside className="absolute left-0 top-0 flex h-full w-64 flex-col bg-white dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 text-lg font-bold">
              <span className="flex items-center gap-2"><GraduationCap className="h-6 w-6 text-brand-500" /> EduVerse</span>
              <button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            {nav}
            <UserBox onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          <button onClick={() => setOpen(true)}><Menu className="h-6 w-6" /></button>
          <span className="font-bold">EduVerse</span>
          <span className={cn('h-2.5 w-2.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-slate-400')} title={connected ? 'online' : 'offline'} />
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}

function UserBox({ onLogout }: { onLogout: () => void }) {
  const { user } = useAuth();
  const { t } = usePrefs();
  const { connected } = useRealtime();
  return (
    <div className="flex items-center gap-3 border-t border-slate-200 p-3 dark:border-slate-800">
      <NavLink to="/settings" className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={user?.full_name || user?.username} src={user?.avatar} online={connected} />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{user?.full_name || user?.username}</div>
          <div className="truncate text-xs text-slate-500">@{user?.username}</div>
        </div>
      </NavLink>
      <button onClick={onLogout} title={t('auth.logout')} className="btn-ghost !p-2"><LogOut className="h-4 w-4" /></button>
    </div>
  );
}
