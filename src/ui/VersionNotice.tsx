import { useUiTranslation } from '../core/i18n';
import { useEffect, useState } from 'react';

import { buildReloadUrl, fetchLatestBuild } from '../core/build-version';
import { Button } from './components/button';

const currentBuild = import.meta.env.VITE_APP_BUILD_ID;
const checkInterval = 60_000;

export function VersionNotice() {
  const { t } = useUiTranslation();
  const [latestBuild, setLatestBuild] = useState<string | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD || !currentBuild) return;
    const url = new URL(import.meta.env.BASE_URL + 'version.txt', window.location.origin);
    const controller = new AbortController();
    let checking = false;

    async function check() {
      if (checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const version = await fetchLatestBuild(url, controller.signal);
        if (!controller.signal.aborted && version && version !== currentBuild) {
          setLatestBuild(version);
        }
      } finally {
        checking = false;
      }
    }

    void check();
    const interval = window.setInterval(check, checkInterval);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  if (!latestBuild) return null;

  return (
    <aside className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-lg flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-lg">
      <div
        className="min-w-0 flex-1"
        role="status"
      >
        <p className="font-semibold">{t('version.new')}</p>
        <p className="text-muted">
          {t('version.reload', { version: latestBuild.split('+')[0] })}
        </p>
      </div>
      <Button
        size="sm"
        onClick={() => window.location.replace(buildReloadUrl(window.location.href, latestBuild))}
      >
        {t('common.reload')}
      </Button>
    </aside>
  );
}
