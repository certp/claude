/* ---------- helpers ---------- */
const shuffle = <T>(a: readonly T[]): T[] => {
  const result = a.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const same = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

const L = (i: number) => String.fromCharCode(65 + i);

const esc = (s: unknown) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c as '&' | '<' | '>' | '"'],
  );

const fmtTime = (s: number) => {
  s = Math.max(0, Math.floor(s));
  const m = Math.floor(s / 60);

  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

export { shuffle, same, L, esc, fmtTime };
