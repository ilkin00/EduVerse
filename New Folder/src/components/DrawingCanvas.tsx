import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import DrawToolbar from './DrawToolbar';
import { DEFAULT_DRAW, DrawState, H, Pt, StrokeState, W, drawChunk, drawShape, isShape, paperFill, paperStyle } from '../lib/brushes';

export interface DrawingHandle { toDataURL: () => string }

const MAX_UNDO = 25;

const DrawingCanvas = forwardRef<DrawingHandle, { initial?: string | null; onChange?: () => void }>(({ initial, onChange }, ref) => {
  const ink = useRef<HTMLCanvasElement>(null);
  const snap = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const pts = useRef<Pt[]>([]);
  const start = useRef<[number, number]>([0, 0]);
  const sstate = useRef<StrokeState>({ dist: 0 });
  const undoStack = useRef<ImageData[]>([]);
  const redoStack = useRef<ImageData[]>([]);
  const [s, setS] = useState<DrawState>(DEFAULT_DRAW);
  const sRef = useRef(s);
  sRef.current = s;
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);

  const ctx = () => ink.current!.getContext('2d', { willReadFrequently: true })!;

  const exportCanvas = useCallback((): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const c = out.getContext('2d')!;
    paperFill(c, sRef.current.paper);
    c.drawImage(ink.current!, 0, 0);
    return out;
  }, []);

  useImperativeHandle(ref, () => ({ toDataURL: () => exportCanvas().toDataURL('image/png') }), [exportCanvas]);

  // Kayıtlı çizimi yükle
  useEffect(() => {
    const c = ctx();
    c.clearRect(0, 0, W, H);
    if (initial) {
      const img = new Image();
      img.onload = () => {
        const r = Math.min(W / img.width, H / img.height);
        const w = img.width * r; const h = img.height * r;
        c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      };
      img.src = initial;
    }
  }, [initial]);

  function pushUndo() {
    undoStack.current.push(ctx().getImageData(0, 0, W, H));
    if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
    redoStack.current = [];
  }

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(ctx().getImageData(0, 0, W, H));
    ctx().putImageData(prev, 0, 0);
    refresh(); onChange?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange]);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(ctx().getImageData(0, 0, W, H));
    ctx().putImageData(next, 0, 0);
    refresh(); onChange?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange]);

  function clearAll() {
    pushUndo();
    ctx().clearRect(0, 0, W, H);
    refresh(); onChange?.();
  }

  function download() {
    const a = document.createElement('a');
    a.href = exportCanvas().toDataURL('image/png');
    a.download = `drawing-${Date.now()}.png`;
    a.click();
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [undo, redo]);

  function point(e: { clientX: number; clientY: number; pressure?: number; pointerType?: string }): Pt {
    const r = ink.current!.getBoundingClientRect();
    const p: Pt = [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    if (e.pointerType === 'pen' || e.pointerType === 'touch') { if (e.pressure) p.push(e.pressure); }
    return p;
  }

  function down(e: React.PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    ink.current!.setPointerCapture(e.pointerId);
    pushUndo();
    drawing.current = true;
    const p = point(e);
    pts.current = [p];
    sstate.current = { dist: Math.random() * 360 };
    start.current = [p[0], p[1]];
    const st = sRef.current;
    if (isShape(st.tool)) {
      if (!snap.current) { snap.current = document.createElement('canvas'); snap.current.width = W; snap.current.height = H; }
      const sc = snap.current.getContext('2d')!;
      sc.clearRect(0, 0, W, H); sc.drawImage(ink.current!, 0, 0);
    } else {
      drawChunk(ctx(), st, [p], sstate.current, true);
    }
  }

  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    const st = sRef.current;
    const native: any = e.nativeEvent;
    const evs: PointerEvent[] = native.getCoalescedEvents ? native.getCoalescedEvents() : [];
    const list = evs.length ? evs : [native];
    if (isShape(st.tool)) {
      const p = point(list[list.length - 1]);
      let b: [number, number] = [p[0], p[1]];
      if (e.shiftKey) { // oran koru / açıyı sabitle
        const dx = b[0] - start.current[0]; const dy = b[1] - start.current[1];
        if (st.tool === 'line' || st.tool === 'arrow') {
          const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); const L = Math.hypot(dx, dy);
          b = [start.current[0] + L * Math.cos(ang), start.current[1] + L * Math.sin(ang)];
        } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); b = [start.current[0] + Math.sign(dx || 1) * m, start.current[1] + Math.sign(dy || 1) * m]; }
      }
      const c = ctx();
      c.clearRect(0, 0, W, H); c.drawImage(snap.current!, 0, 0);
      drawShape(c, st, start.current, b);
      pts.current = [start.current as Pt, b as Pt];
      return;
    }
    const chunk: Pt[] = [pts.current[pts.current.length - 1]];
    for (const ev of list) chunk.push(point(ev));
    drawChunk(ctx(), st, chunk, sstate.current, false);
    pts.current.push(...chunk.slice(1));
  }

  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    refresh(); onChange?.();
  }

  return (
    <div>
      <DrawToolbar state={s} onChange={(patch) => setS((x) => ({ ...x, ...patch }))}
        onUndo={undo} onRedo={redo} onClear={clearAll} onDownload={download}
        canUndo={undoStack.current.length > 0} canRedo={redoStack.current.length > 0} showPaper />
      <canvas ref={ink} width={W} height={H}
        className="w-full cursor-crosshair touch-none rounded-lg border border-slate-300 dark:border-slate-700"
        style={{ aspectRatio: `${W}/${H}`, ...paperStyle(s.paper) }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
});

export default DrawingCanvas;
