import { useEffect, useState } from 'react';
import { BookOpen, Play } from 'lucide-react';
import { usePrefs } from '../../context/PrefsContext';
import { api } from '../../lib/api';
import { Loading } from '../ui';

const LV = ['', 'bg-emerald-100 text-emerald-800', 'bg-sky-100 text-sky-800', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-800'];

export default function Curriculum({ onLoad }: { onLoad: (e: any) => void }) {
  const { t, lang } = usePrefs();
  const [items, setItems] = useState<any[] | null>(null);
  const [topic, setTopic] = useState('');
  useEffect(() => { api.get('/labs/chemistry/curriculum', { lang }).then((r) => setItems(r.experiments)).catch(() => setItems([])); }, [lang]);
  if (!items) return <Loading />;
  const topics = Array.from(new Set(items.map((e) => e.topic)));
  const list = items.filter((e) => !topic || e.topic === topic);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1">
        <button className={`rounded-full px-3 py-1 text-xs ${!topic ? 'bg-brand-600 text-white' : 'bg-slate-200 dark:bg-slate-800'}`} onClick={() => setTopic('')}>{t('lab.all')}</button>
        {topics.map((x) => <button key={x} className={`rounded-full px-3 py-1 text-xs ${topic === x ? 'bg-brand-600 text-white' : 'bg-slate-200 dark:bg-slate-800'}`} onClick={() => setTopic(x)}>{x}</button>)}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((e) => (
          <div key={e.id} className="card flex flex-col">
            <div className="mb-1 flex items-center gap-2"><BookOpen className="h-4 w-4 text-brand-500" /><h3 className="font-semibold">{e.title}</h3>
              <span className={`ml-auto rounded px-1.5 py-0.5 text-xs ${LV[e.level] || LV[1]}`}>{t('lab.level')} {e.level}</span></div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{e.goal}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-500">{e.questions?.map((q: string, i: number) => <li key={i}>{q}</li>)}</ul>
            <div className="mt-3 flex items-center justify-between pt-1"><span className="text-xs text-slate-400">{e.kind} · {e.topic}</span>
              <button className="btn-primary !py-1" onClick={() => onLoad(e)}><Play className="h-4 w-4" />{t('lab.start')}</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
