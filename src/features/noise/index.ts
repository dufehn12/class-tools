import type { AppContext, FeatureModule } from '../../core/registry';
import type { Stage } from '../../core/types';
import { holdWakeLock } from '../../core/wakeLock';
import { startMic as realStartMic, MicError, type MicErrorKind, type MicHandle } from './mic';
import { Smoother, NOISE_SMOOTHING, stageFor, displayNumber, calibrateThreshold } from './meter';
import { themeById } from './themes';
import { icon } from '../../ui/icons';
import './themes/themes.css';
import './noise.css';

const CALIB_MS = 5000;
const CALIB_FAIL = {
  silent: ['소리가 거의 안 들어와요', '마이크를 확인한 뒤 다시 눌러 주세요.'],
  loud: ['지금은 시끄러워요', '조용할 때 다시 눌러 주세요.'],
  few: ['측정이 모자라요', '다시 눌러 주세요.'],
} as const;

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
  const theme = themeById(ctx.store.get().noise.theme).create(root);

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
  const calibBtn = document.createElement('button');
  calibBtn.className = 'btn noise-calib';
  calibBtn.textContent = '조용 5초 맞추기';
  calibBtn.title = '지금 교실이 조용할 때 누르면, 5초 동안 재서 시끄러움 기준을 자동으로 맞춰요';
  corner.append(calibBtn, slider, num);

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

  // '조용 5초 맞추기': 5초 동안 0.1초마다 재서 시끄러움 기준을 정한다
  let calib: { iv: ReturnType<typeof setInterval>; to: ReturnType<typeof setTimeout> } | null = null;
  let noteTimer: ReturnType<typeof setTimeout> | null = null;
  const cancelCalib = () => {
    if (calib) { clearInterval(calib.iv); clearTimeout(calib.to); calib = null; }
    if (noteTimer !== null) { clearTimeout(noteTimer); noteTimer = null; }
  };
  const showNote = (title: string, sub: string, hideAfterMs?: number) => {
    msg.innerHTML = '<h2></h2><p></p>' + (hideAfterMs ? '' : '<button class="btn primary">확인</button>');
    msg.querySelector('h2')!.textContent = title;
    msg.querySelector('p')!.textContent = sub;
    msg.querySelector('button')?.addEventListener('click', () => { msg.hidden = true; });
    msg.hidden = false;
    if (hideAfterMs) noteTimer = setTimeout(() => { noteTimer = null; msg.hidden = true; }, hideAfterMs);
  };
  calibBtn.onclick = () => {
    if (!mic || calib) return;
    const m = mic;
    const samples: number[] = [];
    showNote('조용히 해 주세요', '5초 동안 교실 소리를 재요');
    const iv = setInterval(() => {
      samples.push(m.readDbfs());
      const left = Math.max(1, Math.ceil((CALIB_MS - samples.length * 100) / 1000));
      msg.querySelector('p')!.textContent = `${left}초만 기다려 주세요`;
    }, 100);
    const to = setTimeout(() => {
      calib = null; clearInterval(iv);
      const r = calibrateThreshold(samples);
      if (r.ok) {
        ctx.store.update(st => { st.noise.thresholdDb = r.thresholdDb; });
        slider.value = String(r.thresholdDb);
        showNote('기준을 맞췄어요', '교실이 조용할 때보다 조금 큰 소리부터 반응해요', 2500);
      } else {
        const [title, sub] = CALIB_FAIL[r.reason];
        showNote(title, sub);
      }
    }, CALIB_MS);
    calib = { iv, to };
  };

  let offVisible = () => {};
  const loop = (m: MicHandle) => {
    const smoother = new Smoother({ ...NOISE_SMOOTHING, initial: m.readDbfs() });
    let last = performance.now();
    // 탭이 숨어 있던 동안의 옛 평균을 버리고 돌아온 지금 소리부터 다시 잰다
    const onVisible = () => {
      if (document.hidden) return;
      smoother.value = m.readDbfs();
      last = performance.now();
      num.textContent = `약 ${displayNumber(smoother.value)}`;
    };
    document.addEventListener('visibilitychange', onVisible);
    offVisible = () => document.removeEventListener('visibilitychange', onVisible);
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
      const m = await deps.startMic({ bandFilter: ctx.store.get().noise.bandFilter });
      if (disposed) return m.stop();
      mic = m;
      m.onEnd?.(() => {
        if (disposed) return;
        cancelAnimationFrame(raf);
        cancelCalib();
        offVisible();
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
    cancelCalib();
    offVisible();
    mic?.stop();
    release();
    theme.destroy();
  };
}

export default { mount: (el, ctx) => mountNoise(el, ctx) } satisfies FeatureModule;
