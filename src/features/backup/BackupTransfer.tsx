import { useUiTranslation } from '#/core/i18n.ts';
import { Button, buttonVariants } from '#/ui/components/button.tsx';

import type { useBackupTransfer } from './useBackupTransfer';

export function BackupTransfer({ model }: { model: ReturnType<typeof useBackupTransfer> }) {
  const { t } = useUiTranslation();
  const {
    mode,
    text,
    setText,
    policy,
    setPolicy,
    textarea,
    input,
    download,
    exportButton,
    importButton,
    hide,
    transfer,
    readFile,
  } = model;
  const backupPolicyOptions = [
    { value: 'keep', label: t('backup.keep') },
    { value: 'restore', label: t('backup.restore') },
  ];

  return (
    <div
      className="memory-transfer flex min-w-0 flex-col gap-3"
      id="memory-transfer"
      hidden={mode === null}
    >
      <label
        htmlFor="memory-text"
        id="memory-text-label"
      >
        {mode === 'export' ? t('backup.copyContent') : t('backup.pasteContent')}
      </label>
      <textarea
        className="block max-h-[45vh] min-h-[110px] w-full min-w-0 resize-y rounded-[9px] border border-line bg-surface-alt p-2.5 font-mono text-[13px] leading-normal [overflow-wrap:anywhere] text-ink focus:outline-2 focus:outline-offset-1 focus:outline-primary"
        ref={textarea}
        id="memory-text"
        rows={5}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        readOnly={mode === 'export'}
        placeholder={mode === 'import' ? t('backup.placeholder') : ''}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {mode === 'import' && (
        <div
          id="backup-policy-wrap"
          className="max-w-lg"
        >
          <div
            id="backup-policy"
            role="group"
            aria-label={t('backup.conflict')}
            className="flex flex-col gap-2"
          >
            <p className="text-sm font-medium">{t('backup.conflict')}</p>
            {backupPolicyOptions.map((option) => (
              <Button
                key={option.value}
                type="button"
                variant={policy === option.value ? 'default' : 'outline'}
                aria-pressed={policy === option.value}
                className="justify-start whitespace-normal"
                onClick={() => {
                  if (option.value === 'keep' || option.value === 'restore')
                    setPolicy(option.value);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="actions flex flex-wrap items-center gap-2 empty:hidden max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal">
        <Button
          type="button"
          variant="default"
          id="memory-transfer-action"
          onClick={() => void transfer()}
        >
          {mode === 'export' ? t('backup.copy') : t('backup.merge')}
        </Button>
        {mode === 'export' ? (
          <a
            className={buttonVariants({ variant: 'outline' })}
            id="memory-transfer-file"
            href={download?.url}
            download={download?.filename}
            aria-disabled={!download}
          >
            {t('backup.download')}
          </a>
        ) : (
          <Button
            type="button"
            variant="outline"
            id="memory-transfer-file"
            onClick={() => input.current?.click()}
          >
            {t('backup.chooseFile')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          id="memory-transfer-close"
          onClick={() => {
            const trigger = mode === 'export' ? exportButton : importButton;
            hide();
            trigger.current?.focus();
          }}
        >
          {t('common.close')}
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        id="memory-file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          void readFile(file);
        }}
      />
    </div>
  );
}
