// 점수·투표 화면이 함께 쓰는 키보드 규칙. 반환값 = 정리 함수
export interface KeyActions { digit?(n: number, minus: boolean): void; space?(): void; undo?(): void }

export function bindKeys(root: HTMLElement, get: () => KeyActions): () => void {
  const onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (e.repeat || e.altKey || e.metaKey || document.querySelector('.dialog-backdrop') || el?.closest?.('input, textarea, select, [contenteditable]')) return;
    const a = get();
    if (e.ctrlKey) {
      if (e.code === 'KeyZ' && !e.shiftKey && a.undo) { e.preventDefault(); a.undo(); }
      return;
    }
    // 숫자판은 NumLock이 꺼지거나 Shift를 누르면 화살표 키가 되므로 글자가 숫자일 때만
    const m = e.code.match(/^(Digit|Numpad)([1-9])$/);
    if (m && a.digit && (m[1] === 'Digit' || /^\d$/.test(e.key))) { e.preventDefault(); a.digit(Number(m[2]), e.shiftKey); return; }
    if (e.code === 'Space' && a.space && !el?.closest?.('button')) { e.preventDefault(); a.space(); }
  };
  // 마우스로 누른 버튼이 초점을 잡고 있으면 Space가 그 버튼을 또 누른다: 마우스로는 초점을 주지 않는다
  const onDown = (e: MouseEvent) => { if ((e.target as Element).closest('button')) e.preventDefault(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('mousedown', onDown);
  return () => { document.removeEventListener('keydown', onKey); root.removeEventListener('mousedown', onDown); };
}

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
