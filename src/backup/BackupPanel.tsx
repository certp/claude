import { useEffect, useRef, useState } from 'react';

import { QUESTION_COUNTS } from '../catalog/question-bank';
import { KEY } from '../core/storage.ts';
import { useStorageSnapshot } from '../core/useStorageSnapshot';
import { Button, buttonVariants } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Field, FieldLabel } from '../ui/components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/components/select';
import { memoryExportText, memoryImportText } from './backup-service.ts';

const backupPolicyOptions = [
  { value: 'keep', label: 'Giữ dữ liệu thiết bị này (mặc định)' },
  { value: 'restore', label: 'Ưu tiên dữ liệu từ backup' },
];

type Mode = 'export' | 'import' | null;
type Policy = 'keep' | 'restore';
type Message = { text: string; error?: boolean };
const pendingMessage =
  'Có thống kê chưa ghi được vào bộ nhớ. Hãy kiểm tra dung lượng rồi tải lại trang hoặc export để thử lưu lại.';

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sessionKeys = Object.keys(QUESTION_COUNTS).flatMap((cert) =>
  ['learn', 'exam'].map((mode) => KEY(cert, mode)),
);

export function BackupPanel() {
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
        text:
          'Đã tạo full backup với ' + result.count + ' lượt trả lời, tiến độ Học/Thi và cài đặt.',
      });
    } catch (error) {
      setMessage({ text: 'Không thể export: ' + errorText(error), error: true });
    }
  }

  function importText(value: string) {
    try {
      const result = memoryImportText(value, policy);
      hide();
      setMessage({
        text:
          'Đã hợp nhất ' +
          result.added +
          ' lượt mới; ' +
          result.existing +
          ' lượt đã tồn tại.' +
          ('full' in result && result.full
            ? ' Khôi phục ' +
              result.restored +
              ' mục; giữ ' +
              result.kept +
              ' mục trên thiết bị này.'
            : ''),
      });
    } catch (error) {
      setMessage({ text: 'Không thể import: ' + errorText(error), error: true });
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
      text: copied
        ? 'Đã sao chép JSON.'
        : 'Không thể tự động sao chép. Hãy dùng Cmd+C / Ctrl+C hoặc menu Sao chép trên thiết bị.',
      error: !copied,
    });
  }

  async function readFile(file?: File) {
    if (!file || mode !== 'import') return;
    const generation = transferGeneration.current.version;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('File vượt quá 10 MB.');
      const value = await file.text();
      if (generation !== transferGeneration.current.version) return;
      setText(value);
      importText(value);
    } catch (error) {
      if (generation === transferGeneration.current.version)
        setMessage({ text: 'Không thể import: ' + errorText(error), error: true });
    }
  }

  return (
    <Card className="panel memory-data mt-6 flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3.5 shadow-sm max-[760px]:p-3 [&_.sub]:m-0 [&_.sub]:text-[13px] [&_h3]:text-base">
      <div>
        <h3>Sao lưu toàn bộ dữ liệu</h3>
        <p className="sub text-sm text-muted">
          Sao lưu thống kê, tiến độ Học/Thi và ngôn ngữ của tất cả chứng chỉ. Hỗ trợ copy/paste và
          file JSON.
        </p>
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
          Export toàn bộ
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
          Import backup
        </Button>
      </div>
      <div
        className="memory-transfer flex min-w-0 flex-col gap-3"
        id="memory-transfer"
        hidden={mode === null}
      >
        <label
          htmlFor="memory-text"
          id="memory-text-label"
        >
          {mode === 'export'
            ? 'JSON backup toàn bộ — sao chép nội dung'
            : 'Dán JSON backup (hoặc thống kê V1/V2/V3) từ thiết bị khác'}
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
          placeholder={mode === 'import' ? 'Dán dữ liệu JSON vào đây…' : ''}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {mode === 'import' && (
          <div
            id="backup-policy-wrap"
            className="max-w-lg"
          >
            <Field>
              <FieldLabel htmlFor="backup-policy">
                Khi dữ liệu tiến độ hoặc ngôn ngữ bị trùng
              </FieldLabel>
              <Select
                items={backupPolicyOptions}
                value={policy}
                onValueChange={(value) => {
                  if (value === 'keep' || value === 'restore') setPolicy(value);
                }}
              >
                <SelectTrigger id="backup-policy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent aria-label="Khi dữ liệu tiến độ hoặc ngôn ngữ bị trùng">
                  {backupPolicyOptions.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        )}
        <div className="actions flex flex-wrap items-center gap-2 empty:hidden max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:whitespace-normal">
          <Button
            type="button"
            variant="default"
            id="memory-transfer-action"
            onClick={() => void transfer()}
          >
            {mode === 'export' ? 'Sao chép' : 'Hợp nhất dữ liệu'}
          </Button>
          {mode === 'export' ? (
            <a
              className={buttonVariants({ variant: 'outline' })}
              id="memory-transfer-file"
              href={download?.url}
              download={download?.filename}
              aria-disabled={!download}
            >
              Tải file JSON
            </a>
          ) : (
            <Button
              type="button"
              variant="outline"
              id="memory-transfer-file"
              onClick={() => input.current?.click()}
            >
              Chọn file JSON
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
            Đóng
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
