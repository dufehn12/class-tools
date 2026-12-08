import type { NoiseTheme } from './types';
import { house } from './house';
import { bear } from './bear';

// 테마 추가: themes/<id>.ts 를 만들고 여기에 넣는다
export const THEMES: NoiseTheme[] = [house, bear];

export const themeById = (id: string): NoiseTheme => THEMES.find(t => t.id === id) ?? THEMES[0];
