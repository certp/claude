import { useEffect, useRef, useState } from 'react';

import { QUESTION_COUNTS } from '#/catalog/question-bank.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { KEY } from '#/core/storage.ts';
import { useStorageSnapshot } from '#/core/useStorageSnapshot.ts';

import { memoryExportText, memoryImportText } from './backup-service.ts';

type Mode = 'export' | 'import' | null;
type Policy = 'keep' | 'restore';
type Message = { text: string; error?: boolean };

const errorKey = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sessionKeys = Object.keys(QUESTION_COUNTS).flatMap((cert) =>
  ['learn', 'exam'].map((mode) => KEY(cert, mode)),
);

export function useBackupTransfer() {
  const { t } = useUiTranslation();
  const pendingMessage = t('backup.pending');
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState('');
  const [policy, setPolicy] = useState<Policy>('keep');
  const [message, setMessage] = useState<Message>({ text: '' });
  const textarea = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [download, setDownload] = useState<{ url: string; filename: string } | null>(null);
  const snapshots = useStorageSnapshot<{ memoryPending?: unknown[] }>(sessionKeys);
  const pending = snapshots.some((snapshot) => snapshot?.memoryPending?.length);
  const displayedMessage = message.text
    ? message
    : pending
      ? { text: pendingMessage, error: true }
      : message;
  const exportButton = useRef<HTMLButtonElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const transferGeneration = useRef({ version: 0 });

  useEffect(() => {
    const generation = transferGeneration.current;

    return () => {
      generation.version++;
    };
  }, []);

  useEffect(() => {
    if (mode) {
      textarea.current?.focus();
      if (mode === 'export') textarea.current?.select();
    }
  }, [mode]);

  useEffect(() => {
    if (download) return () => URL.revokeObjectURL(download.url);
  }, [download]);

  function open(next: Exclude<Mode, null>, value = '') {
    transferGeneration.current.version++;
    setDownload(
      next === 'export'
        ? {
            url: URL.createObjectURL(new Blob([value], { type: 'application/json' })),
            filename: 'claude-backup-' + new Date().toISOString().slice(0, 10) + '.json',
          }
        : null,
    );
    setMode(next);
    setText(value);
    setPolicy('keep');
  }

  function hide() {
    transferGeneration.current.version++;
    setDownload(null);
    setMode(null);
    setText('');
    if (input.current) input.current.value = '';
  }

  function exportAll() {
    try {
      const result = memoryExportText();
      open('export', result.text);
      setMessage({
        text: t('backup.exportSuccess', { count: result.count }),
      });
    } catch (error) {
      setMessage({ text: t('backup.exportError', { error: t(errorKey(error)) }), error: true });
    }
  }

  function importText(value: string) {
    try {
      const result = memoryImportText(value, policy);
      hide();
      setMessage({
        text:
          t('backup.mergeSuccess', { added: result.added, existing: result.existing }) +
          ('full' in result && result.full
            ? t('backup.mergeDetails', { restored: result.restored, kept: result.kept })
            : ''),
      });
    } catch (error) {
      setMessage({ text: t('backup.importError', { error: t(errorKey(error)) }), error: true });
    }
  }

  async function transfer() {
    if (mode === 'import') {
      importText(text);
      return;
    }
    if (mode !== 'export') return;
    const generation = transferGeneration.current.version;
    textarea.current?.focus();
    textarea.current?.select();
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      } else if (typeof document.execCommand === 'function') copied = document.execCommand('copy');
    } catch {
      /* keep manually selectable text */
    }
    if (generation !== transferGeneration.current.version) return;
    setMessage({
      text: copied ? t('backup.copied') : t('backup.copyFailed'),
      error: !copied,
    });
  }

  async function readFile(file?: File) {
    if (!file || mode !== 'import') return;
    const generation = transferGeneration.current.version;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error(t('backup.fileLimit'));
      const value = await file.text();
      if (generation !== transferGeneration.current.version) return;
      setText(value);
      importText(value);
    } catch (error) {
      if (generation === transferGeneration.current.version)
        setMessage({ text: t('backup.importError', { error: t(errorKey(error)) }), error: true });
    }
  }

  return {
    mode,
    text,
    setText,
    policy,
    setPolicy,
    setMessage,
    textarea,
    input,
    download,
    displayedMessage,
    exportButton,
    importButton,
    open,
    hide,
    exportAll,
    transfer,
    readFile,
  };
}
