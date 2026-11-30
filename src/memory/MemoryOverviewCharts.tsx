import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import type { QuestionBank } from '../catalog/types';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../ui/components/chart';
import { MEMORY_LEVELS, type memoryOverview } from './memory-overview';
import { useMemoryOverview } from './useMemory';

const memoryConfig = {
  new: { label: MEMORY_LEVELS.new, color: '#94a3b8' },
  weak: { label: MEMORY_LEVELS.weak, color: '#ef4444' },
  learning: { label: MEMORY_LEVELS.learning, color: '#f59e0b' },
  stale: { label: MEMORY_LEVELS.stale, color: '#3b82f6' },
  good: { label: MEMORY_LEVELS.good, color: '#059669' },
} satisfies ChartConfig;
const readinessConfig = {
  ready: { label: 'Sẵn sàng', color: memoryConfig.good.color },
  review: { label: 'Cần ôn', color: memoryConfig.learning.color },
  unseen: { label: 'Chưa học', color: memoryConfig.new.color },
} satisfies ChartConfig;
const forecastConfig = {
  score: { label: 'Điểm ghi nhớ', color: memoryConfig.good.color },
} satisfies ChartConfig;
const workloadConfig = {
  count: { label: 'Số câu', color: 'var(--primary)' },
} satisfies ChartConfig;

type OverviewData = ReturnType<typeof memoryOverview>;
type DistributionRow = { label: string; total: number } & Record<string, string | number>;

function Distribution({
  rows,
  config,
  single = false,
}: {
  rows: DistributionRow[];
  config: ChartConfig;
  single?: boolean;
}) {
  const keys = Object.keys(config);
  const data = rows.map((row) => ({
    ...row,
    ...Object.fromEntries(
      keys.map((key) => [key, row.total ? (Number(row[key]) / row.total) * 100 : 0]),
    ),
  }));

  return (
    <div className="grid min-w-0 gap-2">
      <ChartContainer
        config={config}
        className="aspect-auto w-full min-w-0"
        style={{ height: single ? 44 : Math.max(100, rows.length * 40 + 24) }}
      >
        <BarChart
          accessibilityLayer
          data={data}
          layout="vertical"
          margin={{ left: 0, right: 8, top: 2, bottom: 2 }}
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
            content={
              <ChartTooltipContent
                hideLabel={single}
                formatter={(_value, name, item) => {
                  const key = String(name);
                  const row = rows.find((entry) => entry.label === item.payload?.label);
                  const count = row ? Number(row[key]) : 0;

                  return (
                    <div className="flex w-full items-center justify-between gap-3">
                      <span>{config[key]?.label ?? key}</span>
                      <span className="font-medium tabular-nums">{count} câu</span>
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
              barSize={single ? 20 : 22}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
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
            {single && ': ' + Number(rows[0]?.[key] ?? 0)}
          </span>
        ))}
      </div>
      {!single && (
        <div className="grid gap-1 text-xs text-muted-foreground">
          {rows.map((row) => (
            <p key={row.label}>
              {row.label}: {row.total} câu ·{' '}
              {keys.map((key) => String(config[key].label) + ' ' + row[key]).join(' · ')}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Forecast({ data }: { data: OverviewData }) {
  const points = data.forecast.map((point) => ({
    hours: (point.at - data.now) / 3_600_000,
    score: Math.round(point.score * 1000) / 10,
  }));

  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">Dự báo ghi nhớ</h3>
      <ChartContainer
        config={forecastConfig}
        className="aspect-auto h-52 w-full min-w-0"
      >
        <AreaChart
          accessibilityLayer
          data={points}
          margin={{ top: 16, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="hours"
            type="number"
            domain={[0, data.horizon / 3_600_000]}
            tickFormatter={(hours) => Number(hours.toFixed(1)) + 'h'}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            width={34}
            tickLine={false}
            axisLine={false}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  'Sau ' + Number(payload[0]?.payload?.hours?.toFixed(1) ?? 0) + ' giờ'
                }
              />
            }
          />
          {data.deadline !== undefined && (
            <ReferenceLine
              x={(data.deadline - data.now) / 3_600_000}
              stroke="#d97706"
              strokeDasharray="4 3"
              label={{ value: 'Giờ thi', position: 'insideTopLeft' }}
            />
          )}
          <Area
            type="linear"
            dataKey="score"
            stroke="var(--color-score)"
            fill="var(--color-score)"
            fillOpacity={0.12}
            strokeWidth={2}
            isAnimationActive={false}
          />
        </AreaChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        Điểm 0–100 của toàn bộ ngân hàng câu hỏi nếu không ôn thêm, không phải xác suất đỗ.
      </p>
    </section>
  );
}

function Workload({ counts }: { counts: number[] }) {
  const labels = ['Ngay', '≤1h', '1–3h', '3–6h', '>6h'];
  const data = counts.map((count, i) => ({ period: labels[i], count }));

  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">Khối lượng ôn tập</h3>
      <ChartContainer
        config={workloadConfig}
        className="aspect-auto h-44 w-full min-w-0"
      >
        <BarChart
          accessibilityLayer
          data={data}
          margin={{ left: 0, right: 8, top: 8 }}
        >
          <CartesianGrid vertical={false} />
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
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar
            dataKey="count"
            fill="var(--color-count)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        {data.map((item) => item.period + ': ' + item.count).join(' · ')}
      </p>
      <p className="text-xs text-muted-foreground">
        Mỗi câu đã lên lịch chỉ xuất hiện một lần; câu chưa học không nằm trong biểu đồ này.
      </p>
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
  const { overview, error } = useMemoryOverview(bank, deadline);
  if (error) return <p role="alert">Không đọc được lịch sử ghi nhớ.</p>;
  const { total, levels, readiness, due, domains } = overview;
  const coverage = total ? Math.round(((total - levels.new) / total) * 100) : 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          { label: 'Đã học', value: total - levels.new + '/' + total },
          { label: 'Độ bao phủ', value: coverage + '%' },
          { label: 'Đến hạn ôn', value: due },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-border p-3"
          >
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="text-xl font-semibold tabular-nums">{metric.value}</p>
          </div>
        ))}
      </div>
      <Forecast data={overview} />
      {readiness && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Sẵn sàng trước kỳ thi</h3>
          <Distribution
            rows={[{ label: 'Toàn bộ', total, ...readiness }]}
            config={readinessConfig}
            single
          />
          <p className="text-xs text-muted-foreground">
            Sẵn sàng khi đã ôn cách quãng đủ lần và điểm ghi nhớ dự báo đạt ít nhất 80/100.
          </p>
        </section>
      )}
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">
          {readiness ? 'Mức sẵn sàng theo domain' : 'Mức ghi nhớ theo domain'}
        </h3>
        <Distribution
          rows={domains.map((domain) => ({
            label: domain.id === 'review' ? 'Khác' : domain.id.toUpperCase(),
            total: domain.total,
            ...(domain.readiness ?? domain.levels),
          }))}
          config={readiness ? readinessConfig : memoryConfig}
        />
        <div className="grid gap-1 text-xs text-muted-foreground">
          {domains.map((domain) => (
            <p key={domain.id}>
              {domain.id.toUpperCase()} · {domain.label}
            </p>
          ))}
        </div>
      </section>
      <Workload counts={overview.workload} />
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">Phân bố mức ghi nhớ</h3>
        <Distribution
          rows={[{ label: 'Toàn bộ', total, ...levels }]}
          config={memoryConfig}
          single
        />
      </section>
    </>
  );
}
