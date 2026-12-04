import wasmUrl from '../../tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm?url&no-inline';
import {
  memoryMultilingualSource,
  openProtectedBank,
  type ProtectedQuestionBank,
  type QuestionRecord,
} from './protected-question-bank';
import { gradeQuestions, readQuestionView, type QuestionSource } from './question-reader';
import { isCopyRequest, isSurfaceFrame, releaseSurfaceFrame } from './question-surface';
import {
  copyQuestionContent,
  describeQuestion,
  renderQuestionSurface,
} from './question-surface.worker';
import { wire, type WireMessage } from './question-worker-protocol';
import type { WorkerRequest, WorkerResponse, WorkerValue } from './question-worker-protocol';
import { initializeSurfaceParser } from './surface-parser';
import type { CertId } from './types';

declare const __QUESTION_BANK_MASKS__: Record<CertId, string>;

const sources = {
  ccaf: () => import('virtual:question-bank/ccaf'),
  ccao: () => import('virtual:question-bank/ccao'),
  ccdf: () => import('virtual:question-bank/ccdf'),
  ccap: () => import('virtual:question-bank/ccap'),
};

const banks = new Map<CertId, Promise<QuestionSource>>();
const operations = new Map<number, AbortController>();

async function loadChunk(name: string) {
  const url = new URL(import.meta.env.BASE_URL + 'banks/' + name, globalThis.location.origin);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Question bank chunk unavailable');

  return new Uint8Array(await response.arrayBuffer());
}

function bankFor(cert: CertId) {
  let bank = banks.get(cert);
  if (!bank) {
    bank = sources[cert]().then(({ default: source }) =>
      import.meta.env.DEV
        ? memoryMultilingualSource((source as { qs: QuestionRecord[] }).qs)
        : openProtectedBank(
            source as unknown as ProtectedQuestionBank,
            cert,
            globalThis.location.origin,
            __QUESTION_BANK_MASKS__[cert],
            loadChunk,
          ),
    );
    banks.set(cert, bank);
    void bank.catch(() => banks.delete(cert));
  }

  return bank;
}

let parserReady: Promise<void> | undefined;

function surfaceParserReady() {
  parserReady ??= fetch(wasmUrl)
    .then((response) => {
      if (!response.ok) throw new Error('Surface parser unavailable');

      return response.arrayBuffer();
    })
    .then((bytes) => WebAssembly.compile(bytes))
    .then(initializeSurfaceParser)
    .catch(() => {
      parserReady = undefined;
      throw new Error('Surface parser unavailable');
    });

  return parserReady;
}

async function handle(request: WorkerRequest, signal: AbortSignal): Promise<WorkerValue> {
  const bank = await bankFor(request.cert);
  signal.throwIfAborted();
  if (request.operation === 'metadata') {
    if (request.language) await bank.prepare?.(request.language);
    return bank.metadata;
  }
  if (request.operation === 'question') {
    if (!request.presentation && !import.meta.env.DEV)
      throw new Error('Text reads are not supported');
    if (request.presentation && request.presentation !== 'presentation') {
      await surfaceParserReady();
      signal.throwIfAborted();
    }
    const view = await readQuestionView(
      bank,
      request.id,
      request.reveal,
      signal,
      request.language ?? 'en',
      request.explanationLanguage,
    );
    signal.throwIfAborted();
    if (request.presentation === 'presentation')
      return describeQuestion(
        view,
        request.cert,
        request.language ?? 'en',
        request.explanationLanguage,
      );
    if (isCopyRequest(request.presentation)) return copyQuestionContent(view, request.presentation);
    if (request.presentation) return renderQuestionSurface(view, request.presentation);

    return view;
  }

  return gradeQuestions(bank, request.answers, signal);
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WireMessage>) => void;
  postMessage: (response: WorkerResponse, transfer?: Transferable[]) => void;
};
scope.onmessage = ({ data: encoded }) => {
  let data;
  try {
    data = wire.decode(encoded);
  } catch {
    return;
  }
  if ('cancel' in data) {
    const controller = operations.get(data.cancel);
    if (controller) {
      controller.abort();
      // Acknowledge cancellation so the transport can dispatch the next surface.
      // An aborted operation will not publish its eventual result.
      scope.postMessage({ requestId: data.cancel, error: 'bank.readError' });
    }
    return;
  }
  const controller = new AbortController();
  operations.set(data.requestId, controller);
  void handle(data, controller.signal)
    .then(
      (value) => {
        if (controller.signal.aborted) {
          if (isSurfaceFrame(value)) releaseSurfaceFrame(value);
          return;
        }
        if (isSurfaceFrame(value))
          scope.postMessage({ requestId: data.requestId, value }, [value.pixels.buffer]);
        else scope.postMessage({ requestId: data.requestId, value });
      },
      () => {
        if (!controller.signal.aborted)
          scope.postMessage({ requestId: data.requestId, error: 'bank.readError' });
      },
    )
    .finally(() => operations.delete(data.requestId));
};
