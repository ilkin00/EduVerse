// Ortak çizim motoru: not defteri tuvali ve ortak tahta aynı fırçaları kullanır.
// Koordinatlar tuval pikselidir; Pt = [x, y, basınç(0..1, isteğe bağlı)].
import type { CSSProperties } from 'react';

export type Pt = [number, number, number?];
export type ToolId =
  | 'pen' | 'pencil' | 'marker' | 'highlighter' | 'calligraphy' | 'spray' | 'dashed' | 'neon' | 'rainbow' | 'eraser'
  | 'line' | 'rect' | 'ellipse' | 'arrow';
export type PaperId = 'white' | 'grid' | 'dots' | 'lines' | 'dark';

export const BRUSHES: ToolId[] = ['pen', 'pencil', 'marker', 'highlighter', 'calligraphy', 'spray', 'dashed', 'neon', 'rainbow', 'eraser'];
export const SHAPES: ToolId[] = ['line', 'rect', 'ellipse', 'arrow'];
export const isShape = (t: ToolId) => SHAPES.includes(t);

export interface DrawState {
  tool: ToolId;
  color: string;
  size: number;
  opacity: number; // 0.1..1
  fill: boolean;
  paper: PaperId;
}
export const DEFAULT_DRAW: DrawState = { tool: 'pen', color: '#111827', size: 4, opacity: 1, fill: false, paper: 'white' };

export type Style = Pick<DrawState, 'tool' | 'color' | 'size' | 'opacity'> & { fill?: boolean };
export interface StrokeState { dist: number }

export const W = 1000;
export const H = 600;
const CELL = 40;

export const PALETTE = [
  '#111827', '#4b5563', '#9ca3af', '#ffffff', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#92400e',
];

export const PAPERS: PaperId[] = ['white', 'grid', 'dots', 'lines', 'dark'];

/** Ekranda gösterilen kağıt deseni (tuval şeffaf, desen arkada). */
export function paperStyle(p: PaperId): CSSProperties {
  const cx = `${(CELL / W) * 100}% ${(CELL / H) * 100}%`;
  switch (p) {
    case 'grid':
      return { backgroundColor: '#fff', backgroundImage: 'linear-gradient(#e2e8f0 1px, transparent 1px), linear-gradient(90deg, #e2e8f0 1px, transparent 1px)', backgroundSize: `${cx}, ${cx}` };
    case 'dots':
      return { backgroundColor: '#fff', backgroundImage: 'radial-gradient(#94a3b8 1.3px, transparent 1.6px)', backgroundSize: cx, backgroundPosition: '0 0' };
    case 'lines':
      return { backgroundColor: '#fff', backgroundImage: 'linear-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: `100% ${(CELL / H) * 100}%` };
    case 'dark':
      return { backgroundColor: '#0f172a' };
    default:
      return { backgroundColor: '#fff' };
  }
}

/** Dışa aktarırken aynı deseni gerçek tuvale çizer. */
export function paperFill(ctx: CanvasRenderingContext2D, p: PaperId) {
  ctx.save();
  ctx.fillStyle = p === 'dark' ? '#0f172a' : '#ffffff';
  ctx.fillRect(0, 0, W, H);
  if (p === 'grid') {
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0; x <= W; x += CELL) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for (let y = 0; y <= H; y += CELL) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();
  } else if (p === 'lines') {
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; ctx.beginPath();
    for (let y = 0; y <= H; y += CELL) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();
  } else if (p === 'dots') {
    ctx.fillStyle = '#94a3b8';
    for (let x = 0; x <= W; x += CELL) for (let y = 0; y <= H; y += CELL) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

function widthOf(tool: ToolId, size: number): number {
  switch (tool) {
    case 'pencil': return Math.max(1, size * 0.7);
    case 'marker': return size * 1.8;
    case 'highlighter': return size * 3.2;
    case 'neon': case 'rainbow': return size * 1.2;
    case 'eraser': return size * 3;
    default: return size;
  }
}

const pf = (p?: number) => (p === undefined ? 1 : 0.35 + p * 1.3); // fare için basınç 0.5 → 1.0

function lineSeg(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, w: number) {
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}

function sprayDots(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const R = size * 1.6; const n = Math.max(4, Math.round(size * 1.1));
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2; const r = Math.sqrt(Math.random()) * R;
    ctx.fillRect(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 1.3, 1.3);
  }
}

/**
 * Bir fırça darbesinin parçasını çizer. `pts` bir önceki parçanın son noktasıyla başlar
 * (ilk parçada `first` = true). `state` darbe boyunca korunur (kesikli çizgi / gökkuşağı).
 */
export function drawChunk(ctx: CanvasRenderingContext2D, st: Style, pts: Pt[], state: StrokeState, first: boolean) {
  if (pts.length === 0 || (pts.length === 1 && !first)) return;
  const tool = st.tool;
  const base = widthOf(tool, st.size);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = st.opacity;
  ctx.strokeStyle = st.color; ctx.fillStyle = st.color;
  if (tool === 'eraser') ctx.globalCompositeOperation = 'destination-out';

  // tek nokta (tıklama)
  if (pts.length === 1) {
    const [x, y, p] = pts[0];
    if (tool === 'spray') sprayDots(ctx, x, y, st.size);
    else if (tool === 'highlighter') { ctx.globalAlpha = 0.4 * st.opacity; ctx.globalCompositeOperation = 'multiply'; ctx.beginPath(); ctx.arc(x, y, base * pf(p) / 2, 0, Math.PI * 2); ctx.fill(); }
    else if (tool === 'neon') { ctx.shadowColor = st.color; ctx.shadowBlur = st.size * 2.5; ctx.beginPath(); ctx.arc(x, y, base * pf(p) / 2, 0, Math.PI * 2); ctx.fill(); }
    else if (tool === 'calligraphy') { const h = st.size * 0.9; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - h * 0.7, y + h * 0.7); ctx.lineTo(x + h * 0.7, y - h * 0.7); ctx.stroke(); }
    else if (tool === 'dashed') { ctx.beginPath(); ctx.arc(x, y, base / 2, 0, Math.PI * 2); ctx.fill(); }
    else {
      if (tool === 'rainbow') ctx.fillStyle = `hsl(${state.dist % 360},90%,55%)`;
      ctx.beginPath(); ctx.arc(x, y, base * pf(p) / 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }

  switch (tool) {
    case 'highlighter': {
      ctx.globalAlpha = 0.4 * st.opacity;
      ctx.globalCompositeOperation = 'multiply';
      ctx.lineCap = 'square';
      ctx.lineWidth = base;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      break;
    }
    case 'pencil': {
      ctx.globalAlpha = 0.38 * st.opacity;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i]; const w = base * pf(b[2]);
        for (let k = 0; k < 3; k++) {
          const j = () => (Math.random() - 0.5) * w * 0.7;
          lineSeg(ctx, [a[0] + j(), a[1] + j()], [b[0] + j(), b[1] + j()], Math.max(0.8, w * 0.5));
        }
      }
      break;
    }
    case 'calligraphy': {
      const h = st.size * 0.9; const ox = Math.cos(-Math.PI / 4) * h; const oy = Math.sin(-Math.PI / 4) * h;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i];
        ctx.beginPath();
        ctx.moveTo(a[0] + ox, a[1] + oy); ctx.lineTo(b[0] + ox, b[1] + oy);
        ctx.lineTo(b[0] - ox, b[1] - oy); ctx.lineTo(a[0] - ox, a[1] - oy);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'spray': {
      ctx.globalAlpha = 0.8 * st.opacity;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.max(1, Math.ceil(L / Math.max(2, st.size * 0.35)));
        for (let s = 1; s <= steps; s++) sprayDots(ctx, a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps, st.size);
      }
      break;
    }
    case 'dashed': {
      const dash = Math.max(4, st.size * 2.2); const gap = Math.max(4, st.size * 2); const period = dash + gap;
      ctx.lineWidth = base;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L === 0) continue;
        const ux = (b[0] - a[0]) / L; const uy = (b[1] - a[1]) / L;
        let s = 0;
        while (s < L) {
          const phase = (state.dist + s) % period;
          if (phase < dash) {
            const len = Math.min(dash - phase, L - s);
            ctx.beginPath(); ctx.moveTo(a[0] + ux * s, a[1] + uy * s); ctx.lineTo(a[0] + ux * (s + len), a[1] + uy * (s + len)); ctx.stroke();
            s += len;
          } else s += Math.min(period - phase, L - s);
        }
        state.dist += L;
      }
      break;
    }
    case 'neon': {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i]; const w = base * pf(b[2]);
        ctx.shadowColor = st.color; ctx.shadowBlur = st.size * 2.5; ctx.strokeStyle = st.color;
        lineSeg(ctx, a, b, w);
        ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.85 * st.opacity;
        lineSeg(ctx, a, b, w * 0.35);
        ctx.globalAlpha = st.opacity;
      }
      break;
    }
    case 'rainbow': {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]; const b = pts[i];
        ctx.strokeStyle = `hsl(${(state.dist * 0.6) % 360},90%,55%)`;
        lineSeg(ctx, a, b, base * pf(b[2]));
        state.dist += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      break;
    }
    default: {
      // kalem / keçeli kalem / silgi
      if (st.opacity < 1 && tool !== 'eraser') {
        // yarı saydamda üst üste binme koyulaşmasın: tek yol
        let avg = 0; for (const p of pts) avg += pf(p[2]); avg /= pts.length;
        ctx.lineWidth = base * avg;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      } else {
        for (let i = 1; i < pts.length; i++) lineSeg(ctx, pts[i - 1], pts[i], base * pf(pts[i][2]));
      }
    }
  }
  ctx.restore();
}

/** Şekil (çizgi, dikdörtgen, elips, ok) — a'dan b'ye. */
export function drawShape(ctx: CanvasRenderingContext2D, st: Style, a: [number, number], b: [number, number]) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = st.opacity; ctx.strokeStyle = st.color; ctx.fillStyle = st.color; ctx.lineWidth = Math.max(1, st.size);
  ctx.beginPath();
  if (st.tool === 'rect') {
    ctx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    if (st.fill) ctx.fill(); else ctx.stroke();
  } else if (st.tool === 'ellipse') {
    ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, Math.PI * 2);
    if (st.fill) ctx.fill(); else ctx.stroke();
  } else {
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    if (st.tool === 'arrow') {
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const hl = Math.max(14, st.size * 4);
      ctx.beginPath();
      ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - hl * Math.cos(ang - 0.45), b[1] - hl * Math.sin(ang - 0.45));
      ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - hl * Math.cos(ang + 0.45), b[1] - hl * Math.sin(ang + 0.45));
      ctx.stroke();
    }
  }
  ctx.restore();
}
