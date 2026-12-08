let count = 0;
let sentinel: WakeLockSentinel | null = null;

async function acquire() {
  if (count > 0 && !sentinel && document.visibilityState === 'visible' && 'wakeLock' in navigator) {
    sentinel = await navigator.wakeLock.request('screen').catch(() => null);
    sentinel?.addEventListener('release', () => { sentinel = null; });
  }
}
// 탭이 가려지면 브라우저가 풀어 버리므로 다시 보일 때 재요청
document.addEventListener('visibilitychange', acquire);

export function holdWakeLock(): () => void {
  count++;
  acquire();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--count === 0) { sentinel?.release(); sentinel = null; }
  };
}
