import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import PlanPicker from '../components/PlanPicker';
import PromoBox from '../components/PromoBox';
import { Field, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useT } from '../context/PrefsContext';
import { api } from '../lib/api';
import { fmtMoney, planPrice } from '../lib/billing';
import type { Period, PlanInfo, PromoQuote } from '../lib/types';

export default function Register() {
  const t = useT();
  const { register, setAfterAuth } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [f, setF] = useState({ email: '', username: '', full_name: '', password: '', confirm: '' });
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [plan, setPlan] = useState('free');
  const [period, setPeriod] = useState<Period>('monthly');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState<PromoQuote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    setAfterAuth(null);
    api.get<{ plans: PlanInfo[] }>('/plans').then((r) => setPlans(r.plans)).catch(() => {});
  }, [setAfterAuth]);

  const chosen = plans.find((p) => p.id === plan);
  const paid = plan !== 'free';
  const price = chosen ? planPrice(chosen, period) : 0;
  const shown = quote && paid ? quote.amount : price;

  function next(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (f.password.length < 6) return setError(t('auth.passwordShort'));
    if (f.password !== f.confirm) return setError(t('auth.passwordMismatch'));
    setStep(2);
  }

  async function submit() {
    setError('');
    setBusy(true);
    try {
      const res = await register({
        email: f.email.trim(), username: f.username.trim(), full_name: f.full_name.trim() || undefined, password: f.password,
        plan, period, promo_code: paid && code.trim() ? code.trim() : undefined,
      });
      // Ücretli paket: ödeme sayfasına (AuthContext afterAuth zaten ayarladı)
      nav(res.payment_required && res.payment_id ? `/pay/${res.payment_id}` : '/', { replace: true });
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  if (step === 2) {
    return (
      <AuthShell title={t('auth.choosePlan')}>
        <p className="mb-3 text-sm text-slate-500">{t('auth.planHint')}</p>
        {plans.length === 0 ? <div className="flex justify-center py-8"><Spinner /></div> : (
          <div className="space-y-4">
            <PlanPicker compact plans={plans} value={plan} onChange={(id) => { setPlan(id); setQuote(null); }} period={period}
              onPeriod={(p) => { setPeriod(p); setQuote(null); }} />
            {paid && <PromoBox plan={plan} period={period} code={code} onCode={setCode} onQuote={setQuote} />}
            {paid && (
              <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
                <span>{t('sub.total')}</span>
                <span className="font-semibold">{shown === 0 ? t('sub.free') : fmtMoney(shown, chosen?.currency, undefined)}</span>
              </div>
            )}
          </div>
        )}
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-secondary" onClick={() => setStep(1)} disabled={busy}>{t('common.back')}</button>
          <button type="button" className="btn-primary flex-1" onClick={submit} disabled={busy || plans.length === 0}>
            {busy ? <Spinner className="text-white" /> : paid && shown > 0 ? t('auth.createAndPay') : t('auth.register')}
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.register')}>
      <form onSubmit={next} className="space-y-3">
        <Field label={t('auth.fullName')}><input className="input" value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label={t('auth.username')}><input className="input" value={f.username} onChange={set('username')} required minLength={3} maxLength={50} autoComplete="username" /></Field>
        <Field label={t('auth.email')}><input className="input" type="email" value={f.email} onChange={set('email')} required autoComplete="email" /></Field>
        <Field label={t('auth.password')}><input className="input" type="password" value={f.password} onChange={set('password')} required autoComplete="new-password" /></Field>
        <Field label={t('auth.confirmPassword')}><input className="input" type="password" value={f.confirm} onChange={set('confirm')} required autoComplete="new-password" /></Field>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button className="btn-primary w-full">{t('auth.next')}</button>
        <p className="text-center text-sm text-slate-500">
          {t('auth.haveAccount')} <Link to="/login" className="font-medium text-brand-500 hover:underline">{t('auth.login')}</Link>
        </p>
      </form>
    </AuthShell>
  );
}
