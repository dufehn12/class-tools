import type { Subject } from '../core/types';

const s = (id: string, ko: string, ru: string, vi: string): Subject => ({ id, ko, tr: { ru, vi } });

export const DEFAULT_SUBJECTS: Subject[] = [
  s('korean', '국어', 'Корейский язык', 'Tiếng Hàn'),
  s('korean-act', '국어 활동', 'Корейский язык (тетрадь)', 'Vở bài tập Tiếng Hàn'),
  s('math', '수학', 'Математика', 'Toán'),
  s('math-work', '수학 익힘', 'Математика (тетрадь)', 'Vở bài tập Toán'),
  s('school', '학교', '«Школа»', '«Trường học»'),
  s('people', '사람들', '«Люди»', '«Mọi người»'),
  s('country', '우리나라', '«Наша страна»', '«Đất nước em»'),
  s('explore', '탐험', '«Открытия»', '«Khám phá»'),
  s('me', '나', '«Я»', '«Bản thân em»'),
  s('nature', '자연', '«Природа»', '«Thiên nhiên»'),
  s('village', '마을', '«Наш район»', '«Làng xóm»'),
  s('world', '세계', '«Мир»', '«Thế giới»'),
];
