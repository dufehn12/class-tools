import type { FeatureDef } from '../core/registry';
import type { Settings } from '../core/types';

export const MAX_FAVORITES = 5;

// 첫 화면에 꺼낸 도구: 고른 순서대로, 없어진 도구와 겹친 것은 빼고 최대 5개
export function favoritesOf(s: Settings, features: FeatureDef[]): FeatureDef[] {
  return [...new Set(s.favorites)].map(id => features.find(f => f.id === id)).filter(f => !!f).slice(0, MAX_FAVORITES);
}
