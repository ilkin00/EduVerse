import { useRef } from 'react';

interface Props { value: string; onChange: (v: string) => void; onRun?: () => void; minRows?: number; readOnly?: boolean }

/** Hafif kod editörü: satır numaraları, Tab ile girinti, Ctrl/Cmd+Enter ile çalıştır. */
export default function CodeEditor({ value, onChange, onRun, minRows = 16, readOnly }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = Math.max(minRows, value.split('\n').length);
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); onRun?.(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget; const s = el.selectionStart; const t = el.selectionEnd;
      const next = value.slice(0, s) + '    ' + value.slice(t);
      onChange(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 4; });
    }
  };
  return (
    <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-slate-50 font-mono text-sm dark:border-slate-700 dark:bg-slate-900">
      <div ref={gutter} aria-hidden className="select-none overflow-hidden bg-slate-100 px-2 py-2 text-right text-slate-400 dark:bg-slate-800" style={{ lineHeight: '1.5rem' }}>
        {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <textarea ref={ta} value={value} readOnly={readOnly} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off"
        rows={lines} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
        onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
        className="min-w-0 flex-1 resize-none overflow-x-auto bg-transparent px-3 py-2 outline-none"
        style={{ lineHeight: '1.5rem', tabSize: 4 }} />
    </div>
  );
}
