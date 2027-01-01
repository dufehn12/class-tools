// 교실 말 카드 낱말. 러시아어는 말하는 사람·듣는 사람의 성별이 드러나지 않는 표현만,
// 베트남어는 선생님께 em … ạ, 친구에게 mình/bạn (선생님 성별이 드러나는 cô/thầy는 쓰지 않는다)
import type { Translatable } from '../../core/types';
import { isObj } from '../../core/tools';

export type WordGroup = 'help' | 'class' | 'feel' | 'friend' | 'place' | 'thing';
export interface Word extends Translatable { id: string; group: WordGroup | 'mine'; icon: string }
export const GROUPS: readonly (readonly [WordGroup, string])[] = [['help', '도움'], ['class', '교실 지시'], ['feel', '마음'], ['friend', '친구에게'], ['place', '장소'], ['thing', '물건']];
export const PER_SCREEN = 8;

const w = (group: WordGroup) => (id: string, icon: string, ko: string, ru: string, vi: string): Word => ({ id, group, icon, ko, tr: { ru, vi: vi.replace(' ạ', '\u00a0ạ') } }); // ạ만 다음 줄로 떨어지지 않게
const help = w('help'), cls = w('class'), feel = w('feel'), friend = w('friend'), place = w('place'), thing = w('thing');

export const WORDS: Word[] = [
  help('dontknow', 'question', '모르겠어요', 'Я не понимаю', 'Em không hiểu ạ'),
  help('again', 'repeatSpeech', '다시 말해 주세요', 'Повторите, пожалуйста', 'Xin nói lại giúp em ạ'),
  help('slow', 'turtle', '천천히 말해 주세요', 'Помедленнее, пожалуйста', 'Nói chậm giúp em với ạ'),
  help('help', 'hand', '도와주세요', 'Помогите мне, пожалуйста', 'Giúp em với ạ'),
  help('toilet', 'toilet', '화장실 가고 싶어요', 'Можно в туалет?', 'Em muốn đi vệ sinh ạ'),
  help('water', 'water', '물 마시고 싶어요', 'Можно попить воды?', 'Em muốn uống nước ạ'),
  help('sick', 'sick', '몸이 아파요', 'Я плохо себя чувствую', 'Em thấy không khỏe ạ'),
  help('done', 'check', '다 했어요', 'У меня всё готово', 'Em làm xong rồi ạ'),

  cls('book', 'book', '책을 펴요', 'Открой учебник', 'Mở sách ra'),
  cls('write', 'pencil', '공책에 써요', 'Пиши в тетради', 'Viết vào vở'),
  cls('listen', 'speaker', '잘 들어요', 'Слушай внимательно', 'Lắng nghe nhé'),
  cls('look', 'board', '칠판을 봐요', 'Смотри на доску', 'Nhìn lên bảng'),
  cls('handup', 'hand', '손을 들어요', 'Подними руку', 'Giơ tay lên'),
  cls('line', 'line', '줄을 서요', 'Встань в ряд', 'Xếp hàng'),
  cls('sit', 'seat', '자리에 앉아요', 'Сядь на место', 'Ngồi vào chỗ'),
  cls('quiet', 'mute', '조용히 해요', 'Тише, пожалуйста', 'Giữ yên lặng nhé'),

  feel('like', 'star', '좋아요', 'Мне нравится', 'Em thích ạ'),
  feel('happy', 'happy', '기뻐요', 'Мне радостно', 'Em vui lắm'),
  feel('sad', 'sad', '슬퍼요', 'Мне грустно', 'Em buồn'),
  feel('angry', 'angry', '화나요', 'Я злюсь', 'Em tức giận'),
  feel('scared', 'scared', '무서워요', 'Мне страшно', 'Em sợ'),
  feel('worried', 'worried', '걱정돼요', 'Я волнуюсь', 'Em lo lắng'),
  feel('sleepy', 'sleepy', '졸려요', 'Мне хочется спать', 'Em buồn ngủ'),
  feel('ok', 'okay', '괜찮아요', 'Всё в порядке', 'Em không sao ạ'),

  friend('hi', 'chat', '안녕!', 'Привет!', 'Chào bạn!'),
  friend('play', 'group', '같이 놀자', 'Давай играть вместе', 'Cùng chơi nhé'),
  friend('thanks', 'happy', '고마워', 'Спасибо', 'Cảm ơn bạn'),
  friend('sorry', 'sad', '미안해', 'Извини', 'Xin lỗi bạn'),
  friend('borrow', 'pencil', '빌려줄래?', 'Одолжи, пожалуйста', 'Cho mình mượn nhé'),
  friend('first', 'play', '먼저 해', 'Сначала ты', 'Bạn làm trước đi'),
  friend('stop', 'hand', '하지 말아 줘', 'Перестань, пожалуйста', 'Đừng làm thế nhé'),
  friend('great', 'star', '잘했어!', 'Молодец!', 'Giỏi lắm!'),

  place('classroom', 'board', '교실', 'Класс', 'Lớp học'),
  place('nurse', 'nurse', '보건실', 'Медпункт', 'Phòng y tế'),
  place('cafeteria', 'bowl', '급식실', 'Столовая', 'Nhà ăn'),
  place('library', 'book', '도서관', 'Библиотека', 'Thư viện'),
  place('playground', 'ball', '운동장', 'Школьная площадка', 'Sân trường'),
  place('gym', 'gym', '강당', 'Спортзал', 'Nhà thể chất'),
  place('office', 'school', '교무실', 'Учительская', 'Phòng giáo viên'),
  place('hallway', 'door', '복도', 'Коридор', 'Hành lang'),

  thing('pencil', 'pencil', '연필', 'Карандаш', 'Bút chì'),
  thing('eraser', 'eraser', '지우개', 'Ластик', 'Cục tẩy'),
  thing('notebook', 'notebook', '공책', 'Тетрадь', 'Quyển vở'),
  thing('scissors', 'scissors', '가위', 'Ножницы', 'Cái kéo'),
  thing('glue', 'glue', '풀', 'Клей', 'Hồ dán'),
  thing('bag', 'bag', '가방', 'Рюкзак', 'Cặp sách'),
  thing('shoes', 'shoes', '실내화', 'Сменная обувь', 'Giày đi trong lớp'),
  thing('umbrella', 'umbrella', '우산', 'Зонт', 'Cái ô'),
];

// 띄어쓰기·대소문자·베트남어 성조·ё를 몰라도 찾게 한다
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/đ/g, 'd').replace(/[\s!?.,]/g, '');
export function searchWords(q: string, more: readonly Word[] = []): Word[] {
  const key = plain(q);
  return key ? [...WORDS, ...more].filter(x => [x.ko, ...Object.values(x.tr)].some(t => plain(t).includes(key))) : [];
}

// 선생님이 만든 카드. 저장값은 믿을 수 없으니 모양을 검사한다
export interface MyWord { id: string; icon: string; ko: string; tr: Record<string, string> }
export const MAX_MINE = 40;
export function parseMine(raw: unknown): MyWord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).filter(x => typeof x.id === 'string' && typeof x.ko === 'string' && x.ko.trim())
    .map(x => ({ id: x.id as string, icon: typeof x.icon === 'string' ? x.icon : 'star', ko: (x.ko as string).trim(),
      tr: Object.fromEntries(Object.entries(isObj(x.tr) ? x.tr : {}).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1].trim())) })).slice(0, MAX_MINE);
}
