import { queryOptions } from '@tanstack/react-query';

import { loadQuestionBank } from './question-bank';
import type { CertId } from './types';

export function questionBankOptions(cert: CertId) {
  return queryOptions({
    queryKey: ['question-bank', cert] as const,
    queryFn: ({ signal }) => loadQuestionBank(cert, signal),
    staleTime: Infinity,
    // SSR/prerender must not retain a GC timer that keeps Node alive.
    gcTime: typeof window === 'undefined' ? Infinity : 30 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
