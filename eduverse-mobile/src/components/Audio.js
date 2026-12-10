import React, { useEffect, useRef, useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../context/PrefsContext';
import { Txt, ProgressBar } from './ui';
import { mmss } from '../lib/utils';

/** Mikrofon kaydı: onDone({ uri, duration }) */
export function AudioRecorder({ onDone }) {
  const { c, t } = usePrefs();
  const [rec, setRec] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const recRef = useRef(null);

  useEffect(() => () => {
    clearInterval(timer.current);
    if (recRef.current) recRef.current.stopAndUnloadAsync().catch(() => {});
  }, []);

  async function start() {
    setError('');
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) { setError(t('audio.noMic')); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recRef.current = recording;
      setRec(recording);
      setResult(null);
      if (onDone) onDone(null);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      setError(t('audio.noMic'));
    }
  }

  async function stop() {
    clearInterval(timer.current);
    const r = recRef.current;
    if (!r) return;
    try {
      const status = await r.getStatusAsync();
      await r.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = r.getURI();
      const duration = Math.max(1, Math.round((status.durationMillis || seconds * 1000) / 1000));
      const out = { uri, duration };
      setResult(out);
      if (onDone) onDone(out);
    } catch (e) {
      setError(t('common.error'));
    } finally {
      recRef.current = null;
      setRec(null);
    }
  }

  const recording = !!rec;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28 }}>
      <TouchableOpacity
        onPress={recording ? stop : start}
        style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: recording ? c.danger : c.primary, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name={recording ? 'stop' : 'mic'} size={36} color="#fff" />
      </TouchableOpacity>
      <Txt size={28} weight="700" style={{ marginTop: 14 }}>{mmss(recording ? seconds : result ? result.duration : 0)}</Txt>
      <Txt size={13} muted style={{ marginTop: 4 }}>
        {recording ? t('audio.recording') : result ? t('audio.done') : t('audio.tapToRecord')}
      </Txt>
      {result && !recording ? <View style={{ alignSelf: 'stretch', marginTop: 16 }}><AudioPlayer uri={result.uri} /></View> : null}
      {error ? <Txt size={13} color={c.danger} style={{ marginTop: 10 }}>{error}</Txt> : null}
    </View>
  );
}

/** Basit oynatıcı (yerel veya indirilmiş dosya URI'si) */
export function AudioPlayer({ uri, headers }) {
  const { c } = usePrefs();
  const [sound, setSound] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const ref = useRef(null);

  useEffect(() => () => { if (ref.current) ref.current.unloadAsync().catch(() => {}); }, []);
  useEffect(() => {
    // uri değişirse eski sesi bırak
    if (ref.current) { ref.current.unloadAsync().catch(() => {}); ref.current = null; setSound(null); setPlaying(false); setPos(0); setDur(0); }
  }, [uri]);

  async function toggle() {
    try {
      if (!ref.current) {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        const { sound: snd } = await Audio.Sound.createAsync(
          { uri, headers },
          { shouldPlay: true },
          (st) => {
            if (!st.isLoaded) return;
            setPos(st.positionMillis || 0);
            setDur(st.durationMillis || 0);
            setPlaying(st.isPlaying);
            if (st.didJustFinish) { snd.setPositionAsync(0).catch(() => {}); setPlaying(false); }
          }
        );
        ref.current = snd;
        setSound(snd);
        return;
      }
      const st = await ref.current.getStatusAsync();
      if (st.isLoaded && st.isPlaying) await ref.current.pauseAsync();
      else await ref.current.playAsync();
    } catch (e) { /* ignore */ }
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 10 }}>
      <TouchableOpacity onPress={toggle} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={playing ? 'pause' : 'play'} size={20} color="#fff" />
      </TouchableOpacity>
      <View style={{ flex: 1, marginHorizontal: 12 }}>
        <ProgressBar value={dur ? (pos / dur) * 100 : 0} />
      </View>
      <Txt size={12} muted>{mmss(Math.round(pos / 1000))}{dur ? ` / ${mmss(Math.round(dur / 1000))}` : ''}</Txt>
    </View>
  );
}
