import { createRoute, notFound } from '@tanstack/react-router';

import { certById } from '../catalog/certificates.ts';
import { isCertId, loadQuestionBank } from '../catalog/question-bank';
import { ContentLanguageScope } from '../core/ContentLanguageScope';
import { translate } from '../core/i18n';
import { PracticePage, PracticeStatus } from '../ui/PracticePage';
import { Route as rootRoute } from './__root';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$cert/$mode',
  staleTime: Infinity,
  loader: async ({ params: { cert, mode } }) => {
    if (!isCertId(cert) || (mode !== 'learn' && mode !== 'exam')) throw notFound();
    const certificate = certById(cert);
    if (!certificate) throw notFound();
    return { cert: certificate, mode, bank: await loadQuestionBank(cert) } as const;
  },
  pendingComponent: PracticeStatus,
  errorComponent: ({ error }) => (
    <PracticeStatus
      error={error instanceof Error ? error.message : String(error)}
      retry={() => window.location.reload()}
    />
  ),
  head: ({ params }) => ({
    meta: [
      {
        title: `${certById(params.cert)?.code ?? 'Claude'} • ${translate(params.mode === 'exam' ? 'common.exam' : 'common.learn')} • Claude Cert Practice`,
      },
    ],
  }),
  component: CoursePage,
});

function CoursePage() {
  const { cert, mode, bank } = Route.useLoaderData();

  return (
    <ContentLanguageScope value={cert.id}>
      <PracticePage
        key={cert.id + ':' + mode}
        cert={cert}
        mode={mode}
        bank={bank}
      />
    </ContentLanguageScope>
  );
}
