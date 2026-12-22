// 상자 안 글자를 넘치지 않는 가장 큰 크기로 맞춘다 (CSS 변수 --fit에 배율을 넣는다)
export function fitBox(box: HTMLElement, max = 1.5, min = 0.5): void {
  for (let v = max; ; v -= 0.05) {
    box.style.setProperty('--fit', v.toFixed(2));
    if (v <= min || (box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1)) return;
  }
}

// 창 크기가 바뀌거나 글꼴이 늦게 도착해도 다시 맞춘다. 반환값 = 정리
export function keepFit(fit: () => void): () => void {
  let live = true;
  addEventListener('resize', fit);
  void document.fonts?.ready.then(() => { if (live) fit(); });
  return () => { live = false; removeEventListener('resize', fit); };
}

// 단축키를 무시해야 할 때: 글을 쓰는 중이거나 창이 열렸거나, 버튼에 초점이 있을 때의 Space/Enter
export function keyBusy(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return true;
  if (document.querySelector('.dialog-backdrop')) return true;
  if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return true;
  return (e.key === ' ' || e.key === 'Enter') && !!t?.closest?.('button, a');
}
