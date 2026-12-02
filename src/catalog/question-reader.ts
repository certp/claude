import { same } from '../core/utils.ts';
import type {
  Answers,
  DisplayLanguage,
  Question,
  QuestionGrades,
  QuestionMetadata,
  QuestionReader,
  QuestionView,
} from './types';

export function hasSolution(question: QuestionView): question is Question {
  return Array.isArray(question.a);
}

export type QuestionSource = {
  metadata: QuestionMetadata[];
  readView: (
    id: string,
    reveal: boolean,
    language: DisplayLanguage,
    explanationLanguage?: DisplayLanguage,
  ) => Promise<QuestionView>;
  prepare?: (language: DisplayLanguage) => Promise<void>;
  readAnswers: (id: string) => Promise<string[]>;
};

export async function readQuestionView(
  source: QuestionSource,
  id: string,
  reveal: boolean,
  signal?: AbortSignal,
  language: DisplayLanguage = 'en',
  explanationLanguage?: DisplayLanguage,
): Promise<QuestionView> {
  signal?.throwIfAborted();
  const view = await source.readView(
    id,
    reveal,
    language,
    reveal ? explanationLanguage : undefined,
  );
  signal?.throwIfAborted();

  return view;
}

export async function gradeQuestions(
  source: QuestionSource,
  answers: Answers,
  signal?: AbortSignal,
): Promise<QuestionGrades> {
  const grades: QuestionGrades = Object.create(null);
  for (const [id, selected] of Object.entries(answers)) {
    signal?.throwIfAborted();
    grades[id] =
      selected.length > 0 &&
      new Set(selected).size === selected.length &&
      same(selected, await source.readAnswers(id));
  }
  signal?.throwIfAborted();

  return grades;
}

export function requireGrade(grades: QuestionGrades, id: string): boolean {
  if (!Object.hasOwn(grades, id) || typeof grades[id] !== 'boolean') {
    throw new Error('Missing question grade: ' + id);
  }

  return grades[id];
}

export function createQuestionReader(
  transport: Pick<QuestionReader, 'get' | 'grade' | 'prepare'>,
): QuestionReader {
  // Cache only the latest answer set and boolean result for each question.
  const cache = new Map<string, { key: string; correct: boolean }>();

  const answerKey = (selected: string[]) => JSON.stringify([...selected].sort());

  function cachedGrades(answers: Answers): QuestionGrades | null {
    const grades: QuestionGrades = Object.create(null);
    for (const [id, selected] of Object.entries(answers)) {
      if (!selected.length) {
        grades[id] = false;
        continue;
      }
      const entry = cache.get(id);
      if (!entry || entry.key !== answerKey(selected)) return null;
      grades[id] = entry.correct;
    }

    return grades;
  }

  return {
    get: transport.get,
    prepare: transport.prepare,
    cachedGrades,
    async grade(answers, signal) {
      signal?.throwIfAborted();
      const missing: Answers = Object.create(null);
      const result: QuestionGrades = Object.create(null);
      for (const [id, selected] of Object.entries(answers)) {
        const entry = cache.get(id);
        if (!selected.length) result[id] = false;
        else if (entry?.key === answerKey(selected)) result[id] = entry.correct;
        else missing[id] = [...selected];
      }
      if (Object.keys(missing).length) {
        const grades = await transport.grade(missing, signal);
        signal?.throwIfAborted();
        for (const [id, selected] of Object.entries(missing)) {
          const correct = requireGrade(grades, id);
          cache.set(id, { key: answerKey(selected), correct });
          result[id] = correct;
        }
      }

      return result;
    },
  };
}

export function memoryQuestionReader(source: QuestionSource): QuestionReader {
  return createQuestionReader({
    get: (id, reveal, signal, language, explanationLanguage) =>
      readQuestionView(source, id, reveal, signal, language, explanationLanguage),
    grade: (answers, signal) => gradeQuestions(source, answers, signal),
  });
}
