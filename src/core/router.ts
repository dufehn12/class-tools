import type { AppContext, FeatureDef, FeatureModule } from './registry';
import { reloadPrompt } from './shell';
import { mountDashboard } from '../dashboard';
import { iconEl } from '../ui/icons';

export type Route = { name: 'home' } | { name: 'feature'; id: string } | { name: 'settings' };

export function parseRoute(hash: string): Route {
  const m = hash.match(/^#\/f\/([\w-]+)$/);
  if (m) return { name: 'feature', id: m[1] };
  if (hash === '#/settings') return { name: 'settings' };
  return { name: 'home' };
}

export function startRouter(root: HTMLElement, ctx: AppContext, features: FeatureDef[]): () => void {
  let unmount: (() => void) | null = null;
  let token = 0;

  const show = async (load: () => Promise<{ default: FeatureModule } | FeatureModule>) => {
    const my = ++token;
    root.innerHTML = '';
    const view = document.createElement('div');
    view.className = 'feature-view';
    const back = document.createElement('button');
    back.className = 'back-btn btn';
    back.append(iconEl('home'), '처음 화면');
    back.onclick = () => ctx.goHome();
    const body = document.createElement('div');
    body.className = 'feature-body';
    view.append(body, back);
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
    if (route.name === 'settings') return void show(() => import('../settings'));
    token++;
    root.innerHTML = '';
    unmount = mountDashboard(root, ctx, features);
  };

  window.addEventListener('hashchange', render);
  render();
  return () => { window.removeEventListener('hashchange', render); unmount?.(); };
}
