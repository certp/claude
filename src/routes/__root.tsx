import { createRootRoute, HeadContent, Outlet, Scripts, Link } from '@tanstack/react-router'
import appStyles from '../../styles/app.css?url'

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
    <main className="home">
      <h1>Không tìm thấy trang</h1>
      <Link className="btn" to="/">Về trang chủ</Link>
    </main>
  ),
})

function RootDocument() {
  return (
    <html lang="vi">
      <head><HeadContent /></head>
      <body className="min-h-screen">
        <Outlet />
        <div id="modal-root" />
        <Scripts />
      </body>
    </html>
  )
}
