// 선생님이 자주 쓰는 문장의 번역. 한마디·매주 안내·알림장·하루 습관 화면이 함께 쓴다.
// 기계 번역이 아니라 여기 적힌 문장과 같을 때만 번역을 붙인다. 선생님이 적은 번역(설정 > 우리 반 번역)이 먼저다.
// 러시아어는 말하는 사람·듣는 사람의 성별이 드러나지 않는 표현만 쓴다
import type { LangCode, Settings, Translatable } from '../core/types';
import { isObj } from '../core/tools';

const KEY = 'phrasebook';
const BOOK: readonly (readonly [ko: string, ru: string, vi: string])[] = [
  // 한마디
  ['오늘도 반갑게 인사해요', 'Давайте приветливо здороваться', 'Hôm nay mình cùng vui vẻ chào hỏi nhau nhé'],
  ['친구의 말을 끝까지 들어 줘요', 'Дослушивай друзей до конца', 'Hãy lắng nghe bạn nói đến hết nhé'],
  ['물을 자주 마셔요', 'Чаще пей воду', 'Hãy uống nước thường xuyên nhé'],
  ['바른 자세로 앉아요', 'Сиди прямо', 'Hãy ngồi đúng tư thế nhé'],
  ['복도에서는 천천히 걸어요', 'По коридору ходи спокойно', 'Hãy đi chậm ở hành lang nhé'],
  ['오늘도 즐겁게 지내요', 'Хорошего дня!', 'Chúc cả lớp một ngày vui vẻ'],
  ['고운 말을 써요', 'Говори добрые слова', 'Hãy nói lời hay nhé'],
  ['서로 도와요', 'Помогайте друг другу', 'Hãy giúp đỡ lẫn nhau nhé'],
  ['손을 깨끗이 씻어요', 'Хорошо мой руки', 'Hãy rửa tay thật sạch nhé'],
  // 매주 안내
  ['체육복', 'Спортивная форма', 'Đồ thể dục'],
  ['체육복 입는 날', 'День спортивной формы', 'Ngày mặc đồ thể dục'],
  ['체육복 입고 오기', 'Приходи в спортивной форме', 'Mặc đồ thể dục đến trường'],
  ['실내화', 'Сменная обувь', 'Giày đi trong lớp'],
  ['도서관 가는 날', 'Идём в библиотеку', 'Ngày đến thư viện'],
  ['우유 당번', 'Дежурство по молоку', 'Trực nhật phát sữa'],
  // 알림장
  ['가정통신문 부모님께 보여 드리기', 'Покажи родителям письмо из школы', 'Đưa thông báo của trường cho bố mẹ xem'],
  ['준비물 챙겨 오기', 'Принеси всё нужное для урока', 'Mang đồ dùng học tập cần thiết'],
  ['차 조심, 낯선 사람 조심하기', 'Осторожно с машинами и незнакомцами', 'Cẩn thận xe cộ và người lạ'],
  ['책 한 권 읽기', 'Прочитай одну книгу', 'Đọc một cuốn sách'],
  ['실내화 가져가서 빨아 오기', 'Возьми сменную обувь домой и постирай', 'Mang giày đi trong lớp về giặt'],
  ['손 깨끗이 씻기', 'Хорошо мой руки', 'Rửa tay sạch sẽ'],
  ['일기 쓰기', 'Напиши в личный дневник', 'Viết nhật ký'],
  ['받아쓰기 연습하기', 'Потренируйся писать диктант', 'Luyện viết chính tả'],
  ['수학 익힘 풀기', 'Реши задания в тетради по математике', 'Làm vở bài tập Toán'],
  ['일찍 자고 일찍 일어나기', 'Рано ложись и рано вставай', 'Đi ngủ sớm và dậy sớm'],
  ['우산 챙겨 오기', 'Принеси зонт', 'Mang theo ô'],
  ['물통 가져오기', 'Принеси бутылку с водой', 'Mang bình nước'],
  ['회신문 내기', 'Сдай подписанный листок для школы', 'Nộp phiếu phản hồi'],
  // 하루 습관
  ['친구와 선생님께 인사하기', 'Поздоровайся с друзьями и учителем', 'Chào bạn bè và thầy cô'],
  ['가방 정리하기', 'Разбери рюкзак', 'Sắp xếp cặp sách'],
  ['숙제와 알림장 내기', 'Сдай домашнее задание и дневник', 'Nộp bài tập và sổ liên lạc'],
  ['겉옷 걸기', 'Повесь куртку', 'Treo áo khoác'],
  ['조용히 책 읽기', 'Читай тихо', 'Đọc sách yên lặng'],
  ['손 씻기', 'Помой руки', 'Rửa tay'],
  ['한 줄로 서기', 'Встань в одну линию', 'Xếp thành một hàng'],
  ['먹을 만큼 받기', 'Возьми столько, сколько съешь', 'Lấy vừa đủ ăn'],
  ['꼭꼭 씹어 먹기', 'Хорошо пережёвывай еду', 'Nhai kỹ'],
  ['먹은 자리 정리하기', 'Убери за собой после еды', 'Dọn chỗ ngồi sau khi ăn'],
  ['이 닦기', 'Почисти зубы', 'Đánh răng'],
  ['책상 위 치우기', 'Убери всё с парты', 'Dọn sạch mặt bàn'],
  ['내 자리 쓰레기 줍기', 'Собери мусор возле своего места', 'Nhặt rác quanh chỗ ngồi'],
  ['책상 줄 맞추기', 'Поставь парты ровно', 'Xếp bàn thẳng hàng'],
  ['맡은 일 하기', 'Сделай своё дежурное дело', 'Làm việc được phân công'],
  ['알림장 쓰기', 'Запиши задание в дневник', 'Viết sổ liên lạc'],
  ['가방 챙기기', 'Собери рюкзак', 'Soạn cặp sách'],
  ['서랍 확인하기', 'Проверь ящик парты', 'Kiểm tra ngăn bàn'],
  ['의자 넣기', 'Задвинь стул', 'Đẩy ghế vào bàn'],
  ['인사하고 집에 가기', 'Попрощайся и иди домой', 'Chào tạm biệt rồi về nhà'],
];
const DAYS_TR: Record<string, Record<LangCode, string>> = {
  월: { ru: 'Понедельник', vi: 'Thứ Hai' }, 화: { ru: 'Вторник', vi: 'Thứ Ba' }, 수: { ru: 'Среда', vi: 'Thứ Tư' },
  목: { ru: 'Четверг', vi: 'Thứ Năm' }, 금: { ru: 'Пятница', vi: 'Thứ Sáu' }, 토: { ru: 'Суббота', vi: 'Thứ Bảy' }, 일: { ru: 'Воскресенье', vi: 'Chủ nhật' },
};

// 띄어쓰기와 문장 부호는 달라도 같은 문장으로 본다
export const phraseKey = (ko: string) => ko.normalize('NFC').replace(/[\s.,!?~·"'“”‘’]/g, '');
const BUILTIN = new Map(BOOK.map(([ko, ru, vi]) => [phraseKey(ko), { ru, vi } as Record<LangCode, string>]));

export function ownPhrases(s: Settings): Translatable[] {
  const raw = s.tools[KEY];
  if (!Array.isArray(raw)) return [];
  return raw.filter(x => isObj(x) && typeof x.ko === 'string' && x.ko.trim() && isObj(x.tr))
    .map(x => ({ ko: x.ko.trim(), tr: Object.fromEntries(Object.entries(x.tr).filter(([, v]) => typeof v === 'string' && v.trim())) as Record<LangCode, string> }));
}

// 번역을 적거나 고친다. 모두 비우면 지운다
export function setPhrase(s: Settings, ko: string, tr: Record<LangCode, string>): void {
  const key = phraseKey(ko);
  if (!key) return;
  const clean = Object.fromEntries(Object.entries(tr).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
  const list = ownPhrases(s);
  const i = list.findIndex(x => phraseKey(x.ko) === key);
  if (!Object.keys(clean).length) { if (i >= 0) list.splice(i, 1); }
  else if (i >= 0) list[i] = { ko: ko.trim(), tr: clean };
  else list.push({ ko: ko.trim(), tr: clean });
  s.tools[KEY] = list;
}

function exact(s: Settings, ko: string): Record<LangCode, string> {
  const key = phraseKey(ko);
  if (!key) return {};
  const find = (list: Translatable[]) => list.find(x => phraseKey(x.ko) === key)?.tr ?? {};
  return { ...BUILTIN.get(key), ...find(s.subjects), ...find(s.phrases), ...find(ownPhrases(s)) };
}

// 한국어 문장에 아는 번역을 붙인다. 모르면 tr이 비어 있다
export function translate(s: Settings, ko: string): Translatable {
  const whole = exact(s, ko);
  if (Object.keys(whole).length) return { ko, tr: whole };
  const langs = s.languages;
  const out: Record<LangCode, string> = {};
  const list = (text: string, lang: LangCode) => {
    const parts = text.split(',').map(x => exact(s, x)[lang]);
    return parts.every(Boolean) ? parts.join(', ') : '';
  };
  // 내일 준비 넣기가 만드는 줄: "12월 9일(수) 시간표: 국어, 수학"
  const plan = ko.match(/^(\d{1,2})월 (\d{1,2})일\((.)\) 시간표: (.+)$/);
  // "수학 익힘 30쪽", "국어 12~13쪽 풀기"
  const pages = ko.trim().match(/^(.+?) (\d{1,3}(?:\s*[~-]\s*\d{1,3})?)쪽( 풀기)?$/);
  const weekly = ko.match(/^(.)요일: (.+)$/);
  const word: Record<LangCode, string> = { ru: 'расписание', vi: 'thời khóa biểu' };
  for (const lang of langs) {
    if (plan && DAYS_TR[plan[3]]?.[lang] && word[lang]) { const t = list(plan[4], lang); if (t) out[lang] = `${DAYS_TR[plan[3]][lang]} (${plan[2]}.${plan[1]}), ${word[lang]}: ${t}`; }
    else if (weekly && DAYS_TR[weekly[1]]?.[lang]) { const t = list(weekly[2], lang); if (t) out[lang] = `${DAYS_TR[weekly[1]][lang]}: ${t}`; }
    else if (pages && exact(s, pages[1])[lang] && (lang === 'ru' || lang === 'vi')) {
      const book = exact(s, pages[1])[lang], no = pages[2].replace(/\s*[~-]\s*/, '–');
      out[lang] = lang === 'ru' ? `${pages[3] ? 'Реши: ' : ''}${book}, стр. ${no}` : `${pages[3] ? 'Làm ' : ''}${book}, trang ${no}`;
    }
    else { const t = ko.includes(',') ? list(ko, lang) : ''; if (t) out[lang] = t; }
  }
  return { ko, tr: out };
}
