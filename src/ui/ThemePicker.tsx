import { Palette, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { DARK_THEMES, type Theme } from '../core/theme';
import { setTheme, useThemePreference } from '../core/theme-preference';
import { Button } from './components/button';
import { cn } from './utils';

const choices = [
  {
    id: 'system',
    name: 'Theo hệ thống',
    bg: '#f7f5fa',
    surface: '#20242b',
    elevated: '#373f4b',
    border: '#71717a',
    accent: '#a9b8ff',
    text: '#ffffff',
    ink: '#20264d',
  },
  {
    id: 'light',
    name: 'Light',
    bg: '#f7f5fa',
    surface: '#ffffff',
    elevated: '#f4f4f5',
    border: '#e4e4e7',
    accent: '#68459a',
    text: '#18181b',
    ink: '#ffffff',
  },
  ...DARK_THEMES,
] as const;

export function ThemePicker() {
  const current = useThemePreference();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);

  function choose(theme: Theme) {
    setError(!setTheme(theme));
  }

  return (
    <>
      <Button
        id="theme-toggle"
        variant="outline"
        size="icon"
        className="size-11 shrink-0"
        aria-label="Chọn giao diện"
        title="Chọn giao diện"
        onClick={() => dialog.current?.showModal()}
      >
        <Palette
          className="size-5"
          aria-hidden="true"
        />
      </Button>
      <dialog
        ref={dialog}
        aria-label="Chọn giao diện"
        className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-24px)] max-w-[640px] overflow-y-auto rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl backdrop:bg-black/60 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Giao diện</h2>
            <p className="text-xs text-muted-foreground">Chọn phong cách phù hợp với bạn.</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="Đóng bộ chọn giao diện"
            onClick={() => dialog.current?.close()}
          >
            <X className="size-5" />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {choices.map((theme) => (
            <button
              key={theme.id}
              type="button"
              data-theme-option={theme.id}
              aria-pressed={current === theme.id}
              onClick={() => choose(theme.id)}
              className={cn(
                'min-w-0 cursor-pointer rounded-xl border p-2 text-left transition-colors',
                current === theme.id
                  ? 'border-primary bg-primary-soft ring-1 ring-primary'
                  : 'border-border bg-background hover:border-primary',
              )}
            >
              <div
                aria-hidden="true"
                className="grid h-20 grid-cols-[1fr_2fr] gap-1 rounded-lg border p-1.5"
                style={{ background: theme.bg, borderColor: theme.border }}
              >
                <div
                  className="space-y-1 rounded p-1"
                  style={{ background: theme.surface }}
                >
                  {Array.from({ length: 3 }, (_, index) => (
                    <div
                      key={index}
                      className="h-2 rounded"
                      style={{ background: index === 0 ? theme.accent : theme.elevated }}
                    />
                  ))}
                </div>
                <div
                  className="flex flex-col gap-1 rounded p-1"
                  style={{ background: theme.surface }}
                >
                  <div
                    className="h-1.5 w-3/4 rounded"
                    style={{ background: theme.text }}
                  />
                  <div
                    className="h-2 rounded"
                    style={{ background: theme.elevated }}
                  />
                  <div
                    className="h-2 rounded border"
                    style={{ background: theme.elevated, borderColor: theme.accent }}
                  />
                  <div
                    className="mt-auto h-2 rounded"
                    style={{ background: theme.accent }}
                  />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-1">
                <span className="text-xs font-semibold sm:text-sm">{theme.name}</span>
                {current === theme.id && (
                  <span
                    className="text-xs text-primary"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 text-sm text-bad"
          >
            Không thể lưu giao diện. Hãy kiểm tra bộ nhớ trình duyệt.
          </p>
        )}
      </dialog>
    </>
  );
}
