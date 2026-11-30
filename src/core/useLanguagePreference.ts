import type { Language } from '../catalog/types';
import { useStorageNotice } from '../ui/StorageNotice';
import { LS } from './storage';
import { useStorageSnapshot } from './useStorageSnapshot';

const keys = ['ccprac.v1.lang'];

export function useLanguagePreference() {
  const [saved] = useStorageSnapshot<Language>(keys);
  const report = useStorageNotice();
  const language = saved === 'vi' || saved === 'both' ? saved : 'en';

  function setLanguage(next: Language) {
    if (!LS.set(keys[0], next)) report('Không thể lưu cài đặt ngôn ngữ.');
  }

  return [language, setLanguage] as const;
}
