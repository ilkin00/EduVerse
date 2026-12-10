import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../context/PrefsContext';
import { Txt } from './ui';

const W = 1000;
const H = 600;
const COLORS = ['#111827', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'];
const SIZES = [3, 6, 12];

function poly(pts) {
  if (!pts || !pts.length) return '';
  if (pts.length === 1) return `M${pts[0][0] * W},${pts[0][1] * H} L${pts[0][0] * W + 0.1},${pts[0][1] * H}`;
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p[0] * W).toFixed(1)},${(p[1] * H).toFixed(1)}`).join(' ');
}

/** Ortak çizim tahtası (oda WebSocket'i: draw + cursor). Koordinatlar 0..1 normalize; web ile uyumlu. */
export default function Whiteboard({ me, send, subscribe, onDrawing }) {
  const { c, t } = usePrefs();
  const [strokes, setStrokes] = useState([]);
  const [current, setCurrent] = useState(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const [cursors, setCursors] = useState({});
  const [box, setBox] = useState({ w: 1, h: 1 });
  const st = useRef({});
  st.current = { color, size, eraser, send, onDrawing, box };
  const pts = useRef([]);
  const flushTimer = useRef(null);
  const lastCursor = useRef(0);

  useEffect(() => subscribe((ev) => {
    if (ev.user === me) return;
    if (ev.type === 'draw' && ev.data) {
      if (ev.data.kind === 'clear') setStrokes([]);
      else if (ev.data.kind === 'stroke' && Array.isArray(ev.data.pts)) {
        setStrokes((s) => [...s, { color: ev.data.color, size: ev.data.size, pts: ev.data.pts }]);
      }
    } else if (ev.type === 'cursor') {
      setCursors((cs) => ({ ...cs, [ev.user]: { x: ev.x, y: ev.y, ts: Date.now() } }));
    }
  }), [subscribe, me]);

  useEffect(() => {
    const iv = setInterval(() => setCursors((cs) => {
      const now = Date.now();
      const n = {};
      Object.keys(cs).forEach((k) => { if (now - cs[k].ts < 4000) n[k] = cs[k]; });
      return Object.keys(n).length === Object.keys(cs).length ? cs : n;
    }), 1500);
    return () => { clearInterval(iv); clearInterval(flushTimer.current); };
  }, []);

  const style = () => {
    const s = st.current;
    return { col: s.eraser ? '#FFFFFF' : s.color, sz: s.eraser ? s.size * 4 : s.size };
  };
  const norm = (e) => {
    const b = st.current.box;
    return [Math.min(1, Math.max(0, e.nativeEvent.locationX / b.w)), Math.min(1, Math.max(0, e.nativeEvent.locationY / b.h))];
  };
  function flush(keepLast) {
    if (pts.current.length === 0) return;
    const { col, sz } = style();
    st.current.send({ type: 'draw', data: { kind: 'stroke', color: col, size: sz, pts: pts.current } });
    pts.current = keepLast ? [pts.current[pts.current.length - 1]] : [];
  }
  function finish() {
    clearInterval(flushTimer.current);
    flush(false);
    setCurrent((cur) => {
      if (cur) setStrokes((s) => [...s, cur]);
      return null;
    });
    if (st.current.onDrawing) st.current.onDrawing(false);
  }

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          if (st.current.onDrawing) st.current.onDrawing(true);
          const p = norm(e);
          pts.current = [p];
          const { col, sz } = style();
          setCurrent({ color: col, size: sz, pts: [p] });
          clearInterval(flushTimer.current);
          flushTimer.current = setInterval(() => { if (pts.current.length > 1) flush(true); }, 60);
        },
        onPanResponderMove: (e) => {
          const p = norm(e);
          const now = Date.now();
          if (now - lastCursor.current > 80) { lastCursor.current = now; st.current.send({ type: 'cursor', x: p[0], y: p[1] }); }
          pts.current.push(p);
          setCurrent((cur) => (cur ? { ...cur, pts: [...cur.pts, p] } : cur));
        },
        onPanResponderRelease: finish,
        onPanResponderTerminate: finish,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  function clearAll() {
    setStrokes([]);
    send({ type: 'draw', data: { kind: 'clear' } });
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        {COLORS.map((col) => (
          <TouchableOpacity
            key={col}
            onPress={() => { setColor(col); setEraser(false); }}
            style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: col, borderWidth: !eraser && color === col ? 3 : 1, borderColor: !eraser && color === col ? c.primary : c.border }}
          />
        ))}
        <TouchableOpacity onPress={() => setEraser(!eraser)} style={{ padding: 6, borderRadius: 8, backgroundColor: eraser ? c.primary : c.card, borderWidth: 1, borderColor: c.border }}>
          <Ionicons name="remove-circle-outline" size={20} color={eraser ? '#fff' : c.text} />
        </TouchableOpacity>
        {SIZES.map((sz) => (
          <TouchableOpacity key={sz} onPress={() => setSize(sz)} style={{ width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: size === sz ? c.primarySoft : c.card, borderWidth: 1, borderColor: size === sz ? c.primary : c.border }}>
            <View style={{ width: sz + 3, height: sz + 3, borderRadius: (sz + 3) / 2, backgroundColor: c.text }} />
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={clearAll} style={{ padding: 6 }}><Ionicons name="trash-outline" size={22} color={c.danger} /></TouchableOpacity>
      </View>
      <View
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 })}
        style={{ width: '100%', aspectRatio: W / H, backgroundColor: '#FFFFFF', borderRadius: 12, overflow: 'hidden' }}
        {...pan.panHandlers}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" pointerEvents="none">
          {strokes.map((s, i) => (
            <Path key={i} d={poly(s.pts)} stroke={s.color} strokeWidth={s.size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {current ? <Path d={poly(current.pts)} stroke={current.color} strokeWidth={current.size} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
          {Object.keys(cursors).map((k) => (
            <Circle key={k} cx={cursors[k].x * W} cy={cursors[k].y * H} r={8} fill={c.primary} />
          ))}
        </Svg>
      </View>
      {Object.keys(cursors).length > 0 ? <Txt size={11} muted style={{ marginTop: 6 }}>{Object.keys(cursors).join(', ')}</Txt> : null}
      <Txt size={11} muted style={{ marginTop: 4 }}>{t('draw.liveHint')}</Txt>
    </View>
  );
}
