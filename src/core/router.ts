import './tv.css';
import type { AppContext, FeatureDef, FeatureModule } from './registry';
import { fullscreenButton, installFullscreenKey, reloadPrompt } from './shell';
import { mountDashboard } from '../dashboard';
import { iconEl } from '../ui/icons';

export type Route = { name: 'home' } | { name: 'feature'; id: string } | { name: 'settings' } | { name: 'tools' };

export function parseRoute(hash: string): Route {
  const m = hash.match(/^#\/f\/([\w-]+)$/);
  if (m) return { name: 'feature', id: m[1] };
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/tools') return { name: 'tools' };
  return { name: 'home' };
}

export function startRouter(root: HTMLElement, ctx: AppContext, features: FeatureDef[]): () => void {
  let unmount: (() => void) | null = null;
  let token = 0;

  // 왼쪽 위 작은 버튼. 도구 제목이 150px 뒤에서 시작하므로 아이콘만 쓴다
  const navButton = (cls: string, icon: string, title: string, onclick: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `${cls} btn`; b.title = title; b.setAttribute('aria-label', title);
    b.append(iconEl(icon)); b.onclick = onclick;
    return b;
  };

  const show = async (load: () => Promise<{ default: FeatureModule } | FeatureModule>, inTools = false) => {
    const my = ++token;
    root.innerHTML = '';
    const view = document.createElement('div');
    view.className = 'feature-view';
    const nav = document.createElement('nav');
    nav.className = 'view-nav';
    nav.setAttribute('aria-label', '화면 옮기기');
    nav.append(navButton('back-btn', 'home', '처음 화면', () => ctx.goHome()));
    if (!inTools) nav.append(navButton('tools-btn', 'grid', '도구 모음', () => { location.hash = '#/tools'; }));
    nav.append(fullscreenButton());
    const body = document.createElement('div');
    body.className = 'feature-body';
    view.append(body, nav);
    root.append(view);
    let mod;
    try {
      mod = await load();
    } catch {
      // 새 버전 배포 뒤 오래 켜 둔 화면은 옛 파일을 못 찾는다
      if (my === token) body.replaceChildren(reloadPrompt());
      return;
    }
    if (my !== token) return; // 불러오는 사이에 다른 화면으로 이동함
    unmount = ('default' in mod ? mod.default : mod).mount(body, ctx);
  };

  const render = () => {
    unmount?.();
    unmount = null;
    const route = parseRoute(location.hash);
    const feature = route.name === 'feature' ? features.find(f => f.id === route.id) : undefined;
    if (feature) return void show(() => feature.load());
    if (route.name === 'tools') return void show(async () => (await import('../dashboard/tools')).toolsPage(features), true);
    if (route.name === 'settings') return void show(() => import('../settings'));
    token++;
    root.innerHTML = '';
    unmount = mountDashboard(root, ctx, features);
  };

  // 교탁 PC에서만 자동으로 접는다. 키보드/터치 사용 중에는 조작부를 유지한다.
  let idle: ReturnType<typeof setTimeout> | undefined;
  const wake = (e?: Event) => {
    clearTimeout(idle);
    document.body.classList.remove('tv-idle');
    if (e && 'pointerType' in e && e.pointerType !== 'mouse') return;
    idle = setTimeout(() => document.body.classList.add('tv-idle'), 5000);
  };
  const events = ['pointermove','pointerdown','keydown','hashchange'] as const;
  events.forEach(type => window.addEventListener(type, wake));
  wake();
  const offKey = installFullscreenKey();
  window.addEventListener('hashchange', render);
  render();
  return () => {
    events.forEach(type => window.removeEventListener(type, wake));
    clearTimeout(idle);
    document.body.classList.remove('tv-idle');
    offKey(); window.removeEventListener('hashchange', render); unmount?.(); };
}
