import type { QuestionBank } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';

import { MemoryDistributionChart } from './MemoryDistributionChart';
import { MemoryForecastChart } from './MemoryForecastChart';
import { MemoryWorkloadChart } from './MemoryWorkloadChart';
import { useChartConfigs } from './useChartConfigs';
import { useMemoryOverview } from './useMemory';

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
      <MemoryForecastChart data={overview} />
      {readiness && (
        <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <h3 className="text-sm font-semibold">{t('memory.readiness')}</h3>
          <MemoryDistributionChart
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
        <MemoryDistributionChart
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
      <MemoryWorkloadChart counts={overview.workload} />
      <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <h3 className="text-sm font-semibold">{t('memory.distribution')}</h3>
        <MemoryDistributionChart
          id="memory-distribution"
          rows={[{ label: t('memory.entire'), total, ...levels }]}
          config={memoryConfig}
          single
        />
      </section>
    </>
  );
}
