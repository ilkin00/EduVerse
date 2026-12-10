import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Download, Laptop, LogOut, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { NoteType, SessionItem, Settings as SettingsT } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Field, Loading, Modal, Spinner, Tabs, Toggle } from '../components/ui';
import { LANGS, Lang } from '../lib/i18n';
import { formatBytes, formatDate } from '../lib/utils';

type Tab = 'profile' | 'appearance' | 'notifications' | 'privacy' | 'security' | 'data';

export default function SettingsPage() {
  const t = usePrefs().t;
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">{t('nav.settings')}</h1>
      <Tabs value={tab} onChange={setTab} items={[
        { id: 'profile', label: t('set.profile') }, { id: 'appearance', label: t('set.appearance') },
        { id: 'notifications', label: t('set.notifications') }, { id: 'privacy', label: t('set.privacy') },
        { id: 'security', label: t('set.security') }, { id: 'data', label: t('set.data') },
      ]} />
      {tab === 'profile' && <ProfileTab />}
      {tab === 'appearance' && <AppearanceTab />}
      {tab === 'notifications' && <NotificationsTab />}
      {tab === 'privacy' && <PrivacyTab />}
      {tab === 'security' && <SecurityTab />}
      {tab === 'data' && <DataTab />}
    </div>
  );
}

/* ---------------- Profil ---------------- */
function ProfileTab() {
  const t = usePrefs().t;
  const toast = useToast();
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.full_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function save() {
    setBusy(true);
    try { setUser(await api.put('/auth/me', { full_name: name, bio })); toast.ok(t('common.saved')); }
    catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  // Avatar 256x256 JPEG'e küçültülür (backend base64 olarak saklıyor, limit 1MB)
  async function pickAvatar(f: File) {
    try {
      const bmp = await createImageBitmap(f);
      const s = Math.min(bmp.width, bmp.height);
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
      const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.85));
      const form = new FormData();
      form.append('file', blob, 'avatar.jpg');
      setUser(await api.upload('/auth/upload-avatar', form));
      toast.ok(t('common.saved'));
    } catch (e: any) { toast.err(e.message); }
  }

  async function removeAvatar() {
    try { setUser(await api.put('/auth/me', { avatar: '' })); toast.ok(t('common.saved')); } catch (e: any) { toast.err(e.message); }
  }

  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-4">
        <Avatar name={user?.full_name || user?.username} src={user?.avatar} size={80} />
        <div className="space-y-2">
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pickAvatar(e.target.files[0])} />
          <button className="btn-secondary" onClick={() => file.current?.click()}><Camera className="h-4 w-4" /> {t('set.changePhoto')}</button>
          {user?.avatar && <button className="btn-ghost block text-red-500" onClick={removeAvatar}>{t('set.removePhoto')}</button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('auth.username')}><input className="input opacity-60" value={user?.username || ''} disabled /></Field>
        <Field label={t('auth.email')}><input className="input opacity-60" value={user?.email || ''} disabled /></Field>
      </div>
      <Field label={t('auth.fullName')}><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></Field>
      <Field label={t('set.bio')}><textarea className="input" rows={3} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} /></Field>
      <button className="btn-primary" onClick={save} disabled={busy}>{busy ? <Spinner className="text-white" /> : t('common.save')}</button>
    </div>
  );
}

/* ---------------- Görünüm ---------------- */
function AppearanceTab() {
  const { t, lang, theme, fontSize, setLang, setTheme, setFontSize } = usePrefs();
  const toast = useToast();

  async function persist(patch: { theme?: string; language?: string; font_size?: string }) {
    try { await api.put('/settings/appearance', { theme, language: lang, font_size: fontSize, ...patch }); }
    catch (e: any) { toast.err(e.message); }
  }

  return (
    <div className="card space-y-4">
      <Field label={t('set.language')}>
        <select className="input" value={lang} onChange={(e) => { setLang(e.target.value as Lang); persist({ language: e.target.value }); }}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </Field>
      <Field label={t('set.theme')}>
        <select className="input" value={theme} onChange={(e) => { setTheme(e.target.value as any); persist({ theme: e.target.value }); }}>
          <option value="dark">{t('set.theme.dark')}</option><option value="light">{t('set.theme.light')}</option><option value="system">{t('set.theme.system')}</option>
        </select>
      </Field>
      <Field label={t('set.fontSize')}>
        <select className="input" value={fontSize} onChange={(e) => { setFontSize(e.target.value as any); persist({ font_size: e.target.value }); }}>
          <option value="small">{t('set.font.small')}</option><option value="medium">{t('set.font.medium')}</option><option value="large">{t('set.font.large')}</option>
        </select>
      </Field>
    </div>
  );
}

/* ---------------- Bildirimler ---------------- */
interface NotifSettings {
  enabled: boolean; new_message: boolean; friend_request: boolean; room_invite: boolean; ai_complete: boolean;
  sound: boolean; vibration: boolean; do_not_disturb: { start: string | null; end: string | null } | null;
}
function NotificationsTab() {
  const t = usePrefs().t;
  const toast = useToast();
  const [s, setS] = useState<NotifSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('Notification' in window ? Notification.permission : 'unsupported');

  useEffect(() => { api.get<NotifSettings>('/settings/notifications').then(setS).catch((e) => toast.err(e.message)); }, []);
  if (!s) return <Loading />;
  const set = (k: keyof NotifSettings) => (v: boolean) => setS({ ...s, [k]: v });
  const dnd = s.do_not_disturb || { start: '', end: '' };

  async function save() {
    setBusy(true);
    try {
      const hasDnd = dnd.start && dnd.end;
      setS(await api.put<NotifSettings>('/settings/notifications', { ...s, do_not_disturb: { start: hasDnd ? dnd.start : null, end: hasDnd ? dnd.end : null } }));
      toast.ok(t('common.saved'));
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  async function askPermission() {
    if (!('Notification' in window)) return;
    setPerm(await Notification.requestPermission());
  }

  return (
    <div className="card space-y-1">
      <Toggle checked={s.enabled} onChange={set('enabled')} label={t('set.notif.enabled')} />
      <Toggle checked={s.new_message} onChange={set('new_message')} label={t('set.notif.message')} />
      <Toggle checked={s.friend_request} onChange={set('friend_request')} label={t('set.notif.friend')} />
      <Toggle checked={s.room_invite} onChange={set('room_invite')} label={t('set.notif.room')} />
      <Toggle checked={s.ai_complete} onChange={set('ai_complete')} label={t('set.notif.ai')} />
      <Toggle checked={s.sound} onChange={set('sound')} label={t('set.notif.sound')} />
      <div className="grid grid-cols-2 gap-3 pt-3">
        <Field label={t('set.notif.dndStart')}><input type="time" className="input" value={dnd.start || ''} onChange={(e) => setS({ ...s, do_not_disturb: { ...dnd, start: e.target.value } })} /></Field>
        <Field label={t('set.notif.dndEnd')}><input type="time" className="input" value={dnd.end || ''} onChange={(e) => setS({ ...s, do_not_disturb: { ...dnd, end: e.target.value } })} /></Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-4">
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? <Spinner className="text-white" /> : t('common.save')}</button>
        {perm !== 'unsupported' && perm !== 'granted' && (
          <button className="btn-secondary" onClick={askPermission} disabled={perm === 'denied'}>{perm === 'denied' ? t('set.notif.browserDenied') : t('set.notif.browser')}</button>
        )}
        {perm === 'granted' && <span className="text-sm text-emerald-500">{t('set.notif.browserOn')}</span>}
      </div>
    </div>
  );
}

/* ---------------- Gizlilik ---------------- */
function PrivacyTab() {
  const t = usePrefs().t;
  const toast = useToast();
  const [s, setS] = useState<{ profile_visibility: string; show_last_seen: boolean; show_online_status: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/settings/privacy').then(setS).catch((e) => toast.err(e.message)); }, []);
  if (!s) return <Loading />;
  async function save() {
    setBusy(true);
    try { setS(await api.put('/settings/privacy', s)); toast.ok(t('common.saved')); } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="card space-y-3">
      <Field label={t('set.privacy.visibility')}>
        <select className="input" value={s.profile_visibility} onChange={(e) => setS({ ...s, profile_visibility: e.target.value })}>
          <option value="public">{t('set.privacy.public')}</option><option value="friends">{t('set.privacy.friends')}</option><option value="private">{t('set.privacy.private')}</option>
        </select>
      </Field>
      <Toggle checked={s.show_last_seen} onChange={(v) => setS({ ...s, show_last_seen: v })} label={t('set.privacy.lastSeen')} />
      <Toggle checked={s.show_online_status} onChange={(v) => setS({ ...s, show_online_status: v })} label={t('set.privacy.online')} />
      <button className="btn-primary" onClick={save} disabled={busy}>{busy ? <Spinner className="text-white" /> : t('common.save')}</button>
    </div>
  );
}

/* ---------------- Güvenlik ---------------- */
function SecurityTab() {
  const t = usePrefs().t;
  const toast = useToast();
  const { logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<{ current_session: SessionItem | null; other_sessions: SessionItem[] } | null>(null);
  const [sessErr, setSessErr] = useState(false);

  async function loadSessions() {
    try { setSessions(await api.get('/settings/sessions')); setSessErr(false); } catch { setSessErr(true); }
  }
  useEffect(() => { loadSessions(); }, []);

  async function change() {
    if (f.next.length < 6) return toast.err(t('auth.passwordShort'));
    if (f.next !== f.confirm) return toast.err(t('auth.passwordMismatch'));
    setBusy(true);
    try {
      await api.post('/auth/change-password', { current_password: f.current, new_password: f.next });
      toast.ok(t('set.security.changed'));
      await logout(); nav('/login');
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  async function endSession(id: number) {
    try { await api.del(`/settings/sessions/${id}`); loadSessions(); } catch (e: any) { toast.err(e.message); }
  }

  async function endOthers() {
    try { await api.del('/settings/sessions'); toast.ok(t('common.saved')); loadSessions(); } catch (e: any) { toast.err(e.message); }
  }

  async function logoutAll() {
    if (!confirm(t('set.security.confirmLogoutAll'))) return;
    try { await api.post('/auth/logout/all'); await logout(); nav('/login'); } catch (e: any) { toast.err(e.message); }
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <h2 className="font-semibold">{t('set.security.changePassword')}</h2>
        <Field label={t('set.security.current')}><input type="password" className="input" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" /></Field>
        <Field label={t('set.security.new')}><input type="password" className="input" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} autoComplete="new-password" /></Field>
        <Field label={t('auth.confirmPassword')}><input type="password" className="input" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="new-password" /></Field>
        <p className="text-xs text-slate-500">{t('set.security.relogin')}</p>
        <button className="btn-primary" onClick={change} disabled={busy || !f.current || !f.next}>{busy ? <Spinner className="text-white" /> : t('set.security.changePassword')}</button>
      </div>

      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t('set.security.sessions')}</h2>
          <div className="flex gap-2">
            <button className="btn-secondary !py-1" onClick={endOthers}>{t('set.security.endOthers')}</button>
            <button className="btn-ghost !py-1 text-red-500" onClick={logoutAll}><LogOut className="h-4 w-4" /> {t('set.security.logoutAll')}</button>
          </div>
        </div>
        {sessErr ? <p className="text-sm text-slate-500">—</p> : !sessions ? <Loading /> : (
          <div className="space-y-2">
            {[sessions.current_session, ...sessions.other_sessions].filter(Boolean).map((s, i) => (
              <div key={s!.id} className="flex items-center gap-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
                <Laptop className="h-5 w-5 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s!.device_name || s!.device_type || '—'} {i === 0 && <span className="ml-1 rounded bg-emerald-500 px-1.5 text-[10px] text-white">{t('set.security.current2')}</span>}</div>
                  <div className="text-xs text-slate-500">{s!.ip_address} · {formatDate(s!.last_active)}</div>
                </div>
                {i > 0 && <button className="btn-ghost !p-1.5 text-red-500" onClick={() => endSession(s!.id)}><Trash2 className="h-4 w-4" /></button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Veri ve depolama ---------------- */
function DataTab() {
  const t = usePrefs().t;
  const toast = useToast();
  const { logout } = useAuth();
  const nav = useNavigate();
  const [usage, setUsage] = useState<any>(null);
  const [delOpen, setDelOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/storage/usage').then(setUsage).catch(() => {});
  useEffect(() => { load(); }, []);

  async function clearCache() {
    try { const r = await api.post('/storage/clear-cache'); toast.ok(`${r.message} (${r.cleaned_files})`); load(); } catch (e: any) { toast.err(e.message); }
  }

  async function exportData() {
    try {
      const data = await api.get('/storage/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'eduverse-export.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (e: any) { toast.err(e.message); }
  }

  async function deleteNotes() {
    if (!confirm(t('set.data.confirmNotes'))) return;
    try { const r = await api.del('/storage/all-notes'); toast.ok(r.message); load(); } catch (e: any) { toast.err(e.message); }
  }

  async function deleteAccount() {
    setBusy(true);
    try { await api.del('/auth/me', { password: pw }); await logout(); nav('/login'); }
    catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <h2 className="font-semibold">{t('files.storage')}</h2>
        {usage && (
          <>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full bg-brand-500" style={{ width: `${Math.min(100, usage.percentage)}%` }} /></div>
            <p className="text-sm text-slate-500">{formatBytes(usage.used)} / {formatBytes(usage.limit)} · {usage.files_count} {t('nav.files').toLowerCase()} · {usage.notes_count} {t('nav.notes').toLowerCase()}</p>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={clearCache}>{t('set.data.clearCache')}</button>
          <button className="btn-secondary" onClick={exportData}><Download className="h-4 w-4" /> {t('set.data.export')}</button>
        </div>
      </div>

      <div className="card space-y-3 border-red-500/40">
        <h2 className="font-semibold text-red-500">{t('set.data.danger')}</h2>
        <div className="flex flex-wrap gap-2">
          <button className="btn-danger" onClick={deleteNotes}>{t('set.data.deleteNotes')}</button>
          <button className="btn-danger" onClick={() => setDelOpen(true)}>{t('set.data.deleteAccount')}</button>
        </div>
      </div>

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title={t('set.data.deleteAccount')}>
        <p className="mb-3 text-sm text-slate-500">{t('set.data.deleteWarn')}</p>
        <Field label={t('auth.password')}><input type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <button className="btn-danger mt-4 w-full" onClick={deleteAccount} disabled={busy || !pw}>{busy ? <Spinner className="text-white" /> : t('set.data.deleteConfirm')}</button>
      </Modal>
    </div>
  );
}
