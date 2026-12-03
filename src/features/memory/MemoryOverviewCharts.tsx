import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import type { QuestionBank } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '#/ui/components/chart.tsx';

import { type memoryOverview } from './memory-overview';
import { useMemoryOverview } from './useMemory';

function useChartConfigs() {
  const { t } = useUiTranslation();
  const memoryConfig = {
    new: { label: t('memory.new'), color: '#cbd5e1' },
    weak: { label: t('memory.weak'), color: '#d96b77' },
    learning: { label: t('memory.learning'), color: '#d9a441' },
    stale: { label: t('memory.stale'), color: '#668bbf' },
    good: { label: t('memory.good'), color: '#16866a' },
  } satisfies ChartConfig;
  const readinessConfig = {
    ready: { label: t('memory.ready'), color: memoryConfig.good.color },
    review: { label: t('memory.review'), color: memoryConfig.learning.color },
    unseen: { label: t('memory.new'), color: memoryConfig.new.color },
  } satisfies ChartConfig;
  const forecastConfig = {
    score: { label: t('memory.score'), color: memoryConfig.good.color },
  } satisfies ChartConfig;
  const workloadConfig = {
    count: { label: t('memory.questionCount'), color: 'var(--primary)' },
  } satisfies ChartConfig;

  return { memoryConfig, readinessConfig, forecastConfig, workloadConfig };
}

type OverviewData = ReturnType<typeof memoryOverview>;
type DistributionRow = { label: string; total: number; title?: string } & Record<
  string,
  string | number | undefined
>;

function Distribution({
  rows,
  config,
  single = false,
  id,
}: {
  rows: DistributionRow[];
  config: ChartConfig;
  single?: boolean;
  id: string;
}) {
  const { t } = useUiTranslation();
  const keys = Object.keys(config);
  const data = rows.map((row) => ({
    ...row,
    ...Object.fromEntries(
      keys.map((key) => [key, row.total ? (Number(row[key]) / row.total) * 100 : 0]),
    ),
  }));

  return (
    <div className="grid min-w-0 gap-3">
      <ChartContainer
        id={id}
        config={config}
        className="aspect-auto w-full min-w-0"
        style={{ height: single ? 26 : Math.max(100, rows.length * 38 + 24) }}
      >
        <BarChart
          accessibilityLayer
          data={data}
          layout="vertical"
          margin={{ left: 0, right: 4, top: 2, bottom: 2 }}
          stackOffset="none"
        >
          <XAxis
            type="number"
            domain={[0, 100]}
            hide={single}
            tickFormatter={(value) => value + '%'}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={44}
            hide={single}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                hideLabel={single}
                labelFormatter={(label, payload) => payload[0]?.payload?.title ?? label}
                formatter={(_value, name, item) => {
                  const key = String(name);
                  const row = rows.find((entry) => entry.label === item.payload?.label);
                  const count = row ? Number(row[key]) : 0;

                  return (
                    <div className="flex w-full items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: config[key]?.color }}
                        />
                        {config[key]?.label ?? key}
                      </span>
                      <span className="font-medium tabular-nums">
                        {t('common.count', { count })}
                      </span>
                    </div>
                  );
                }}
              />
            }
          />
          {keys.map((key) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="memory"
              fill={'var(--color-' + key + ')'}
              barSize={single ? 18 : 20}
              radius={[4, 4, 4, 4]}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground tabular-nums">
        {keys.map((key) => (
          <span
            key={key}
            className="inline-flex items-center gap-1"
          >
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: config[key].color }}
            />
            {config[key].label}
            {single && (
              <span className="font-semibold text-foreground">{Number(rows[0]?.[key] ?? 0)}</span>
            )}
          </span>
        ))}
      </div>
      {!single && (
        <details className="border-t border-border pt-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium">{t('memory.domainDetails')}</summary>
          <div className="mt-2 grid gap-2">
            {rows.map((row) => (
              <div
                key={row.label}
                className="grid gap-1"
              >
                <p className="font-medium text-foreground">
                  {row.label} · {row.title} · {t('common.count', { count: row.total })}
                </p>
                <p>{keys.map((key) => String(config[key].label) + ' ' + row[key]).join(' · ')}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Forecast({ data }: { data: OverviewData }) {
  const { t } = useUiTranslation();
  const { forecastConfig } = useChartConfigs();
  const gradientId = 'memory-forecast-' + useId().replace(/:/g, '');
  const points = data.forecast.map((point) => ({
    hours: (point.at - data.now) / 3_600_000,
    score: Math.round(point.score * 1000) / 10,
  }));

  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{t('memory.forecast')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t('memory.withoutReview')}</p>
        </div>
        <p className="text-xl font-semibold text-foreground tabular-nums">
          {points[0]?.score ?? 0}
          <span className="text-xs font-normal text-muted-foreground">/100</span>
        </p>
      </div>
      <ChartContainer
        id="memory-forecast"
        config={forecastConfig}
        className="aspect-auto h-48 w-full min-w-0 sm:h-56"
      >
        <AreaChart
          accessibilityLayer
          data={points}
          margin={{ top: 16, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="var(--color-score)"
                stopOpacity={0.24}
              />
              <stop
                offset="100%"
                stopColor="var(--color-score)"
                stopOpacity={0.02}
              />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="hours"
            type="number"
            domain={[0, data.horizon / 3_600_000]}
            tickFormatter={(hours) =>
              hours === 0 ? t('memory.now') : Number(hours.toFixed(1)) + 'h'
            }
            minTickGap={24}
            tickMargin={8}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            width={30}
            ticks={[0, 25, 50, 75, 100]}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            cursor={{ stroke: 'var(--line)', strokeDasharray: '3 4' }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  t('memory.afterHours', {
                    hours: Number(payload[0]?.payload?.hours?.toFixed(1) ?? 0),
                  })
                }
              />
            }
          />
          {data.deadline !== undefined && (
            <ReferenceLine
              x={(data.deadline - data.now) / 3_600_000}
              stroke="var(--warn)"
              strokeDasharray="4 3"
              label={{
                value: t('memory.examHour'),
                position: 'insideTopLeft',
                fontSize: 11,
                fill: 'var(--warn)',
              }}
            />
          )}
          <Area
            type="linear"
            dataKey="score"
            stroke="var(--color-score)"
            fill={'url(#' + gradientId + ')'}
            fillOpacity={1}
            strokeWidth={2.5}
            activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">{t('memory.forecastHelp')}</p>
    </section>
  );
}

function Workload({ counts }: { counts: number[] }) {
  const { t } = useUiTranslation();
  const { workloadConfig } = useChartConfigs();
  const labels = [t('memory.immediate'), '≤1h', '1–3h', '3–6h', '>6h'];
  const data = counts.map((count, i) => ({ period: labels[i], count }));

  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{t('memory.workload')}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t('memory.schedule')}</p>
        </div>
        <p className="text-xl font-semibold text-foreground tabular-nums">
          {counts[0]}{' '}
          <span className="text-xs font-normal text-muted-foreground">{t('memory.dueLower')}</span>
        </p>
      </div>
      <ChartContainer
        id="memory-workload"
        config={workloadConfig}
        className="aspect-auto h-44 w-full min-w-0 sm:h-52"
      >
        <BarChart
          accessibilityLayer
          data={data}
          margin={{ left: 0, right: 8, top: 8 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="period"
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            width={34}
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent />}
          />
          <Bar
            dataKey="count"
            fill="var(--color-count)"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          >
            {data.map((item, i) => (
              <Cell
                key={item.period}
                fill={i === 0 ? 'var(--warn)' : 'var(--color-count)'}
                fillOpacity={i === 0 ? 1 : 0.75}
              />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      <div className="grid grid-cols-5 gap-1 text-center text-xs tabular-nums">
        {data.map((item) => (
          <div key={item.period}>
            <p className="font-medium text-foreground">{item.count}</p>
            <p className="text-muted-foreground">{item.period}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('memory.workloadHelp')}</p>
    </section>
  );
}

export default function MemoryOverviewCharts({
  bank,
  deadline,
}: {
  bank: QuestionBank;
  deadline?: number;
}) {
  const { t } = useUiTranslation();
  const { memoryConfig, readinessConfig } = useChartConfigs();
  const { overview, error } = useMemoryOverview(bank, deadline);
  if (error) return <p role="alert">{t('memory.historyError')}</p>;
  const { total, levels, readiness, due, domains } = overview;
  const coverage = total ? Math.round(((total - levels.new) / total) * 100) : 0;

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: t('memory.studied'), value: total - levels.new + '/' + total },
          { label: t('memory.coverage'), value: coverage + '%' },
          { label: t('memory.due'), value: due },
        ].map((metric) => (
          <div
            key={metric.label}
            className="min-w-0 rounded-xl border border-border bg-card p-2.5 sm:p-4"
          >
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums sm:text-2xl">{metric.value}</p>
          </div>
        ))}
      </div>
      <Forecast data={overview} />
      {readiness && (
        <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <h3 className="text-sm font-semibold">{t('memory.readiness')}</h3>
          <Distribution
            id="memory-readiness"
            rows={[{ label: t('memory.entire'), total, ...readiness }]}
            config={readinessConfig}
            single
          />
          <p className="text-xs text-muted-foreground">{t('memory.readyHelp')}</p>
        </section>
      )}
      <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <h3 className="text-sm font-semibold">
          {readiness ? t('memory.domainReadiness') : t('memory.domainMemory')}
        </h3>
        <Distribution
          id="memory-domains"
          rows={domains.map((domain) => ({
            label: domain.id === 'review' ? t('memory.other') : domain.id.toUpperCase(),
            title: domain.label,
            total: domain.total,
            ...(domain.readiness ?? domain.levels),
          }))}
          config={readiness ? readinessConfig : memoryConfig}
        />
      </section>
      <Workload counts={overview.workload} />
      <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <h3 className="text-sm font-semibold">{t('memory.distribution')}</h3>
        <Distribution
          id="memory-distribution"
          rows={[{ label: t('memory.entire'), total, ...levels }]}
          config={memoryConfig}
          single
        />
      </section>
    </>
  );
}
