// 오늘의 질문. frame은 한국어가 서툰 아이도 대답을 시작할 수 있는 문장 틀이다.
// 러시아어는 성별이 드러나지 않는 표현만 쓴다
import type { Translatable } from '../../core/types';
import { isObj } from '../../core/tools';

export type Kind = 'me' | 'friend' | 'imagine' | 'choose';
export type Tab = Kind | 'mine';
export interface Question extends Translatable { id: string; kind: Tab; frame: string }
export const KINDS: readonly (readonly [Kind, string])[] = [['me', '나'], ['friend', '우리'], ['imagine', '상상'], ['choose', '고르기']];

const q = (kind: Kind) => (id: string, ko: string, ru: string, vi: string, frame: string): Question => ({ id, kind, ko, tr: { ru, vi }, frame });
const me = q('me'), friend = q('friend'), imagine = q('imagine'), choose = q('choose');

export const QUESTIONS: Question[] = [
  me('mood', '오늘 기분은 어때요?', 'Какое у тебя сегодня настроение?', 'Hôm nay em cảm thấy thế nào?', '오늘 저는 기분이 ___ .'),
  me('food', '가장 좋아하는 음식은 무엇인가요?', 'Какая твоя любимая еда?', 'Em thích món ăn nào nhất?', '저는 ___ 을/를 가장 좋아해요.'),
  me('good', '내가 잘하는 것은 무엇인가요?', 'Что у тебя хорошо получается?', 'Em giỏi việc gì?', '저는 ___ 을/를 잘해요.'),
  me('weekend', '주말에 무엇을 하고 싶어요?', 'Что ты хочешь делать на выходных?', 'Cuối tuần em muốn làm gì?', '저는 주말에 ___ 하고 싶어요.'),
  me('color', '좋아하는 색은 무엇인가요?', 'Какой твой любимый цвет?', 'Em thích màu gì?', '저는 ___ 색을 좋아해요.'),
  me('learn', '새로 배우고 싶은 것은 무엇인가요?', 'Чему ты хочешь научиться?', 'Em muốn học điều gì mới?', '저는 ___ 을/를 배우고 싶어요.'),
  me('animal', '좋아하는 동물은 무엇인가요?', 'Какое животное тебе нравится?', 'Em thích con vật nào?', '저는 ___ 을/를 좋아해요.'),

  friend('thanks', '오늘 누구에게 고맙다고 말하고 싶어요?', 'Кому ты хочешь сегодня сказать спасибо?', 'Hôm nay em muốn cảm ơn ai?', '저는 ___ 에게 고마워요.'),
  friend('play', '친구와 무엇을 하고 놀고 싶어요?', 'Во что ты хочешь поиграть с друзьями?', 'Em muốn chơi gì với bạn?', '저는 친구와 ___ 하고 싶어요.'),
  friend('hello', '우리 집에서는 인사를 어떻게 해요?', 'Как у тебя дома здороваются?', 'Ở nhà em chào nhau như thế nào?', '우리 집에서는 ___ 라고 인사해요.'),
  friend('help', '친구를 어떻게 도와줄 수 있을까요?', 'Как можно помочь другу?', 'Em có thể giúp bạn như thế nào?', '저는 친구가 ___ 때 도와줄래요.'),
  friend('class', '우리 반의 좋은 점은 무엇인가요?', 'Что хорошего в нашем классе?', 'Lớp mình có điểm gì hay?', '우리 반은 ___ 해서 좋아요.'),
  friend('kind', '들으면 기분 좋은 말은 무엇인가요?', 'Какие слова тебе приятно слышать?', 'Lời nói nào làm em vui?', '저는 ___ 라는 말을 들으면 좋아요.'),
  friend('game', '친구에게 알려 주고 싶은 놀이가 있나요?', 'Какой игре ты хочешь научить друзей?', 'Em muốn chỉ cho bạn trò chơi nào?', '저는 ___ 놀이를 알려 주고 싶어요.'),

  imagine('fly', '하늘을 날 수 있다면 어디에 갈까요?', 'Куда полететь, если есть крылья?', 'Nếu biết bay, em sẽ đi đâu?', '저는 ___ 에 갈 거예요.'),
  imagine('magic', '마법을 쓸 수 있다면 무엇을 할까요?', 'Что сделать, если вдруг появится волшебная палочка?', 'Nếu có phép thuật, em sẽ làm gì?', '저는 마법으로 ___ 할 거예요.'),
  imagine('talk', '동물과 말할 수 있다면 무엇을 물어볼까요?', 'О чём спросить животных, если они заговорят?', 'Nếu nói chuyện được với động vật, em sẽ hỏi gì?', '저는 ___ 에게 ___ 라고 물어볼래요.'),
  imagine('robot', '로봇이 있다면 무엇을 부탁할까요?', 'О чём попросить робота?', 'Nếu có rô-bốt, em sẽ nhờ nó làm gì?', '저는 로봇에게 ___ 해 달라고 할래요.'),
  imagine('island', '무인도에 하나만 가져간다면 무엇을 가져갈까요?', 'Какую одну вещь взять на необитаемый остров?', 'Nếu chỉ mang một thứ ra đảo hoang, em sẽ mang gì?', '저는 ___ 을/를 가져갈래요.'),
  imagine('school', '하루 동안 선생님이 된다면 무엇을 할까요?', 'Что делать, если на один день стать учителем?', 'Nếu làm giáo viên một ngày, em sẽ làm gì?', '저는 선생님이 되면 ___ 할 거예요.'),
  imagine('time', '옛날과 미래 중 어디로 가 보고 싶어요?', 'Куда хочется попасть: в прошлое или в будущее?', 'Em muốn đến quá khứ hay tương lai?', '저는 ___ (으)로 가 보고 싶어요.'),

  choose('season', '여름이 좋아요, 겨울이 좋아요?', 'Лето или зима?', 'Em thích mùa hè hay mùa đông?', '저는 ___ 이/가 더 좋아요. 왜냐하면 ___ .'),
  choose('sea', '바다에 갈까요, 산에 갈까요?', 'На море или в горы?', 'Đi biển hay đi núi?', '저는 ___ 에 갈래요. 왜냐하면 ___ .'),
  choose('pet', '강아지가 좋아요, 고양이가 좋아요?', 'Собака или кошка?', 'Em thích chó hay mèo?', '저는 ___ 이/가 더 좋아요. 왜냐하면 ___ .'),
  choose('in-out', '교실 놀이가 좋아요, 운동장 놀이가 좋아요?', 'Играть в классе или на улице?', 'Em thích chơi trong lớp hay ngoài sân?', '저는 ___ 놀이가 더 좋아요. 왜냐하면 ___ .'),
  choose('morning', '아침이 좋아요, 밤이 좋아요?', 'Утро или вечер?', 'Em thích buổi sáng hay buổi tối?', '저는 ___ 이/가 더 좋아요. 왜냐하면 ___ .'),
  choose('noodle', '밥이 좋아요, 국수가 좋아요?', 'Рис или лапша?', 'Em thích cơm hay mì?', '저는 ___ 이/가 더 좋아요. 왜냐하면 ___ .'),
  choose('book', '책 읽기가 좋아요, 그림 그리기가 좋아요?', 'Читать или рисовать?', 'Em thích đọc sách hay vẽ tranh?', '저는 ___ 이/가 더 좋아요. 왜냐하면 ___ .'),
];

export const MAX_MINE = 60;
export const cleanMine = (list: unknown[]) => [...new Set(list.filter((x): x is string => typeof x === 'string').map(x => x.trim().slice(0, 80)).filter(Boolean))].slice(0, MAX_MINE);
export interface Saved { tab: Tab | 'all'; mine: string[]; frame: boolean } // frame: 대답 틀 보이기
export function parseQuestion(raw: unknown): Saved {
  const o = isObj(raw) ? raw : {};
  const tabs = ['all', ...KINDS.map(k => k[0]), 'mine'];
  return { tab: tabs.includes(o.tab as string) ? o.tab as Saved['tab'] : 'all', mine: Array.isArray(o.mine) ? cleanMine(o.mine) : [], frame: o.frame !== false };
}
