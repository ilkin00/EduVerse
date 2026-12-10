import { ReactNode, useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { cn, initials } from '../lib/utils';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand-500', className)} />;
}

export function Loading() {
  return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>;
}

export function Empty({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center text-slate-500">
      {icon}
      <p className="font-medium">{title}</p>
      {hint && <p className="text-sm">{hint}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className={cn('card max-h-[90vh] w-full overflow-y-auto', wide ? 'max-w-3xl' : 'max-w-md')} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn-ghost !p-1" onClick={onClose}><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Avatar({ name, src, size = 36, online }: { name?: string | null; src?: string | null; size?: number; online?: boolean | null }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-brand-600 font-semibold text-white"
          style={{ fontSize: size * 0.38 }}>
          {initials(name)}
        </div>
      )}
      {online !== undefined && online !== null && (
        <span className={cn('absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900',
          online ? 'bg-emerald-500' : 'bg-slate-400')} />
      )}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; badge?: number }[] }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-slate-200 p-1 dark:bg-slate-800">
      {items.map((i) => (
        <button key={i.id} onClick={() => onChange(i.id)}
          className={cn('flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition',
            value === i.id ? 'bg-white shadow dark:bg-slate-950' : 'text-slate-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-slate-700/50')}>
          {i.label}
          {!!i.badge && <span className="rounded-full bg-red-500 px-1.5 text-xs text-white">{i.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand-600' : 'bg-slate-400 dark:bg-slate-600')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}
