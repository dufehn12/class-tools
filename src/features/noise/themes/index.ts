import type { NoiseTheme } from './types';
import { reader } from './reader';
import { lake } from './lake';
import { fireflies } from './fireflies';
import { flower } from './flower';
import { dragon } from './dragon';

// 테마 추가: themes/<id>.ts 를 만들고 여기에 넣는다
export const THEMES: NoiseTheme[] = [reader, lake, fireflies, flower, dragon];

export const themeById = (id: string): NoiseTheme => THEMES.find(t => t.id === id) ?? THEMES[0];
