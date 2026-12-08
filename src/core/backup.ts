// 자동 백업: 선생님이 고른 파일(MYBOX 같은 동기화 폴더)에 설정 + 알림장을 저장한다.
// 쓰기 전에 항상 파일을 읽어 알림장을 합치므로, 새 PC나 여러 PC가 같은 파일을 써도 기록이 줄지 않는다.
import type { Settings } from './types';
import type { AppContext } from './registry';
import { exportSettings } from './storage';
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
    fromFile = cleanNotices(raw.notices);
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
export function backupState(): { state: BackupState; at: number | null; message: string } {
  const at = Number(localStorage.getItem(AT_KEY)) || null;
  return { state, at, message };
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

async function run(ctx: AppContext) {
  if (!handle) return;
  try {
    if (handle.queryPermission && (await handle.queryPermission(RW)) !== 'granted') return setState('needs-permission');
    await writeBackup(handle, ctx.store.get());
    setState('ok');
  } catch (e) {
    setState('error', e instanceof BackupError ? e.message : '백업 파일에 쓰지 못했어요.');
  }
}

export function startAutoBackup(ctx: AppContext): () => void {
  if (state === 'unsupported') return () => {};
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => void run(ctx), 3000); };
  getHandle().then(h => { handle = h; if (h) void run(ctx); });
  const unsub = ctx.store.subscribe(later);
  window.addEventListener(NOTICES_EVENT, later);
  return () => { clearTimeout(timer); unsub(); window.removeEventListener(NOTICES_EVENT, later); };
}

export async function pickBackupFile(ctx: AppContext): Promise<void> {
  try {
    const h: Handle = await (window as any).showSaveFilePicker({ suggestedName: '수업도구-백업.json',
      types: [{ description: '수업 도구 백업', accept: { 'application/json': ['.json'] } }] });
    handle = h;
    await putHandle(h);
  } catch { return; } // 고르기 취소
  await run(ctx);
}

// 브라우저를 새로 켜면 쓰기 허용이 풀릴 수 있다: 선생님이 누를 때 다시 묻는다
export async function resumeBackup(ctx: AppContext): Promise<void> {
  if (!handle?.requestPermission) return;
  if ((await handle.requestPermission(RW)) === 'granted') await run(ctx);
}
