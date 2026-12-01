import { same } from '../core/utils.ts';
import type {
  Answers,
  Question,
  QuestionGrades,
  QuestionMetadata,
  QuestionView,
} from './types';

export function questionMetadata(question: Question): QuestionMetadata {
  return {
    id: question.id,
    topic: question.topic,
    m: question.m,
    o: question.o.map(({ k }) => ({ k })),
  };
}

export function questionView(question: Question, reveal: boolean): QuestionView {
  if (reveal) return question;
  const { a: _answers, e: _explanation, tip: _tip, ...content } = question;

  return content;
}

export function hasSolution(question: QuestionView): question is Question {
  return Array.isArray(question.a);
}

export type QuestionSource = {
  metadata: QuestionMetadata[];
  read: (id: string) => Promise<Question>;
};

export function memoryQuestionSource(questions: Question[]): QuestionSource {
  const byId = new Map(questions.map((question) => [question.id, question]));
  if (byId.size !== questions.length) throw new Error('Duplicate question ID');

  return {
    metadata: questions.map(questionMetadata),
    async read(id) {
      const question = byId.get(id);
      if (!question) throw new Error('Unknown question ID');

      return question;
    },
  };
}

export async function gradeQuestions(
  source: QuestionSource,
  answers: Answers,
  signal?: AbortSignal,
): Promise<QuestionGrades> {
  const grades: QuestionGrades = Object.create(null);
  for (const [id, selected] of Object.entries(answers)) {
    signal?.throwIfAborted();
    grades[id] = selected.length > 0 && same(selected, (await source.read(id)).a);
  }
  signal?.throwIfAborted();

  return grades;
}
