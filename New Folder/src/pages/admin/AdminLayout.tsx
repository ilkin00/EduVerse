import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { BarChart3, GraduationCap, LogOut, ReceiptText, Tag, Undo2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { LANGS, Lang } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Loading } from '../../components/ui';

export default function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const { t, lang, setLang } = usePrefs();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;

  const items = [
    { to: '/admin', icon: BarChart3, label: t('adm.dashboard'), end: true },
    { to: '/admin/promos', icon: Tag, label: t('adm.promos') },
    { to: '/admin/payments', icon: ReceiptText, label: t('adm.payments') },
  ];
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3 text-white">
        <span className="flex items-center gap-2 font-bold"><GraduationCap className="h-6 w-6 text-brand-400" /> EduVerse · {t('adm.title')}</span>
        <nav className="flex flex-1 flex-wrap gap-1">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end}
              className={({ isActive }) => cn('flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm', isActive ? 'bg-brand-600' : 'text-slate-300 hover:bg-slate-800')}>
              <i.icon className="h-4 w-4" /> {i.label}
            </NavLink>
          ))}
        </nav>
        <select className="rounded bg-slate-800 px-2 py-1 text-xs" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        <NavLink to="/" className="btn-ghost !py-1 text-slate-200"><Undo2 className="h-4 w-4" /> {t('adm.toApp')}</NavLink>
        <button className="btn-ghost !py-1 text-slate-200" onClick={logout} title={t('auth.logout')}><LogOut className="h-4 w-4" /></button>
      </header>
      <main className="flex-1 p-4 md:p-8"><div className="mx-auto max-w-6xl"><Outlet /></div></main>
    </div>
  );
}
