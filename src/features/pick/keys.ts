// Space/Enter로 큰 버튼 누르기. 적는 중이거나 창이 열려 있으면 무시한다 (뽑기·모둠이 함께 쓴다)
export function onActionKey(run: () => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (document.querySelector('.dialog-backdrop')) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t?.closest('input, textarea, select')) return;
    if (e.key === 'Enter' && t?.closest('button, a')) return; // 초점이 있는 버튼은 Enter로 누른다
    e.preventDefault();
    run();
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
