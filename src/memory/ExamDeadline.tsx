import { ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../ui/components/button';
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
  riskCount,
  onChange,
  onReview,
}: {
  deadline?: number;
  riskCount: number;
  onChange: (deadline?: number) => void;
  onReview: () => void;
}) {
  const now = useMemoryNow();
  const [error, setError] = useState('');
  const [draftTime, setDraftTime] = useState<number>();
  const active = deadline !== undefined && deadline > now;
  const minutes = active ? Math.ceil((deadline - now) / 60_000) : 0;
  const remaining = Math.floor(minutes / 60) + ' giờ ' + (minutes % 60) + ' phút';
  const minimum = localDateTime(Math.floor(now / 60_000) * 60_000 + 60_000);

  return (
    <details className="group min-w-0 flex-1 basis-52">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-md py-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-[760px]:min-h-11 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
          aria-hidden="true"
        />
        {active ? 'Còn ' + remaining + ' đến giờ thi' : 'Thi khi nào? Đặt thời điểm thi'}
      </summary>
      {active && (
        <p className="mt-1 text-xs text-muted-foreground">
          {new Date(deadline).toLocaleString('vi-VN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}{' '}
          · {timezoneLabel(deadline)}
        </p>
      )}
      <div className="mt-3 grid gap-2">
        <p className="text-xs text-muted-foreground">
          Chọn ngày giờ thi theo múi giờ của thiết bị.
        </p>
        <form
          key={deadline}
          className="grid min-w-0 gap-2"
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
          }}
        >
          <label className="grid min-w-0 gap-1 text-xs">
            Ngày giờ thi
            <input
              id="exam-deadline"
              name="deadline"
              type="datetime-local"
              required
              min={minimum}
              defaultValue={deadline ? localDateTime(deadline) : ''}
              aria-describedby="exam-deadline-timezone"
              onChange={(event) => {
                const at = new Date(event.currentTarget.value).getTime();
                setDraftTime(Number.isFinite(at) ? at : undefined);
              }}
              className="w-full min-w-0 rounded-md border border-input bg-background px-2 py-2 text-sm"
            />
          </label>
          <p
            id="exam-deadline-timezone"
            className="text-xs text-muted-foreground"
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
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              type="submit"
            >
              Lưu
            </Button>
            {deadline !== undefined && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setError('');
                  setDraftTime(undefined);
                  onChange(undefined);
                }}
              >
                Xóa
              </Button>
            )}
          </div>
        </form>
        {active && (
          <Button
            id="exam-risk-review"
            size="sm"
            variant="outline"
            disabled={!riskCount}
            onClick={onReview}
          >
            Cần ôn trước thi ({riskCount})
          </Button>
        )}
      </div>
    </details>
  );
}
