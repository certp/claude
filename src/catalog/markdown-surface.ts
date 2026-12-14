// Reject oversized PNGs before invoking the browser image decoder.
export const MAX_DIAGRAM_PIXELS = 16_777_216;

export const MAX_DIAGRAM_DIMENSION = 8192;

const MAX_ENCODED_LENGTH = 8 * 1024 * 1024;

export function diagramDimensions(png: string) {
  if (png.length < 32 || png.length > MAX_ENCODED_LENGTH) throw new Error('Invalid diagram size');
  const header = atob(png.slice(0, 32));
  if (header.slice(0, 8) !== '\x89PNG\r\n\x1a\n' || header.slice(8, 16) !== '\x00\x00\x00\rIHDR')
    throw new Error('Invalid diagram header');

  const dimensions = new DataView(Uint8Array.from(header, (char) => char.charCodeAt(0)).buffer);
  const width = dimensions.getUint32(16);
  const height = dimensions.getUint32(20);
  if (
    !width ||
    !height ||
    width > MAX_DIAGRAM_DIMENSION ||
    height > MAX_DIAGRAM_DIMENSION ||
    width * height > MAX_DIAGRAM_PIXELS
  )
    throw new Error('Diagram exceeds pixel budget');

  return { width, height };
}

export async function decodeMarkdownDiagram(png: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const { width, height } = diagramDimensions(png);
  const bytes = Uint8Array.from(atob(png), (value) => value.charCodeAt(0));
  try {
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    if (signal.aborted || bitmap.width !== width || bitmap.height !== height) {
      bitmap.close();
      signal.throwIfAborted();
      throw new Error('Invalid decoded diagram dimensions');
    }

    return bitmap;
  } finally {
    bytes.fill(0);
  }
}
