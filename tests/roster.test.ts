import { test, expect } from 'vitest';
import { parseRoster, numberRoster, rosterText, presentStudents, labelOf, shuffle } from '../src/core/roster';
import { readTool, writeTool } from '../src/core/tools';
import { loadSettings, exportSettings, importSettings } from '../src/core/storage';
import { openRosterDialog } from '../src/ui/tool';
import { makeCtx } from './helpers';

test('명단: 번호 형식·탭·이름만 모두 알아듣는다', () => {
  const r = parseRoster('1 가람\n2. 나래\n\n3번 다온\n4\t라온\n마루\n7');
  expect(r.map(s => [s.no, s.name])).toEqual([[1, '가람'], [2, '나래'], [3, '다온'], [4, '라온'], [5, '마루'], [7, '']]);
  expect(labelOf(r[5])).toBe('7번');
});

test('명단을 고쳐도 같은 학생의 id는 그대로', () => {
  const a = parseRoster('1 가람\n2 나래');
  const b = parseRoster('1 나래\n2 가람\n3 다온', a);
  expect(b[0].id).toBe(a[1].id);
  expect(b[1].id).toBe(a[0].id);
  expect(parseRoster(rosterText(a), a).map(s => s.id)).toEqual(a.map(s => s.id));
});

test('결석은 그날만 빠진다', () => {
  const ctx = makeCtx();
  ctx.store.update(s => { s.roster = numberRoster(3); s.roster[1].away = '2026-12-22'; });
  expect(presentStudents(ctx.store.get(), '2026-12-22').map(s => s.no)).toEqual([1, 3]);
  expect(presentStudents(ctx.store.get(), '2026-12-23')).toHaveLength(3);
});

test('섞어도 빠지거나 겹치지 않는다', () => {
  expect(shuffle([1, 2, 3, 4, 5], () => 0.3).sort()).toEqual([1, 2, 3, 4, 5]);
});

test('도구 저장값은 저장·내보내기·가져오기에 남고, 이상한 명단 항목은 버린다', () => {
  const ctx = makeCtx();
  writeTool(ctx, 'x', { a: 1 });
  ctx.store.update(s => { s.roster = numberRoster(2); (s.roster as unknown[]).push('이상함'); });
  expect(loadSettings().tools.x).toEqual({ a: 1 });
  expect(loadSettings().roster).toHaveLength(2);
  expect(importSettings(exportSettings(ctx.store.get())).tools.x).toEqual({ a: 1 });
  expect(readTool(ctx, 'none', raw => raw ?? 'default')).toBe('default');
});

test('명단 창에서 저장하면 설정에 들어간다', () => {
  const ctx = makeCtx();
  openRosterDialog(ctx);
  document.querySelector<HTMLTextAreaElement>('[data-field="roster"]')!.value = '1 가람\n2 나래';
  document.querySelector<HTMLButtonElement>('[data-action="roster-save"]')!.click();
  expect(ctx.store.get().roster.map(s => s.name)).toEqual(['가람', '나래']);
  expect(document.querySelector('.dialog-backdrop')).toBeNull();
});
