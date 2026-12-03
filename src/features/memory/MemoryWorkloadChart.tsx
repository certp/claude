import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';

import { useUiTranslation } from '#/core/i18n.ts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '#/ui/components/chart.tsx';

import { useChartConfigs } from './useChartConfigs';

export function MemoryWorkloadChart({ counts }: { counts: number[] }) {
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
