import { same } from '../core/utils.ts';
import { openProtectedBank, type ProtectedQuestionBank } from './protected-question-bank';
import type { WorkerRequest, WorkerResponse, WorkerValue } from './question-worker-protocol';
import type { CertId, Question, QuestionGrades } from './types';

const sources = {
  ccaf: () => import('../../data/ccaf.json'),
  ccao: () => import('../../data/ccao.json'),
  ccdf: () => import('../../data/ccdf.json'),
  ccap: () => import('../../data/ccap.json'),
};

const banks = new Map<CertId, ReturnType<typeof openProtectedBank>>();

function bankFor(cert: CertId) {
  let bank = banks.get(cert);
  if (!bank) {
    bank = sources[cert]().then(({ default: source }) =>
      openProtectedBank(source as unknown as ProtectedQuestionBank, cert),
    );
    banks.set(cert, bank);
    void bank.catch(() => banks.delete(cert));
  }

  return bank;
}

async function handle(request: WorkerRequest): Promise<WorkerValue> {
  const bank = await bankFor(request.cert);
  if (request.operation === 'metadata') return bank.metadata;
  if (request.operation === 'question') {
    const question = await bank.read(request.id);
    if (request.reveal) return question;
    const publicQuestion: Question = { ...question, a: [] };
    delete publicQuestion.e;
    delete publicQuestion.tip;

    return publicQuestion;
  }
  const grades: QuestionGrades = Object.create(null);
  // Sequentially decrypt individual answered records; never assemble a plaintext bank.
  for (const [id, selected] of Object.entries(request.answers)) {
    grades[id] = selected.length > 0 && same(selected, (await bank.read(id)).a);
  }

  return grades;
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WorkerRequest & { requestId: number }>) => void;
  postMessage: (response: WorkerResponse) => void;
};
scope.onmessage = ({ data }) => {
  void handle(data).then(
    (value) => scope.postMessage({ requestId: data.requestId, value }),
    () => scope.postMessage({ requestId: data.requestId, error: 'Không thể đọc bộ câu hỏi.' }),
  );
};
