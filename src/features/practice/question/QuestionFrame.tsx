import type { ComponentProps, Ref } from 'react';
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';

import { Card } from '#/ui/components/card.tsx';

import { useReadingTransitionPending } from './reading-transition';

type Props = ComponentProps<typeof Card> & {
  ref?: Ref<HTMLElement>;
  revision: string;
  loading?: boolean;
};

type Status = 'loading' | 'ready' | 'error';

const ReadingReady = createContext(true);

export function useReadingReady() {
  return useContext(ReadingReady);
}

// Readiness belongs to the committed card revision, not an individual canvas.
// Reserve the previous reading height while the new revision is being painted.
export function QuestionFrame({ revision, loading = false, children, ...props }: Props) {
  const region = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [paint, setPaint] = useState<{ revision: string; status: Status }>();
  const transitioning = useReadingTransitionPending();
  const status = loading || paint?.revision !== revision ? 'loading' : paint.status;

  useLayoutEffect(() => {
    const outer = region.current;
    const inner = content.current;
    if (!outer || !inner) return;

    function measure() {
      if (!outer || !inner) return;
      const next: Status =
        loading || inner.querySelector('[data-surface-status="loading"]')
          ? 'loading'
          : inner.querySelector('[data-surface-status="error"]')
            ? 'error'
            : 'ready';

      if (next !== 'loading')
        outer.style.minHeight = Math.ceil(inner.getBoundingClientRect().height) + 'px';
      setPaint((previous) =>
        previous?.revision === revision && previous.status === next
          ? previous
          : { revision, status: next },
      );
    }

    measure();
    const resize = new ResizeObserver(measure);
    const mutations = new MutationObserver(measure);

    resize.observe(inner);
    mutations.observe(inner, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-surface-status'],
    });

    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  }, [revision, loading]);

  return (
    <Card
      data-reading-frame=""
      data-reading-revision={revision}
      data-reading-status={status}
      {...props}
    >
      <div
        ref={region}
        className="flow-root [overflow-anchor:none]"
        data-reading-content=""
        aria-busy={loading}
      >
        <div
          ref={content}
          className="flow-root"
        >
          <ReadingReady value={status === 'ready' && !transitioning}>{children}</ReadingReady>
        </div>
      </div>
    </Card>
  );
}
