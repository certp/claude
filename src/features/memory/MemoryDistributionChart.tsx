import { Bar, BarChart, XAxis, YAxis } from 'recharts';

import { useUiTranslation } from '#/core/i18n.ts';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '#/ui/components/chart.tsx';

type DistributionRow = { label: string; total: number; title?: string } & Record<
  string,
  string | number | undefined
>;

export function MemoryDistributionChart({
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
