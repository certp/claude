import type { QuestionMetadata } from './protected-question-bank';
import type { WorkerRequest, WorkerResponse, WorkerValue } from './question-worker-protocol';
import type { CertId, Question, QuestionBank, QuestionGrades } from './types';

let worker: Worker | undefined;
let sequence = 0;
const pending = new Map<
  number,
  { resolve: (value: WorkerValue) => void; reject: (error: Error) => void }
>();

function getWorker() {
  if (worker) return worker;
  const instance = new Worker(new URL('./question-bank.worker.ts', import.meta.url), {
    type: 'module',
  });
  instance.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    const request = pending.get(data.requestId);
    if (!request) return;
    pending.delete(data.requestId);
    if ('error' in data) request.reject(new Error(data.error));
    else request.resolve(data.value);
  };
  instance.onerror = () => {
    instance.terminate();
    worker = undefined;
    for (const request of pending.values()) request.reject(new Error('Question worker failed'));
    pending.clear();
  };
  worker = instance;

  return instance;
}

async function request<T extends WorkerValue>(message: WorkerRequest): Promise<T> {
  const instance = getWorker();
  const requestId = ++sequence;
  const result = await new Promise<WorkerValue>((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    try {
      instance.postMessage({ ...message, requestId });
    } catch (error) {
      pending.delete(requestId);
      reject(error);
    }
  });

  return result as T;
}

export async function loadWorkerQuestionBank(cert: CertId): Promise<QuestionBank> {
  const metadata = await request<QuestionMetadata[]>({ cert, operation: 'metadata' });
  // Preserve the existing synchronous metadata selectors without retaining any plaintext content.
  const qs: Question[] = metadata.map(({ id, topic, m, keys }) => ({
    id,
    topic,
    m,
    q: '',
    o: keys.map((k) => ({ k, h: '' })),
    a: [],
  }));

  return {
    cert,
    qs,
    byId: Object.fromEntries(qs.map((question) => [question.id, question])),
    reader: {
      get: (id, reveal) => request<Question>({ cert, operation: 'question', id, reveal }),
      grade: (answers) => request<QuestionGrades>({ cert, operation: 'grade', answers }),
    },
  };
}
