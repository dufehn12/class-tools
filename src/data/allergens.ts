// 학교 급식표의 알레르기 번호 (식품위생 표시 기준의 19가지)
import { isObj } from '../core/tools';
import type { Settings } from '../core/types';

export const ALLERGENS = ['난류(달걀)', '우유', '메밀', '땅콩', '대두(콩)', '밀', '고등어', '게', '새우', '돼지고기', '복숭아', '토마토', '아황산류', '호두', '닭고기', '쇠고기', '오징어', '조개류', '잣'];
export const allergenName = (n: number) => (ALLERGENS[n - 1] ?? '').replace(/\(.*/, '');

// 우리 반에서 살펴볼 번호. 누구의 것인지는 적지 않는다
export function watchedAllergens(s: Settings): number[] {
  const raw = s.tools.allergy;
  const list = isObj(raw) && Array.isArray(raw.watch) ? raw.watch : [];
  return [...new Set(list.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 19))].sort((a, b) => a - b);
}
