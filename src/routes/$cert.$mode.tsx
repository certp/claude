import { createFileRoute, notFound } from '@tanstack/react-router';

import { certById } from '../catalog/certificates.ts';
import { isCertId } from '../catalog/question-bank';
import { PracticePage } from '../ui/PracticePage';

export const Route = createFileRoute('/$cert/$mode')({
  loader: ({ params }) => {
    if (!isCertId(params.cert) || !['learn', 'exam'].includes(params.mode)) throw notFound();
  },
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
  const { cert, mode } = Route.useParams();
  if (!isCertId(cert)) throw notFound();
  return (
    <PracticePage
      key={cert + ':' + mode}
      cert={cert}
      mode={mode as 'learn' | 'exam'}
    />
  );
}
