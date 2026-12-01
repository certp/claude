import JavaScriptObfuscator from 'javascript-obfuscator';
import type { Plugin } from 'vite';

export function obfuscateQuestionWorker(seed: number): Plugin {
  return {
    name: 'obfuscate-question-worker',
    apply: 'build',
    enforce: 'post',
    renderChunk(code, chunk) {
      if (!chunk.isEntry || !chunk.facadeModuleId?.endsWith('/question-bank.worker.ts')) return;
      if (!process.env.QUESTION_BUILD_SEED) throw new Error('Use npm run build');
      const result = JavaScriptObfuscator.obfuscate(code, {
        seed,
        target: 'browser-no-eval',
        compact: true,
        identifierNamesGenerator: 'hexadecimal',
        controlFlowFlattening: true,
        controlFlowFlatteningThreshold: 0.45,
        stringArray: true,
        stringArrayEncoding: ['base64'],
        stringArrayThreshold: 0.8,
        splitStrings: true,
        splitStringsChunkLength: 8,
        reservedStrings: ['^\\.', '^/', '!~\\{', '\\.js$'],
        renameGlobals: false,
        renameProperties: false,
        deadCodeInjection: false,
        debugProtection: false,
        selfDefending: false,
        disableConsoleOutput: false,
        sourceMap: false,
      });

      return { code: result.getObfuscatedCode(), map: null };
    },
  };
}
