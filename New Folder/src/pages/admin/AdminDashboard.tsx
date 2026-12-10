import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { fmtMoney } from '../../lib/billing';
import type { AdminStats } from '../../lib/types';
import { Loading, PageHeader } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';

export default function AdminDashboard() {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [s, setS] = useState<AdminStats | null>(null);
  useEffect(() => { api.get<AdminStats>('/admin/stats').then(setS).catch((e) => toast.err(e.message)); /* eslint-disable-next-line */ }, []);
  if (!s) return <Loading />;
  const cards = [
    { l: t('adm.users'), v: s.total_users },
    { l: t('adm.revenue'), v: fmtMoney(s.revenue, s.currency, lang) },
    { l: t('adm.paidCount'), v: s.paid_payments },
    { l: t('adm.pendingCount'), v: s.pending_payments },
    { l: t('adm.promos'), v: s.promo_total },
    { l: t('adm.redemptions'), v: s.promo_redemptions },
  ];
  return (
    <div>
      <PageHeader title={t('adm.dashboard')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.l} className="card"><div className="text-xs text-slate-500">{c.l}</div><div className="text-2xl font-bold">{c.v}</div></div>
        ))}
      </div>
      <h2 className="mb-2 mt-6 text-lg font-semibold">{t('adm.byPlan')}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(s.users_by_plan).map(([k, v]) => (
          <div key={k} className="card"><div className="text-xs uppercase text-slate-500">{k}</div><div className="text-2xl font-bold">{v}</div></div>
        ))}
      </div>
    </div>
  );
}
