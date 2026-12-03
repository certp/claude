import { createRoute, useNavigate, useLocation } from '@tanstack/react-router';
import { useEffect } from 'react';

import { parseHash } from '#/core/router.ts';
import { HomePage } from '#/home/HomePage.tsx';

import { Route as rootRoute } from './__root';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: IndexPage,
});

function IndexPage() {
  const navigate = useNavigate();
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    // Keep bookmarks from the old hash router working.
    const old = parseHash(window.location.hash);
    if (old.cert && old.mode) {
      void navigate({
        to: '/$cert/$mode/',
        params: { cert: old.cert, mode: old.mode },
        replace: true,
        hash: '',
      });
    }
  }, [hash, navigate]);
  return <HomePage />;
}
