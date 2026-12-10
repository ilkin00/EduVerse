import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PlanPicker from '../components/PlanPicker';
import PromoBox from '../components/PromoBox';
import { Loading, PageHeader, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { fmtMoney, planPrice } from '../lib/billing';
import type { BillingMe, PaymentInfo, Period, PlanInfo, PromoQuote } from '../lib/types';
import { formatBytes, formatDate } from '../lib/utils';

export default function Subscription() {
  const { t, lang } = usePrefs();
  const { refreshUser } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [me, setMe] = useState<BillingMe | null>(null);
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [plan, setPlan] = useState('');
  const [period, setPeriod] = useState<Period>('monthly');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState<PromoQuote | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get<BillingMe>('/billing/me'), api.get<{ plans: PlanInfo[] }>('/plans')])
      .then(([m, p]) => { setMe(m); setPlans(p.plans); setPlan(m.plan === 'free' ? 'pro' : m.plan); })
      .catch((e) => toast.err(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!me) return <Loading />;
  const chosen = plans.find((p) => p.id === plan);
  const paid = !!chosen && chosen.id !== 'free';
  const price = chosen ? planPrice(chosen, period) : 0;
  const shown = quote ? quote.amount : price;
  const lim = me.limits.storage_bytes;
  const pct = lim ? Math.min(100, (me.usage.storage_bytes / lim) * 100) : 0;

  async function checkout() {
    if (!paid) return;
    setBusy(true);
    try {
      const r = await api.post<PaymentInfo>('/billing/checkout', { plan, period, promo_code: code.trim() || undefined });
      if (r.status === 'paid') { await refreshUser(); toast.ok(t('pay.free')); nav('/subscription', { replace: true }); setMe(await api.get<BillingMe>('/billing/me')); }
      else nav(`/pay/${r.payment_id}`);
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t('nav.subscription')} subtitle={t('sub.subtitle')} />

      <div className="card mb-6 grid gap-4 md:grid-cols-2">
        <div>
          <div className="text-xs text-slate-500">{t('sub.currentPlan')}</div>
          <div className="text-2xl font-bold">{me.plan_name}</div>
          <div className="text-sm text-slate-500">
            {me.plan === 'free' ? t('sub.noExpiry') : me.expires_at ? t('sub.expires', { d: formatDate(me.expires_at, false) }) : t('sub.noExpiry')}
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>{t('sub.storage')}</span>
            <span>{formatBytes(me.usage.storage_bytes)} / {lim ? formatBytes(lim) : '∞'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className={`h-full ${pct > 90 ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <h2 className="mb-3 text-lg font-semibold">{t('sub.choose')}</h2>
      <PlanPicker plans={plans} value={plan} onChange={(id) => { setPlan(id); setQuote(null); }} period={period}
        onPeriod={(p) => { setPeriod(p); setQuote(null); }} currentPlan={me.plan} />

      {paid && (
        <div className="card mt-4 grid items-end gap-4 md:grid-cols-[1fr_auto]">
          <PromoBox plan={plan} period={period} code={code} onCode={setCode} onQuote={setQuote} />
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-slate-500">{t('sub.total')}</div>
              <div className="text-xl font-bold">{shown === 0 ? t('sub.free') : fmtMoney(shown, chosen?.currency, lang)}</div>
            </div>
            <button className="btn-primary" onClick={checkout} disabled={busy}>
              {busy ? <Spinner className="text-white" /> : me.plan === plan ? t('sub.renew') : t('sub.continue')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
