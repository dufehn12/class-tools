import type { AppContext } from './registry';
import { iconEl } from '../ui/icons';

// 다른 화면에서도 쓰는 쉬는 시간 버튼 (대시보드에서는 아래 도구 줄에 있으니 숨긴다)
export function mountBreakButton(ctx: AppContext): void {
  const btn = document.createElement('button');
  btn.className = 'break-btn btn';
  btn.append(iconEl('cup'), '쉬는 시간');
  btn.onclick = () => import('../features/break').then(m => m.openBreak(ctx), () => {
    if (confirm('새 버전이 있어요. 새로고침할까요?')) location.reload();
  });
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
