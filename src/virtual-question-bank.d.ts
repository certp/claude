declare module 'virtual:question-bank/*' {
  const bank:
    | { qs: import('./catalog/types').Question[] }
    | import('./catalog/protected-question-bank').ProtectedQuestionBank;

  export default bank;
}
