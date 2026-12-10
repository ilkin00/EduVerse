import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { fmtMoney } from '../../lib/billing';
import type { AdminPayment } from '../../lib/types';
import { Empty, Loading, PageHeader } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../lib/utils';

export default function AdminPayments() {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [rows, setRows] = useState<AdminPayment[] | null>(null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    setRows(null);
    api.get<AdminPayment[]>('/admin/payments', { status, limit: 200 }).then(setRows).catch((e) => { toast.err(e.message); setRows([]); });
    // eslint-disable-next-line
  }, [status]);
  return (
    <div>
      <PageHeader title={t('adm.payments')} actions={
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('common.all')}</option>
          <option value="paid">paid</option><option value="pending">pending</option><option value="canceled">canceled</option>
        </select>} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty title={t('adm.empty')} /> : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs text-slate-500 dark:bg-slate-800">
              <tr>{['adm.pay.user', 'pay.plan', 'adm.pay.status', 'pay.price', 'sub.total', 'adm.pay.provider', 'adm.pay.date'].map((k) => <th key={k} className="px-3 py-2">{t(k)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2">@{r.username}</td>
                  <td className="px-3 py-2">{r.plan} · {r.period}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs text-white ${r.status === 'paid' ? 'bg-emerald-500' : r.status === 'pending' ? 'bg-amber-500' : 'bg-slate-400'}`}>{r.status}</span></td>
                  <td className="px-3 py-2">{fmtMoney(r.original_amount, r.currency, lang)}</td>
                  <td className="px-3 py-2 font-medium">{fmtMoney(r.amount, r.currency, lang)}{r.discount_percent > 0 && <span className="ml-1 text-xs text-slate-500">(-{r.discount_percent}%)</span>}</td>
                  <td className="px-3 py-2">{r.provider || '—'}</td>
                  <td className="px-3 py-2">{formatDate(r.paid_at || r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
