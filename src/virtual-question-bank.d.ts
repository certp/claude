declare module 'virtual:question-bank/*' {
  const bank:
    | { qs: import('./catalog/protected-question-bank').QuestionRecord[] }
    | import('./catalog/protected-question-bank').ProtectedQuestionBank;

  export default bank;
}

declare module 'virtual:question-bank-loaders' {
  const loaders: Record<
    import('./catalog/types').CertId,
    () => Promise<typeof import('virtual:question-bank/ccaf')>
  >;

  export default loaders;
}
