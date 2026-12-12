// Lab modülü: ortak tipler ve küçük yardımcılar.
export interface LabItem {
  slug: string; category: string; status: 'available' | 'coming_soon'; version: string; min_plan: string; price: number;
  icon: string; color: string; name: string; tagline: string; description: string; features: string[]; tags: string[]; author: string;
  api_prefix: string; installed?: boolean; installed_at?: string | null; last_opened_at?: string | null;
  can_install?: boolean; locked_by_plan?: boolean; required_plan?: string; installs?: number;
}

export interface Substance {
  id: string; formula: string; kind: string; name: string; names: Record<string, string>; molar_mass: number;
  forms: string[]; hazards: string[]; note?: string; max_conc_mol_l: number; solubility_g_per_100g_water?: number | null;
}

export interface ReagentRow {
  key: number; substance: string; form: string; volume_ml: string; concentration_m: string; mass_g: string; moles: string;
}

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
const SUPS: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };

/** "SO4^2-" → "SO₄²⁻", "CuSO4.5H2O" → "CuSO₄·5H₂O" */
export function pretty(f: string): string {
  if (!f) return '';
  const [main, charge] = f.split('^');
  const body = main.split('.').map((part) =>
    part.replace(/([A-Za-z)\]])(\d+)/g, (_m, a, d) => a + d.split('').map((c: string) => SUBS[+c]).join(''))).join('·');
  return body + (charge ? charge.split('').map((c) => SUPS[c] ?? c).join('') : '');
}

let rk = 1;
export const newReagent = (substance = '', form = 'solution'): ReagentRow => ({
  key: rk++, substance, form, volume_ml: form === 'liquid' ? '50' : '50', concentration_m: '0.1', mass_g: '1', moles: '0.01',
});

export function reagentFromRequest(r: any): ReagentRow {
  return {
    key: rk++, substance: r.substance, form: r.form || 'solution',
    volume_ml: String(r.volume_ml ?? 50), concentration_m: String(r.concentration_m ?? 0.1), mass_g: String(r.mass_g ?? 1), moles: String(r.moles ?? 0.01),
  };
}

export function reagentToRequest(r: ReagentRow): any {
  const o: any = { substance: r.substance, form: r.form };
  if (r.form === 'solution') { o.volume_ml = +r.volume_ml; o.concentration_m = +r.concentration_m; }
  else if (r.form === 'liquid') o.volume_ml = +r.volume_ml;
  else if (r.form === 'solid') o.mass_g = +r.mass_g;
  else if (r.form === 'gas') o.moles = +r.moles;
  return o;
}

export function fmt(n: any, d = 3): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const v = Number(n);
  if (v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5)) return v.toExponential(2);
  return String(+v.toFixed(d));
}

export const KIND_ORDER = ['acid', 'base', 'salt', 'metal', 'oxide', 'gas', 'solvent', 'neutral'];
export const HAZARD_ICON: Record<string, string> = { GHS01: '💥', GHS02: '🔥', GHS03: '⭕', GHS05: '☣', GHS06: '☠', GHS07: '❗', GHS08: '⚕', GHS09: '🐟' };
