import { useCallback, useEffect, useRef, useState } from 'react';
import type { Toast } from './components/Toasts.js';

/** Re-renders every `everyMs` and returns the client clock (for counting clocks down). */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

export function useToasts(lifetimeMs = 6_000) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const push = useCallback(
    (text: string, kind: Toast['kind'] = 'info', link?: Toast['link']) => {
      const id = next.current++;
      setToasts((list) => [...list.slice(-4), { id, text, kind, ...(link && { link }) }]);
      setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), lifetimeMs);
    },
    [lifetimeMs],
  );
  return { toasts, push };
}
