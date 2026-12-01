declare module 'virtual:question-ids' {
  const questionIds: Record<import('./catalog/types').CertId, readonly string[]>;

  export default questionIds;
}
