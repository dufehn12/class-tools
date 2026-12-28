import type { FeatureDef } from '../core/registry';

// 새 기능: src/features/<id>/index.ts (default export { mount }) 를 만들고 여기에 한 줄 추가
export const FEATURES: FeatureDef[] = [
  { id: 'noise', icon: 'noise', title: { ko: '조용히 화면', tr: { ru: 'Тише', vi: 'Giữ yên lặng' } }, desc: '교실 소리를 그림으로 보여 줘요', group: 'lesson', load: () => import('./noise').then(m => m.default) },
  { id: 'timer', icon: 'timer', title: { ko: '타이머', tr: { ru: 'Таймер', vi: 'Hẹn giờ' } }, desc: '남은 시간·스톱워치·활동 순서', group: 'lesson', load: () => import('./timer').then(m => m.default) },
  { id: 'signal', icon: 'light', title: { ko: '활동 안내', tr: { ru: 'Задание', vi: 'Hoạt động' } }, desc: '혼자·짝·모둠, 목소리, 할 일', group: 'lesson', load: () => import('./signal').then(m => m.default) },
  { id: 'clock', icon: 'clock', title: { ko: '시계 공부', tr: { ru: 'Часы', vi: 'Học xem giờ' } }, desc: '바늘을 돌려 시각을 익혀요', group: 'play', load: () => import('./clock').then(m => m.default) },
  { id: 'dictation', icon: 'dictate', title: { ko: '받아쓰기', tr: { ru: 'Диктант', vi: 'Chính tả' } }, desc: '읽어 주고 답을 맞춰요', group: 'play', load: () => import('./dictation').then(m => m.default) },
  { id: 'chosung', icon: 'hangul', title: { ko: '초성 퀴즈', tr: { ru: 'Угадай слово', vi: 'Đố chữ cái đầu' } }, desc: '첫소리로 낱말 맞히기', group: 'play', load: () => import('./chosung').then(m => m.default) },
  { id: 'bingo', icon: 'bingo', title: { ko: '빙고', tr: { ru: 'Бинго', vi: 'Bingo' } }, desc: '뽑고 표시하고 판도 인쇄', group: 'play', load: () => import('./bingo').then(m => m.default) },
  { id: 'numbers', icon: 'numbers', title: { ko: '수 배열판', tr: { ru: 'Числа', vi: 'Bảng số' } }, desc: '1~100과 곱셈구구', group: 'play', load: () => import('./numbers').then(m => m.default) },
  { id: 'pick', icon: 'star', title: { ko: '발표자 뽑기', tr: { ru: 'Кто отвечает?', vi: 'Chọn bạn' } }, desc: '한 번씩 고르게 뽑아요', group: 'pick', load: () => import('./pick').then(m => m.default) },
  { id: 'groups', icon: 'group', title: { ko: '모둠 짜기', tr: { ru: 'Группы', vi: 'Chia nhóm' } }, desc: '누르면 바로 모둠이 돼요', group: 'pick', load: () => import('./groups').then(m => m.default) },
  { id: 'seats', icon: 'seat', title: { ko: '자리 바꾸기', tr: { ru: 'Места', vi: 'Đổi chỗ' } }, desc: '짝이 겹치지 않게 섞어요', group: 'pick', load: () => import('./seats').then(m => m.default) },
  { id: 'ladder', icon: 'ladder', title: { ko: '사다리 타기', tr: { ru: 'Лесенка', vi: 'Trò bậc thang' } }, desc: '순서·당첨을 사다리로 정해요', group: 'pick', load: () => import('./ladder').then(m => m.default) },
  { id: 'notice', icon: 'pencil', title: { ko: '알림장', tr: { ru: 'Дневник', vi: 'Sổ liên lạc' } }, desc: '크게 띄우고 복사해요', group: 'class', load: () => import('./notice').then(m => m.default) },
  { id: 'routine', icon: 'list', title: { ko: '하루 습관', tr: { ru: 'Мои дела', vi: 'Việc hằng ngày' } }, desc: '아침·점심·청소·하교 때 할 일', group: 'class', load: () => import('./routine').then(m => m.default) },
  { id: 'question', icon: 'chat', title: { ko: '오늘의 질문', tr: { ru: 'Вопрос дня', vi: 'Câu hỏi hôm nay' } }, desc: '이야기 나누기 질문과 대답 틀', group: 'class', load: () => import('./question').then(m => m.default) },
  { id: 'score', icon: 'plus', title: { ko: '점수·칭찬 온도계', tr: { ru: 'Баллы', vi: 'Điểm nhóm' } }, desc: '모둠 점수와 우리 반 목표', group: 'class', load: () => import('./score').then(m => m.default) },
  { id: 'jobs', icon: 'broom', title: { ko: '1인 1역', tr: { ru: 'Дежурство', vi: 'Trực nhật' } }, desc: '맡은 일을 차례로 돌려요', group: 'class', load: () => import('./jobs').then(m => m.default) },
  { id: 'words', icon: 'globe', title: { ko: '교실 말 카드', tr: { ru: 'Слова', vi: 'Thẻ từ' } }, desc: '러시아어·베트남어와 함께', group: 'class', load: () => import('./words').then(m => m.default) },
  { id: 'check', icon: 'check', title: { ko: '제출 확인', tr: { ru: 'Кто сдал', vi: 'Nộp bài' } }, desc: '낸 친구를 눌러 표시해요', group: 'class', load: () => import('./check').then(m => m.default) },
  { id: 'qr', icon: 'qr', title: { ko: 'QR 크게 보기', tr: { ru: 'QR-код', vi: 'Mã QR' } }, desc: '주소를 태블릿으로 찍어요', group: 'class', load: () => import('./qr').then(m => m.default) },
];
