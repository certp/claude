import { CalendarClock } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '../ui/components/button';
import { DateTimePicker } from '../ui/components/date-time-picker';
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
  const now = useMemoryNow();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [date, setDate] = useState(() => new Date(now));
  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(0);
  const active = deadline !== undefined && deadline > now;
  const minutes = active ? Math.ceil((deadline - now) / 60_000) : 0;
  const remaining = Math.floor(minutes / 60) + ' giờ ' + (minutes % 60) + ' phút';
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
      setError('Hãy chọn ngày giờ thi hợp lệ trong tương lai.');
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
          setDate(initial);
          setHour(initial.getHours());
          setMinute(initial.getMinutes());
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          id="exam-deadline-trigger"
          size="sm"
          variant="outline"
          className="min-w-0 justify-start gap-1.5 px-2 tabular-nums"
        >
          <CalendarClock
            className="size-4"
            aria-hidden="true"
          />
          <span className="truncate">
            {active ? 'Còn ' + remaining + ' đến giờ thi' : 'Thi khi nào?'}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Thời điểm thi</DialogTitle>
          <DialogDescription>Chọn ngày giờ thi để dự báo mức độ ghi nhớ.</DialogDescription>
        </DialogHeader>
        <form
          className="grid min-w-0 gap-3"
          onSubmit={submit}
        >
          <div className="grid min-w-0 gap-2">
            <DateTimePicker
              date={date}
              hour={hour}
              minute={minute}
              minimum={minimum}
              onDateChange={(next) => {
                setError('');
                setDate(next);
              }}
              onHourChange={(next) => {
                setError('');
                setHour(next);
              }}
              onMinuteChange={(next) => {
                setError('');
                setMinute(next);
              }}
            />
            <p
              id="exam-deadline-timezone"
              className="text-xs break-words text-muted-foreground"
            >
              Múi giờ: {timezoneLabel(draftTime.getTime())}
            </p>
            {error && (
              <p
                role="alert"
                className="text-xs text-bad"
              >
                {error}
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
                Xóa
              </Button>
            )}
            <DialogClose asChild>
              <Button variant="outline">Hủy</Button>
            </DialogClose>
            <Button type="submit">Lưu</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
