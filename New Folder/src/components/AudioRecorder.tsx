import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useT } from '../context/PrefsContext';

export interface Recording { blob: Blob; duration: number; url: string }

export default function AudioRecorder({ onRecorded }: { onRecorded: (r: Recording | null) => void }) {
  const t = useT();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [rec, setRec] = useState<Recording | null>(null);
  const [error, setError] = useState('');
  const mr = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<any>(null);
  const started = useRef(0);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => () => { clearInterval(timer.current); stream.current?.getTracks().forEach((x) => x.stop()); }, []);

  async function start() {
    setError('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        const blob = new Blob(chunks.current, { type: 'audio/webm' });
        const duration = Math.max(1, Math.round((Date.now() - started.current) / 1000));
        const out = { blob, duration, url: URL.createObjectURL(blob) };
        setRec(out); onRecorded(out);
        s.getTracks().forEach((x) => x.stop());
      };
      r.start();
      mr.current = r;
      started.current = Date.now();
      setSeconds(0);
      timer.current = setInterval(() => setSeconds(Math.round((Date.now() - started.current) / 1000)), 500);
      setRecording(true);
      setRec(null); onRecorded(null);
    } catch {
      setError(t('audio.noMic'));
    }
  }

  function stop() {
    clearInterval(timer.current);
    mr.current?.stop();
    setRecording(false);
  }

  const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

  return (
    <div className="card flex flex-col items-center gap-4 py-8">
      <button onClick={recording ? stop : start}
        className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition ${recording ? 'animate-pulse bg-red-600' : 'bg-brand-600 hover:bg-brand-700'}`}>
        {recording ? <Square className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
      </button>
      <div className="font-mono text-2xl">{mmss(recording ? seconds : rec?.duration ?? 0)}</div>
      <p className="text-sm text-slate-500">{recording ? t('audio.recording') : rec ? t('audio.done') : t('audio.tapToRecord')}</p>
      {rec && !recording && <audio controls src={rec.url} className="w-full max-w-md" />}
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
