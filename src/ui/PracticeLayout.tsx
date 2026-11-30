import { Link } from '@tanstack/react-router';
import type { CSSProperties, ReactNode } from 'react';
import React, { useEffect, useRef, useState } from 'react';

import type { Certificate, PracticeMode } from '../catalog/types';
import { buttonClass, segmentClass } from './classes';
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
    <header className="topbar sticky top-0 z-20 border-b border-line bg-surface/88 backdrop-blur-[10px] max-[760px]:static max-[760px]:bg-surface">
      <div className="topbar-in mx-auto flex max-w-[1400px] flex-wrap items-center gap-3.5 px-5 py-2.5 max-[760px]:gap-1.5 max-[760px]:px-2.5 max-[760px]:py-2 max-[560px]:px-3 max-[560px]:py-2 compact:relative compact:flex-nowrap compact:gap-2 compact:px-3.5 compact:py-[3px]">
        <Link
          className="back grid size-[38px] place-items-center rounded-[11px] border border-line bg-surface text-ink no-underline hover:border-primary hover:text-primary max-[760px]:min-h-11 max-[760px]:min-w-11 compact:min-h-11 compact:w-11"
          id="btn-home"
          title="Chọn chứng chỉ"
          aria-label="Về trang chọn chứng chỉ"
          to="/"
        >
          <Icon name="back" />
        </Link>
        <div
          className="brand flex min-w-0 items-center gap-2.5 [&_b]:block [&_b]:text-[15px] [&_b]:leading-[1.2] [&_small]:text-xs [&_small]:text-muted compact:[&_small]:hidden max-[760px]:[&>div:last-child]:hidden"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          <div
            className="badge grid h-[38px] min-w-[38px] place-items-center rounded-[11px] bg-accent px-2 text-[11px] font-extrabold tracking-[.02em] whitespace-nowrap text-white"
            style={{ background: cert.accent }}
          >
            {cert.code}
          </div>
          <div>
            <b>{cert.name}</b>
            <small>
              {cert.sub} • {count} câu
            </small>
          </div>
        </div>
        <div
          className="seg ml-2 inline-flex gap-0.5 rounded-[13px] bg-surface-alt p-1 max-[900px]:ml-0 max-[760px]:ml-auto! compact:m-0 compact:px-0.5"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          {['learn', 'exam'].map((m) => (
            <Link
              key={m}
              to="/$cert/$mode/"
              params={{ cert: cert.id, mode: m }}
              data-mode={m}
              className={segmentClass(mode === m, 'compact:min-h-11')}
            >
              {m === 'learn' ? 'Học' : 'Thi'}
            </Link>
          ))}
        </div>
        <div className="spacer flex-1 max-[760px]:hidden" />
        {mode === 'learn' && (
          <button
            ref={toggle}
            className={buttonClass(
              'default',
              'mobile-toggle hidden! max-[760px]:inline-flex! compact:inline-flex! compact:min-h-11',
            )}
            id="settings-toggle"
            aria-controls="header-actions"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen(!settingsOpen)}
          >
            Tùy chọn
          </button>
        )}
        <div
          ref={settings}
          id="header-actions"
          className={
            'actions flex flex-wrap items-center gap-2 empty:hidden ' +
            (mode === 'learn'
              ? 'max-[760px]:w-full max-[760px]:border-t max-[760px]:border-line max-[760px]:pt-2.5 max-[760px]:pb-0.5 compact:absolute compact:top-[calc(100%_+_4px)] compact:right-3.5 compact:z-30 compact:max-h-[65vh] compact:w-[min(440px,calc(100%_-_28px))] compact:overflow-auto compact:overscroll-contain compact:rounded-[14px] compact:border compact:border-line compact:bg-surface compact:p-3.5 compact:shadow-panel ' +
                (settingsOpen ? '' : 'max-[760px]:hidden! compact:hidden!')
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
}: {
  items: { id?: string; m: number; cls?: string }[];
  current?: number;
  onGo: (i: number) => void;
  title?: string;
  count: string;
  mode?: 'learn' | 'run' | 'result';
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const legend =
    mode === 'run'
      ? [
          ['ok', 'Đã chọn'],
          ['gray', 'Chưa làm'],
        ]
      : [
          ['ok', 'Đúng'],
          ['bad', 'Sai'],
          ['gray', mode === 'result' ? 'Bỏ trống' : 'Chưa làm'],
        ];

  return (
    <aside
      className={
        'panel side sticky top-[76px] flex max-h-[calc(100vh_-_96px)] flex-col gap-3.5 rounded-[16px] border border-line bg-surface p-[18px] shadow-panel max-[900px]:static max-[900px]:max-h-none max-[760px]:gap-2 max-[760px]:px-3 max-[760px]:py-[5px] compact:top-[60px] ' +
        (open
          ? 'map-open max-[760px]:pb-3'
          : 'max-[760px]:[&_.legend]:hidden max-[760px]:[&_[id=map-slot]]:hidden')
      }
    >
      <h3 className="flex shrink-0 items-center justify-between text-sm max-[760px]:justify-start max-[760px]:gap-2">
        {title}{' '}
        <span
          className="text-[13px] font-semibold text-muted max-[760px]:ml-auto"
          id="side-count"
        >
          {count}
        </span>
        <button
          className="map-toggle hidden min-h-11 min-w-12 cursor-pointer rounded-[9px] bg-surface-alt font-semibold text-ink max-[760px]:inline-block"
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
        <div className="map grid grid-cols-5 gap-2 max-[900px]:grid-cols-[repeat(auto-fill,minmax(36px,1fr))] max-[760px]:grid-cols-[repeat(auto-fill,minmax(44px,1fr))]">
          {items.map((it, i) => (
            <button
              key={it.id ?? i}
              type="button"
              className={
                'node relative grid aspect-square cursor-pointer place-items-center rounded-full border-2 border-transparent p-0 text-[12.5px] font-bold transition-[transform,background-color] duration-150 hover:scale-110 max-[760px]:min-h-11 ' +
                (it.cls === 'done'
                  ? 'done bg-ok text-white'
                  : it.cls === 'bad'
                    ? 'bad bg-bad text-white'
                    : 'bg-gray-ui text-gray-ink') +
                (i === current
                  ? ' cur !border-ink shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_35%,transparent)]'
                  : '')
              }
              data-go={i}
              title={`Câu ${i + 1}${it.m > 1 ? ` • chọn ${it.m} đáp án` : ''}`}
              onClick={() => onGo(i)}
            >
              {i + 1}
              {it.m > 1 && (
                <b className="mb absolute -top-[5px] -right-[5px] h-4 min-w-4 rounded-full bg-warn px-[3px] text-center text-[10px] leading-4 font-extrabold text-white shadow-[0_0_0_2px_var(--surface)]">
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
        <span>
          <i style={{ background: 'var(--warn)', width: 12, height: 12, borderRadius: 99 }} />
          Nhiều đáp án
        </span>
      </div>
    </aside>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress h-2 overflow-hidden rounded-[9px] bg-gray-ui [&>i]:block [&>i]:h-full [&>i]:rounded-[9px] [&>i]:bg-accent [&>i]:transition-[width]">
      <i style={{ width: value + '%' }} />
    </div>
  );
}

export function Chip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <span className="chip inline-flex items-center gap-[7px] rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold max-[760px]:px-2 max-[760px]:py-[3px] [&_i]:size-[9px] [&_i]:rounded-full">
      {color && <i style={{ background: 'var(--' + color + ')' }} />}
      {children}
    </span>
  );
}
