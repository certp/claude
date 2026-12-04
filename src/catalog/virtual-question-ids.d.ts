declare module 'virtual:question-ids' {
  const questionIds: Record<import('./types').CertId, readonly string[]>;

  export default questionIds;
}
