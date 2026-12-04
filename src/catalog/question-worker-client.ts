import { createQuestionReader } from './question-reader';
import {
  isSurfaceFrame,
  isSurfaceRequest,
  releaseSurfaceFrame,
  type TextRange,
  type QuestionPresentation,
  type SurfaceRequest,
  type SurfaceFrame,
} from './question-surface';
import { wire } from './question-worker-protocol';
import type { WorkerRequest, WorkerResponse, WorkerValue } from './question-worker-protocol';
import type {
  CertId,
  QuestionGrades,
  QuestionMetadata,
  QuestionView,
  ReadableQuestionBank,
} from './types';

const REQUEST_TIMEOUT = 30_000;
const MAX_SURFACE_REQUESTS = 2;

type PendingRequest = {
  resolve: (value: WorkerValue) => void;
  reject: (error: unknown) => void;
  cleanup: () => void;
};

export function createWorkerTransport(createWorker: () => Worker, timeout = REQUEST_TIMEOUT) {
  let worker: Worker | undefined;
  let sequence = 0;
  const pending = new Map<number, PendingRequest>();
  const queued = new Map<number, () => void>();
  const rendering = new Set<number>();
  let scheduled = false;

  function scheduleSurfaces() {
    if (scheduled || !queued.size || rendering.size >= MAX_SURFACE_REQUESTS) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      for (const [id, send] of queued) {
        if (rendering.size >= MAX_SURFACE_REQUESTS) break;
        queued.delete(id);
        rendering.add(id);
        send();
      }
    });
  }

  function settle(requestId: number, result: WorkerResponse) {
    rendering.delete(requestId);
    scheduleSurfaces();
    const entry = pending.get(requestId);
    if (!entry) {
      if ('value' in result && isSurfaceFrame(result.value)) releaseSurfaceFrame(result.value);
      return;
    }
    pending.delete(requestId);
    entry.cleanup();
    if ('error' in result) entry.reject(new Error(result.error));
    else entry.resolve(result.value);
  }

  function reset(instance: Worker, error: Error) {
    if (worker !== instance) return;
    worker = undefined;
    instance.terminate();
    for (const entry of pending.values()) {
      entry.cleanup();
      entry.reject(error);
    }
    pending.clear();
    queued.clear();
    rendering.clear();
  }

  function getWorker() {
    if (worker) return worker;
    const instance = createWorker();
    instance.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (worker !== instance) {
        if (data && 'value' in data && isSurfaceFrame(data.value)) releaseSurfaceFrame(data.value);
        return;
      }
      if (!data || !Number.isSafeInteger(data.requestId)) {
        reset(instance, new Error('Invalid question worker response'));
        return;
      }
      settle(data.requestId, data);
    };
    instance.onerror = () => reset(instance, new Error('Question worker failed'));
    instance.onmessageerror = () => reset(instance, new Error('Invalid question worker response'));
    worker = instance;

    return instance;
  }

  async function request<T extends WorkerValue>(
    message: WorkerRequest,
    signal?: AbortSignal,
  ): Promise<T> {
    signal?.throwIfAborted();
    const instance = getWorker();
    const requestId = ++sequence;
    const surface = message.operation === 'question' && isSurfaceRequest(message.presentation);

    const result = await new Promise<WorkerValue>((resolve, reject) => {
      function cancel() {
        const entry = pending.get(requestId);
        if (!entry) return;
        pending.delete(requestId);
        entry.cleanup();
        reject(signal?.reason ?? new DOMException('Request cancelled', 'AbortError'));
        if (queued.delete(requestId)) return;
        if (surface && !rendering.has(requestId)) return;
        try {
          instance.postMessage(wire.encode({ cancel: requestId }));
        } catch {
          reset(instance, new Error('Question worker failed'));
        }
      }

      const timer = setTimeout(
        () => reset(instance, new Error('Question worker request timed out')),
        timeout,
      );
      pending.set(requestId, {
        resolve,
        reject,
        cleanup: () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', cancel);
        },
      });
      signal?.addEventListener('abort', cancel, { once: true });
      if (signal?.aborted) {
        cancel();
        return;
      }

      const send = () => {
        try {
          instance.postMessage(wire.encode({ ...message, requestId }));
        } catch {
          reset(instance, new Error('Question worker failed'));
        }
      };

      if (surface) {
        queued.set(requestId, send);
        scheduleSurfaces();
      } else {
        send();
      }
    });

    return result as T;
  }

  return { request };
}

const transport = createWorkerTransport(
  () => new Worker(new URL('./question-bank.worker.ts', import.meta.url), { type: 'module' }),
);

export async function loadWorkerQuestionBank(cert: CertId): Promise<ReadableQuestionBank> {
  const qs = await transport.request<QuestionMetadata[]>({ cert, operation: 'metadata' });

  return {
    cert,
    qs,
    byId: Object.assign(
      Object.create(null),
      Object.fromEntries(qs.map((question) => [question.id, question])),
    ),
    reader: createQuestionReader({
      get: (id, reveal, signal, language, explanationLanguage) =>
        transport.request<QuestionView>(
          { cert, operation: 'question', id, reveal, language, explanationLanguage },
          signal,
        ),
      prepare: async (language, signal) => {
        await transport.request<QuestionMetadata[]>(
          { cert, operation: 'metadata', language },
          signal,
        );
      },
      grade: (answers, signal) =>
        transport.request<QuestionGrades>({ cert, operation: 'grade', answers }, signal),
    }),
  };
}

export function describeWorkerQuestion(
  cert: CertId,
  id: string,
  reveal: boolean,
  language: QuestionPresentation['language'],
  explanationLanguage: QuestionPresentation['explanationLanguage'],
  signal: AbortSignal,
) {
  return transport.request<QuestionPresentation>(
    {
      cert,
      operation: 'question',
      id,
      reveal,
      language,
      explanationLanguage,
      presentation: 'presentation',
    },
    signal,
  );
}

export function renderWorkerSurface(
  question: Pick<QuestionPresentation, 'id' | 'cert' | 'language' | 'explanationLanguage'> & {
    reveal: boolean;
  },
  surface: SurfaceRequest,
  signal: AbortSignal,
) {
  return transport.request<SurfaceFrame>(
    {
      cert: question.cert,
      operation: 'question',
      id: question.id,
      reveal: question.reveal,
      language: question.language,
      explanationLanguage: question.explanationLanguage,
      presentation: surface,
    },
    signal,
  );
}

export async function copyWorkerQuestion(
  question: QuestionPresentation,
  copy: 'question' | 'explanation',
  signal: AbortSignal,
): Promise<string> {
  const order = question.o.map(({ k }) => k);
  const reveal = copy === 'explanation';
  if (reveal && (!question.a || !question.hasExplanation))
    throw new Error('Explanation unavailable');

  const read = (language: QuestionPresentation['language']) =>
    transport.request<string>(
      {
        cert: question.cert,
        operation: 'question',
        id: question.id,
        reveal,
        language,
        explanationLanguage: reveal ? question.explanationLanguage : undefined,
        presentation: { copy, order },
      },
      signal,
    );

  const primary = await read(question.language);
  signal.throwIfAborted();
  if (typeof primary !== 'string' || !primary.trim()) throw new Error('Copy unavailable');
  if (reveal || !question.translationLocale) return primary;

  const secondary = await read(question.translationLocale);
  signal.throwIfAborted();
  if (typeof secondary !== 'string' || !secondary.trim()) throw new Error('Copy unavailable');

  return primary + '\n\n---\n\n' + secondary;
}

export function copyWorkerSelection(
  question: Pick<QuestionPresentation, 'id' | 'cert' | 'language' | 'explanationLanguage'> & {
    reveal: boolean;
  },
  section: Pick<SurfaceRequest, 'section' | 'choiceKey' | 'order'>,
  range: TextRange,
  signal: AbortSignal,
) {
  return transport.request<string>(
    {
      cert: question.cert,
      operation: 'question',
      id: question.id,
      reveal: question.reveal,
      language: question.language,
      explanationLanguage: question.explanationLanguage,
      presentation: { copy: 'selection', ...section, ...range },
    },
    signal,
  );
}
