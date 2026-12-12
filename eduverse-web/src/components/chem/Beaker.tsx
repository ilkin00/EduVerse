import { pretty } from '../../lib/lab';

interface Props {
  fill: number;            // 0..1 sıvı seviyesi
  color: string;           // sıvı rengi
  opacity?: number;
  precip?: { hex: string; amount: number }[];   // dipte katı katmanlar (amount 0..1)
  gas?: boolean;
  tempC?: number | null;
  volumeMl?: number | null;
  label?: string;
}

/** SVG beher: sıvı, dipteki çökelek/biriken katı, kabarcıklar ve termometre. */
export default function Beaker({ fill, color, opacity = 0.85, precip = [], gas, tempC, volumeMl, label }: Props) {
  const top = 38, bottom = 214, h = bottom - top;
  const level = Math.max(0.04, Math.min(0.92, fill));
  const y = bottom - h * level;
  let py = bottom;
  const layers = precip.slice(0, 3).map((p, i) => { const ph = 5 + 34 * Math.min(1, p.amount); py -= ph; return { ...p, y: py, h: ph, i }; });
  const bubbles = gas ? [0, 1, 2, 3, 4, 5] : [];
  const tfrac = tempC == null ? 0.3 : Math.max(0.05, Math.min(1, (tempC - 0) / 100));
  return (
    <svg viewBox="0 0 240 250" className="mx-auto w-full max-w-[260px]" role="img" aria-label={label || 'beaker'}>
      <defs>
        <clipPath id="bk-in"><path d="M52 38 L52 206 Q52 214 60 214 L148 214 Q156 214 156 206 L156 38 Z" /></clipPath>
        <linearGradient id="bk-glass" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".25" /></linearGradient>
      </defs>
      <g clipPath="url(#bk-in)">
        <rect x="50" y={y} width="108" height={bottom - y + 2} fill={color} opacity={opacity} style={{ transition: 'all .6s' }} />
        <rect x="50" y={y} width="108" height="4" fill="#fff" opacity=".35" />
        {layers.map((l) => <rect key={l.i} x="50" y={l.y} width="108" height={l.h} fill={l.hex} opacity=".95" />)}
        {bubbles.map((b) => (
          <circle key={b} cx={66 + b * 15} cy={bottom - 12} r={2 + (b % 3)} fill="#fff" opacity=".7">
            <animate attributeName="cy" from={bottom - 14} to={y + 2} dur={`${1.4 + (b % 3) * 0.5}s`} begin={`${b * 0.25}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values=".8;.8;0" dur={`${1.4 + (b % 3) * 0.5}s`} begin={`${b * 0.25}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </g>
      <path d="M52 30 L52 206 Q52 214 60 214 L148 214 Q156 214 156 206 L156 30" fill="url(#bk-glass)" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-slate-400" />
      <path d="M46 30 L60 30 M148 30 L162 30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-slate-400" />
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <g key={f} className="text-slate-400"><line x1="52" x2={f === 0.4 || f === 0.8 ? 70 : 62} y1={bottom - h * f} y2={bottom - h * f} stroke="currentColor" strokeWidth="1.5" /></g>
      ))}
      {/* termometre */}
      <rect x="184" y="48" width="9" height="150" rx="4.5" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400" />
      <rect x="186.5" y={198 - 148 * tfrac} width="4" height={148 * tfrac} fill="#ef4444" style={{ transition: 'all .6s' }} />
      <circle cx="188.5" cy="206" r="9" fill="#ef4444" />
      {tempC != null && <text x="188" y="236" textAnchor="middle" fontSize="12" fill="currentColor" className="text-slate-500">{tempC.toFixed(1)}°C</text>}
      {volumeMl != null && <text x="104" y="238" textAnchor="middle" fontSize="12" fill="currentColor" className="text-slate-500">{Math.round(volumeMl)} mL</text>}
    </svg>
  );
}

export function FormulaText({ f }: { f: string }) { return <span>{pretty(f)}</span>; }
