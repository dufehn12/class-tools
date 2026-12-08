import type { AppContext, FeatureModule } from '../../core/registry';
import type { Stage } from '../../core/types';
import { holdWakeLock } from '../../core/wakeLock';
import { startMic as realStartMic, MicError, type MicErrorKind, type MicHandle } from './mic';
import { Smoother, NOISE_SMOOTHING, stageFor, displayNumber } from './meter';
import { themeById } from './themes';
import { icon } from '../../ui/icons';
import { mascotFor } from '../../ui/mascots';
import './themes/themes.css';
import './noise.css';

const MESSAGES: Record<MicErrorKind, [string, string]> = {
  denied: ['마이크를 허용해 주세요', '주소창 왼쪽의 자물쇠 아이콘을 눌러 마이크를 "허용"으로 바꿔 주세요.'],
  nomic: ['마이크를 찾을 수 없어요', '마이크가 연결되어 있는지 확인해 주세요.'],
  unsupported: ['이 브라우저에서는 마이크를 쓸 수 없어요', 'Chrome이나 Edge로 열어 주세요.'],
};

export function mountNoise(el: HTMLElement, ctx: AppContext, deps = { startMic: realStartMic }): () => void {
  let disposed = false;
  let mic: MicHandle | null = null;
  let raf = 0;
  const release = holdWakeLock();

  const root = document.createElement('div');
  root.className = 'noise';
  const theme = themeById(ctx.store.get().noise.theme).create(root, { mascot: mascotFor(ctx.store.get().mascot, new Date()) });

  const corner = document.createElement('div');
  corner.className = 'noise-corner';
  const num = document.createElement('span');
  num.className = 'noise-number';
  num.hidden = !ctx.store.get().noise.showNumber;
  const slider = document.createElement('input');
  slider.type = 'range'; slider.min = '-60'; slider.max = '-10'; slider.step = '1';
  slider.title = '이 정도부터 "시끄러움"';
  slider.value = String(ctx.store.get().noise.thresholdDb);
  slider.oninput = () => ctx.store.update(s => { s.noise.thresholdDb = Number(slider.value); });
  corner.append(slider, num);

  const msg = document.createElement('div');
  msg.className = 'noise-msg';
  msg.hidden = true;
  root.append(corner, msg);
  el.append(root);

  const showError = (kind: MicErrorKind) => {
    const [title, sub] = MESSAGES[kind];
    msg.innerHTML = `${icon('mic', 'noise-msg-icon')}<h2></h2><p></p><button class="btn primary">다시 시도</button>`;
    msg.querySelector('h2')!.textContent = title;
    msg.querySelector('p')!.textContent = sub;
    msg.querySelector('button')!.onclick = start;
    msg.hidden = false;
  };

  const loop = (m: MicHandle) => {
    const smoother = new Smoother({ ...NOISE_SMOOTHING, initial: m.readDbfs() });
    let last = performance.now();
    let stage: Stage = 0;
    const tick = (now: number) => {
      const db = smoother.update(m.readDbfs(), now - last);
      last = now;
      const next = stageFor(db, ctx.store.get().noise.thresholdDb);
      if (next !== stage) theme.setStage((stage = next));
      num.textContent = `약 ${displayNumber(db)}`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  async function start() {
    msg.hidden = true;
    try {
      const m = await deps.startMic();
      if (disposed) return m.stop();
      mic = m;
      m.onEnd?.(() => {
        if (disposed) return;
        cancelAnimationFrame(raf);
        m.stop();
        mic = null;
        showError('nomic');
      });
      loop(m);
    } catch (e) {
      if (!disposed) showError(e instanceof MicError ? e.kind : 'unsupported');
    }
  }
  start();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    mic?.stop();
    release();
    theme.destroy();
  };
}

export default { mount: (el, ctx) => mountNoise(el, ctx) } satisfies FeatureModule;
