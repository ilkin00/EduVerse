import { createContext, useCallback, useContext, useState, ReactNode } from 'react';

interface Toast { id: number; text: string; kind: 'ok' | 'err' }
interface ToastApi { ok: (t: string) => void; err: (t: string) => void }

const Ctx = createContext<ToastApi>(null as any);
let seq = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: 'ok' | 'err') => {
    const id = seq++;
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000);
  }, []);
  const api: ToastApi = { ok: (t) => push(t, 'ok'), err: (t) => push(t, 'err') };
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {items.map((i) => (
          <div key={i.id}
            className={`rounded-lg px-4 py-3 text-sm text-white shadow-lg ${i.kind === 'ok' ? 'bg-emerald-600' : 'bg-red-600'}`}>
            {i.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
