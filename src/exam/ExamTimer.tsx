import { useEffect, useState } from 'react';

import { fmtTime } from '#/core/utils.ts';
import { Icon } from '#/ui/Icon.tsx';

export function ExamTimer({ start }: { start: number }) {
  const [elapsed, setElapsed] = useState(() => fmtTime((Date.now() - start) / 1000));
  useEffect(() => {
    const tick = () => setElapsed(fmtTime((Date.now() - start) / 1000));

    tick();
    const handle = setInterval(tick, 1000);

    return () => clearInterval(handle);
  }, [start]);
  return (
    <span className="timer inline-flex shrink-0 items-center gap-1 rounded-md bg-surface-alt px-2 py-1.5 text-xs font-semibold tabular-nums sm:text-sm">
      <Icon name="clock" />
      <span id="timer">{elapsed}</span>
    </span>
  );
}
