import { DragEvent, useEffect, useRef, useState } from 'react';
import { Download, File as FileIcon, FileText, Film, Image as ImageIcon, Music, Trash2, Upload } from 'lucide-react';
import { api, downloadFile, uploadUrl } from '../lib/api';
import type { FileItem } from '../lib/types';
import { useT } from '../context/PrefsContext';
import { useToast } from '../context/ToastContext';
import { Empty, Loading, PageHeader, Spinner, Tabs } from '../components/ui';
import { cn, formatBytes, formatDate } from '../lib/utils';

type Filter = 'all' | 'image' | 'document' | 'audio' | 'video' | 'other';
const ICON: Record<string, any> = { image: ImageIcon, document: FileText, audio: Music, video: Film, other: FileIcon };

export default function Files() {
  const t = useT();
  const toast = useToast();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number; percentage: number } | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function load() {
    try {
      const [f, u] = await Promise.all([
        api.get<FileItem[]>('/files/', { limit: 100, file_type: filter === 'all' ? undefined : filter }),
        api.get('/storage/usage'),
      ]);
      setFiles(f); setUsage(u);
    } catch (e: any) { toast.err(e.message); } finally { setLoading(false); }
  }
  useEffect(() => { setLoading(true); load(); }, [filter]);

  async function upload(list: FileList | File[]) {
    setUploading(true);
    let ok = 0;
    for (const f of Array.from(list)) {
      try {
        const form = new FormData();
        form.append('file', f);
        await api.upload('/files/upload', form);
        ok++;
      } catch (e: any) { toast.err(`${f.name}: ${e.message}`); }
    }
    setUploading(false);
    if (ok) { toast.ok(t('files.uploaded', { n: ok })); load(); }
  }

  function onDrop(e: DragEvent) { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }

  async function remove(f: FileItem) {
    if (!confirm(t('files.confirmDelete'))) return;
    try { await api.del(`/files/${f.id}`); toast.ok(t('common.deleted')); load(); } catch (e: any) { toast.err(e.message); }
  }

  return (
    <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
      <PageHeader title={t('nav.files')} subtitle={t('files.subtitle')} actions={
        <>
          <input ref={input} type="file" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
          <button className="btn-primary" onClick={() => input.current?.click()} disabled={uploading}>
            {uploading ? <Spinner className="text-white" /> : <Upload className="h-4 w-4" />} {t('files.upload')}
          </button>
        </>
      } />

      {usage && (
        <div className="card mb-4">
          <div className="mb-1 flex justify-between text-sm"><span>{t('files.storage')}</span><span>{formatBytes(usage.used)} / {formatBytes(usage.limit)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className={cn('h-full rounded-full', usage.percentage > 90 ? 'bg-red-500' : 'bg-brand-500')} style={{ width: `${Math.min(100, usage.percentage)}%` }} />
          </div>
        </div>
      )}

      <Tabs value={filter} onChange={setFilter} items={[
        { id: 'all', label: t('common.all') }, { id: 'image', label: t('files.type.image') }, { id: 'document', label: t('files.type.document') },
        { id: 'audio', label: t('files.type.audio') }, { id: 'video', label: t('files.type.video') }, { id: 'other', label: t('files.type.other') },
      ]} />

      <div className={cn('rounded-xl border-2 border-dashed p-1 transition', drag ? 'border-brand-500 bg-brand-500/5' : 'border-transparent')}>
        {loading ? <Loading /> : files.length === 0 ? (
          <Empty icon={<Upload className="h-10 w-10" />} title={t('files.empty')} hint={t('files.dropHint')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {files.map((f) => {
              const I = ICON[f.file_type] || FileIcon;
              return (
                <div key={f.id} className="card flex flex-col !p-3">
                  <div className="mb-2 flex h-28 items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                    {f.file_type === 'image' ? <img src={uploadUrl(f.file_path)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <I className="h-10 w-10 text-slate-400" />}
                  </div>
                  <div className="truncate text-sm font-medium" title={f.original_filename}>{f.original_filename}</div>
                  <div className="text-xs text-slate-500">{formatBytes(f.file_size)} · {formatDate(f.created_at, false)}</div>
                  <div className="mt-2 flex justify-end gap-1">
                    <button className="btn-ghost !p-1.5" title={t('files.download')} onClick={() => downloadFile(f.id, f.original_filename).catch((e) => toast.err(e.message))}><Download className="h-4 w-4" /></button>
                    <button className="btn-ghost !p-1.5 text-red-500" title={t('common.delete')} onClick={() => remove(f)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
