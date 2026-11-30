import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Award, BookOpen, Code2, Layers3, Target } from 'lucide-react';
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
import { ThemePicker } from '../ui/ThemePicker';

type ProgressSnapshot = { checked?: Record<string, boolean>; order?: string[] };
const progressKeys = CERTS.map((cert) => KEY(cert.id, 'learn'));

export function HomePage() {
  const snapshots = useStorageSnapshot<ProgressSnapshot>(progressKeys);
  const progress = Object.fromEntries(CERTS.map((cert, i) => [cert.id, snapshots[i]]));
  const total = CERTS.reduce((sum, cert) => sum + QUESTION_COUNTS[cert.id], 0);
  const completed = CERTS.reduce(
    (sum, cert) => sum + Object.keys(progress[cert.id]?.checked || {}).length,
    0,
  );

  const overall = total ? Math.min(100, Math.round((completed / total) * 100)) : 0;

  return (
    <>
      <header className="border-b border-border bg-card/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-5 sm:py-4">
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
          <ThemePicker />
          <Badge
            variant="outline"
            className="hidden gap-2 border-emerald-600/20 bg-emerald-500/10 text-emerald-800 sm:inline-flex dark:text-emerald-300"
          >
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Offline
          </Badge>
        </div>
      </header>
      <main className="home mx-auto max-w-7xl space-y-4 px-3 py-4 sm:space-y-7 sm:px-5 sm:py-8">
        <section className="relative isolate grid overflow-hidden rounded-2xl bg-[#241a37] text-white shadow-md shadow-violet-950/10 sm:rounded-3xl sm:shadow-xl lg:grid-cols-[1.5fr_1fr] dark:border dark:border-border dark:bg-card dark:text-foreground">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,#8054ad_0%,transparent_55%),radial-gradient(ellipse_at_bottom_left,#994c45_0%,transparent_55%)] dark:hidden"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 -z-10 hidden size-[420px] rounded-full border border-white/15 ring-[40px] ring-white/5 sm:block"
          />
          <div className="flex flex-col items-start justify-center p-4 sm:p-10 lg:p-12">
            <Badge
              variant="outline"
              className="mb-6 hidden gap-2 border-white/20 bg-white/10 px-3 py-1 text-white lg:inline-flex dark:border-border dark:bg-primary-soft dark:text-primary"
            >
              <Target className="size-3.5" />
              Không gian luyện thi
            </Badge>
            <h1 className="max-w-xl text-2xl leading-[1.1] font-bold tracking-[-.035em] sm:text-4xl lg:text-6xl">
              Từng câu hỏi.
              <span className="mt-1 block text-[#f9bb9d] dark:text-primary">
                Tiến gần mục tiêu.
              </span>
            </h1>
            <p className="mt-5 hidden max-w-md text-sm leading-relaxed text-white/75 lg:block lg:text-base dark:text-muted-foreground">
              Luyện thi Claude Certification theo từng chủ đề, theo dõi tiến độ và tự tin bước vào
              kỳ thi.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-white/90 lg:mt-7 lg:text-sm dark:text-foreground">
              <span className="inline-flex items-center gap-2">
                <BookOpen className="size-4 text-[#f9bb9d] dark:text-primary" />
                {total} câu hỏi
              </span>
              <span className="inline-flex items-center gap-2">
                <Award className="size-4 text-[#f9bb9d] dark:text-primary" />
                {CERTS.length} chứng chỉ
              </span>
            </div>
          </div>
          <div className="mx-4 mb-4 rounded-xl border border-white/15 bg-white/10 p-3 lg:hidden dark:border-border dark:bg-background">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs text-white/85 dark:text-muted-foreground">
              <span>
                {completed}/{total} câu đã học
              </span>
              <span className="font-semibold tabular-nums">{overall}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Tiến độ tổng thể"
              aria-valuenow={overall}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-white/20 dark:bg-surface-alt"
            >
              <div
                className="h-full rounded-full bg-[#f9bb9d] dark:bg-primary"
                style={{ width: `${overall}%` }}
              />
            </div>
          </div>
          <div className="hidden items-center justify-center p-5 pt-0 lg:flex lg:py-10 lg:pr-10">
            <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm sm:p-6 dark:border-border dark:bg-background">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-white/85 dark:text-muted-foreground">
                  Hành trình của bạn
                </p>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-white dark:bg-primary-soft dark:text-primary">
                  Tổng quan
                </span>
              </div>
              <div className="my-5 flex items-center gap-5">
                <div
                  role="progressbar"
                  aria-label="Tiến độ tổng thể"
                  aria-valuenow={overall}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="grid size-24 shrink-0 place-items-center rounded-full p-2 sm:size-28"
                  style={{
                    background: `conic-gradient(light-dark(#f9bb9d, var(--primary)) ${overall}%, #ffffff22 0)`,
                  }}
                >
                  <div className="grid size-full place-items-center rounded-full bg-[#372746] text-2xl font-bold tabular-nums dark:bg-surface-alt">
                    {overall}%
                  </div>
                </div>
                <div>
                  <p className="text-3xl font-bold tabular-nums sm:text-4xl">{completed}</p>
                  <p className="text-sm text-white/75 dark:text-muted-foreground">
                    / {total} câu đã học
                  </p>
                </div>
              </div>
              <div className="space-y-3 border-t border-white/15 pt-4">
                {CERTS.map((cert) => {
                  const count = QUESTION_COUNTS[cert.id];
                  const done = Object.keys(progress[cert.id]?.checked || {}).length;

                  return (
                    <div
                      key={cert.id}
                      className="flex items-center gap-3 text-xs text-white/85 dark:text-muted-foreground"
                    >
                      <span className="w-14 shrink-0 font-medium">{cert.code}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15 dark:bg-surface-alt">
                        <div
                          className="h-full rounded-full bg-[#f9bb9d] dark:bg-primary"
                          style={{ width: `${Math.min(100, (done / count) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right tabular-nums">
                        {done}/{count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="mb-1 hidden text-xs font-semibold tracking-widest text-primary uppercase sm:block">
              Chọn lộ trình
            </p>
            <h2 className="text-xl font-bold tracking-tight sm:text-3xl">Chứng chỉ của bạn</h2>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
              Học theo tốc độ của bạn hoặc thử sức với bài thi mô phỏng.
            </p>
          </div>
          <Badge variant="outline">{CERTS.length} lộ trình</Badge>
        </div>
        <div className="cards grid grid-cols-1 gap-3 min-[761px]:grid-cols-2 lg:gap-4 xl:grid-cols-4">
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
            const cover = `linear-gradient(135deg, color-mix(in srgb, ${cert.accent} 45%, #111827), light-dark(${cert.accent}, color-mix(in srgb, ${cert.accent} 30%, var(--surface))))`;

            return (
              <Card
                key={cert.id}
                className="cert-card group flex min-w-0 flex-col overflow-hidden rounded-2xl transition-[transform,box-shadow] duration-200 motion-reduce:transform-none lg:hover:-translate-y-1 lg:hover:shadow-xl"
                style={{ '--accent': cert.accent } as CSSProperties}
              >
                <div
                  className="relative isolate flex items-center gap-3 overflow-hidden p-3 text-white lg:block lg:p-5"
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
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/15 lg:size-11 dark:bg-surface-alt">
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
                    <h3 className="text-lg font-bold tracking-tight lg:mt-1 lg:text-3xl">
                      {track}
                    </h3>
                  </div>
                </div>
                <CardHeader className="flex-1 gap-2 px-3 py-3 lg:p-6">
                  <CardTitle className="hidden text-base lg:block">{cert.name}</CardTitle>
                  <CardDescription className="text-xs lg:text-sm">{cert.desc}</CardDescription>
                  <span className="mt-2 hidden items-center gap-1.5 text-xs font-medium text-muted-foreground lg:inline-flex">
                    <BookOpen
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    {count} câu hỏi
                  </span>
                </CardHeader>
                <CardContent className="space-y-1.5 px-3 pb-3 lg:px-6 lg:pb-6">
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
                <CardFooter className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] gap-2 px-3 pb-3 lg:flex lg:flex-wrap lg:px-6 lg:pb-6">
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
        <footer className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Công cụ luyện thi độc lập, không liên kết với Anthropic.
        </footer>
      </main>
    </>
  );
}
