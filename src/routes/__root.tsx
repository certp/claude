import { createRootRoute, HeadContent, Outlet, Link } from '@tanstack/react-router';

import { useUiTranslation } from '../core/i18n';
import { buttonVariants } from '../ui/components/button';

export const Route = createRootRoute({
  head: () => ({ meta: [{ title: 'Claude Cert Practice' }] }),
  component: () => (
    <>
      <HeadContent />
      <Outlet />
    </>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { t } = useUiTranslation();

  return (
    <main className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6">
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
