// Synthetic-only visual diagnostics. Ignore hidden RGB when alpha is zero and
// compare composited intensity on both dark and light backgrounds.
export function pixelDifference(
  reference: Uint8ClampedArray,
  candidate: Uint8ClampedArray,
  width: number,
) {
  if (reference.length !== candidate.length || reference.length % 4 || width < 1)
    throw new Error('Incompatible pixel buffers');
  let different = 0;
  let inkUnion = 0;
  let inkIntersection = 0;
  let missingInk = 0;
  let addedInk = 0;
  let alphaError = 0;
  let maxAlphaError = 0;
  let compositeError = 0;
  let maxCompositeError = 0;
  let strongInkUnion = 0;
  let strongInkIntersection = 0;
  const before = [Infinity, Infinity, -1, -1];
  const after = [...before];
  for (let index = 0; index < reference.length; index += 4) {
    const a = reference[index + 3];
    const b = candidate[index + 3];
    if (!a && !b) continue;
    inkUnion++;
    if (a && b) inkIntersection++;
    if (a >= 128 || b >= 128) strongInkUnion++;
    if (a >= 128 && b >= 128) strongInkIntersection++;
    if (a && !b) missingInk++;
    if (b && !a) addedInk++;
    const alphaDelta = Math.abs(a - b);
    alphaError += alphaDelta;
    maxAlphaError = Math.max(maxAlphaError, alphaDelta);
    const x = (index / 4) % width;
    const y = Math.floor(index / 4 / width);
    if (a) {
      before[0] = Math.min(before[0], x);
      before[1] = Math.min(before[1], y);
      before[2] = Math.max(before[2], x);
      before[3] = Math.max(before[3], y);
    }
    if (b) {
      after[0] = Math.min(after[0], x);
      after[1] = Math.min(after[1], y);
      after[2] = Math.max(after[2], x);
      after[3] = Math.max(after[3], y);
    }
    let error = 0;
    for (let channel = 0; channel < 3; channel++) {
      const black = (reference[index + channel] * a - candidate[index + channel] * b) / 255;
      const white = black + b - a;
      error = Math.max(error, Math.abs(black), Math.abs(white));
    }
    if (error > 0) different++;
    compositeError += error;
    maxCompositeError = Math.max(maxCompositeError, error);
  }

  return {
    inkUnion,
    inkIntersection,
    strongInkUnion,
    strongInkIntersection,
    missingInk,
    addedInk,
    different,
    alphaError,
    maxAlphaError,
    compositeError,
    maxCompositeError,
    boundsEqual: before.every((value, index) => value === after[index]),
  };
}
