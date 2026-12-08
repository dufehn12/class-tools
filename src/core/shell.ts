import type { AppContext, FeatureDef } from './registry';
import { renderMulti } from '../i18n/multi';

export function renderHome(el: HTMLElement, ctx: AppContext, features: FeatureDef[]): void {
  el.innerHTML = '';
  const home = document.createElement('div');
  home.className = 'home';
  const gear = document.createElement('a');
  gear.className = 'gear'; gear.href = '#/settings'; gear.title = '설정'; gear.textContent = '⚙️';
  const grid = document.createElement('div');
  grid.className = 'tiles';
  for (const f of features) {
    const tile = document.createElement('a');
    tile.className = 'tile'; tile.href = `#/f/${f.id}`;
    const icon = document.createElement('div');
    icon.className = 'tile-icon'; icon.textContent = f.icon;
    tile.append(icon, renderMulti(f.title, ctx.langs()));
    grid.append(tile);
  }
  home.append(gear, grid);
  el.append(home);
}

export function mountBreakButton(ctx: AppContext): void {
  const btn = document.createElement('button');
  btn.className = 'break-btn';
  btn.textContent = '☕ 쉬는 시간';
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
  btn.dataset.action = 'reload';
  btn.textContent = '새로고침';
  btn.onclick = () => location.reload();
  box.append(msg, btn);
  return box;
}
