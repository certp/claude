import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { MemoryContext, useMemorySnapshot } from './useMemory';

export function MemoryProvider({ children }: { children: ReactNode }) {
  const snapshot = useMemorySnapshot();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());

    const timer = setInterval(tick, 60_000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);
  const value = useMemo(() => ({ ...snapshot, now }), [snapshot, now]);

  return <MemoryContext value={value}>{children}</MemoryContext>;
}
