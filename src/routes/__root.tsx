import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRootRoute, HeadContent, Outlet, Scripts, Link } from '@tanstack/react-router';
import { useState } from 'react';

import { buttonClass } from '../ui/classes';

import appStyles from '../../styles/app.css?url';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'robots', content: 'noindex' },
      { title: 'Claude Cert Practice' },
    ],
    links: [{ rel: 'stylesheet', href: appStyles }],
  }),
  component: RootDocument,
  notFoundComponent: () => (
    <main className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6">
      <h1 className="mt-[18px] mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        Không tìm thấy trang
      </h1>
      <Link
        className={buttonClass()}
        to="/"
      >
        Về trang chủ
      </Link>
    </main>
  ),
});

function RootDocument() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <html lang="vi">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-app font-sans text-[15px] leading-[1.6] text-ink antialiased">
        <QueryClientProvider client={queryClient}>
          <Outlet />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
