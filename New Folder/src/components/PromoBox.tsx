import { useState } from 'react';
import { api } from '../lib/api';
import { fmtMoney } from '../lib/billing';
import type { Period, PromoQuote } from '../lib/types';
import { usePrefs } from '../context/PrefsContext';
import { Spinner } from './ui';

/** Promokod girişi: plan/period için indirimli fiyatı önizler (hesap gerekmez). */
export default function PromoBox({ plan, period, code, onCode, onQuote }: {
  plan: string; period: Period; code: string; onCode: (c: string) => void; onQuote: (q: PromoQuote | null) => void;
}) {
  const { t, lang } = usePrefs();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function check() {
    if (!code.trim()) { onQuote(null); setMsg(null); return; }
    setBusy(true); setMsg(null);
    try {
      const q = await api.post<PromoQuote>('/billing/promo/validate', { plan, period, code: code.trim() });
      onQuote(q);
      setMsg({ ok: true, text: q.free ? t('sub.promoFree') : t('sub.promoOk', { p: q.discount_percent, a: fmtMoney(q.amount, q.currency, lang) }) });
    } catch (e: any) {
      onQuote(null);
      setMsg({ ok: false, text: e.message });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <label className="label">{t('sub.promo')}</label>
      <div className="flex gap-2">
        <input className="input uppercase" value={code} placeholder="EDU-XXXXXX"
          onChange={(e) => { onCode(e.target.value); onQuote(null); setMsg(null); }} />
        <button type="button" className="btn-secondary shrink-0" onClick={check} disabled={busy}>
          {busy ? <Spinner /> : t('sub.promoApply')}
        </button>
      </div>
      {msg && <p className={`mt-1 text-xs ${msg.ok ? 'text-emerald-600' : 'text-red-500'}`}>{msg.text}</p>}
    </div>
  );
}
