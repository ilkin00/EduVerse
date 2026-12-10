import { FormEvent, useEffect, useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import type { PromoCodeRow } from '../../lib/types';
import { Empty, Field, Loading, Modal, PageHeader, Spinner } from '../../components/ui';
import { usePrefs } from '../../context/PrefsContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../lib/utils';

const PAID = ['premium', 'pro', 'edu'];

export default function AdminPromos() {
  const { t } = usePrefs();
  const toast = useToast();
  const [rows, setRows] = useState<PromoCodeRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ code: '', percent: '100', max_uses: '', expires_at: '', note: '', plans: [] as string[] });

  const load = () => api.get<PromoCodeRow[]>('/admin/promo-codes').then(setRows).catch((e) => { toast.err(e.message); setRows([]); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post<PromoCodeRow>('/admin/promo-codes', {
        code: f.code.trim() || undefined,
        percent: Number(f.percent),
        max_uses: f.max_uses ? Number(f.max_uses) : undefined,
        expires_at: f.expires_at ? new Date(f.expires_at + 'T23:59:59').toISOString() : undefined,
        plans: f.plans.length ? f.plans : undefined,
        note: f.note.trim() || undefined,
      });
      toast.ok(`${t('adm.promo.created')}: ${r.code}`);
      setOpen(false);
      setF({ code: '', percent: '100', max_uses: '', expires_at: '', note: '', plans: [] });
      load();
    } catch (err: any) { toast.err(err.message); } finally { setBusy(false); }
  }

  async function toggle(p: PromoCodeRow) {
    try {
      await api.put(`/admin/promo-codes/${p.id}`, { active: !p.active });
      load();
    } catch (e: any) { toast.err(e.message); }
  }

  const copy = (c: string) => { try { navigator.clipboard.writeText(c); toast.ok(c); } catch { /* ignore */ } };
  const togglePlan = (id: string) => setF({ ...f, plans: f.plans.includes(id) ? f.plans.filter((x) => x !== id) : [...f.plans, id] });

  return (
    <div>
      <PageHeader title={t('adm.promos')} actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> {t('adm.promo.create')}</button>} />
      {!rows ? <Loading /> : rows.length === 0 ? <Empty title={t('adm.empty')} /> : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs text-slate-500 dark:bg-slate-800">
              <tr>{['adm.promo.codeCol', 'adm.promo.percent', 'adm.promo.used', 'adm.promo.expires', 'adm.promo.plans', 'adm.promo.note', 'adm.pay.status', ''].map((k, i) => <th key={i} className="px-3 py-2">{k && t(k)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <button className="inline-flex items-center gap-1 hover:text-brand-500" onClick={() => copy(p.code)}>{p.code} <Copy className="h-3 w-3" /></button>
                  </td>
                  <td className="px-3 py-2">{p.percent === 100 ? t('adm.promo.free') : `%${p.percent}`}</td>
                  <td className="px-3 py-2">{p.used_count}{p.max_uses ? ` / ${p.max_uses}` : ''}</td>
                  <td className="px-3 py-2">{p.expires_at ? formatDate(p.expires_at, false) : '—'}</td>
                  <td className="px-3 py-2">{p.plans?.join(', ') || t('common.all')}</td>
                  <td className="px-3 py-2 text-slate-500">{p.note || ''}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs text-white ${p.active ? 'bg-emerald-500' : 'bg-slate-400'}`}>{t(p.active ? 'adm.promo.active' : 'adm.promo.inactive')}</span></td>
                  <td className="px-3 py-2 text-right"><button className="btn-ghost !py-1 text-xs" onClick={() => toggle(p)}>{t(p.active ? 'adm.promo.disable' : 'adm.promo.enable')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t('adm.promo.create')}>
        <form onSubmit={create} className="space-y-3">
          <Field label={t('adm.promo.code')}><input className="input uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="EDU-..." /></Field>
          <Field label={t('adm.promo.percent')}>
            <input className="input" type="number" min={1} max={100} required value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} />
            {f.percent === '100' && <p className="mt-1 text-xs text-emerald-600">{t('adm.promo.hundredHint')}</p>}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('adm.promo.maxUses')}><input className="input" type="number" min={1} value={f.max_uses} onChange={(e) => setF({ ...f, max_uses: e.target.value })} /></Field>
            <Field label={t('adm.promo.expires')}><input className="input" type="date" value={f.expires_at} onChange={(e) => setF({ ...f, expires_at: e.target.value })} /></Field>
          </div>
          <Field label={t('adm.promo.plans')}>
            <div className="flex flex-wrap gap-3 text-sm">
              {PAID.map((id) => (
                <label key={id} className="flex items-center gap-1"><input type="checkbox" checked={f.plans.includes(id)} onChange={() => togglePlan(id)} /> {id}</label>
              ))}
            </div>
          </Field>
          <Field label={t('adm.promo.note')}><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner className="text-white" /> : t('common.save')}</button>
        </form>
      </Modal>
    </div>
  );
}
