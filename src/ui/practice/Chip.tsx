import type { ReactNode } from 'react';

import { Badge } from '#/ui/components/badge.tsx';

export function Chip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className="chip gap-2 px-3 py-1.5 text-xs max-[760px]:px-2 max-[760px]:py-1 [&_i]:size-2 [&_i]:rounded-full"
    >
      {color && <i style={{ background: 'var(--' + color + ')' }} />}
      {children}
    </Badge>
  );
}
