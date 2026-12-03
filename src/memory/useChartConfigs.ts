import { useUiTranslation } from '#/core/i18n.ts';
import type { ChartConfig } from '#/ui/components/chart.tsx';

export function useChartConfigs() {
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
