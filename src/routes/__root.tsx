import { createRootRoute, HeadContent, Outlet, Link } from '@tanstack/react-router';

import { buttonVariants } from '../ui/components/button';

export const Route = createRootRoute({
  head: () => ({ meta: [{ title: 'Claude Cert Practice' }] }),
  component: () => (
    <>
      <HeadContent />
      <Outlet />
    </>
  ),
  notFoundComponent: () => (
    <main className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6">
      <h1 className="mt-4 mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        Không tìm thấy trang
      </h1>
      <Link
        className={buttonVariants({ variant: 'outline' })}
        to="/"
      >
        Về trang chủ
      </Link>
    </main>
  ),
});
