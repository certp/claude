import { isSurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import type {
  WireMessage,
  WorkerRequest,
  WorkerResponse,
  WorkerValue,
} from '../../src/catalog/question-worker-protocol';
import { serveWorkerRequests } from '../../src/catalog/question-worker-server';
import { initializeSurfaceParser } from '../../src/catalog/surface-parser';
import type { QuestionView } from '../../src/catalog/types';

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WireMessage>) => void;
  postMessage: (response: WorkerResponse, transfer?: Transferable[]) => void;
};

const text = {
  en: 'Review the synthetic request and verify the result. ',
  vi: 'Kiểm tra yêu cầu giả lập và xác nhận kết quả. ',
  ja: 'テスト用の操作を確認して、結果を記録します。',
};
const counts = { started: 0, rendered: 0, cancelled: 0 };

async function handle(request: WorkerRequest, signal: AbortSignal): Promise<WorkerValue> {
  if (request.operation === 'metadata') return [];
  if (request.operation !== 'question' || !isSurfaceRequest(request.presentation))
    throw new Error('Invalid synthetic surface request');
  counts.started++;
  try {
    // Model an asynchronous bank read with the same delay in every mode.
    await new Promise<void>((resolve) => setTimeout(resolve, 4));
    signal.throwIfAborted();
    const content = text[request.language ?? 'en'];
    const view: QuestionView = {
      id: request.id,
      topic: 'd1',
      m: 1,
      q: '<p>' + request.id + ': ' + content.repeat(5) + '<b>Sample.</b></p>',
      o: ['a', 'b', 'c', 'd'].map((k) => ({ k, h: '<p>' + content.repeat(2) + '</p>' })),
    };
    const frame = renderQuestionSurface(view, request.presentation);
    counts.rendered++;

    return frame;
  } catch (error) {
    if (signal.aborted) counts.cancelled++;
    throw error;
  }
}

globalThis.addEventListener(
  'message',
  ({ data }: MessageEvent<{ bytes: ArrayBuffer; port: MessagePort }>) => {
    const { bytes, port } = data;
    initializeSurfaceParser(new WebAssembly.Module(bytes));
    serveWorkerRequests(scope, handle);
    port.onmessage = () => port.postMessage({ ...counts });
    port.postMessage('ready');
  },
  { once: true },
);
