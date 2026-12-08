import type { Translatable } from '../core/types';

export const UI: Record<'breakTitle' | 'untilClass' | 'classStart' | 'bookTask' | 'bookPageTask', Translatable> = {
  breakTitle: { ko: '쉬는 시간', tr: { ru: 'Перемена', vi: 'Giờ ra chơi' } },
  untilClass: { ko: '다음 수업까지', tr: { ru: 'До урока', vi: 'Đến giờ học còn' } },
  classStart: { ko: '수업 시작!', tr: { ru: 'Урок начинается!', vi: 'Vào học thôi!' } },
  bookTask: { ko: '다음 시간 {subject} 책 꺼내 두기', tr: { ru: 'Достань учебник: {subject}', vi: 'Lấy sách {subject} ra' } },
  bookPageTask: { ko: '{subject} 책 {page}쪽 펴 두기', tr: { ru: 'Открой учебник «{subject}», стр. {page}', vi: 'Mở sách {subject} trang {page}' } },
};
