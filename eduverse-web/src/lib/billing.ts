import type { PlanInfo, PlanLimits, Period } from './types';
import { formatBytes } from './utils';

export function fmtMoney(amount: number, currency = 'RUB', locale?: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function planPrice(p: PlanInfo, period: Period): number {
  return period === 'yearly' ? p.price_yearly : p.price_monthly;
}

/** Bir paketin özellik satırları (çeviri anahtarı + değişkenler) */
export function limitLines(l: PlanLimits): { key: string; vars?: Record<string, string | number>; ok: boolean }[] {
  return [
    { key: l.ai ? 'sub.f.ai' : 'sub.f.noAi', ok: l.ai },
    { key: 'sub.f.storage', vars: { n: l.storage_bytes ? formatBytes(l.storage_bytes) : '∞' }, ok: true },
    { key: 'sub.f.participants', vars: { n: l.room_participants }, ok: true },
    { key: 'sub.f.rooms', vars: { n: l.concurrent_rooms }, ok: true },
    { key: l.export_quality === 'full' ? 'sub.f.exportFull' : 'sub.f.exportLow', ok: l.export_quality === 'full' },
    { key: 'sub.f.api', vars: { n: l.rate_limit }, ok: true },
  ];
}
