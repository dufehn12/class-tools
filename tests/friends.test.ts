import { test, expect } from 'vitest';

import { FRIENDS, mascotFor, mascotSvg } from '../src/ui/mascots';

test('동물 친구 순환과 네 가지 동작의 그림 경로', () => {
  const days = FRIENDS.map((_, i) => mascotFor('friends', new Date(2026, 8, i + 1)));
  expect(new Set(days)).toEqual(new Set(FRIENDS.map(x => x.id)));
  for (const { id } of FRIENDS) {
    const files = Object.keys(import.meta.glob('../public/mascots/*.webp'));
    for (const pose of ['play','sit','quiet','read'] as const) {
      const path = 'mascots/' + id + '-' + pose + '.webp';
      expect(files).toContain('../public/' + path);
      expect(mascotSvg(id, { pose })).toContain(path);
    }
  }
});

test('도구마다 친구가 바뀌어도 직접 고른 친구는 그대로다', async () => {
  const { lessonFriend } = await import('../src/ui/mascots');
  const day = new Date(2026, 8, 7);
  const tools = ['clock','dictation','chosung','bingo','numbers'];
  expect(new Set(tools.map(id => lessonFriend('friends', day, id))).size).toBe(5);
  for (const id of tools) expect(lessonFriend('bear', day, id)).toBe('bear');
});

test('새 친구 여덟의 고정 선택과 순환, 상황별 그림 32장', async () => {
  const { MASCOTS, PORTRAITS } = await import('../src/ui/mascots');
  const files = Object.keys(import.meta.glob('../public/mascots/*.webp'));
  expect(PORTRAITS.map(f => f.name)).toEqual(['치이카와','하치와레','리라쿠마','모몬가','춘식이','가나디','망곰이','곽철이']);
  expect(new Set(MASCOTS.map(f => f.id)).size).toBe(MASCOTS.length);
  const days = PORTRAITS.map((_,i) => mascotFor('portraits',new Date(2026,8,7+i)));
  expect(new Set(days)).toEqual(new Set(PORTRAITS.map(f => f.id)));
  for (const { id } of PORTRAITS) {
    expect(mascotFor(id, new Date())).toBe(id);
    for (const pose of ['read','play','sit','quiet'] as const) {
      const asset = 'mascots/' + id + '-' + pose + '.webp';
      expect(files).toContain('../public/' + asset);
      expect(mascotSvg(id, { pose })).toContain(asset);
      expect(mascotSvg(id, { pose })).toContain('data-portrait');
    }
    expect(mascotSvg(id)).toBe(mascotSvg(id, { pose: 'read' }));
  }
});
