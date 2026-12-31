import { test, expect } from 'vitest';

import { FRIENDS, mascotFor, mascotSvg } from '../src/ui/mascots';

test('동물 친구 순환과 네 가지 동작의 그림 경로', () => {
  const days = FRIENDS.map((_, i) => mascotFor('friends', new Date(2026, 8, i + 1)));
  expect(new Set(days)).toEqual(new Set(FRIENDS.map(x => x.id)));
  for (const { id } of FRIENDS) {
    expect(Object.keys(import.meta.glob('../public/mascots/*.png'))).toContain('../public/mascots/' + id + '.png');
    const poses = (['play','sit','quiet','read'] as const).map(pose => mascotSvg(id, { pose }));
    expect(new Set(poses).size).toBe(4);
    expect(poses.every(svg => svg.includes('mascots/' + id + '.png'))).toBe(true);
  }
});
