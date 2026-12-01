import type { CertId, Question } from './types';

export const BANK_FORMAT = 'aes-256-gcm+gzip-v1';

export interface ProtectedQuestionBank {
  format: typeof BANK_FORMAT;
  origin: string;
  key: string;
  iv: string;
  payload: string;
}

function decodeBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export function bankContext(cert: CertId, origin: string) {
  return new TextEncoder().encode(BANK_FORMAT + ':' + cert + ':' + origin);
}

export async function decodeProtectedQuestionBank(
  bank: ProtectedQuestionBank,
  cert: CertId,
  origin = globalThis.location?.origin,
): Promise<{ qs: Question[] }> {
  if (
    bank.format !== BANK_FORMAT ||
    !origin ||
    !/^https?:\/\//.test(origin) ||
    (bank.origin && bank.origin !== origin)
  ) {
    throw new Error('Bộ câu hỏi chỉ hoạt động trên trang web được phép.');
  }

  const key = await crypto.subtle.importKey('raw', decodeBase64(bank.key), 'AES-GCM', false, [
    'decrypt',
  ]);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decodeBase64(bank.iv), additionalData: bankContext(cert, bank.origin) },
    key,
    decodeBase64(bank.payload),
  );
  const stream = new Blob([plaintext]).stream().pipeThrough(new DecompressionStream('gzip'));

  return (await new Response(stream).json()) as { qs: Question[] };
}
