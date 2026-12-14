import type { MemoryEvent } from '#/memory/types.ts';

import type { QuestionPresentation } from './question-surface';
import type { TextRun } from './surface-parser';

export type CertId = 'ccaf' | 'ccao' | 'ccdf' | 'ccap';

export type PracticeMode = 'learn' | 'exam';

// Legacy backup preferences may contain 'both'; the new study mode is explicit.
export type Language = 'en' | 'vi' | 'ja' | 'both';

export type DisplayLanguage = Exclude<Language, 'both'>;

export type StudyLanguage =
  | DisplayLanguage
  | 'bilingual'
  | `bilingual:${Exclude<DisplayLanguage, 'en'>}`;

export type SvgDiagram = { svg: string; width: number; height: number };

export type MarkdownContent = { format: 'markdown-v1'; runs: TextRun[]; diagram?: SvgDiagram };

export type QuestionText = string | MarkdownContent;

export type Choice = { k: string; h: QuestionText };

export type AnswerTip = {
  kind?: string;
  text: string;
  contrast?: string;
  cues?: { key?: string; label?: string; phrase: string }[];
};

export type QuestionContent = {
  id: string;
  topic: string;
  q: QuestionText;
  o: Choice[];
  m: number;
  qualityFlags?: string[];
  translation?: {
    q: QuestionText;
    choices: Record<string, QuestionText>;
    locale?: DisplayLanguage;
  };
};

export type QuestionSolution = {
  a: string[];
  e?: QuestionText;
  tip?: AnswerTip;
  missingExplanation?: boolean;
};

export type Question = QuestionContent & QuestionSolution;

export type QuestionView = QuestionContent & Partial<QuestionSolution>;

export type DisplayQuestion = QuestionView | QuestionPresentation;

export type RevealedQuestion = DisplayQuestion & { a: string[] };

export type QuestionMetadata = Pick<QuestionContent, 'id' | 'topic' | 'm'> & {
  o: Pick<Choice, 'k'>[];
};

export type QuestionGrades = Record<string, boolean>;

export type QuestionReader = {
  get: (
    id: string,
    reveal: boolean,
    signal?: AbortSignal,
    language?: DisplayLanguage,
    explanationLanguage?: DisplayLanguage,
  ) => Promise<QuestionView>;
  prepare?: (language: DisplayLanguage, signal?: AbortSignal) => Promise<void>;
  grade: (answers: Answers, signal?: AbortSignal) => Promise<QuestionGrades>;
  cachedGrades: (answers: Answers) => QuestionGrades | null;
};

export type QuestionBank = {
  cert: CertId;
  qs: QuestionMetadata[];
  byId: Record<string, QuestionMetadata>;
};

export type ReadableQuestionBank = QuestionBank & { reader: QuestionReader };

export type Certificate = {
  id: CertId;
  code: string;
  name: string;
  sub: string;
  accent: string;
  desc: string;
};

export type OptionOrders = Record<string, number[]> | null;

export type Answers = Record<string, string[]>;

export type LearnSession = {
  order: string[];
  idx: number;
  ans: Answers;
  checked: Record<string, boolean>;
  topic?: string;
  /** Legacy saved-round metadata; new learning rounds are not size-limited. */
  size?: string;
  memoryFilter?: string;
  domains?: string[];
  memoryFilters?: string[];
  examDeadline?: number;
  shuffle: boolean;
  optionOrders?: OptionOrders;
  retry?: boolean;
  fullOrder?: string[];
  memoryPending?: MemoryEvent[];
};

export type ExamSettings = {
  memoryPending?: MemoryEvent[];
  domains?: string[];
  topic?: string;
  size?: string;
};

export type ExamIntroSession = ExamSettings & { phase: 'intro' };

export type ExamRunSession = ExamSettings & {
  phase: 'run';
  language?: DisplayLanguage;
  ids: string[];
  ans: Answers;
  idx: number;
  start: number;
  practice?: boolean;
  flagged?: string[];
  optionOrders?: OptionOrders;
  memoryPending?: MemoryEvent[];
};

export type ExamResultSession = Omit<ExamRunSession, 'phase'> & {
  phase: 'result';
  end: number;
  correct: number;
  wrong: string[];
};

export type ExamSession = ExamIntroSession | ExamRunSession | ExamResultSession;

export type ReviewStatus = 'correct' | 'incorrect' | 'unanswered';

export type ReviewFilter = 'all' | 'missed' | ReviewStatus;

export type DomainScore = {
  id: string;
  labelKey: string;
  weight: number;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracy: number | null;
};

export type ExamReport = {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  unclassified: number;
  accuracy: number;
  targetReached: boolean;
  domains: DomainScore[];
};

export type ExamDomain = { id: string; labelKey: string; weight: number };

export type ExamBlueprint = { items: number; source: string; domains: ExamDomain[] };
