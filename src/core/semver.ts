const releasePattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function isReleaseVersion(version: string) {
  return releasePattern.test(version);
}

export function isVersionIncrease(previous: string, next: string) {
  if (!isReleaseVersion(previous) || !isReleaseVersion(next)) return false;
  const before = previous.split('.').map(BigInt);
  const after = next.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) {
    if (after[i] !== before[i]) return after[i] > before[i];
  }

  return false;
}
