import { createFileRoute, notFound } from '@tanstack/react-router';

import { certById } from '../catalog/certificates.ts';
import { isCertId, loadQuestionBank } from '../catalog/question-bank';
import { PracticePage, PracticeStatus } from '../ui/PracticePage';

export const Route = createFileRoute('/$cert/$mode')({
  // Keep question data out of the prerendered HTML. The browser imports only the selected bank.
  ssr: false,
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
        title: `${certById(params.cert)?.code ?? 'Claude'} • ${params.mode === 'exam' ? 'Thi' : 'Học'} • Claude Cert Practice`,
      },
    ],
  }),
  component: CoursePage,
});

function CoursePage() {
  const { cert, mode, bank } = Route.useLoaderData();

  return (
    <PracticePage
      key={cert.id + ':' + mode}
      cert={cert}
      mode={mode}
      bank={bank}
    />
  );
}
