import { openProtectedBank, type ProtectedQuestionBank } from './protected-question-bank';
import {
  gradeQuestions,
  localizedQuestion,
  memoryQuestionSource,
  questionView,
  type QuestionSource,
} from './question-reader';
import { wire, type WireMessage } from './question-worker-protocol';
import type { WorkerRequest, WorkerResponse, WorkerValue } from './question-worker-protocol';
import type { CertId, Question } from './types';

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
        ? memoryQuestionSource((source as { qs: Question[] }).qs)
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

async function handle(request: WorkerRequest, signal: AbortSignal): Promise<WorkerValue> {
  const bank = await bankFor(request.cert);
  signal.throwIfAborted();
  if (request.operation === 'metadata') {
    if (request.language) await bank.prepare?.(request.language);
    return bank.metadata;
  }
  if (request.operation === 'question') {
    const language = request.language ?? 'en';
    const question = await bank.read(request.id, language);

    return questionView(localizedQuestion(question, language), request.reveal);
  }

  return gradeQuestions(bank, request.answers, signal);
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WireMessage>) => void;
  postMessage: (response: WorkerResponse) => void;
};
scope.onmessage = ({ data: encoded }) => {
  let data;
  try {
    data = wire.decode(encoded);
  } catch {
    return;
  }
  if ('cancel' in data) {
    operations.get(data.cancel)?.abort();
    return;
  }
  const controller = new AbortController();
  operations.set(data.requestId, controller);
  void handle(data, controller.signal)
    .then(
      (value) => {
        if (!controller.signal.aborted) scope.postMessage({ requestId: data.requestId, value });
      },
      () => {
        if (!controller.signal.aborted)
          scope.postMessage({ requestId: data.requestId, error: 'Không thể đọc bộ câu hỏi.' });
      },
    )
    .finally(() => operations.delete(data.requestId));
};
