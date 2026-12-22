// 자동 백업: 선생님이 고른 파일(MYBOX 같은 동기화 폴더)에 설정 + 알림장을 저장한다.
// 쓰기 전에 항상 파일을 읽어 알림장을 합치므로, 여러 PC가 같은 파일을 써도 기록이 줄지 않는다.
// 단, 이미 있는 파일은 "연결"(열기 창)로만 고른다: 저장 창으로 고르면 브라우저가 파일을 먼저 비운다.
import type { Settings } from './types';
import type { AppContext } from './registry';
import { exportSettings, importSettings } from './storage';
import { loadNotices, writeNotices, mergeNotices, cleanNotices, NOTICES_EVENT, type Notices } from '../features/notice/store';

export interface FileLike {
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>;
}
type Handle = FileLike & { queryPermission?(o: object): Promise<string>; requestPermission?(o: object): Promise<string> };

export class BackupError extends Error {}
export type BackupState = 'unsupported' | 'none' | 'ok' | 'needs-permission' | 'error';

const AT_KEY = 'class-tools:backup-at';
export const BACKUP_EVENT = 'class-tools:backup';
const RW = { mode: 'readwrite' };

export function backupJson(s: Settings, n: Notices): string {
  return JSON.stringify({ ...JSON.parse(exportSettings(s)), notices: n }, null, 2);
}

export async function writeBackup(file: FileLike, s: Settings): Promise<void> {
  const text = await (await file.getFile()).text();
  let fromFile: Notices = {};
  if (text.trim()) {
    let raw: any;
    try { raw = JSON.parse(text); } catch { raw = null; }
    // 다른 파일을 잘못 골랐거나 깨진 파일이면 덮어쓰지 않는다
    if (!raw || raw.app !== 'class-tools') throw new BackupError('백업 파일을 읽을 수 없어요. 다른 파일을 골라 주세요.');
    // 다른 판의 파일이거나 알림장 모양이 낯설면, 모르는 기록을 지우지 않게 손대지 않는다
    if (raw.version !== 1) throw new BackupError('이 프로그램과 판이 다른 백업 파일이에요. 프로그램을 새로고침해 주세요.');
    if ('notices' in raw) {
      fromFile = cleanNotices(raw.notices);
      const ok = typeof raw.notices === 'object' && raw.notices !== null && !Array.isArray(raw.notices)
        && Object.keys(raw.notices).length === Object.keys(fromFile).length;
      if (!ok) throw new BackupError('백업 파일의 알림장 기록 모양이 이상해요. 파일을 확인해 주세요.');
    }
  }
  const merged = mergeNotices(loadNotices(), fromFile);
  writeNotices(merged);
  const w = await file.createWritable();
  await w.write(backupJson(s, merged));
  await w.close();
  localStorage.setItem(AT_KEY, String(Date.now()));
}

// ── 상태 (대시보드·설정이 본다)
let state: BackupState = typeof window !== 'undefined' && 'showSaveFilePicker' in window ? 'none' : 'unsupported';
let message = '';
let changes = 0;   // 바뀔 때마다 +1
let unsavedAt = 0; // 아직 파일에 못 넣은 변경이 생긴 시각 (0 = 다 들어감)
// savedAt = 파일에 마지막으로 쓴 시각.
// at = '이 시각까지의 기록은 모두 파일에 있다': 바뀐 게 없으면 지금이라, 주말을 지나도 거짓 경고가 안 뜬다
export function backupState(): { state: BackupState; at: number | null; savedAt: number | null; message: string } {
  const savedAt = Number(localStorage.getItem(AT_KEY)) || null;
  return { state, at: state === 'ok' ? unsavedAt || Date.now() : savedAt, savedAt, message };
}
const setState = (s: BackupState, msg = '') => { state = s; message = msg; window.dispatchEvent(new Event(BACKUP_EVENT)); };

// shortcut: jsdom에 IndexedDB·showSaveFilePicker가 없어 아래는 실제 Chrome에서 수동 확인만
const idb = <T>(fn: (st: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode) => new Promise<T>((resolve, reject) => {
  const open = indexedDB.open('class-tools', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('kv');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const req = fn(open.result.transaction('kv', mode).objectStore('kv'));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  };
});
const getHandle = () => idb<Handle | undefined>(st => st.get('backup-file'), 'readonly').catch(() => undefined);
const putHandle = (h: Handle) => idb(st => st.put(h, 'backup-file'), 'readwrite');

let handle: Handle | undefined;

// 백업은 한 번에 하나만 돈다. 도는 중에 또 부르면 끝나고 한 번 더 돌고, 부른 쪽은 그것까지 기다린다
let running: Promise<void> | null = null;
let again = false;
function run(ctx: AppContext): Promise<void> {
  if (running) { again = true; return running; }
  return running = (async () => {
    do { again = false; await runOnce(ctx); } while (again);
    running = null;
  })();
}

async function runOnce(ctx: AppContext) {
  if (!handle) return;
  const before = changes;
  try {
    if (handle.queryPermission && (await handle.queryPermission(RW)) !== 'granted') return setState('needs-permission');
    await writeBackup(handle, ctx.store.get());
    unsavedAt = changes === before ? 0 : Date.now();
    setState('ok');
  } catch (e) {
    unsavedAt ||= Date.now();
    setState('error', e instanceof BackupError ? e.message : '백업 파일에 쓰지 못했어요.');
  }
}

export function startAutoBackup(ctx: AppContext): () => void {
  if (state === 'unsupported') return () => {};
  let timer = 0;
  const later = () => { changes++; unsavedAt ||= Date.now(); clearTimeout(timer); timer = window.setTimeout(() => void run(ctx), 3000); };
  getHandle().then(h => { handle ??= h; if (handle) void run(ctx); }); // 읽는 사이 새로 고른 파일이 먼저다
  // 파일이 잠깐 잠겨(동기화 중 등) 못 썼으면 5분마다 다시 해 본다
  const retry = setInterval(() => { if (state === 'error' && unsavedAt) void run(ctx); }, 5 * 60e3);
  const unsub = ctx.store.subscribe(later);
  window.addEventListener(NOTICES_EVENT, later);
  return () => { clearTimeout(timer); clearInterval(retry); unsub(); window.removeEventListener(NOTICES_EVENT, later); };
}

const TYPES = [{ description: '수업 도구 백업', accept: { 'application/json': ['.json'] } }];

// 고른 파일로 백업을 시작한다. 브라우저에 기억 못 하면(다시 켜면 다시 골라야 함) 알린다
async function use(ctx: AppContext, h: Handle) {
  handle = h;
  const remembered = await putHandle(h).then(() => true, () => false);
  await run(ctx);
  if (!remembered) setState('error', '백업 파일을 브라우저에 기억하지 못했어요. 브라우저를 다시 켜면 파일을 다시 연결해 주세요.');
}

// 이미 있는 백업 파일 연결 (새 PC 등). 저장 창(showSaveFilePicker)은 고른 파일을 비워 버리므로 여기서는 열기 창을 쓴다
export async function connectBackupFile(ctx: AppContext): Promise<void> {
  let h: Handle;
  try { [h] = await (window as any).showOpenFilePicker({ types: TYPES }); } catch { return; } // 고르기 취소
  if (h.requestPermission && (await h.requestPermission(RW)) !== 'granted') return;
  // 새 PC라면 파일에 있는 시간표·과목·학교 설정을 되살릴 수 있게 묻는다 (알림장은 어느 쪽이든 합쳐짐)
  try {
    const text = await (await h.getFile()).text();
    if (JSON.parse(text)?.app === 'class-tools' && confirm('백업 파일에 있는 설정(시간표·과목·학교·명단 등)을 이 PC로 가져올까요?\n이 PC에 있던 명단·자리·점수는 파일에 있는 것으로 바뀌어요.\n알림장 기록은 어느 쪽이든 합쳐져요.'))
      ctx.store.replace(importSettings(text));
  } catch { /* 읽을 수 없는 파일은 run()이 오류로 알린다 */ }
  await use(ctx, h);
}

// 새 백업 파일 만들기 (처음 한 번)
export async function createBackupFile(ctx: AppContext): Promise<void> {
  let h: Handle;
  try { h = await (window as any).showSaveFilePicker({ suggestedName: '수업도구-백업.json', types: TYPES }); } catch { return; }
  await use(ctx, h);
}

// 브라우저를 새로 켜면 쓰기 허용이 풀릴 수 있다: 선생님이 누를 때 다시 묻는다
export async function resumeBackup(ctx: AppContext): Promise<void> {
  if (!handle?.requestPermission) return;
  if ((await handle.requestPermission(RW)) === 'granted') await run(ctx);
}
