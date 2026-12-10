import { ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';
import { usePrefs } from '../context/PrefsContext';
import { LANGS, Lang } from '../lib/i18n';

export default function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  const { lang, setLang, t } = usePrefs();
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-900 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <GraduationCap className="mx-auto h-12 w-12" />
          <h1 className="mt-2 text-3xl font-bold">EduVerse</h1>
          <p className="text-sm text-brand-100">{t('auth.tagline')}</p>
        </div>
        <div className="card">
          <h2 className="mb-4 text-xl font-semibold">{title}</h2>
          {children}
        </div>
        <div className="mt-4 flex justify-center gap-2">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code as Lang)}
              className={`rounded-full px-3 py-1 text-xs ${lang === l.code ? 'bg-white text-brand-700' : 'text-white/80 hover:bg-white/10'}`}>
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
