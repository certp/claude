// Round-trip through canonical 8-bit premultiplied sRGB. Preserve alpha and
// independent RGB channels, including colored glyphs; do not assume a solid ink color.
export function normalizePremultiplied(pixels: Uint8ClampedArray) {
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const alpha = pixels[offset + 3];
    if (alpha === 255) continue;
    for (let channel = 0; channel < 3; channel++) {
      const premultiplied = Math.round((pixels[offset + channel] * alpha) / 255);
      pixels[offset + channel] = alpha ? Math.round((premultiplied * 255) / alpha) : 0;
    }
  }
}
