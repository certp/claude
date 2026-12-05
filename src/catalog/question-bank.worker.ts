import wasmUrl from '../../tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm?url&no-inline';
import {
  memoryMultilingualSource,
  openProtectedBank,
  type ProtectedQuestionBank,
  type QuestionRecord,
} from './protected-question-bank';
import { gradeQuestions, readQuestionView, type QuestionSource } from './question-reader';
import { isCopyRequest } from './question-surface';
import {
  copyQuestionContent,
  describeQuestion,
  renderQuestionSurface,
  requiresHtmlParser,
} from './question-surface.worker';
import type {
  WorkerRequest,
  WireMessage,
  WorkerResponse,
  WorkerValue,
} from './question-worker-protocol';
import { serveWorkerRequests } from './question-worker-server';
import { initializeSurfaceParser } from './surface-parser';
import type { CertId } from './types';

declare const __SYNTHETIC_BANK__: boolean;
declare const __QUESTION_BANK_MASKS__: Record<CertId, string>;

const sources = {
  ccaf: () => import('virtual:question-bank/ccaf'),
  ccao: () => import('virtual:question-bank/ccao'),
  ccdf: () => import('virtual:question-bank/ccdf'),
  ccap: () => import('virtual:question-bank/ccap'),
};

const banks = new Map<CertId, Promise<QuestionSource>>();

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
    if (request.presentation && requiresHtmlParser(view, request.presentation)) {
      await surfaceParserReady();
      signal.throwIfAborted();
    }
    if (isCopyRequest(request.presentation)) return copyQuestionContent(view, request.presentation);
    if (request.presentation) {
      const diagram =
        request.presentation.section === 'explanation' && typeof view.e === 'object'
          ? view.e.diagram
          : undefined;
      if (!diagram) return renderQuestionSurface(view, request.presentation);
      if (!__SYNTHETIC_BANK__) throw new Error('SVG preview unavailable');
      const { renderSvgDiagram } = await import('virtual:markdown-svg-renderer');
      signal.throwIfAborted();
      const layer = await renderSvgDiagram(diagram, request.presentation, signal);
      try {
        signal.throwIfAborted();

        return renderQuestionSurface(view, request.presentation, undefined, undefined, {
          diagram: layer.canvas,
          diagramWidth: layer.width,
        });
      } finally {
        layer.canvas.width = 0;
        layer.canvas.height = 0;
      }
    }

    if (
      typeof view.q !== 'string' ||
      view.o.some(({ h }) => typeof h !== 'string') ||
      typeof view.e === 'object'
    )
      throw new Error('Compiled Markdown requires protected rendering');
    return view;
  }

  return gradeQuestions(bank, request.answers, signal);
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WireMessage>) => void;
  postMessage: (response: WorkerResponse, transfer?: Transferable[]) => void;
};
serveWorkerRequests(scope, handle);
