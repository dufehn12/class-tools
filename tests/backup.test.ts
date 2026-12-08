import { test, expect, beforeEach } from 'vitest';
import { backupJson, writeBackup, BackupError } from '../src/core/backup';
import { defaultSettings } from '../src/core/storage';
import { loadNotices, saveDay } from '../src/features/notice/store';

const fakeFile = (content: string) => {
  let data = content;
  return {
    get data() { return data; },
    getFile: async () => ({ text: async () => data }),
    createWritable: async () => ({ write: async (d: string) => { data = d; }, close: async () => {} }),
  };
};

beforeEach(() => localStorage.clear());

test('backup never shrinks notices', async () => {
  const f = fakeFile(backupJson(defaultSettings(), { '2026-12-07': { lines: ['어제'], updatedAt: 'x', copies: [] } }));
  await writeBackup(f, defaultSettings()); // 로컬 알림장은 비어 있음 (새 PC)
  expect(JSON.parse(f.data).notices['2026-12-07'].lines).toEqual(['어제']);
  expect(loadNotices()['2026-12-07'].lines).toEqual(['어제']); // 로컬로도 들어옴
});

test('local notices are added to the file', async () => {
  saveDay('2026-12-08', ['오늘'], new Date(2026, 11, 8, 9));
  const f = fakeFile(backupJson(defaultSettings(), { '2026-12-07': { lines: ['어제'], updatedAt: 'x', copies: [] } }));
  const s = defaultSettings(); s.classroom.name = '2학년 3반';
  await writeBackup(f, s);
  const out = JSON.parse(f.data);
  expect(Object.keys(out.notices).sort()).toEqual(['2026-12-07', '2026-12-08']);
  expect(out.app).toBe('class-tools');
  expect(out.classroom.name).toBe('2학년 3반'); // 설정은 지금 PC 것
});

test('corrupt backup file is not overwritten', async () => {
  const f = fakeFile('{not json');
  await expect(writeBackup(f, defaultSettings())).rejects.toBeInstanceOf(BackupError);
  expect(f.data).toBe('{not json');
  const other = fakeFile('{"app":"something-else"}');
  await expect(writeBackup(other, defaultSettings())).rejects.toBeInstanceOf(BackupError);
  expect(other.data).toBe('{"app":"something-else"}');
});

test('empty new file gets a full backup', async () => {
  saveDay('2026-12-08', ['오늘'], new Date(2026, 11, 8, 9));
  const f = fakeFile('');
  await writeBackup(f, defaultSettings());
  const out = JSON.parse(f.data);
  expect(out.app).toBe('class-tools');
  expect(out.version).toBe(1);
  expect(out.notices['2026-12-08'].lines).toEqual(['오늘']);
});

// ── 리뷰 수정: C1, I1, I2
import { vi, afterEach } from 'vitest';
import { connectBackupFile } from '../src/core/backup';
import { makeCtx } from './helpers';
afterEach(() => { delete (window as any).showOpenFilePicker; vi.restoreAllMocks(); });

test('C1/I1: connecting an existing file keeps its notices and can restore its settings', async () => {
  const fileSettings = defaultSettings(); fileSettings.classroom.name = '2학년 3반';
  const f = Object.assign(fakeFile(backupJson(fileSettings, { '2026-12-07': { lines: ['어제'], updatedAt: 'x', copies: [] } })),
    { requestPermission: async () => 'granted', queryPermission: async () => 'granted' });
  (window as any).showOpenFilePicker = vi.fn(async () => [f]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const ctx = makeCtx(); // 새 PC: 로컬은 비어 있음
  await connectBackupFile(ctx);
  expect(JSON.parse(f.data).notices['2026-12-07'].lines).toEqual(['어제']);
  expect(ctx.store.get().classroom.name).toBe('2학년 3반');
  expect(JSON.parse(f.data).classroom.name).toBe('2학년 3반');
  expect(loadNotices()['2026-12-07'].lines).toEqual(['어제']);
});

test('I2: other version or malformed notices are not overwritten', async () => {
  for (const content of [
    JSON.stringify({ app: 'class-tools', version: 2, notices: {} }),
    JSON.stringify({ app: 'class-tools', version: 1, notices: [] }),
    JSON.stringify({ app: 'class-tools', version: 1, notices: { '2026-12-07': 'bad', '2026-12-08': { lines: ['ok'], updatedAt: 'x', copies: [] } } }),
  ]) {
    const f = fakeFile(content);
    await expect(writeBackup(f, defaultSettings())).rejects.toBeInstanceOf(BackupError);
    expect(f.data).toBe(content);
  }
});
