export type CertId = 'ccaf' | 'ccao' | 'ccdf';
export type PracticeMode = 'learn' | 'exam';
export type Language = 'en' | 'vi' | 'both';
export type Choice = { k: string; h: string };
export type AnswerTip = {
  kind?: string;
  text: string;
  contrast?: string;
  cues?: { label?: string; phrase: string }[];
};
export type Question = {
  id: string;
  topic: string;
  q: string;
  o: Choice[];
  a: string[];
  m: number;
  v?: { q: string; o: string[] };
  e?: string;
  tip?: AnswerTip;
  qualityFlags?: string[];
};
export type QuestionBank = {
  cert: CertId;
  qs: Question[];
  byId: Record<string, Question>;
};
export type Certificate = {
  id: string;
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
  size?: string;
  memoryFilter?: string;
  shuffle: boolean;
  optionOrders?: OptionOrders;
  retry?: boolean;
  fullOrder?: string[];
  memoryPending?: unknown[];
};
export type ExamSettings = { domains?: string[]; topic?: string; size?: string };
export type ExamIntroSession = ExamSettings & { phase: 'intro' };
export type ExamRunSession = ExamSettings & {
  phase: 'run';
  ids: string[];
  ans: Answers;
  idx: number;
  start: number;
  practice?: boolean;
  optionOrders?: OptionOrders;
  memoryPending?: unknown[];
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
  vi: string;
  en: string;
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
