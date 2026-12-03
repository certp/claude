import { CalendarClock } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { useUiTranslation } from '../core/i18n';
import { Button } from '../ui/components/button';
import { DateTimePicker, type DateTimeValue } from '../ui/components/date-time-picker';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/components/dialog';
import { useMemoryNow } from './useMemory';

function timezoneLabel(at: number) {
  const offset = -new Date(at).getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return zone + ' (UTC' + sign + hours + ':' + minutes + ')';
}

export function ExamDeadline({
  deadline,
  onChange,
}: {
  deadline?: number;
  onChange: (deadline?: number) => void;
}) {
  const { t } = useUiTranslation();
  const now = useMemoryNow();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<DateTimeValue>(() => ({
    date: new Date(now),
    hour: 0,
    minute: 0,
  }));
  const { date, hour, minute } = draft;
  const active = deadline !== undefined && deadline > now;
  const minutes = active ? Math.ceil((deadline - now) / 60_000) : 0;
  const remaining = t('memory.remainingTime', {
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
  });
  const minimum = new Date(now);
  minimum.setHours(0, 0, 0, 0);
  const draftTime = new Date(date);
  draftTime.setHours(hour, minute, 0, 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new Date(date).setHours(hour, minute, 0, 0);
    const selected = new Date(value);
    if (
      !Number.isFinite(value) ||
      value <= Date.now() ||
      selected.getHours() !== hour ||
      selected.getMinutes() !== minute
    ) {
      setError('memory.deadlineInvalid');
      return;
    }
    setError('');
    onChange(value);
    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError('');
        if (next) {
          const initial = new Date(active ? deadline : Date.now() + 3_600_000);
          setDraft({ date: initial, hour: initial.getHours(), minute: initial.getMinutes() });
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            id="exam-deadline-trigger"
            size="sm"
            variant="outline"
            aria-label={active ? t('memory.untilExam', { remaining }) : t('memory.whenExam')}
            title={active ? t('memory.untilExam', { remaining }) : t('memory.whenExam')}
            data-active={active}
            className="min-w-0 justify-start gap-1.5 px-2 tabular-nums max-[1024px]:min-h-11 max-[1024px]:min-w-11 max-[1024px]:justify-center max-[1024px]:bg-card max-[1024px]:data-[active=true]:border-primary/50 max-[1024px]:data-[active=true]:bg-primary-soft max-[1024px]:data-[active=true]:text-primary"
          >
            <CalendarClock
              className="size-4"
              aria-hidden="true"
            />
            <span className="truncate max-[1024px]:sr-only">
              {active ? t('memory.untilExam', { remaining }) : t('memory.whenExam')}
            </span>
            <span className="hidden min-[390px]:max-[1024px]:inline">{t('memory.examShort')}</span>
          </Button>
        }
      />
      <DialogContent className="max-w-sm p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t('memory.examTime')}</DialogTitle>
          <DialogDescription>{t('memory.deadlineHelp')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid min-w-0 gap-3"
          onSubmit={submit}
        >
          <div className="grid min-w-0 gap-2">
            <DateTimePicker
              value={draft}
              min={minimum}
              onValueChange={(next) => {
                setError('');
                setDraft(next);
              }}
            />
            <p
              id="exam-deadline-timezone"
              className="text-xs break-words text-muted-foreground"
            >
              {t('memory.timezone', { zone: timezoneLabel(draftTime.getTime()) })}
            </p>
            {error && (
              <p
                role="alert"
                className="text-xs text-bad"
              >
                {t(error)}
              </p>
            )}
          </div>
          <DialogFooter>
            {deadline !== undefined && (
              <Button
                variant="ghost"
                onClick={() => {
                  setError('');
                  onChange(undefined);
                  setOpen(false);
                }}
              >
                {t('common.delete')}
              </Button>
            )}
            <DialogClose render={<Button variant="outline">{t('common.cancel')}</Button>} />
            <Button type="submit">{t('common.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
