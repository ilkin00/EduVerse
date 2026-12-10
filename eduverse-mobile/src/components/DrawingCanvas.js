import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import ViewShot from 'react-native-view-shot';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../context/PrefsContext';
import { Txt } from './ui';

const COLORS = ['#111827', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'];
const SIZES = [2, 5, 10];

function toPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y} L${points[0].x + 0.1},${points[0].y + 0.1}`;
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

/**
 * Parmakla çizim tuvali. Dışarıya getDataUri() sunar (PNG data URI) — backend çizim notlarında
 * base64 görsel bekler. Silgi, beyaz arka plan üstüne beyaz çizgi olarak uygulanır.
 */
const DrawingCanvas = forwardRef(function DrawingCanvas({ initial, onChange, onDrawStart, onDrawEnd, height = 420 }, ref) {
  const { c, t } = usePrefs();
  const [strokes, setStrokes] = useState([]);
  const [current, setCurrent] = useState(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const shot = useRef(null);
  const cur = useRef(null);
  const opts = useRef({});
  opts.current = { color, size, eraser, onChange, onDrawStart, onDrawEnd };

  useImperativeHandle(ref, () => ({
    async getDataUri() {
      if (!shot.current) return null;
      const uri = await shot.current.capture();
      return uri; // result="data-uri" → "data:image/png;base64,..."
    },
    hasContent: () => strokes.length > 0 || !!initial,
  }));

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const o = opts.current;
          if (o.onDrawStart) o.onDrawStart();
          const { locationX: x, locationY: y } = e.nativeEvent;
          cur.current = { color: o.eraser ? '#FFFFFF' : o.color, width: o.eraser ? o.size * 3 : o.size, points: [{ x, y }] };
          setCurrent({ ...cur.current });
        },
        onPanResponderMove: (e) => {
          if (!cur.current) return;
          const { locationX: x, locationY: y } = e.nativeEvent;
          cur.current.points.push({ x, y });
          setCurrent({ ...cur.current, points: cur.current.points.slice() });
        },
        onPanResponderRelease: () => {
          const o = opts.current;
          if (cur.current) {
            const done = cur.current;
            cur.current = null;
            setStrokes((s) => [...s, done]);
            setCurrent(null);
            if (o.onChange) o.onChange();
          }
          if (o.onDrawEnd) o.onDrawEnd();
        },
        onPanResponderTerminate: () => {
          const o = opts.current;
          if (cur.current) {
            const done = cur.current;
            cur.current = null;
            setStrokes((s) => [...s, done]);
            setCurrent(null);
            if (o.onChange) o.onChange();
          }
          if (o.onDrawEnd) o.onDrawEnd();
        },
      }),
    []
  );

  const undo = () => { setStrokes((s) => s.slice(0, -1)); if (onChange) onChange(); };
  const clear = () => { setStrokes([]); if (onChange) onChange(); };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        {COLORS.map((col) => (
          <TouchableOpacity
            key={col}
            onPress={() => { setColor(col); setEraser(false); }}
            style={{
              width: 28, height: 28, borderRadius: 14, backgroundColor: col,
              borderWidth: !eraser && color === col ? 3 : 1, borderColor: !eraser && color === col ? c.primary : c.border,
            }}
          />
        ))}
        <TouchableOpacity
          onPress={() => setEraser(!eraser)}
          style={{ padding: 6, borderRadius: 8, backgroundColor: eraser ? c.primary : c.card, borderWidth: 1, borderColor: c.border }}
        >
          <Ionicons name="remove-circle-outline" size={20} color={eraser ? '#fff' : c.text} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 6, marginLeft: 4 }}>
          {SIZES.map((sz) => (
            <TouchableOpacity
              key={sz}
              onPress={() => setSize(sz)}
              style={{ width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: size === sz ? c.primarySoft : c.card, borderWidth: 1, borderColor: size === sz ? c.primary : c.border }}
            >
              <View style={{ width: sz + 2, height: sz + 2, borderRadius: (sz + 2) / 2, backgroundColor: c.text }} />
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={undo} style={{ padding: 6 }}><Ionicons name="arrow-undo" size={22} color={c.text} /></TouchableOpacity>
        <TouchableOpacity onPress={clear} style={{ padding: 6 }}><Ionicons name="trash-outline" size={22} color={c.danger} /></TouchableOpacity>
      </View>

      <ViewShot ref={shot} options={{ format: 'png', result: 'data-uri', quality: 0.9 }} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, overflow: 'hidden', height }}>
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} {...pan.panHandlers}>
          {initial ? <Image source={{ uri: initial }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="contain" /> : null}
          <Svg width="100%" height="100%" pointerEvents="none">
            {strokes.map((s, i) => (
              <Path key={i} d={toPath(s.points)} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
            {current ? (
              <Path d={toPath(current.points)} stroke={current.color} strokeWidth={current.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ) : null}
          </Svg>
        </View>
      </ViewShot>
      <Txt size={11} muted style={{ marginTop: 6 }}>{t('draw.hint')}</Txt>
    </View>
  );
});

export default DrawingCanvas;
