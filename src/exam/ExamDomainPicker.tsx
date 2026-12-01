import { Check } from 'lucide-react';

import { BLUEPRINTS } from '../catalog/certificates';
import type { QuestionBank } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import { Button } from '../ui/components/button';
import { ToggleGroup, ToggleGroupItem } from '../ui/components/toggle-group';
import { examPools } from './sampling';

const colors = ['#6d28d9', '#2563eb', '#0f766e', '#a16207', '#be185d', '#475569', '#b45309'];

export function ExamDomainPicker({
  bank,
  domains,
  quota,
  count,
  onChange,
}: {
  bank: QuestionBank;
  domains: string[];
  quota: Record<string, number>;
  count: number;
  onChange: (domains: string[]) => void;
}) {
  const { t, i18n } = useUiTranslation();
  const pools = examPools(bank);
  const options = BLUEPRINTS[bank.cert].domains;
  const available = options.filter((option) => pools[option.id].length).map((option) => option.id);
  const all = domains.length === available.length;

  return (
    <fieldset
      id="exam-setup-domains"
      className="grid min-w-0 gap-2 border-0 p-0"
    >
      <legend className="sr-only">{t('exam.scope')}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t('exam.scope')}</h3>
        <Button
          id={all ? 'exam-clear-all' : 'exam-select-all'}
          variant="ghost"
          size="sm"
          className="px-2 text-primary"
          disabled={!available.length}
          onClick={() => onChange(all ? [] : available)}
        >
          {all ? t('exam.clearAll') : t('exam.selectAll')}
        </Button>
      </div>
      <ToggleGroup
        multiple
        value={domains}
        onValueChange={onChange}
        orientation="vertical"
        aria-label="Domain"
        className="grid gap-1.5"
      >
        {options.map((option, index) => {
          const selected = domains.includes(option.id);

          return (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              data-exam-domain={option.id}
              disabled={!pools[option.id].length}
              className="group grid min-h-12 min-w-0 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-left transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-secondary disabled:text-gray-ink aria-pressed:border-primary aria-pressed:bg-primary-soft"
            >
              <span
                className="grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-xs font-semibold text-gray-ink group-aria-pressed:text-white"
                style={selected ? { backgroundColor: colors[index] } : undefined}
              >
                {option.id.toUpperCase()}
              </span>
              <span className="grid min-w-0 gap-0.5">
                <span className="text-sm leading-snug font-medium [overflow-wrap:anywhere]">
                  {i18n.language === 'vi' ? option.vi : option.en}
                </span>
                <span className="text-xs leading-tight text-muted-foreground">
                  {t('exam.weightAvailable', {
                    weight: option.weight,
                    available: pools[option.id].length,
                  })}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="grid min-w-8 justify-items-end">
                  <span
                    data-domain-quota={option.id}
                    className="text-base leading-tight font-semibold tabular-nums"
                  >
                    {quota[option.id] ?? 0}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {t('exam.questionUnit')}
                  </span>
                </span>
                <Check
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-primary opacity-0 group-aria-pressed:opacity-100"
                />
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      <div className="grid gap-1.5 pt-1">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium">{t('exam.structure')}</span>
          <span
            className="text-muted-foreground tabular-nums"
            data-domain-selection
          >
            {domains.length}/{available.length} domain
          </span>
        </div>
        <div
          role="img"
          aria-label={options
            .map((option) =>
              t('exam.quota', { id: option.id.toUpperCase(), count: quota[option.id] ?? 0 }),
            )
            .join(', ')}
          className="flex h-2 overflow-hidden rounded-full bg-secondary"
        >
          {options.map((option, index) =>
            quota[option.id] > 0 ? (
              <span
                key={option.id}
                data-domain-segment={option.id}
                className="h-full shrink-0"
                style={{
                  backgroundColor: colors[index],
                  width: (quota[option.id] / count) * 100 + '%',
                }}
              />
            ) : null,
          )}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {options.map((option, index) =>
            domains.includes(option.id) ? (
              <span
                key={option.id}
                className="inline-flex items-center gap-1"
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: colors[index] }}
                  aria-hidden="true"
                />
                {option.id.toUpperCase()} · {quota[option.id] ?? 0}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </fieldset>
  );
}
