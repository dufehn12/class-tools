import type { LangCode } from '../core/types';
import ruFlag from './flags/ru.svg?url';
import viFlag from './flags/vi.svg?url';

export interface LanguageInfo { code: LangCode; name: string; flag: string }

// 언어 추가: 여기에 한 줄 + flags/<code>.svg + 데이터의 tr에 번역
export const LANGUAGES: LanguageInfo[] = [
  { code: 'ru', name: 'Русский', flag: ruFlag },
  { code: 'vi', name: 'Tiếng Việt', flag: viFlag },
];
