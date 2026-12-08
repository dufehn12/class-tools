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
  btn.onclick = () => import('../features/break').then(m => m.openBreak(ctx));
  document.body.append(btn);
}
