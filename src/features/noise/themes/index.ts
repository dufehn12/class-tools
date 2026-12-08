import type { NoiseTheme } from './types';
import { nap } from './nap';
import { friends } from './friends';

// 테마 추가: themes/<id>.ts 를 만들고 여기에 넣는다
export const THEMES: NoiseTheme[] = [nap, friends];

export const themeById = (id: string): NoiseTheme => THEMES.find(t => t.id === id) ?? THEMES[0];
