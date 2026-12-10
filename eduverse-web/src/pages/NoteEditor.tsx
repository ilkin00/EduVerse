import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Code, Heading1, Heading2, Italic, List, ListOrdered, Quote, Redo2, Save, Strikethrough, Undo2, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import type { FileItem, Note } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Loading, Spinner, Toggle } from '../components/ui';
import DrawingCanvas, { DrawingHandle } from '../components/DrawingCanvas';
import AudioRecorder, { Recording } from '../components/AudioRecorder';
import { cn } from '../lib/utils';

export default function NoteEditor() {
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const params = useParams();
  const isNew = !params.id;
  const [type, setType] = useState<string>(params.type || 'text');
  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const canvasRef = useRef<DrawingHandle>(null);

  const editor = useEditor({
    extensions: [StarterKit],
    content: '',
    onUpdate: () => setDirty(true),
  });

  useEffect(() => {
    if (isNew) return;
    (async () => {
      try {
        const n = await api.get<Note>(`/notes/${params.id}`);
        setNote(n); setType(n.note_type); setTitle(n.title); setIsPublic(n.is_public);
        if (n.note_type === 'audio' && n.content) {
          try {
            const meta = JSON.parse(n.content);
            const blob = await api.blob(`/files/download/${meta.fileId}`);
            const buf = await blob.arrayBuffer();
            setAudioUrl(URL.createObjectURL(new Blob([buf], { type: 'audio/webm' })));
          } catch { /* dosya silinmiş olabilir */ }
        }
      } catch (e: any) { toast.err(e.message); nav('/notes'); } finally { setLoading(false); }
    })();
    // editor, ilk render'da null olabilir; hazır olunca içerik tekrar yüklenir (aşağıdaki effect)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  // Not içeriğini editöre yalnızca bir kez (not + editör hazır olunca) yükle;
  // kayıttan sonra tekrar yüklemek imleci başa atardı.
  const loadedFor = useRef<number | null>(null);
  useEffect(() => {
    if (editor && note?.note_type === 'text' && loadedFor.current !== note.id) {
      editor.commands.setContent(note.content || '');
      loadedFor.current = note.id;
    }
  }, [editor, note]);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  async function save() {
    if (!title.trim()) return toast.err(t('notes.titleRequired'));
    setSaving(true);
    try {
      let saved: Note;
      if (type === 'audio') {
        if (isNew) {
          if (!recording) { setSaving(false); return toast.err(t('audio.recordFirst')); }
          const up = new FormData();
          up.append('file', recording.blob, `voice-${Date.now()}.webm`);
          const file = await api.upload<FileItem>('/files/upload', up);
          const form = new FormData();
          form.append('title', title.trim());
          form.append('file_id', String(file.id));
          form.append('duration', String(recording.duration));
          form.append('is_public', String(isPublic));
          saved = await api.upload<Note>('/notes/audio', form);
        } else {
          saved = await api.put<Note>(`/notes/${note!.id}`, { title: title.trim(), is_public: isPublic });
        }
      } else {
        const content = type === 'drawing' ? canvasRef.current!.toDataURL() : editor!.getHTML();
        const body = { title: title.trim(), content, is_public: isPublic };
        saved = isNew
          ? await api.post<Note>('/notes/', { ...body, note_type: type })
          : await api.put<Note>(`/notes/${note!.id}`, body);
      }
      setDirty(false);
      toast.ok(t('common.saved'));
      if (isNew) nav(`/notes/${saved.id}`, { replace: true });
      else setNote(saved);
    } catch (e: any) { toast.err(e.message); } finally { setSaving(false); }
  }

  if (loading) return <Loading />;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-center gap-3">
        <button className="btn-ghost !p-2" onClick={() => { if (!dirty || confirm(t('notes.discard'))) nav('/notes'); }}><ArrowLeft className="h-5 w-5" /></button>
        <input className="input !text-lg !font-semibold" placeholder={t('notes.title')} value={title}
          onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
        <button className="btn-primary shrink-0" onClick={save} disabled={saving}>
          {saving ? <Spinner className="text-white" /> : <Save className="h-4 w-4" />} {t('common.save')}
        </button>
      </div>

      <div className="mb-4 card !py-1">
        <Toggle checked={isPublic} onChange={(v) => { setIsPublic(v); setDirty(true); }} label={t('notes.public')} hint={t('notes.publicHint')} />
      </div>

      {type === 'text' && <TextEditor editor={editor} />}
      {type === 'drawing' && <DrawingCanvas ref={canvasRef} initial={note?.content} onChange={() => setDirty(true)} />}
      {type === 'audio' && (isNew
        ? <AudioRecorder onRecorded={(r) => { setRecording(r); setDirty(true); }} />
        : <div className="card">
            {audioUrl ? <audio controls src={audioUrl} className="w-full" /> : <p className="text-sm text-slate-500">{t('audio.missing')}</p>}
          </div>)}
    </div>
  );
}

function TextEditor({ editor }: { editor: ReturnType<typeof useEditor> }) {
  if (!editor) return null;
  const B = ({ on, active, children, title }: { on: () => void; active?: boolean; children: any; title: string }) => (
    <button type="button" title={title} onClick={on} className={cn('btn-ghost !p-2', active && 'bg-slate-200 dark:bg-slate-800')}>{children}</button>
  );
  return (
    <div>
      <div className="flex flex-wrap gap-1 rounded-t-lg border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
        <B title="Bold" on={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')}><Bold className="h-4 w-4" /></B>
        <B title="Italic" on={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')}><Italic className="h-4 w-4" /></B>
        <B title="Strike" on={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive('strike')}><Strikethrough className="h-4 w-4" /></B>
        <B title="H1" on={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} active={editor.isActive('heading', { level: 1 })}><Heading1 className="h-4 w-4" /></B>
        <B title="H2" on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })}><Heading2 className="h-4 w-4" /></B>
        <B title="Bullets" on={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')}><List className="h-4 w-4" /></B>
        <B title="Numbered" on={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')}><ListOrdered className="h-4 w-4" /></B>
        <B title="Quote" on={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')}><Quote className="h-4 w-4" /></B>
        <B title="Code" on={() => editor.chain().focus().toggleCodeBlock().run()} active={editor.isActive('codeBlock')}><Code className="h-4 w-4" /></B>
        <span className="mx-1 w-px bg-slate-300 dark:bg-slate-600" />
        <B title="Undo" on={() => editor.chain().focus().undo().run()}><Undo2 className="h-4 w-4" /></B>
        <B title="Redo" on={() => editor.chain().focus().redo().run()}><Redo2 className="h-4 w-4" /></B>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
