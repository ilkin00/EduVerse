import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard } from 'lucide-react';
import { api } from '../lib/api';
import { fmtMoney } from '../lib/billing';
import type { PaymentInfo } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Loading, PageHeader, Spinner } from '../components/ui';

export default function Payment() {
  const { id } = useParams();
  const { t, lang } = usePrefs();
  const { refreshUser, setAfterAuth } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [p, setP] = useState<PaymentInfo | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setAfterAuth(null);
    api.get<PaymentInfo>(`/payments/${id}`).then(setP).catch(() => setMissing(true));
  }, [id, setAfterAuth]);

  async function run(kind: string, fn: () => Promise<any>) {
    setBusy(kind); setNote('');
    try { await fn(); } catch (e: any) { setNote(e.status === 501 ? t('pay.soon') : e.message); } finally { setBusy(''); }
  }

  const apply = () => run('promo', async () => {
    const r = await api.post<PaymentInfo>(`/payments/${id}/promo`, { code });
    setP(r);
    if (r.status === 'paid') { await refreshUser(); toast.ok(t('pay.free')); }
  });
  const pay = () => run('pay', async () => {
    const r = await api.post<{ redirect_url: string }>(`/payments/${id}/pay`);
    window.location.href = r.redirect_url;
  });
  const dev = () => run('dev', async () => {
    setP(await api.post<PaymentInfo>(`/payments/${id}/dev-confirm`));
    await refreshUser();
    toast.ok(t('pay.paid'));
  });

  if (missing) return <p className="py-16 text-center text-slate-500">{t('pay.notFound')}</p>;
  if (!p) return <Loading />;
  const done = p.status === 'paid';
  const money = (n: number) => fmtMoney(n, p.currency, lang);

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={t('pay.title')} />
      <div className="card space-y-3">
        {done ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
            <p className="font-medium">{p.amount === 0 ? t('pay.free') : t('pay.paid')}</p>
            <button className="btn-primary mt-2" onClick={() => nav('/subscription', { replace: true })}>{t('nav.subscription')}</button>
          </div>
        ) : p.status === 'canceled' ? (
          <p className="text-sm text-slate-500">{t('pay.canceled')}</p>
        ) : (
          <>
            <Row label={t('pay.plan')} value={`${p.plan.toUpperCase()} · ${t(p.period === 'monthly' ? 'sub.monthly' : 'sub.yearly')}`} />
            <Row label={t('pay.price')} value={money(p.original_amount)} />
            {p.discount_percent > 0 && <Row label={t('pay.discount')} value={`-${p.discount_percent}%`} />}
            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-lg font-bold dark:border-slate-800">
              <span>{t('sub.total')}</span><span>{money(p.amount)}</span>
            </div>

            <div>
              <label className="label">{t('sub.promo')}</label>
              <div className="flex gap-2">
                <input className="input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="EDU-XXXXXX" />
                <button className="btn-secondary shrink-0" onClick={apply} disabled={!code.trim() || !!busy}>
                  {busy === 'promo' ? <Spinner /> : t('sub.promoApply')}
                </button>
              </div>
            </div>

            <button className="btn-primary w-full" onClick={pay} disabled={!!busy}>
              {busy === 'pay' ? <Spinner className="text-white" /> : <><CreditCard className="h-4 w-4" /> {t('pay.pay')}</>}
            </button>
            {p.dev_mode && (
              <button className="btn-secondary w-full" onClick={dev} disabled={!!busy}>
                {busy === 'dev' ? <Spinner /> : t('pay.dev')}
              </button>
            )}
            {note && <p className="text-sm text-amber-600">{note}</p>}
            <p className="text-center text-xs text-slate-500">{t('pay.later')}</p>
            <Link to="/" className="block text-center text-sm text-brand-500 hover:underline">{t('pay.skip')}</Link>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-sm"><span className="text-slate-500">{label}</span><span className="font-medium">{value}</span></div>;
}
