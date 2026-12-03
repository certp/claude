import { Link } from '@tanstack/react-router';
import { Award, BookOpen, ChevronRight, Code2, Layers3 } from 'lucide-react';
import type { CSSProperties } from 'react';
import questionIds from 'virtual:question-ids';

import { BackupPanel } from '../backup/BackupPanel';
import { CERTS } from '../catalog/certificates.ts';
import { useUiTranslation } from '../core/i18n';
import { KEY } from '../core/storage.ts';
import { useUiLanguage } from '../core/useLanguagePreference';
import { useStorageSnapshot } from '../core/useStorageSnapshot';
import { memorySummary } from '../memory/memory-summary';
import { MemoryProvider } from '../memory/MemoryProvider';
import { useMemoryIndex } from '../memory/useMemory';
import { Badge } from '../ui/components/badge';
import { CardContent } from '../ui/components/card';
import { Progress, ProgressIndicator, ProgressTrack } from '../ui/components/progress';
import { LanguageSelect } from '../ui/LanguageSelect';

type DeadlineSnapshot = { examDeadline?: number };
const progressKeys = CERTS.map((cert) => KEY(cert.id, 'learn'));

export function HomePage() {
  return (
    <MemoryProvider>
      <HomeDashboard />
    </MemoryProvider>
  );
}

function deadlineLabel(deadline: number, now: number, t: ReturnType<typeof useUiTranslation>['t']) {
  const minutes = Math.ceil((deadline - now) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return t('home.daysUntil', { days, hours: hours % 24 });
  if (hours) return t('home.hoursUntil', { hours, minutes: minutes % 60 });

  return t('home.minutesUntil', { minutes });
}

function HomeDashboard() {
  const { t } = useUiTranslation();
  const [language, setLanguage] = useUiLanguage();
  const snapshots = useStorageSnapshot<DeadlineSnapshot>(progressKeys);
  const { index, now, error } = useMemoryIndex();

  return (
    <>
      <header className="border-b border-border bg-card/90">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-5 sm:py-4">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-3 font-semibold text-foreground no-underline"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-xs text-primary-foreground">
              <BookOpen
                className="size-5"
                aria-hidden="true"
              />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">
              Claude Cert Practice
            </span>
          </Link>
          <LanguageSelect
            language={language}
            onChange={setLanguage}
            id="home-language-select"
            kind="ui"
          />
          <Badge
            variant="outline"
            className="gap-2 border-border bg-secondary text-muted-foreground"
          >
            <span className="size-1.5 rounded-full bg-gray-ink" />
            Offline
          </Badge>
        </div>
      </header>
      <main className="home mx-auto max-w-[1600px] space-y-4 px-3 py-4 min-[1440px]:space-y-7 min-[1440px]:py-8 sm:space-y-5 sm:px-5 sm:py-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="mb-1 hidden text-xs font-semibold tracking-widest text-primary uppercase sm:block">
              {t('home.chooseTrack')}
            </p>
            <h1 className="text-xl font-bold tracking-tight sm:text-3xl">
              {t('home.certificates')}
            </h1>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
              {t('home.subtitle')}
            </p>
          </div>
          <Badge variant="outline">{t('home.tracks', { count: CERTS.length })}</Badge>
        </div>
        <div className="cards grid grid-cols-1 gap-3 min-[761px]:grid-cols-2 min-[1200px]:grid-cols-2 min-[1440px]:gap-5 lg:gap-4">
          {CERTS.map((cert, i) => {
            const { total, learned, deadline, percent } = memorySummary(
              index,
              cert.id,
              questionIds[cert.id],
              now,
              snapshots[i]?.examDeadline,
            );
            const label = deadline ? t('home.ready') : t('home.remembered');
            const CertIcon =
              cert.id === 'ccaf' || cert.id === 'ccap'
                ? Layers3
                : cert.id === 'ccao'
                  ? Award
                  : Code2;
            const track = cert.name.replace('Claude Certified ', '');
            const cover = `linear-gradient(135deg, color-mix(in srgb, ${cert.accent} 45%, #111827), ${cert.accent})`;

            return (
              <Link
                key={cert.id}
                to="/$cert/$mode/"
                params={{ cert: cert.id, mode: 'learn' }}
                data-cert={cert.id}
                data-cert-theme={cert.id}
                className="cert-card group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground no-underline shadow-sm transition-[transform,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transform-none min-[1200px]:grid min-[1200px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:hover:-translate-y-1 lg:hover:shadow-lg"
                style={{ '--primary': cert.accent } as CSSProperties}
              >
                <div
                  className="relative isolate flex items-center gap-3 overflow-hidden p-3 text-white min-[1200px]:flex-col min-[1200px]:items-stretch min-[1200px]:justify-between min-[1200px]:p-4 min-[1440px]:p-6"
                  style={{ background: cover }}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/15">
                    <CertIcon
                      className="size-6"
                      aria-hidden="true"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold tracking-tight min-[1200px]:text-2xl">
                      {track}
                    </h3>
                    {cert.id === 'synthetic' && (
                      <p className="text-xs font-medium text-white/80">{t(cert.desc)}</p>
                    )}
                    <p className="text-xs font-medium text-white/80">
                      {t('home.bankCount', { code: cert.code, count: total })}
                    </p>
                  </div>
                </div>
                <CardContent className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-3 min-[1440px]:p-6 lg:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="ml-auto text-xl font-semibold tabular-nums">
                      {error ? '—' : percent + '%'}
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  {error ? (
                    <p className="text-xs text-muted-foreground">{t('home.memoryError')}</p>
                  ) : (
                    <>
                      <Progress
                        value={percent}
                        aria-label={label}
                      >
                        <ProgressTrack className="bg-accent/10">
                          <ProgressIndicator />
                        </ProgressTrack>
                      </Progress>
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                        <span>{t('home.learned', { learned, total })}</span>
                        {deadline && <span>{deadlineLabel(deadline, now, t)}</span>}
                      </div>
                    </>
                  )}
                </CardContent>
              </Link>
            );
          })}
        </div>
        <BackupPanel />
      </main>
    </>
  );
}
