import { useCallback, useEffect, useRef, useState } from 'react';
import DrawToolbar from './DrawToolbar';
import { DEFAULT_DRAW, DrawState, H, Pt, Style, StrokeState, ToolId, W, drawChunk, drawShape, isShape, paperFill, paperStyle } from '../lib/brushes';

interface Props {
  me: string;
  send: (obj: any) => void;
  subscribe: (fn: (ev: any) => void) => () => void;
}

const rid = () => Math.random().toString(36).slice(2, 9);

/**
 * Ortak çizim tahtası. Oda WebSocket'inin "draw" ve "cursor" mesajlarını kullanır.
 * Koordinatlar 0..1 aralığında normalize edilir; fırça türü, renk, kalınlık ve saydamlık
 * mesajla birlikte gider. Not: sunucu çizim geçmişini saklamaz; sonradan katılanlar
 * önceki çizimleri görmez.
 */
export default function Whiteboard({ me, send, subscribe }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const snap = useRef<HTMLCanvasElement | null>(null);
  const [s, setS] = useState<DrawState>({ ...DEFAULT_DRAW, paper: 'white' });
  const sRef = useRef(s);
  sRef.current = s;
  const [cursors, setCursors] = useState<Record<string, { x: number; y: number; ts: number }>>({});
  const drawing = useRef(false);
  const buf = useRef<Pt[]>([]);
  const sid = useRef('');
  const firstSent = useRef(false);
  const mine = useRef<StrokeState>({ dist: 0 });
  const start = useRef<[number, number]>([0, 0]);
  const remote = useRef<Record<string, { state: StrokeState }>>({});
  const flushTimer = useRef<any>(null);
  const lastCursor = useRef(0);

  const ctx = () => canvas.current!.getContext('2d')!;
  const reset = useCallback(() => canvas.current?.getContext('2d')?.clearRect(0, 0, W, H), []);

  const toPx = (p: any): Pt => (p.length > 2 ? [p[0] * W, p[1] * H, p[2]] : [p[0] * W, p[1] * H]);
  const toStyle = (d: any): Style => ({
    tool: (d.tool as ToolId) || 'pen', color: d.color || '#111827', size: d.size || 4, opacity: d.opacity ?? 1, fill: !!d.fill,
  });

  useEffect(() => subscribe((ev) => {
    if (ev.user === me) return;
    if (ev.type === 'draw' && ev.data) {
      const d = ev.data;
      const c = canvas.current?.getContext('2d');
      if (!c) return;
      if (d.kind === 'clear') reset();
      else if (d.kind === 'stroke' && Array.isArray(d.pts)) {
        const key = `${ev.user}:${d.id || 'x'}`;
        if (d.first || !remote.current[key]) remote.current[key] = { state: { dist: Math.random() * 360 } };
        drawChunk(c, toStyle(d), d.pts.map(toPx), remote.current[key].state, !!d.first || d.id === undefined);
      } else if (d.kind === 'shape') {
        drawShape(c, toStyle(d), [d.a[0] * W, d.a[1] * H], [d.b[0] * W, d.b[1] * H]);
      }
    } else if (ev.type === 'cursor') {
      setCursors((c) => ({ ...c, [ev.user]: { x: ev.x, y: ev.y, ts: Date.now() } }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [subscribe, me]);

  useEffect(() => {
    const iv = setInterval(() => setCursors((c) => {
      const now = Date.now(); const n: typeof c = {};
      Object.entries(c).forEach(([k, v]) => { if (now - v.ts < 4000) n[k] = v; });
      return Object.keys(n).length === Object.keys(c).length ? c : n;
    }), 1500);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => () => clearInterval(flushTimer.current), []);

  function norm(e: { clientX: number; clientY: number; pressure?: number; pointerType?: string }): Pt {
    const r = canvas.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    return (e.pointerType === 'pen' || e.pointerType === 'touch') && e.pressure ? [x, y, e.pressure] : [x, y];
  }

  function flush(keepLast: boolean) {
    if (buf.current.length === 0) return;
    if (buf.current.length === 1 && firstSent.current) { if (!keepLast) buf.current = []; return; }
    const st = sRef.current;
    send({ type: 'draw', data: { kind: 'stroke', id: sid.current, first: !firstSent.current, tool: st.tool, color: st.color, size: st.size, opacity: st.opacity, pts: buf.current } });
    firstSent.current = true;
    buf.current = keepLast ? [buf.current[buf.current.length - 1]] : [];
  }

  function down(e: React.PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = norm(e);
    buf.current = [p];
    sid.current = rid();
    firstSent.current = false;
    mine.current = { dist: Math.random() * 360 };
    start.current = [p[0], p[1]];
    const st = sRef.current;
    if (isShape(st.tool)) {
      if (!snap.current) { snap.current = document.createElement('canvas'); snap.current.width = W; snap.current.height = H; }
      const sc = snap.current.getContext('2d')!;
      sc.clearRect(0, 0, W, H); sc.drawImage(canvas.current!, 0, 0);
    } else {
      drawChunk(ctx(), st, [toPx(p)], mine.current, true);
      clearInterval(flushTimer.current);
      flushTimer.current = setInterval(() => { if (buf.current.length > 1) flush(true); }, 60);
    }
  }

  function move(e: React.PointerEvent) {
    const native: any = e.nativeEvent;
    const p = norm(e);
    const now = Date.now();
    if (now - lastCursor.current > 80) { lastCursor.current = now; send({ type: 'cursor', x: p[0], y: p[1] }); }
    if (!drawing.current) return;
    const st = sRef.current;
    if (isShape(st.tool)) {
      const c = ctx();
      c.clearRect(0, 0, W, H); c.drawImage(snap.current!, 0, 0);
      drawShape(c, st, [start.current[0] * W, start.current[1] * H], [p[0] * W, p[1] * H]);
      buf.current = [start.current as Pt, p];
      return;
    }
    const evs: PointerEvent[] = native.getCoalescedEvents ? native.getCoalescedEvents() : [];
    const list = evs.length ? evs : [native];
    const chunk: Pt[] = [buf.current[buf.current.length - 1]];
    for (const ev of list) chunk.push(norm(ev));
    drawChunk(ctx(), st, chunk.map(toPx), mine.current, false);
    buf.current.push(...chunk.slice(1));
  }

  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    clearInterval(flushTimer.current);
    const st = sRef.current;
    if (isShape(st.tool)) {
      if (buf.current.length === 2) {
        const [a, b] = buf.current;
        send({ type: 'draw', data: { kind: 'shape', tool: st.tool, color: st.color, size: st.size, opacity: st.opacity, fill: st.fill, a: [a[0], a[1]], b: [b[0], b[1]] } });
      }
      buf.current = [];
    } else flush(false);
  }

  function clearAll() { reset(); send({ type: 'draw', data: { kind: 'clear' } }); }

  function download() {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const c = out.getContext('2d')!;
    paperFill(c, 'white');
    c.drawImage(canvas.current!, 0, 0);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `board-${Date.now()}.png`;
    a.click();
  }

  return (
    <div>
      <DrawToolbar state={s} onChange={(patch) => setS((x) => ({ ...x, ...patch }))} onClear={clearAll} onDownload={download} />
      <div className="relative">
        <canvas ref={canvas} width={W} height={H}
          className="w-full cursor-crosshair touch-none rounded-lg border border-slate-300 dark:border-slate-700"
          style={{ aspectRatio: `${W}/${H}`, ...paperStyle('white') }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {Object.entries(cursors).map(([name, c]) => (
          <div key={name} className="pointer-events-none absolute" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}>
            <div className="h-2.5 w-2.5 rounded-full bg-brand-500" />
            <span className="ml-2 rounded bg-brand-600 px-1.5 py-0.5 text-[10px] text-white">{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
