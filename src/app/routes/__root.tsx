import { createRootRoute, HeadContent, Outlet, Link } from '@tanstack/react-router';

import { useUiTranslation } from '#/core/i18n.ts';
import { buttonVariants } from '#/ui/components/button.tsx';

export const Route = createRootRoute({
  head: () => ({ meta: [{ title: 'Claude Cert Practice' }] }),
  component: () => (
    <div className="flex min-h-dvh flex-col">
      <HeadContent />
      <Outlet />
      <footer className="mt-auto px-4 py-3 text-center text-xs text-muted-foreground">
        v{import.meta.env.VITE_APP_BUILD_ID?.split('+')[0] ?? 'dev'}
        {import.meta.env.VITE_PREVIEW_PR && (
          <span
            title={`PR head: ${import.meta.env.VITE_PREVIEW_HEAD} · Built commit: ${import.meta.env.VITE_PREVIEW_COMMIT}`}
          >
            {` · Preview #${import.meta.env.VITE_PREVIEW_PR} · ${import.meta.env.VITE_PREVIEW_HEAD?.slice(0, 7)}`}
          </span>
        )}
      </footer>
    </div>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { t } = useUiTranslation();

  return (
    <main className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-md:px-3.5 max-md:py-6">
      <h1 className="mt-4 mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        {t('route.notFound')}
      </h1>
      <Link
        className={buttonVariants({ variant: 'outline' })}
        to="/"
      >
        {t('common.home')}
      </Link>
    </main>
  );
}
