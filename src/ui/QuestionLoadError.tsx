import { useUiTranslation } from '../core/i18n';
import { Button } from './components/button';

export function QuestionLoadError({
  retry,
  loading = false,
}: {
  retry?: () => void;
  loading?: boolean;
}) {
  const { t } = useUiTranslation();
  if (loading) return <p role="status">{t('loading.question')}</p>;

  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-2"
    >
      <p>{t('loading.questionError')}</p>
      <Button
        id="retry-question"
        variant="outline"
        onClick={retry}
      >
        {t('common.retry')}
      </Button>
    </div>
  );
}
