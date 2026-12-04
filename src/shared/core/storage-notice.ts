import { createContext, use } from 'react';

export const NoticeContext = createContext<(message: string) => void>(() => {});

export function useStorageNotice() {
  return use(NoticeContext);
}
