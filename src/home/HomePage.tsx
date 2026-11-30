import { Link } from '@tanstack/react-router';
import { Award, BookOpen, ChevronRight, Code2, Layers3 } from 'lucide-react';
import type { CSSProperties } from 'react';

import questionIds from '../../data/question-ids.json';
import { BackupPanel } from '../backup/BackupPanel';
import { CERTS } from '../catalog/certificates.ts';
import { KEY } from '../core/storage.ts';
import { useStorageSnapshot } from '../core/useStorageSnapshot';
import { memorySummary } from '../memory/memory-summary';
import { MemoryProvider } from '../memory/MemoryProvider';
import { useMemoryIndex } from '../memory/useMemory';
import { Badge } from '../ui/components/badge';
import { CardContent } from '../ui/components/card';
import { Progress } from '../ui/components/progress';

type DeadlineSnapshot = { examDeadline?: number };
const progressKeys = CERTS.map((cert) => KEY(cert.id, 'learn'));

export function HomePage() {
  return (
    <MemoryProvider>
      <HomeDashboard />
    </MemoryProvider>
  );
}

function deadlineLabel(deadline: number, now: number) {
  const minutes = Math.ceil((deadline - now) / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return 'Thi sau ' + days + ' ngày ' + (hours % 24) + ' giờ';
  if (hours) return 'Thi sau ' + hours + ' giờ ' + (minutes % 60) + ' phút';

  return 'Thi sau ' + minutes + ' phút';
}

function HomeDashboard() {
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
              Chọn lộ trình
            </p>
            <h1 className="text-xl font-bold tracking-tight sm:text-3xl">Chứng chỉ của bạn</h1>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
              Học theo tốc độ của bạn hoặc thử sức với bài thi mô phỏng.
            </p>
          </div>
          <Badge variant="outline">{CERTS.length} lộ trình</Badge>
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
            const label = deadline ? 'Sẵn sàng tại giờ thi' : 'Nhớ tốt hiện tại';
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
                    <p className="text-xs font-medium text-white/80">{cert.code} · {total} câu hỏi</p>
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
                    <p className="text-xs text-muted-foreground">Không thể đọc lịch sử ghi nhớ</p>
                  ) : (
                    <>
                      <Progress
                        value={percent}
                        aria-label={label}
                        className="bg-accent/10"
                      />
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          {learned}/{total} câu đã học
                        </span>
                        {deadline && <span>{deadlineLabel(deadline, now)}</span>}
                      </div>
                    </>
                  )}
                </CardContent>
              </Link>
            );
          })}
                  >
                    {saved?.order?.length ? 'Tiếp tục' : 'Bắt đầu học'}
                    <Icon name="arrowR" />
                  </Link>
                  <Link
                    to="/$cert/$mode/"
                    params={{ cert: cert.id, mode: 'exam' }}
                    className={buttonVariants({
                      variant: 'outline',
                      className: 'min-h-11 min-w-0 px-2 lg:flex-1 lg:px-4',
                    })}
                  >
                    Thi thử{' '}
                    <ArrowUpRight
                      className="size-3.5"
                      aria-hidden="true"
                    />
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
        <BackupPanel />
      </main>
    </>
  );
}
