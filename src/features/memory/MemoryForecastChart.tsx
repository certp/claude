import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';

import { useUiTranslation } from '#/core/i18n.ts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '#/ui/components/chart.tsx';

import type { memoryOverview } from './memory-overview';
import { useChartConfigs } from './useChartConfigs';

type OverviewData = ReturnType<typeof memoryOverview>;

export function MemoryForecastChart({ data }: { data: OverviewData }) {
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
