import type { FeatureDef } from '../core/registry';

// 새 기능: src/features/<id>/index.ts (default export { mount }) 를 만들고 여기에 한 줄 추가
export const FEATURES: FeatureDef[] = [
  { id: 'noise', icon: 'noise', title: { ko: '조용히 화면', tr: { ru: 'Тише', vi: 'Giữ yên lặng' } }, desc: '교실 소리를 그림으로 보여 줘요', group: 'lesson', load: () => import('./noise').then(m => m.default) },
  { id: 'timer', icon: 'timer', title: { ko: '타이머', tr: { ru: 'Таймер', vi: 'Hẹn giờ' } }, desc: '남은 시간·스톱워치·활동 순서', group: 'lesson', load: () => import('./timer').then(m => m.default) },
  { id: 'signal', icon: 'light', title: { ko: '활동 안내', tr: { ru: 'Задание', vi: 'Hoạt động' } }, desc: '혼자·짝·모둠, 목소리, 할 일', group: 'lesson', load: () => import('./signal').then(m => m.default) },
  { id: 'board', icon: 'board', title: { ko: '칠판', tr: { ru: 'Доска', vi: 'Bảng' } }, desc: '바로 쓰고 그리는 판', group: 'lesson', load: () => import('./board').then(m => m.default) },
  { id: 'vote', icon: 'hand', title: { ko: '투표·주사위', tr: { ru: 'Голосование', vi: 'Bỏ phiếu' } }, desc: '손들기 집계와 주사위', group: 'lesson', load: () => import('./vote').then(m => m.default) },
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
];
