import { createRouter } from '@tanstack/react-router';

import { Route as practiceRoute } from './routes/$cert.$mode';
import { Route as rootRoute } from './routes/__root';
import { Route as homeRoute } from './routes/index';

export const router = createRouter({
  routeTree: rootRoute.addChildren([homeRoute, practiceRoute]),
  basepath: import.meta.env.BASE_URL,
  defaultPreload: false,
  trailingSlash: 'always',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
