import { Check, X } from 'lucide-react';
import { usePrefs } from '../context/PrefsContext';
import { fmtMoney, limitLines, planPrice } from '../lib/billing';
import type { Period, PlanInfo } from '../lib/types';
import { cn } from '../lib/utils';

interface Props {
  plans: PlanInfo[];
  value: string;
  onChange: (id: string) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  currentPlan?: string;
  compact?: boolean;
}

export default function PlanPicker({ plans, value, onChange, period, onPeriod, currentPlan, compact }: Props) {
  const { t, lang } = usePrefs();
  return (
    <div>
      <div className="mb-3 inline-flex rounded-lg bg-slate-200 p-1 text-sm dark:bg-slate-800">
        {(['monthly', 'yearly'] as Period[]).map((p) => (
          <button key={p} type="button" onClick={() => onPeriod(p)}
            className={cn('rounded-md px-3 py-1 font-medium transition', period === p ? 'bg-white shadow dark:bg-slate-950' : 'text-slate-600 dark:text-slate-300')}>
            {t(p === 'monthly' ? 'sub.monthly' : 'sub.yearly')}
          </button>
        ))}
      </div>
      <div className={cn('grid gap-3', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-4')}>
        {plans.map((p) => {
          const price = planPrice(p, period);
          const selected = value === p.id;
          return (
            <button key={p.id} type="button" onClick={() => onChange(p.id)}
              className={cn('rounded-xl border-2 p-4 text-left transition',
                selected ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20' : 'border-slate-200 hover:border-brand-300 dark:border-slate-700')}>
              <div className="flex items-center justify-between">
                <span className="text-base font-semibold">{p.name}</span>
                {currentPlan === p.id && <span className="rounded-full bg-emerald-500 px-2 text-xs text-white">{t('sub.current')}</span>}
              </div>
              <div className="mt-1 text-xl font-bold">
                {price > 0 ? fmtMoney(price, p.currency, lang) : t('sub.free')}
                {price > 0 && <span className="text-xs font-normal text-slate-500"> {t(period === 'monthly' ? 'sub.perMonth' : 'sub.perYear')}</span>}
              </div>
              <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {limitLines(p.limits).map((l) => (
                  <li key={l.key} className="flex items-start gap-1.5">
                    {l.ok ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    <span>{t(l.key, l.vars)}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}
