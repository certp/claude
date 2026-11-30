import { Link } from '@tanstack/react-router';
import { SlidersHorizontal } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import React, { useEffect, useRef, useState } from 'react';

import type { Certificate, PracticeMode } from '../catalog/types';
import { buttonClass, segmentClass } from './classes';
import { Badge } from './components/badge';
import { Button } from './components/button';
import { Progress as ProgressBar } from './components/progress';
import { Icon } from './Icon';

export function Topbar({
  cert,
  count,
  mode,
  children,
}: {
  cert: Certificate;
  count: number;
  mode: PracticeMode;
  children?: ReactNode;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!settingsOpen) return;

    const pointer = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        !settings.current?.contains(e.target) &&
        !toggle.current?.contains(e.target)
      )
        setSettingsOpen(false);
    };

    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        toggle.current?.focus();
      }
    };

    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', key);
    };
  }, [settingsOpen]);
  return (
    <header className="topbar sticky top-0 z-20 shrink-0 border-b border-line bg-surface/95 backdrop-blur-[10px]">
      <div className="topbar-in relative mx-auto flex max-w-[1760px] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <Link
          className="back grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink no-underline hover:border-primary hover:text-primary sm:size-9"
          id="btn-home"
          title="Chọn chứng chỉ"
          aria-label="Về trang chọn chứng chỉ"
          to="/"
        >
          <Icon name="back" />
        </Link>
        <div
          className="brand flex min-w-0 flex-1 items-center gap-2 [&_b]:block [&_b]:truncate [&_b]:text-sm [&_b]:leading-tight [&_small]:text-xs [&_small]:text-muted max-[760px]:[&>div:last-child]:hidden"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          <div
            className="badge grid h-9 shrink-0 place-items-center rounded-lg bg-accent px-2 text-[11px] font-bold whitespace-nowrap text-white"
            style={{ background: cert.accent }}
          >
            {cert.code}
          </div>
          <div className="min-w-0">
            <b>{cert.name}</b>
            <small>
              {cert.sub} • {count} câu
            </small>
          </div>
        </div>
        <div
          className="seg inline-flex shrink-0 gap-1 rounded-lg bg-secondary p-1"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          {['learn', 'exam'].map((m) => (
            <Link
              key={m}
              to="/$cert/$mode/"
              params={{ cert: cert.id, mode: m }}
              data-mode={m}
              aria-current={mode === m ? 'page' : undefined}
              className={segmentClass(mode === m, 'px-2.5 sm:px-3')}
            >
              {m === 'learn' ? 'Học' : 'Thi'}
            </Link>
          ))}
        </div>
        {mode === 'learn' && children && (
          <Button
            ref={toggle}
            className={buttonClass(
              'default',
              'mobile-toggle size-11 px-0 aria-expanded:border-primary aria-expanded:bg-primary aria-expanded:text-primary-foreground sm:size-auto sm:min-h-9 sm:px-3',
            )}
            id="settings-toggle"
            aria-controls="header-actions"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen(!settingsOpen)}
          >
            <SlidersHorizontal
              className="size-4"
              aria-hidden="true"
            />
            <span className="max-[760px]:sr-only">Tùy chọn</span>
          </Button>
        )}
        <div
          ref={settings}
          id="header-actions"
          className={
            'actions min-w-0 empty:hidden ' +
            (mode === 'learn'
              ? 'absolute top-[calc(100%_+_8px)] right-3 z-30 flex max-h-[min(78dvh,calc(100dvh-80px))] w-[min(360px,calc(100%_-_24px))] flex-col flex-nowrap items-stretch gap-3 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-4 shadow-xl sm:right-6 [&>*]:shrink-0 ' +
                (settingsOpen ? '' : 'hidden!')
              : '')
          }
        >
          {children}
        </div>
      </div>
    </header>
  );
}

export function QuestionMap({
  items,
  current = -1,
  onGo,
  title = 'Danh sách câu hỏi',
  count,
  mode = 'learn',
  open,
  setOpen,
  sheet = false,
}: {
  items: { id?: string; m: number; cls?: string; flagged?: boolean }[];
  current?: number;
  onGo: (i: number) => void;
  title?: string;
  count: string;
  mode?: 'learn' | 'run' | 'result';
  open: boolean;
  setOpen: (open: boolean) => void;
  sheet?: boolean;
}) {
  const legend =
    mode === 'run'
      ? [
          ['primary', 'Đã chọn'],
          ['gray', 'Chưa làm'],
          ['warn', 'Đánh dấu'],
        ]
      : [
          ['ok', 'Đúng'],
          ['bad', 'Sai'],
          ['gray', mode === 'result' ? 'Bỏ trống' : 'Chưa làm'],
        ];

  return (
    <aside
      className={
        'panel side sticky top-[76px] flex max-h-[calc(100dvh_-_96px)] min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm max-[900px]:static max-[900px]:max-h-none max-[760px]:gap-3 max-[760px]:p-3 lg:p-4 ' +
        (sheet
          ? 'static! max-h-none! border-0 p-2 shadow-none [&_.map-toggle]:hidden! [&_[id=map-slot]]:max-h-none!'
          : open
            ? 'map-open max-[900px]:pb-3'
            : 'max-[900px]:[&_.legend]:hidden max-[900px]:[&_[id=map-slot]]:hidden')
      }
    >
      <h3 className="flex shrink-0 items-center justify-between text-sm max-[900px]:justify-start max-[900px]:gap-2">
        {title}{' '}
        <span
          className="text-[13px] font-semibold text-muted max-[900px]:ml-auto"
          id="side-count"
        >
          {count}
        </span>
        <button
          className="map-toggle hidden min-h-11 min-w-12 cursor-pointer rounded-[9px] bg-surface-alt font-semibold text-ink aria-expanded:bg-primary aria-expanded:text-primary-foreground max-[900px]:inline-block"
          aria-expanded={open}
          aria-controls="map-slot"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Thu gọn' : 'Mở'}
        </button>
      </h3>
      <div
        id="map-slot"
        className="-mx-2 min-h-0 flex-auto overflow-x-hidden overflow-y-auto px-2 py-1 [scrollbar-width:thin] max-[900px]:max-h-40 max-[900px]:flex-none"
      >
        <div className="map grid grid-cols-5 gap-2 max-[900px]:grid-cols-[repeat(auto-fill,minmax(36px,1fr))] max-[760px]:grid-cols-[repeat(auto-fill,minmax(44px,1fr))] min-[1200px]:max-[1439px]:grid-cols-4 2xl:grid-cols-6">
          {items.map((it, i) => (
            <button
              key={it.id ?? i}
              type="button"
              className={
                'node relative grid aspect-square cursor-pointer place-items-center rounded-md border border-transparent p-0 text-[12.5px] font-bold transition-[transform,background-color] duration-150 hover:brightness-95 max-[760px]:min-h-11 ' +
                (it.cls === 'done'
                  ? mode === 'run'
                    ? 'done border-primary/40 bg-primary-soft text-primary'
                    : 'done border-ok/30 bg-ok-soft text-ok'
                  : it.cls === 'bad'
                    ? 'bad border-bad/30 bg-bad-soft text-bad'
                    : 'border-line bg-surface-alt text-gray-ink') +
                (i === current
                  ? it.cls === 'done' || it.cls === 'bad'
                    ? ' cur border-primary! ring-2 ring-primary ring-offset-1 ring-offset-card'
                    : ' cur border-primary! bg-primary! text-primary-foreground! ring-2 ring-primary ring-offset-1 ring-offset-card'
                  : '')
              }
              data-go={i}
              aria-current={i === current ? 'step' : undefined}
              data-flagged={it.flagged || undefined}
              title={`Câu ${i + 1}${i === current ? ' • Đang xem' : ''}${it.m > 1 ? ` • chọn ${it.m} đáp án` : ''}${it.flagged ? ' • Đánh dấu' : ''}`}
              onClick={() => onGo(i)}
            >
              {i + 1}
              {it.flagged && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -left-0.5 size-2.5 rounded-full border border-card bg-warn"
                />
              )}
              {it.m > 1 && (
                <b className="mb absolute -top-[5px] -right-[5px] h-4 min-w-4 rounded-full bg-warn px-[3px] text-center text-[10px] leading-4 font-extrabold text-warn-foreground shadow-[0_0_0_2px_var(--surface)]">
                  {it.m}
                </b>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="legend flex shrink-0 flex-wrap gap-3 text-xs text-muted [&_i]:mr-[5px] [&_i]:inline-block [&_i]:size-2.5 [&_i]:rounded-full [&_i]:align-[-1px]">
        {legend.map(([color, label]) => (
          <span key={color}>
            <i style={{ background: 'var(--' + color + ')' }} />
            {label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm border-2 border-primary" />
          Đang xem
        </span>
        <span>
          <i style={{ background: 'var(--warn)', width: 12, height: 12, borderRadius: 99 }} />
          Nhiều đáp án
        </span>
      </div>
    </aside>
  );
}

export function Progress({ value }: { value: number }) {
  return <ProgressBar value={value} />;
}

export function Chip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className="chip gap-2 px-3 py-1.5 text-xs max-[760px]:px-2 max-[760px]:py-[3px] [&_i]:size-2 [&_i]:rounded-full"
    >
      {color && <i style={{ background: 'var(--' + color + ')' }} />}
      {children}
    </Badge>
  );
}
