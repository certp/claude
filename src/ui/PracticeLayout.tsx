import { Link } from '@tanstack/react-router';
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useRef, useState } from 'react';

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
  actions,
  children,
}: {
  cert: Certificate;
  count: number;
  mode: PracticeMode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  function closeSettings() {
    settings.current?.close();
    setSettingsOpen(false);
    toggle.current?.focus({ preventScroll: true });
  }

  return (
    <header className="topbar sticky top-0 z-20 shrink-0 border-b border-line bg-surface/95 backdrop-blur-[10px]">
      <div className="topbar-in relative mx-auto flex max-w-[1760px] flex-wrap items-center gap-2 px-3 py-2 min-[1800px]:max-w-[1840px] min-[1800px]:px-6 sm:gap-3 sm:px-4">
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
            className={buttonClass(
              'default',
              'mobile-toggle size-11 px-0 aria-expanded:border-primary aria-expanded:bg-primary aria-expanded:text-primary-foreground sm:size-auto sm:min-h-9 sm:px-3',
            )}
            ref={toggle}
            id="settings-toggle"
            aria-label="Tùy chọn"
            title="Tùy chọn"
            aria-haspopup="dialog"
            aria-controls="header-actions"
            aria-expanded={settingsOpen}
            onClick={() => {
              toggle.current?.focus({ preventScroll: true });
              settings.current?.showModal();
              setSettingsOpen(true);
            }}
          >
            <SlidersHorizontal
              className="size-4"
              aria-hidden="true"
            />
            <span className="max-[760px]:sr-only">Cài đặt</span>
          </Button>
        )}
        {actions && (
          <div className="order-last flex w-full items-center justify-end gap-1 min-[1024px]:order-none min-[1024px]:w-auto min-[1024px]:shrink-0">
            {actions}
          </div>
        )}
        {mode === 'learn' && children && (
          <dialog
            ref={settings}
            id="header-actions"
            data-settings-popup
            aria-labelledby="settings-title"
            onClose={(event) => {
              if (event.target === event.currentTarget) setSettingsOpen(false);
            }}
            onCancel={(event) => {
              if (event.target !== event.currentTarget) return;
              event.preventDefault();
              closeSettings();
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeSettings();
            }}
            className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[600px] overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40"
          >
            <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                <h2
                  id="settings-title"
                  className="text-base font-semibold"
                >
                  Cài đặt ôn tập
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Đóng cài đặt"
                  onClick={closeSettings}
                >
                  <X
                    className="size-5"
                    aria-hidden="true"
                  />
                </Button>
              </div>
              <div className="grid min-h-0 min-w-0 gap-4 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-5">
                {children}
              </div>
              <div className="flex justify-end border-t border-border px-4 py-3 sm:px-5">
                <Button
                  className="min-h-11 w-full sm:min-h-9 sm:w-auto"
                  onClick={closeSettings}
                >
                  Xong
                </Button>
              </div>
            </div>
          </dialog>
        )}
      </div>
    </header>
  );
}

export function QuestionMap({
  items,
  current = -1,
  onGo,
  title = 'Danh sách câu hỏi',
  header,
  mode = 'learn',
  open,
  setOpen,
  sheet = false,
}: {
  items: { id?: string; cls?: string; flagged?: boolean }[];
  current?: number;
  onGo: (i: number) => void;
  title?: string;
  header?: ReactNode;
  mode?: 'learn' | 'run' | 'result';
  open: boolean;
  setOpen: (open: boolean) => void;
  sheet?: boolean;
}) {
  return (
    <aside
      className={
        'panel side sticky top-[76px] flex max-h-[calc(100dvh_-_96px)] min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm max-[900px]:static max-[900px]:max-h-none max-[760px]:gap-3 max-[760px]:p-3 min-[901px]:max-[1023px]:top-[116px] min-[901px]:max-[1023px]:max-h-[calc(100dvh_-_136px)] lg:p-4 ' +
        (sheet
          ? 'static! max-h-none! border-0 p-2 shadow-none [&_.map-toggle]:hidden! [&_[id=map-slot]]:max-h-none!'
          : open
            ? 'map-open max-[900px]:pb-3'
            : 'max-[900px]:[&_[id=map-slot]]:hidden')
      }
    >
      <div className="flex shrink-0 items-center gap-2">
        <div className="min-w-0 flex-1">{header ?? <h3 className="text-sm">{title}</h3>}</div>
        <button
          className="map-toggle ml-auto hidden size-11 shrink-0 cursor-pointer place-items-center rounded-lg bg-surface-alt text-ink aria-expanded:bg-primary aria-expanded:text-primary-foreground max-[900px]:grid"
          aria-label={open ? 'Thu gọn danh sách câu hỏi' : 'Mở danh sách câu hỏi'}
          title={open ? 'Thu gọn danh sách câu hỏi' : 'Mở danh sách câu hỏi'}
          aria-expanded={open}
          aria-controls="map-slot"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <ChevronUp
              aria-hidden="true"
              className="size-5"
            />
          ) : (
            <ChevronDown
              aria-hidden="true"
              className="size-5"
            />
          )}
        </button>
      </div>
      <div
        id="map-slot"
        className="-mx-2 min-h-0 flex-auto overflow-x-hidden overflow-y-auto px-2 py-1 [scrollbar-width:thin] max-[900px]:max-h-40 max-[900px]:flex-none"
      >
        <div className="map grid grid-cols-5 gap-2 max-[900px]:grid-cols-[repeat(auto-fill,minmax(36px,1fr))] max-[760px]:grid-cols-[repeat(auto-fill,minmax(44px,1fr))] min-[901px]:max-[1535px]:grid-cols-4 min-[1536px]:max-[1799px]:grid-cols-6 min-[1800px]:grid-cols-7">
          {items.map((it, i) => (
            <button
              key={it.id ?? i}
              type="button"
              className={
                'node relative grid aspect-square cursor-pointer place-items-center rounded-md border border-transparent p-0 text-[12.5px] font-normal transition-[transform,background-color] duration-150 hover:brightness-95 aria-[current=step]:font-bold max-[760px]:min-h-11 min-[1800px]:text-sm ' +
                (it.cls === 'done'
                  ? mode === 'run'
                    ? 'done border-primary/40 bg-primary-soft text-primary'
                    : 'done border-ok/30 bg-ok-soft text-ok'
                  : it.cls === 'bad'
                    ? 'bad border-bad/30 bg-bad-soft text-bad'
                    : it.cls === 'partial'
                      ? 'partial border-warn bg-warn-soft text-warn'
                      : 'border-line bg-surface-alt text-gray-ink') +
                (i === current
                  ? it.cls === 'done' || it.cls === 'bad' || it.cls === 'partial'
                    ? ' cur border-primary! ring-2 ring-primary ring-offset-1 ring-offset-card'
                    : ' cur border-primary! bg-primary! text-primary-foreground! ring-2 ring-primary ring-offset-1 ring-offset-card'
                  : '')
              }
              data-go={i}
              aria-current={i === current ? 'step' : undefined}
              data-flagged={it.flagged || undefined}
              aria-label={`Câu ${i + 1}${it.cls === 'done' ? (mode === 'run' ? ' • Đã làm' : ' • Đúng') : it.cls === 'bad' ? ' • Sai' : it.cls === 'partial' ? ' • Chọn chưa đủ' : ' • Chưa làm'}${it.flagged ? ' • Đánh dấu' : ''}`}
              onClick={() => onGo(i)}
            >
              {i + 1}
              {it.flagged && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -left-0.5 size-2.5 rounded-full border border-card bg-warn"
                />
              )}
            </button>
          ))}
        </div>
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
