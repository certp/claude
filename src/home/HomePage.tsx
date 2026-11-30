import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Award, BookOpen, Code2, Layers3 } from 'lucide-react';
import type { CSSProperties } from 'react';

import { BackupPanel } from '../backup/BackupPanel';
import { CERTS } from '../catalog/certificates.ts';
import { QUESTION_COUNTS } from '../catalog/question-bank';
import { KEY } from '../core/storage.ts';
import { useStorageSnapshot } from '../core/useStorageSnapshot';
import { Badge } from '../ui/components/badge';
import { buttonVariants } from '../ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/components/card';
import { Progress } from '../ui/components/progress';
import { Icon } from '../ui/Icon';

type ProgressSnapshot = { checked?: Record<string, boolean>; order?: string[] };
const progressKeys = CERTS.map((cert) => KEY(cert.id, 'learn'));

export function HomePage() {
  const snapshots = useStorageSnapshot<ProgressSnapshot>(progressKeys);
  const progress = Object.fromEntries(CERTS.map((cert, i) => [cert.id, snapshots[i]]));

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
            className="gap-2 border-emerald-600/20 bg-emerald-500/10 text-emerald-800"
          >
            <span className="size-1.5 rounded-full bg-emerald-500" />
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
          {CERTS.map((cert) => {
            const count = QUESTION_COUNTS[cert.id];
            const saved = progress[cert.id];
            const done = Object.keys(saved?.checked || {}).length;
            const percent = count ? Math.round((done / count) * 100) : 0;
            const CertIcon =
              cert.id === 'ccaf' || cert.id === 'ccap'
                ? Layers3
                : cert.id === 'ccao'
                  ? Award
                  : Code2;
            const track = cert.name.replace('Claude Certified ', '');
            const cover = `linear-gradient(135deg, color-mix(in srgb, ${cert.accent} 45%, #111827), ${cert.accent})`;

            return (
              <Card
                key={cert.id}
                className="cert-card group flex min-w-0 flex-col overflow-hidden rounded-2xl transition-[transform,box-shadow] duration-200 motion-reduce:transform-none min-[1200px]:grid min-[1200px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] min-[1200px]:grid-rows-[1fr_auto_auto] lg:hover:-translate-y-1 lg:hover:shadow-lg"
                data-cert-theme={cert.id}
                style={{ '--primary': cert.accent } as CSSProperties}
              >
                <div
                  className="relative isolate flex items-center gap-3 overflow-hidden p-3 text-white min-[1200px]:row-span-3 min-[1200px]:flex min-[1200px]:flex-col min-[1200px]:items-stretch min-[1200px]:justify-between min-[1200px]:p-4 min-[1440px]:p-6 lg:block lg:p-4"
                  style={{ background: cover }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-9 -bottom-14 -z-10 hidden size-44 rotate-12 rounded-[2rem] border border-white/20 bg-white/10 lg:block"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-2 -bottom-10 -z-10 hidden size-32 rotate-12 rounded-[1.5rem] border border-white/20 lg:block"
                  />
                  <div className="contents lg:flex lg:items-start lg:justify-between lg:gap-2">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/15 lg:size-11">
                      <CertIcon
                        className="size-6"
                        aria-hidden="true"
                      />
                    </span>
                    <Badge
                      variant="outline"
                      className="order-3 ml-auto border-white/30 bg-white/10 text-white lg:ml-0"
                    >
                      {cert.code}
                    </Badge>
                  </div>
                  <div className="min-w-0 flex-1 lg:mt-7">
                    <p className="text-xs font-medium tracking-wide text-white/80">{cert.sub}</p>
                    <h3 className="text-lg font-bold tracking-tight min-[1200px]:text-2xl lg:mt-1 lg:text-3xl">
                      {track}
                    </h3>
                  </div>
                </div>
                <CardHeader className="flex-1 gap-2 px-3 py-3 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1440px]:p-6 lg:p-4">
                  <CardTitle className="hidden text-base min-[1200px]:hidden lg:block">
                    {cert.name}
                  </CardTitle>
                  <CardDescription className="text-xs lg:text-sm">{cert.desc}</CardDescription>
                  <span className="mt-2 hidden items-center gap-1.5 text-xs font-medium text-muted-foreground lg:inline-flex">
                    <BookOpen
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    {count} câu hỏi
                  </span>
                </CardHeader>
                <CardContent className="space-y-1.5 px-3 pb-3 min-[1200px]:col-start-2 min-[1200px]:row-start-2 min-[1440px]:px-6 min-[1440px]:pb-6 lg:px-4 lg:pb-4">
                  <div className="flex justify-between gap-2 text-xs text-muted-foreground lg:text-sm">
                    <span>
                      {done}/{count} câu đã học
                    </span>
                    <span className="font-medium tabular-nums">{percent}%</span>
                  </div>
                  <Progress
                    value={percent}
                    className="bg-accent/10"
                  />
                </CardContent>
                <CardFooter className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] gap-2 px-3 pb-3 min-[1200px]:col-start-2 min-[1200px]:row-start-3 min-[1440px]:px-6 min-[1440px]:pb-6 lg:flex lg:flex-wrap lg:px-4 lg:pb-4">
                  <Link
                    to="/$cert/$mode/"
                    params={{ cert: cert.id, mode: 'learn' }}
                    data-cert={cert.id}
                    className={buttonVariants({
                      variant: 'cert',
                      className: 'min-h-11 min-w-0 px-2 lg:flex-1 lg:px-4',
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
