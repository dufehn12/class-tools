// 아이에게 보이는 고정 문구와 번역
import type { Translatable } from '../core/types';

export const UI: Record<
  'breakTitle' | 'untilClass' | 'classStart' | 'bookTask' | 'bookPageTask' | 'sitReady' | 'endPage' | 'timeUp' | 'almostDone' | 'paused' | 'nextStep' | 'endsAt' | 'minuteLeft' | 'playOut' | 'playIn', Translatable> = {
  breakTitle: { ko: '쉬는 시간', tr: { ru: 'Перемена', vi: 'Giờ ra chơi' } },
  untilClass: { ko: '다음 수업까지', tr: { ru: 'До урока', vi: 'Đến giờ học còn' } },
  classStart: { ko: '수업 시작!', tr: { ru: 'Урок начинается!', vi: 'Vào học thôi!' } },
  bookTask: { ko: '다음 시간 {subject} 책 꺼내 두기', tr: { ru: 'Достань учебник: {subject}', vi: 'Lấy sách {subject} ra' } },
  bookPageTask: { ko: '{subject} 책 {page}쪽 펴 두기', tr: { ru: 'Открой учебник «{subject}», стр. {page}', vi: 'Mở sách {subject} trang {page}' } },
  sitReady: { ko: '자리에 앉을 준비를 해요', tr: { ru: 'Пора садиться на места', vi: 'Chuẩn bị về chỗ ngồi nhé' } },
  endPage: { ko: '{subject} {page}쪽', tr: { ru: '{subject}, стр. {page}', vi: '{subject}, trang {page}' } },
  timeUp: { ko: '시간이 다 됐어요', tr: { ru: 'Время вышло!', vi: 'Hết giờ rồi!' } },
  almostDone: { ko: '곧 끝나요', tr: { ru: 'Скоро закончим', vi: 'Sắp hết giờ rồi' } },
  paused: { ko: '잠깐 멈췄어요', tr: { ru: 'Пауза', vi: 'Tạm dừng' } },
  nextStep: { ko: '다음에는', tr: { ru: 'Дальше', vi: 'Tiếp theo' } },
  endsAt: { ko: '{time}에 끝나요', tr: { ru: 'Конец в {time}', vi: 'Kết thúc lúc {time}' } },
  playOut: { ko: '밖에서 놀아도 돼요', tr: { ru: 'Можно играть на улице', vi: 'Được chơi ngoài trời' } },
  playIn: { ko: '교실에서 놀아요', tr: { ru: 'Играем в классе', vi: 'Chơi trong lớp nhé' } },
  minuteLeft: { ko: '1분 남았어요', tr: { ru: 'Осталась 1 минута', vi: 'Còn 1 phút' } },
};
