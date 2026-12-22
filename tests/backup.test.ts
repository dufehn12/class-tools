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

// ── 백업은 한 번에 하나, 도는 중 바뀌면 한 번 더. 바뀐 게 없으면 오래돼도 경고할 이유가 없다
import { backupState, resumeBackup, startAutoBackup } from '../src/core/backup';

const slowFile = () => {
  const f = { data: '', active: 0, most: 0, writes: 0, fail: false, gate: null as null | Promise<void> };
  return Object.assign(f, {
    getFile: async () => {
      f.active++; f.most = Math.max(f.most, f.active);
      const data = f.data;
      if (f.gate) await f.gate;
      if (f.fail) { f.active--; throw new Error('잠긴 파일'); }
      return { text: async () => data };
    },
    createWritable: async () => ({ write: async (d: string) => { f.data = d; }, close: async () => { f.active--; f.writes++; } }),
    requestPermission: async () => 'granted', queryPermission: async () => 'granted',
  });
};
const connect = async (ctx: ReturnType<typeof makeCtx>, f: ReturnType<typeof slowFile>) => {
  (window as any).showOpenFilePicker = vi.fn(async () => [f]);
  await connectBackupFile(ctx);
};

test('겹쳐 불러도 백업은 한 번에 하나만 돌고, 도는 중 바뀐 글도 들어간다', async () => {
  const ctx = makeCtx(), f = slowFile();
  await connect(ctx, f);
  const before = f.writes;
  f.active = f.most = 0; // 연결할 때 읽기만 한 것은 빼고 센다
  let open!: () => void;
  f.gate = new Promise<void>(r => { open = r; });
  const a = resumeBackup(ctx), b = resumeBackup(ctx), c = resumeBackup(ctx);
  await new Promise(r => setTimeout(r, 5));
  ctx.store.update(s => { s.classroom.name = '도는 중 바꿈'; });
  f.gate = null; open();
  await Promise.all([a, b, c]);
  expect(f.most).toBe(1);
  expect(f.writes - before).toBe(2); // 돌던 것 + 끝나고 한 번 더
  expect(JSON.parse(f.data).classroom.name).toBe('도는 중 바꿈');
});

test('바뀐 게 없으면 며칠이 지나도 at이 뒤처지지 않고, 못 넣은 것이 있으면 그때부터 센다', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 18, 15));
  const ctx = makeCtx(), f = slowFile();
  await connect(ctx, f);
  const stop = startAutoBackup(ctx);
  await vi.advanceTimersByTimeAsync(0);
  const wrote = backupState().savedAt;
  expect(wrote).not.toBeNull();
  vi.setSystemTime(new Date(2026, 11, 21, 8, 30)); // 주말을 지나 월요일
  expect(Date.now() - backupState().at!).toBeLessThan(24 * 3600e3);
  expect(backupState().savedAt).toBe(wrote); // 진짜로 쓴 시각은 그대로 알려 준다
  // 바뀌었는데 백업이 멈춰 있으면 그 시각이 남는다
  const changedAt = Date.now();
  let open!: () => void;
  f.gate = new Promise<void>(r => { open = r; });
  ctx.store.update(s => { s.sound = false; });
  await vi.advanceTimersByTimeAsync(25 * 3600e3);
  expect(backupState().at).toBe(changedAt);
  f.gate = null; open();
  await vi.advanceTimersByTimeAsync(10);
  expect(Date.now() - backupState().at!).toBeLessThan(1000);
  stop();
  vi.useRealTimers();
});

test('파일이 잠깐 잠겨 실패해도 저절로 다시 해 본다', async () => {
  vi.useFakeTimers();
  const ctx = makeCtx(), f = slowFile();
  await connect(ctx, f);
  const stop = startAutoBackup(ctx);
  await vi.advanceTimersByTimeAsync(0);
  f.fail = true;
  saveDay('2099-12-08', ['중요한 글'], new Date());
  await vi.advanceTimersByTimeAsync(3100);
  expect(backupState().state).toBe('error');
  f.fail = false;
  await vi.advanceTimersByTimeAsync(6 * 60e3);
  expect(backupState().state).toBe('ok');
  expect(JSON.parse(f.data).notices['2099-12-08'].lines).toEqual(['중요한 글']);
  stop();
  vi.useRealTimers();
});
