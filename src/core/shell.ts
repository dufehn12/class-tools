import type { AppContext } from './registry';
import { iconEl } from '../ui/icons';

// 쉬는 시간 창 열기 (첫 화면·도구 모음·떠 있는 버튼이 함께 쓴다)
export function openBreakLazy(ctx: AppContext): void {
  import('../features/break').then(m => m.openBreak(ctx), () => {
    if (confirm('새 버전이 있어요. 새로고침할까요?')) location.reload();
  });
}

// ── 전체 화면: 버튼 또는 F 키
export function toggleFullscreen(): void {
  const job = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
  job?.catch(() => { /* 브라우저가 막으면 그대로 둔다 */ });
}

export function fullscreenButton(label = ''): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'full-btn btn';
  btn.dataset.action = 'fullscreen';
  btn.title = '전체 화면 켜고 끄기 (F 키)';
  btn.setAttribute('aria-label', btn.title);
  btn.append(iconEl('full'), label);
  btn.onclick = toggleFullscreen;
  return btn;
}

export function installFullscreenKey(): () => void {
  const onKey = (e: KeyboardEvent) => {
    // 한글 입력 상태에서도 되게 code로 본다. 글을 쓰는 중이거나 창이 열려 있으면 무시
    if (e.code !== 'KeyF' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.repeat || e.isComposing || e.defaultPrevented) return;
    if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('[role="dialog"]')) return;
    e.preventDefault();
    toggleFullscreen();
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}

// 다른 화면에서도 쓰는 쉬는 시간 버튼 (첫 화면과 도구 모음에는 따로 있으니 숨긴다)
export function mountBreakButton(ctx: AppContext): void {
  const btn = document.createElement('button');
  btn.className = 'break-btn btn';
  btn.append(iconEl('cup'), '쉬는 시간');
  btn.onclick = () => openBreakLazy(ctx);
  document.body.append(btn);
}

export function reloadPrompt(): HTMLElement {
  const box = document.createElement('div');
  box.className = 'reload-prompt';
  const msg = document.createElement('p');
  msg.textContent = '새 버전이 있어요. 새로고침해 주세요.';
  const btn = document.createElement('button');
  btn.className = 'btn primary';
  btn.dataset.action = 'reload';
  btn.textContent = '새로고침';
  btn.onclick = () => location.reload();
  box.append(msg, btn);
  return box;
}
