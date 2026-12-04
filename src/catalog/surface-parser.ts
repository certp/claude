export type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  pre?: boolean;
  decoration?: boolean;
};

type ParserExports = {
  memory: WebAssembly.Memory;
  input: (length: number) => number;
  run: () => number;
  output_length: () => number;
  clear: () => void;
};

let parser: ParserExports | undefined;

export function initializeSurfaceParser(module: WebAssembly.Module) {
  parser = new WebAssembly.Instance(module).exports as unknown as ParserExports;
}

export function richTextRuns(html: string): TextRun[] {
  if (!parser) throw new Error('Surface parser unavailable');
  const wasm = parser;
  try {
    const pointer = wasm.input(html.length);
    const input = new Uint16Array(wasm.memory.buffer, pointer, html.length);
    for (let index = 0; index < html.length; index++) input[index] = html.charCodeAt(index);
    const outputPointer = wasm.run();
    const output = new Uint16Array(wasm.memory.buffer, outputPointer, wasm.output_length());
    const runs: TextRun[] = [];
    for (let offset = 0; offset < output.length;) {
      const flags = output[offset++];
      const length = output[offset++] + output[offset++] * 65536;
      const end = offset + length;
      if (!Number.isSafeInteger(end) || end > output.length || length === 0)
        throw new Error('Invalid surface parser output');
      let text = '';
      while (offset < end) {
        const next = Math.min(end, offset + 8192);
        text += String.fromCharCode(...output.subarray(offset, next));
        offset = next;
      }
      runs.push({
        text,
        decoration: !!(flags & 16),
        bold: !!(flags & 1),
        italic: !!(flags & 2),
        code: !!(flags & 4),
        pre: !!(flags & 8),
      });
    }

    return runs;
  } finally {
    // Best effort cleanup of live WASM input/output buffers, not a memory-dump guarantee.
    wasm.clear();
  }
}
