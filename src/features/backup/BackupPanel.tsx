import { useUiTranslation } from '#/core/i18n.ts';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';

import { BackupTransfer } from './BackupTransfer';
import { useBackupTransfer } from './useBackupTransfer';

export function BackupPanel() {
  const { t } = useUiTranslation();
  const model = useBackupTransfer();
  const { mode, displayedMessage, exportButton, importButton, open, exportAll, setMessage } = model;

  return (
    <Card className="panel memory-data mt-6 flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm max-[760px]:p-3 [&_.sub]:m-0 [&_.sub]:text-[13px] [&_h3]:text-base">
      <div>
        <h3>{t('backup.title')}</h3>
        <p className="sub text-sm text-muted">{t('backup.description')}</p>
      </div>
      <div className="actions flex flex-wrap items-center gap-2 empty:hidden max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal">
        <Button
          ref={exportButton}
          type="button"
          variant="outline"
          id="memory-export"
          aria-expanded={mode === 'export'}
          aria-controls="memory-transfer"
          onClick={exportAll}
        >
          {t('backup.export')}
        </Button>
        <Button
          ref={importButton}
          type="button"
          variant="outline"
          id="memory-import"
          aria-expanded={mode === 'import'}
          aria-controls="memory-transfer"
          onClick={() => {
            open('import');
            setMessage({ text: '' });
          }}
        >
          {t('backup.import')}
        </Button>
      </div>
      <BackupTransfer model={model} />
      <p
        className={
          'memory-message m-0 text-[13px] empty:hidden ' +
          (displayedMessage.error ? 'error text-bad' : 'text-muted')
        }
        id="memory-message"
        role="status"
      >
        {displayedMessage.text}
      </p>
    </Card>
  );
}
