import type { Subject } from '../core/types';

const s = (id: string, ko: string, ru: string, vi: string, noBook = false): Subject =>
  (noBook ? { id, ko, tr: { ru, vi }, noBook } : { id, ko, tr: { ru, vi } });

// 2022 개정 교육과정 기준 1~6학년 과목·책. 통합교과는 학기별 책 이름.
export const DEFAULT_SUBJECTS: Subject[] = [
  // 모든 학년
  s('korean', '국어', 'Корейский язык', 'Tiếng Hàn'),
  s('korean-act', '국어 활동', 'Корейский язык (тетрадь)', 'Vở bài tập Tiếng Hàn'),
  s('math', '수학', 'Математика', 'Toán'),
  s('math-work', '수학 익힘', 'Математика (тетрадь)', 'Vở bài tập Toán'),
  // 1학년 통합 (1학기 / 2학기)
  s('school', '학교', '«Школа»', '«Trường học»'),
  s('people', '사람들', '«Люди»', '«Mọi người»'),
  s('country', '우리나라', '«Наша страна»', '«Đất nước em»'),
  s('explore', '탐험', '«Открытия»', '«Khám phá»'),
  s('day', '하루', '«Мой день»', '«Một ngày»'),
  s('promise', '약속', '«Обещание»', '«Lời hứa»'),
  s('imagine', '상상', '«Воображение»', '«Tưởng tượng»'),
  s('story', '이야기', '«Истории»', '«Câu chuyện»'),
  // 2학년 통합 (1학기 / 2학기)
  s('me', '나', '«Я»', '«Bản thân em»'),
  s('nature', '자연', '«Природа»', '«Thiên nhiên»'),
  s('village', '마을', '«Наш район»', '«Làng xóm»'),
  s('world', '세계', '«Мир»', '«Thế giới»'),
  s('season', '계절', '«Времена года»', '«Các mùa»'),
  s('figure', '인물', '«Знаменитые люди»', '«Nhân vật»'),
  s('things', '물건', '«Вещи»', '«Đồ vật»'),
  s('memory', '기억', '«Воспоминания»', '«Ký ức»'),
  // 3~6학년
  s('social', '사회', 'Обществознание', 'Xã hội'),
  s('social-atlas', '사회과 부도', 'Атлас по обществознанию', 'Tập bản đồ Xã hội'),
  s('science', '과학', 'Естествознание', 'Khoa học'),
  s('science-lab', '실험 관찰', 'Естествознание (тетрадь опытов)', 'Vở thí nghiệm Khoa học'),
  s('english', '영어', 'Английский язык', 'Tiếng Anh'),
  s('ethics', '도덕', 'Этика', 'Đạo đức'),
  s('music', '음악', 'Музыка', 'Âm nhạc'),
  s('art', '미술', 'Изобразительное искусство', 'Mỹ thuật'),
  s('pe', '체육', 'Физкультура', 'Thể dục'),
  s('practical', '실과', 'Технология', 'Công nghệ'),
  // 책이 없는 시간
  s('activity', '창체', 'Внеурочная деятельность', 'Hoạt động trải nghiệm', true),
];

// 저장된 설정에 빠진 기본 과목을 넣을 때 쓰는 판 번호 (과목을 더 넣으면 1 올린다)
export const SUBJECTS_REV = 1;

// 1·2학년 통합교과: 놀이·체육·안전·일반 내용이 따로 돌아서 쪽수를 안 쓴다
const INTEGRATED = new Set(['school', 'people', 'country', 'explore', 'day', 'promise', 'imagine', 'story',
  'me', 'nature', 'village', 'world', 'season', 'figure', 'things', 'memory']);
// 책을 꺼내고 쪽수도 적는 과목인지
export const hasPage = (s: Subject | undefined): s is Subject => !!s && !s.noBook && !INTEGRATED.has(s.id);
// 쪽수 안 쓰는 과목이거나 저장값이 이상하면 쪽수 없음
export const pageOf = (s: Subject | undefined): number | null =>
  hasPage(s) && Number.isInteger(s.page) && s.page! > 0 ? s.page! : null;
// 입력칸 글자 → 쪽수 (1~999 정수가 아니면 null = 쪽수 지우기)
export function parsePage(v: string): number | null {
  const n = Number(v.trim());
  return v.trim() && Number.isInteger(n) && n >= 1 && n <= 999 ? n : null;
}
