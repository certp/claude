import { createContext, useContext, useState, type ReactNode } from 'react';

import { useUiTranslation } from '#/core/i18n.ts';

const NoticeContext = createContext<(message: string) => void>(() => {});

export function useStorageNotice() {
  return useContext(NoticeContext);
}

export function StorageNoticeProvider({ children }: { children: ReactNode }) {
  const { t } = useUiTranslation();
  const [notice, setNotice] = useState('');

  return (
    <NoticeContext.Provider value={setNotice}>
      {notice && (
        <div
          role="alert"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-[680px] items-start gap-3 rounded-xl border border-warn bg-surface p-4 text-sm text-ink shadow-panel"
        >
          <p className="min-w-0 flex-1">{t(notice)}</p>
          <button
            type="button"
            className="font-semibold text-primary"
            onClick={() => setNotice('')}
          >
            {t('common.close')}
          </button>
        </div>
      )}
      {children}
    </NoticeContext.Provider>
  );
}
