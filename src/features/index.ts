import type { FeatureDef } from '../core/registry';

// 새 기능: src/features/<id>/index.ts (default export { mount }) 를 만들고 여기에 한 줄 추가
export const FEATURES: FeatureDef[] = [
  { id: 'noise', icon: 'noise', title: { ko: '조용히 화면', tr: { ru: 'Тише', vi: 'Giữ yên lặng' } }, load: () => import('./noise').then(m => m.default) },
  { id: 'notice', icon: 'pencil', title: { ko: '알림장', tr: { ru: 'Дневник', vi: 'Sổ liên lạc' } }, load: () => import('./notice').then(m => m.default) },
];
