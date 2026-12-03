declare module 'virtual:question-bank/*' {
  const bank:
    | { qs: import('./protected-question-bank').QuestionRecord[] }
    | import('./protected-question-bank').ProtectedQuestionBank;

  export default bank;
}
