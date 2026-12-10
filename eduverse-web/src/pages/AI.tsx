import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Calculator, FileText, GraduationCap, Languages, Layers, MessageSquare, Save, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Field, PageHeader, Spinner } from '../components/ui';
import { cn, escapeHtml } from '../lib/utils';

type Tool = 'chat' | 'explain' | 'math' | 'summarize' | 'quiz' | 'translate' | 'flashcards';
interface Model { id: string; name: string }

const TOOLS: { id: Tool; icon: any }[] = [
  { id: 'chat', icon: MessageSquare },
  { id: 'explain', icon: GraduationCap },
  { id: 'math', icon: Calculator },
  { id: 'summarize', icon: FileText },
  { id: 'quiz', icon: BookOpen },
  { id: 'translate', icon: Languages },
  { id: 'flashcards', icon: Layers },
];

// Backend'in beklediği değerler (Türkçe) — görünen etiketler çeviriden gelir
const LEVELS = ['ilkokul', 'ortaokul', 'lise', 'üniversite'];
const DIFFS = ['kolay', 'orta', 'zor'];
const LANGS_TARGET = ['İngilizce', 'Türkçe', 'Rusça', 'Almanca', 'Fransızca', 'İspanyolca', 'Arapça'];

export default function AI() {
  const t = useT();
  const [tool, setTool] = useState<Tool>('chat');
  const [models, setModels] = useState<Model[]>([]);
  const [model, setModel] = useState('');

  useEffect(() => { api.get<Model[]>('/ai/models').then(setModels).catch(() => {}); }, []);

  return (
    <div>
      <PageHeader title={t('nav.ai')} subtitle={t('ai.subtitle')} actions={
        models.length > 0 && (
          <select className="input !w-auto" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">{t('ai.defaultModel')}</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )
      } />

      <div className="mb-6 flex flex-wrap gap-2">
        {TOOLS.map((x) => (
          <button key={x.id} onClick={() => setTool(x.id)}
            className={cn('btn', tool === x.id ? 'bg-brand-600 text-white' : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700')}>
            <x.icon className="h-4 w-4" /> {t(`ai.tool.${x.id}`)}
          </button>
        ))}
      </div>

      {tool === 'chat' ? <Chat model={model} /> : <ToolForm key={tool} tool={tool} model={model} />}
    </div>
  );
}

function Chat({ model }: { model: string }) {
  const t = useT();
  const toast = useToast();
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    const history = msgs.slice(-6);
    setMsgs((m) => [...m, { role: 'user', text }]);
    setBusy(true);
    // Backend tek mesaj alıyor; sürekliliği için son birkaç tur mesaja eklenir.
    const message = history.length
      ? `${history.map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`).join('\n')}\nUser: ${text}`
      : text;
    try {
      const res = await api.post<{ response: string }>('/ai/chat', { message, model: model || undefined });
      setMsgs((m) => [...m, { role: 'assistant', text: res.response }]);
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="card flex h-[60vh] flex-col !p-0">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.length === 0 && <p className="mt-10 text-center text-slate-500">{t('ai.chatHint')}</p>}
        {msgs.map((m, i) => (
          <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm',
              m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800')}>{m.text}</div>
          </div>
        ))}
        {busy && <div className="flex"><div className="rounded-2xl bg-slate-100 px-4 py-2 dark:bg-slate-800"><Spinner /></div></div>}
        <div ref={end} />
      </div>
      <div className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
        <textarea className="input resize-none" rows={1} placeholder={t('ai.placeholder')} value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn-primary" onClick={send} disabled={busy || !input.trim()}><Send className="h-4 w-4" /></button>
        {msgs.length > 0 && <button className="btn-secondary" onClick={() => setMsgs([])}>{t('ai.clear')}</button>}
      </div>
    </div>
  );
}

function ToolForm({ tool, model }: { tool: Exclude<Tool, 'chat'>; model: string }) {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [level, setLevel] = useState('üniversite');
  const [diff, setDiff] = useState('orta');
  const [count, setCount] = useState(5);
  const [target, setTarget] = useState('İngilizce');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!text.trim()) return;
    setBusy(true); setOut('');
    try {
      let res: any;
      const m = model || undefined;
      switch (tool) {
        case 'explain': res = (await api.post('/ai/explain', { topic: text, level, model: m })).explanation; break;
        case 'math': res = (await api.post('/ai/solve-math', { problem: text, model: m })).solution; break;
        case 'summarize': res = (await api.post('/ai/summarize', { text, model: m })).summary; break;
        case 'quiz': res = (await api.post('/ai/generate-quiz', { topic: text, num_questions: count, difficulty: diff, model: m })).quiz; break;
        case 'translate': res = (await api.post('/ai/translate', { text, target_lang: target, model: m })).translation; break;
        case 'flashcards': res = (await api.post('/ai/flashcards', { topic: text, num_cards: count, model: m })).flashcards; break;
      }
      setOut(String(res ?? ''));
    } catch (e: any) { toast.err(e.message); } finally { setBusy(false); }
  }

  async function saveAsNote() {
    try {
      const title = `${t(`ai.tool.${tool}`)}: ${text.slice(0, 40)}`;
      const content = `<p>${escapeHtml(out).split('\n').join('<br>')}</p>`;
      const n = await api.post('/notes/', { title, content, note_type: 'text', is_public: false });
      toast.ok(t('common.saved'));
      nav(`/notes/${n.id}`);
    } catch (e: any) { toast.err(e.message); }
  }

  const long = tool === 'summarize' || tool === 'translate';

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card space-y-4">
        <Field label={t(`ai.input.${tool}`)}>
          <textarea className="input" rows={long ? 10 : 5} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-3">
          {tool === 'explain' && (
            <Field label={t('ai.level')}>
              <select className="input" value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => <option key={l} value={l}>{t(`ai.levels.${l}`)}</option>)}
              </select>
            </Field>
          )}
          {tool === 'quiz' && (
            <Field label={t('ai.difficulty')}>
              <select className="input" value={diff} onChange={(e) => setDiff(e.target.value)}>
                {DIFFS.map((l) => <option key={l} value={l}>{t(`ai.diff.${l}`)}</option>)}
              </select>
            </Field>
          )}
          {(tool === 'quiz' || tool === 'flashcards') && (
            <Field label={t('ai.count')}>
              <input type="number" min={1} max={20} className="input w-24" value={count} onChange={(e) => setCount(Math.max(1, Math.min(20, +e.target.value || 1)))} />
            </Field>
          )}
          {tool === 'translate' && (
            <Field label={t('ai.targetLang')}>
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                {LANGS_TARGET.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
          )}
        </div>
        <button className="btn-primary" onClick={run} disabled={busy || !text.trim()}>
          {busy ? <Spinner className="text-white" /> : <Send className="h-4 w-4" />} {t('ai.run')}
        </button>
      </div>

      <div className="card min-h-[200px]">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold">{t('ai.result')}</h3>
          {out && <button className="btn-secondary !py-1" onClick={saveAsNote}><Save className="h-4 w-4" /> {t('ai.saveAsNote')}</button>}
        </div>
        {busy ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div>
          : out ? <div className="whitespace-pre-wrap text-sm leading-relaxed">{out}</div>
          : <p className="text-sm text-slate-500">{t('ai.resultHint')}</p>}
      </div>
    </div>
  );
}
