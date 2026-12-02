import { same } from '../core/utils.ts';
import type {
  Answers,
  DisplayLanguage,
  Language,
  Question,
  QuestionGrades,
  QuestionMetadata,
  QuestionReader,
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

// The encrypted codec's complete-source read is reserved for build verification.
// Worker responses carry one selected rendition, never a second translation object.
export function localizedQuestion(question: Question, language: DisplayLanguage): Question {
  const { v, ...primary } = question;
  if (language === 'vi' && v) {
    return {
      ...primary,
      q: v.q,
      o: primary.o.map(({ k }, i) => ({ k, h: v.o[i] })),
      e: v.e,
      missingExplanation: !v.e && !!primary.e,
    };
  }

  return {
    ...primary,
    missingExplanation: !primary.e && !!(v?.e || primary.hasLocalizedExplanation),
  };
}

export function questionView(question: Question, reveal: boolean): QuestionView {
  if (reveal) return question;
  const { id, topic, m, q, o, v, qualityFlags, hasTranslation, hasLocalizedExplanation } = question;

  // Translated explanations are solution data, not part of an unrevealed question.
  return {
    id,
    topic,
    m,
    q,
    o,
    v: v && { q: v.q, o: v.o },
    qualityFlags,
    hasTranslation,
    hasLocalizedExplanation,
  };
}

export function hasSolution(question: QuestionView): question is Question {
  return Array.isArray(question.a);
}

export type QuestionSource = {
  metadata: QuestionMetadata[];
  read: (id: string, language?: Language) => Promise<Question>;
  readView?: (
    id: string,
    reveal: boolean,
    language: DisplayLanguage,
    explanationLanguage?: DisplayLanguage,
  ) => Promise<QuestionView>;
  prepare?: (language: Language) => Promise<void>;
  readAnswers?: (id: string) => Promise<string[]>;
};

// Select the question and solution independently, without returning a second stem or option set.
export async function readQuestionView(
  source: QuestionSource,
  id: string,
  reveal: boolean,
  signal?: AbortSignal,
  language?: DisplayLanguage,
  explanationLanguage?: DisplayLanguage,
  legacyVietnamese = false,
): Promise<QuestionView> {
  signal?.throwIfAborted();
  if (language && source.readView) {
    const view = await source.readView(id, reveal, language, explanationLanguage);
    signal?.throwIfAborted();
    return view;
  }

  const raw = await source.read(id, language);
  signal?.throwIfAborted();
  if (!language) return questionView(raw, reveal);

  const question = localizedQuestion(raw, language);
  if (!reveal) return questionView(question, false);

  const locale = explanationLanguage ?? language;
  const solutionSource = locale === language ? raw : await source.read(id, locale);
  signal?.throwIfAborted();
  const solution = localizedQuestion(solutionSource, locale);
  // The three legacy banks author their single explanation and tips in Vietnamese.
  // Their primary explanation is also stored as the Vietnamese pack's fallback.
  if (legacyVietnamese) {
    question.e = locale === 'vi' ? (solutionSource.v?.e ?? solutionSource.e) : undefined;
    question.missingExplanation = !question.e && !!(solutionSource.e || solutionSource.v?.e);
    question.tip = locale === 'vi' ? solutionSource.tip : undefined;
  } else {
    question.e = solution.e;
    question.missingExplanation = solution.missingExplanation;
    question.tip = locale === 'en' ? solution.tip : undefined;
  }

  return question;
}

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
    grades[id] =
      selected.length > 0 &&
      new Set(selected).size === selected.length &&
      same(selected, source.readAnswers ? await source.readAnswers(id) : (await source.read(id)).a);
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

export function memoryQuestionReader(
  source: QuestionSource,
  legacyVietnamese = false,
): QuestionReader {
  return createQuestionReader({
    get: (id, reveal, signal, language, explanationLanguage) =>
      readQuestionView(source, id, reveal, signal, language, explanationLanguage, legacyVietnamese),
    grade: (answers, signal) => gradeQuestions(source, answers, signal),
  });
}
