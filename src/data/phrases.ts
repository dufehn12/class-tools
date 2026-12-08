import type { Phrase } from '../core/types';

const p = (id: string, icon: string, ko: string, ru: string, vi: string): Phrase => ({ id, icon, ko, tr: { ru, vi } });

// toilet은 쉬는 시간 기본 할 일(끌 수 없음)
export const DEFAULT_PHRASES: Phrase[] = [
  p('toilet', '🚻', '화장실 다녀오기', 'Сходи в туалет', 'Đi vệ sinh'),
  p('water', '💧', '물 마시기', 'Попей воды', 'Uống nước'),
  p('wash', '🧼', '손 씻기', 'Помой руки', 'Rửa tay'),
  p('desk', '🧹', '자리 정리하기', 'Убери на парте', 'Dọn bàn học'),
  p('pencilcase', '✏️', '필통 정리하기', 'Сложи пенал', 'Xếp hộp bút'),
  p('colorpencil', '🖍️', '색연필 가져오기', 'Принеси цветные карандаши', 'Mang bút chì màu'),
  p('marker', '🖊️', '사인펜 가져오기', 'Принеси фломастеры', 'Mang bút lông màu'),
  p('crayon', '🖍️', '크레파스 가져오기', 'Принеси восковые мелки', 'Mang bút sáp màu'),
  p('scissors', '✂️', '가위 가져오기', 'Принеси ножницы', 'Mang kéo'),
  p('glue', '🧴', '풀 가져오기', 'Принеси клей', 'Mang hồ dán'),
  p('notebook', '📓', '공책 꺼내기', 'Достань тетрадь', 'Lấy vở ra'),
];
