// 날씨를 보고 아이들에게 할 말을 고르는 순수 함수
import type { Translatable } from '../core/types';
import { dustGrade, weatherKind, type Weather } from './data';

export interface Tip extends Translatable { icon: string; notable: boolean } // notable: 첫 화면에도 한 줄로 보일 만한 것
const tip = (icon: string, ko: string, ru: string, vi: string, notable = true): Tip => ({ icon, ko, tr: { ru, vi }, notable });

const wet = (code: number) => ['rain', 'storm'].includes(weatherKind(code));
const snowy = (code: number) => weatherKind(code) === 'snow';

// 오늘 남은 시간(저녁 6시까지)의 시간별 날씨. 지난 날 것을 받아 두었으면 쓰지 않는다
export const hoursLeft = (w: Weather, now: Date, today: string) =>
  w.day === today ? (w.hours ?? []).filter(x => x.h >= now.getHours() && x.h <= 18) : [];

export function weatherTips(w: Weather, now: Date, today: string): Tip[] {
  const left = hoursLeft(w, now, today);
  const out: Tip[] = [];
  const later = (h: number) => h > now.getHours() + 1;
  const snow = snowy(w.code) ? { h: now.getHours() } : left.find(x => snowy(x.code) && x.pop >= 50);
  const rain = wet(w.code) ? { h: now.getHours() } : left.find(x => wet(x.code) && x.pop >= 50);
  const g = dustGrade(w.pm10, w.pm25);
  if (rain) out.push(later(rain.h)
    ? tip('umbrella', `${rain.h > 12 ? `오후 ${rain.h - 12}` : rain.h}시쯤 비가 와요. 우산을 챙겨요`, `Около ${rain.h}:00 будет дождь. Возьми зонт`, `Khoảng ${rain.h} giờ trời mưa. Nhớ mang ô nhé`)
    : tip('umbrella', '비가 와요. 우산을 챙겨요', 'Идёт дождь. Возьми зонт', 'Trời mưa. Nhớ mang ô nhé'));
  if (snow) out.push(later(snow.h)
    ? tip('snow', '오늘 눈이 와요. 미끄러우니 천천히 걸어요', 'Сегодня будет снег. Скользко, иди осторожно', 'Hôm nay có tuyết. Đường trơn, hãy đi chậm nhé')
    : tip('snow', '눈이 와요. 미끄러우니 천천히 걸어요', 'Идёт снег. Скользко, иди осторожно', 'Trời có tuyết. Đường trơn, hãy đi chậm nhé'));
  if (g !== null && g >= 2) out.push(tip('home', '공기가 나빠요. 교실에서 놀고 마스크를 써요', 'Воздух грязный. Играй в классе, надень маску', 'Không khí không tốt. Hãy chơi trong lớp và đeo khẩu trang'));
  if (w.max >= 31 || w.temp >= 30) out.push(tip('cup', '더워요. 물을 자주 마셔요', 'Жарко. Чаще пей воду', 'Trời nóng. Hãy uống nước thường xuyên'));
  if (w.temp <= 0) out.push(tip('home', '추워요. 겉옷을 꼭 입어요', 'Холодно. Надень куртку', 'Trời lạnh. Nhớ mặc áo khoác'));
  else if (w.max - w.min >= 12) out.push(tip('home', '아침저녁으로 추워요. 겉옷을 챙겨요', 'Утром и вечером холодно. Возьми куртку', 'Sáng và tối trời lạnh. Nhớ mang áo khoác', false));
  if (!rain && !snow && g !== null && g <= 1 && w.temp >= 5 && w.temp < 30) out.push(tip('star', '밖에서 놀기 좋아요', 'Хорошая погода для игр на улице', 'Thời tiết đẹp để chơi ngoài trời', false));
  return out;
}

// 쉬는 시간에 어디서 놀지: 지금 날씨만 본다
export function playPlace(w: Weather | null): { place: 'in' | 'out'; why: string } | null {
  if (!w) return null;
  const g = dustGrade(w.pm10, w.pm25);
  if (snowy(w.code)) return { place: 'in', why: '지금 눈이 와요' };
  if (wet(w.code)) return { place: 'in', why: '지금 비가 와요' };
  if (g !== null && g >= 2) return { place: 'in', why: '미세먼지가 나빠요' };
  if (w.temp <= -5) return { place: 'in', why: '밖이 많이 추워요' };
  if (w.temp >= 33) return { place: 'in', why: '밖이 많이 더워요' };
  return { place: 'out', why: '밖에서 놀기 괜찮은 날씨예요' };
}
