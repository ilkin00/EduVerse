import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Field, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';

export default function Login() {
  const t = useT();
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as any;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const u = await login(username.trim(), password);
      nav(u.role === 'admin' ? '/admin' : (loc.state?.from || '/'), { replace: true });
    } catch (err: any) {
      setError(err.status === 401 ? t('auth.badCredentials') : err.message);
    } finally { setBusy(false); }
  }

  return (
    <AuthShell title={t('auth.login')}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('auth.username')}>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required autoComplete="username" />
        </Field>
        <Field label={t('auth.password')}>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner className="text-white" /> : t('auth.login')}</button>
        <p className="text-center text-sm text-slate-500">
          {t('auth.noAccount')} <Link to="/register" className="font-medium text-brand-500 hover:underline">{t('auth.register')}</Link>
        </p>
      </form>
    </AuthShell>
  );
}
