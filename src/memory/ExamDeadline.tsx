import { CalendarClock } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../ui/components/button';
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
import { Input } from '../ui/components/input';
import { useMemoryNow } from './useMemory';

function localDateTime(at: number) {
  const date = new Date(at);
  const offset = date.getTimezoneOffset() * 60_000;

  return new Date(at - offset).toISOString().slice(0, 16);
}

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
  const [draftTime, setDraftTime] = useState<number>();
  const active = deadline !== undefined && deadline > now;
  const minutes = active ? Math.ceil((deadline - now) / 60_000) : 0;
  const remaining = Math.floor(minutes / 60) + ' giờ ' + (minutes % 60) + ' phút';
  const minimum = localDateTime(Math.floor(now / 60_000) * 60_000 + 60_000);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError('');
        setDraftTime(undefined);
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Thời điểm thi</DialogTitle>
          <DialogDescription>Chọn ngày giờ thi để dự báo mức độ ghi nhớ.</DialogDescription>
        </DialogHeader>
        <form
          key={deadline}
          className="grid min-w-0 gap-4"
          onChange={() => setError('')}
          onSubmit={(event) => {
            event.preventDefault();
            const local = new FormData(event.currentTarget).get('deadline');
            const value = typeof local === 'string' ? new Date(local).getTime() : NaN;
            if (!Number.isFinite(value) || value <= Date.now() || localDateTime(value) !== local) {
              setError('Hãy chọn ngày giờ thi hợp lệ trong tương lai.');
              return;
            }
            setError('');
            setDraftTime(undefined);
            onChange(value);
            setOpen(false);
          }}
        >
          <div className="grid min-w-0 gap-2">
            <label
              htmlFor="exam-deadline"
              className="text-sm font-medium"
            >
              Ngày giờ thi
            </label>
            <Input
              id="exam-deadline"
              name="deadline"
              type="datetime-local"
              required
              min={minimum}
              defaultValue={deadline ? localDateTime(deadline) : ''}
              aria-describedby="exam-deadline-timezone"
              aria-invalid={!!error}
              onChange={(event) => {
                const at = new Date(event.currentTarget.value).getTime();
                setDraftTime(Number.isFinite(at) ? at : undefined);
              }}
              className="h-11 min-w-0"
            />
            <p
              id="exam-deadline-timezone"
              className="text-xs break-words text-muted-foreground"
            >
              Múi giờ: {timezoneLabel(draftTime ?? deadline ?? now)}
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
                  setDraftTime(undefined);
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
