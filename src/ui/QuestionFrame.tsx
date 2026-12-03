import type { ComponentProps, Ref } from 'react';
import { useLayoutEffect, useRef } from 'react';

import { Card } from './components/card';

type Props = ComponentProps<typeof Card> & {
  ref?: Ref<HTMLElement>;
  loading?: boolean;
};

// Reserve the previous reading height until all new surfaces have painted.
// Store geometry only, never question text, frames or answer data.
export function QuestionFrame({ loading = false, children, ...props }: Props) {
  const region = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const outer = region.current;
    const inner = content.current;
    if (!outer || !inner) return;

    function measure() {
      if (!outer || !inner || loading || inner.querySelector('[data-surface-status="loading"]'))
        return;
      outer.style.minHeight = Math.ceil(inner.getBoundingClientRect().height) + 'px';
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
  }, [loading]);

  return (
    <Card
      data-reading-frame=""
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
          {children}
        </div>
      </div>
    </Card>
  );
}
