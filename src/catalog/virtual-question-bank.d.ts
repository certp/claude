declare module 'virtual:question-bank/*' {
  const bank:
    | { qs: import('./catalog/protected-question-bank').QuestionRecord[] }
    | import('./catalog/protected-question-bank').ProtectedQuestionBank;

  export default bank;
}
