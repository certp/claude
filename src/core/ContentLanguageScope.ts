import { createContext, useContext } from 'react';

import type { CertId } from '../catalog/types';

export const ContentLanguageScope = createContext<CertId | undefined>(undefined);

export function useContentCert() {
  return useContext(ContentLanguageScope);
}
