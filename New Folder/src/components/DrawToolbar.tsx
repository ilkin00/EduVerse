import { useState } from 'react';
import { ArrowUpRight, Brush, Circle, Download, Eraser, Highlighter, Minus, MoreHorizontal, Palette, Pencil, PenTool, Redo2, SprayCan, Sparkles, Square, Trash2, Undo2 } from 'lucide-react';
import { useT } from '../context/PrefsContext';
import { BRUSHES, DrawState, PALETTE, PAPERS, SHAPES, ToolId, isShape } from '../lib/brushes';
import { cn } from '../lib/utils';

const ICONS: Record<ToolId, any> = {
  pen: Pencil, pencil: Pencil, marker: Brush, highlighter: Highlighter, calligraphy: PenTool, spray: SprayCan,
  dashed: MoreHorizontal, neon: Sparkles, rainbow: Palette, eraser: Eraser,
  line: Minus, rect: Square, ellipse: Circle, arrow: ArrowUpRight,
};

interface Props {
  state: DrawState;
  onChange: (patch: Partial<DrawState>) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onClear?: () => void;
  onDownload?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  showPaper?: boolean;
}

export default function DrawToolbar({ state, onChange, onUndo, onRedo, onClear, onDownload, canUndo, canRedo, showPaper }: Props) {
  const t = useT();
  const [recent, setRecent] = useState<string[]>([]);
  const pick = (c: string) => {
    onChange({ color: c, tool: state.tool === 'eraser' ? 'pen' : state.tool });
    setRecent((r) => [c, ...r.filter((x) => x !== c)].slice(0, 6));
  };
  const btn = (id: ToolId) => {
    const Icon = ICONS[id];
    return (
      <button key={id} type="button" title={t(`draw.tool.${id}`)} onClick={() => onChange({ tool: id })}
        className={cn('btn-ghost flex-col !gap-0.5 !px-2 !py-1.5 text-[10px] leading-none', state.tool === id && 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200')}>
        <Icon className="h-4 w-4" />
        <span className="hidden sm:block">{t(`draw.tool.${id}`)}</span>
      </button>
    );
  };
  const swatch = (c: string) => (
    <button key={c} type="button" onClick={() => pick(c)} style={{ background: c }}
      className={cn('h-6 w-6 shrink-0 rounded-full border border-slate-300 dark:border-slate-600', state.color.toLowerCase() === c && state.tool !== 'eraser' && 'ring-2 ring-brand-500 ring-offset-1 dark:ring-offset-slate-900')} />
  );

  return (
    <div className="mb-2 space-y-2 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-1">
        {BRUSHES.map(btn)}
        <span className="mx-1 h-8 w-px bg-slate-200 dark:bg-slate-700" />
        {SHAPES.map(btn)}
        <div className="ml-auto flex gap-1">
          {onUndo && <button type="button" className="btn-ghost !p-2" onClick={onUndo} disabled={!canUndo} title={t('draw.undo')}><Undo2 className="h-4 w-4" /></button>}
          {onRedo && <button type="button" className="btn-ghost !p-2" onClick={onRedo} disabled={!canRedo} title={t('draw.redo')}><Redo2 className="h-4 w-4" /></button>}
          {onDownload && <button type="button" className="btn-ghost !p-2" onClick={onDownload} title={t('draw.download')}><Download className="h-4 w-4" /></button>}
          {onClear && <button type="button" className="btn-ghost !p-2 text-red-500" onClick={onClear} title={t('draw.clear')}><Trash2 className="h-4 w-4" /></button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1">
          {PALETTE.map(swatch)}
          <label className="relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-slate-300 dark:border-slate-600" title={t('draw.custom')}
            style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}>
            <input type="color" value={state.color} onChange={(e) => pick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
          {recent.length > 0 && <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />}
          {recent.map(swatch)}
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-500">
          {t('draw.size')}
          <input type="range" min={1} max={40} value={state.size} onChange={(e) => onChange({ size: +e.target.value })} className="w-24" />
          <span className="flex h-8 w-8 items-center justify-center">
            <span className="rounded-full bg-slate-700 dark:bg-slate-200" style={{ width: Math.min(32, Math.max(2, state.size)), height: Math.min(32, Math.max(2, state.size)), background: state.tool === 'eraser' ? undefined : state.color, opacity: state.opacity }} />
          </span>
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-500">
          {t('draw.opacity')}
          <input type="range" min={10} max={100} value={Math.round(state.opacity * 100)} onChange={(e) => onChange({ opacity: +e.target.value / 100 })} className="w-20" />
          <span className="w-8">{Math.round(state.opacity * 100)}%</span>
        </label>

        {(state.tool === 'rect' || state.tool === 'ellipse') && (
          <label className="flex cursor-pointer items-center gap-1 text-xs text-slate-500">
            <input type="checkbox" checked={state.fill} onChange={(e) => onChange({ fill: e.target.checked })} /> {t('draw.fill')}
          </label>
        )}

        {showPaper && (
          <label className="flex items-center gap-2 text-xs text-slate-500">
            {t('draw.paper')}
            <select className="input !w-auto !py-1" value={state.paper} onChange={(e) => onChange({ paper: e.target.value as any })}>
              {PAPERS.map((p) => <option key={p} value={p}>{t(`draw.paper.${p}`)}</option>)}
            </select>
          </label>
        )}
        {isShape(state.tool) && <span className="text-xs text-slate-400">{t('draw.shapeHint')}</span>}
      </div>
    </div>
  );
}
