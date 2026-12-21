import type { AppContext, FeatureModule } from '../../core/registry';
import type { Stage } from '../../core/types';
import { holdWakeLock } from '../../core/wakeLock';
import { startMic as realStartMic, MicError, type MicErrorKind, type MicHandle } from './mic';
import { Smoother, NOISE_SMOOTHING, stageFor, displayNumber, calibrateThreshold, VOICE_LEVELS, clampLevel, levelThreshold } from './meter';
import { QuietClock, freshDay, localDay, fmtDuration } from './quiet';
import { themeById } from './themes';
import { icon } from '../../ui/icons';
import './themes/themes.css';
import './noise.css';

const CALIB_MS = 5000;
const SHUSH_MS = 4000; // 「쉿!」을 누르면 이만큼 3단계로 반응한다
const SAVE_MS = 30000; // 오늘 조용했던 시간을 이만큼마다 저장
const STAGE_CAP = { full: 3, gentle: 2, still: 0 } as const; // 시끄러울 때 장면이 올라갈 수 있는 끝 단계
const QUIET_LABEL: Record<string, string> = {
  reader: '조용히 책 읽은 시간', lake: '호수가 잔잔했던 시간', fireflies: '반딧불이 머문 시간',
  flower: '꽃이 자란 시간', dragon: '용이 푹 잔 시간',
};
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

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};

export function mountNoise(host: HTMLElement, ctx: AppContext, deps = { startMic: realStartMic }): () => void {
  let disposed = false;
  let mic: MicHandle | null = null;
  let smoother: Smoother | null = null;
  let noMic = false;
  let shushUntil = 0;
  let raf = 0;
  const release = holdWakeLock();
  const cfg = () => ctx.store.get().noise;
  const themeId = themeById(cfg().theme).id;

  const root = el('div', 'noise');
  const theme = themeById(themeId).create(root);

  // 위 가운데: 목소리 단계 표지. 누르거나 숫자 키 0~3으로 바꾼다
  const levelBtn = el('button', 'btn noise-level');
  levelBtn.title = '누르거나 숫자 키 0~3으로 바꿔요';
  const renderLevel = () => {
    const lv = clampLevel(cfg().level);
    levelBtn.innerHTML = '<b></b><span></span>';
    levelBtn.querySelector('b')!.textContent = String(lv);
    levelBtn.querySelector('span')!.textContent = VOICE_LEVELS[lv].name;
    levelBtn.dataset.level = String(lv);
  };
  const setLevel = (n: number) => { ctx.store.update(s => { s.noise.level = clampLevel(n); }); renderLevel(); };
  levelBtn.onclick = () => setLevel((clampLevel(cfg().level) + 1) % 4);
  renderLevel();

  // 오른쪽 위: 오늘 조용했던 시간과 목표
  const clock = new QuietClock(freshDay(cfg().today, localDay(new Date())));
  const goal = el('div', 'noise-goal');
  goal.innerHTML = '<span class="noise-goal-label"></span><b class="noise-goal-time"></b><span class="noise-goal-bar"><i></i></span><small class="noise-goal-best"></small>';
  goal.querySelector('.noise-goal-label')!.textContent = QUIET_LABEL[themeId] ?? '조용히 한 시간';
  let shownSec = -1;
  const renderGoal = () => {
    const sec = Math.floor(clock.day.quietSec);
    if (sec === shownSec) return;
    shownSec = sec;
    const goalMin = cfg().goalMin;
    goal.classList.toggle('done', clock.day.done);
    goal.querySelector('.noise-goal-time')!.textContent =
      clock.day.done ? `${fmtDuration(sec)} · 목표 달성!` : goalMin > 0 ? `${fmtDuration(sec)} / ${goalMin}분` : fmtDuration(sec);
    const bar = goal.querySelector<HTMLElement>('.noise-goal-bar')!;
    bar.hidden = goalMin <= 0;
    bar.querySelector('i')!.style.width = `${Math.min(100, (sec / (goalMin * 60)) * 100)}%`;
    goal.querySelector('.noise-goal-best')!.textContent = clock.day.bestSec >= 60 ? `가장 오래 이어서 ${fmtDuration(clock.day.bestSec)}` : '';
  };
  const saveDay = () => {
    const today = localDay(new Date());
    if (clock.day.date !== today) { clock.day = freshDay(clock.day, today); shownSec = -1; }
    const day = { ...clock.day };
    ctx.store.update(s => { s.noise.today = day; });
  };
  const saveTimer = setInterval(saveDay, SAVE_MS);

  const top = el('div', 'noise-top');
  top.append(levelBtn, goal);

  // 오른쪽 아래: 맞추기 단추, 민감도, 소리 막대
  const corner = el('div', 'noise-corner');
  const calibBtn = el('button', 'btn noise-calib', '교실 소리 맞추기');
  calibBtn.title = '5초 조용히, 5초 평소 목소리로 교실 소리를 재서 시끄러움 기준을 맞춰요';
  const sens = el('label', 'noise-sens');
  const slider = document.createElement('input');
  // 오른쪽일수록 민감하게: 값은 기준(dB)의 부호를 뒤집은 것
  slider.type = 'range'; slider.min = '10'; slider.max = '60'; slider.step = '1';
  slider.title = '소리 민감도 (막대가 너무 쉽게 차면 왼쪽, 잘 안 오르면 오른쪽)';
  slider.value = String(-cfg().thresholdDb);
  slider.oninput = () => ctx.store.update(s => { s.noise.thresholdDb = -Number(slider.value); });
  sens.append(el('span', '', '둔하게'), slider, el('span', '', '민감하게'));
  const meter = el('div', 'noise-meter');
  meter.hidden = !cfg().showNumber;
  const fill = el('i', 'noise-meter-fill');
  const line = el('i', 'noise-meter-line');
  const num = el('span', 'noise-number');
  meter.append(fill, line, num);
  corner.append(calibBtn, sens, meter);
  const renderMeter = (db: number, thresholdDb: number) => {
    const n = displayNumber(db);
    fill.style.width = `${Math.min(100, n)}%`;
    line.style.left = `${Math.min(100, displayNumber(thresholdDb))}%`;
    meter.dataset.state = db >= thresholdDb ? 'loud' : db >= thresholdDb - 10 ? 'near' : 'ok';
    num.textContent = `약 ${n}`;
  };

  // 왼쪽 아래: 「쉿!」 단추 (마이크 없이 쓸 때, 또는 선생님이 바로 알려 줄 때)
  const shushBtn = el('button', 'btn noise-shush', '쉿!');
  shushBtn.title = 'H 키나 리모컨 앞·뒤 키로도 돼요';
  const shush = () => { shushUntil = performance.now() + SHUSH_MS; };
  shushBtn.onclick = shush;

  const alertEdge = el('div', 'noise-alert');
  alertEdge.setAttribute('aria-hidden', 'true');

  const msg = el('div', 'noise-msg');
  msg.hidden = true;
  root.append(alertEdge, top, corner, shushBtn, msg);
  host.append(root);

  const showError = (kind: MicErrorKind) => {
    const [title, sub] = MESSAGES[kind];
    msg.innerHTML = `${icon('mic', 'noise-msg-icon')}<h2></h2><p></p><div class="noise-msg-btns"><button class="btn primary">다시 시도</button><button class="btn">마이크 없이 쓰기</button></div><small>마이크 없이 쓰면 시끄러울 때 선생님이 「쉿!」 단추(H 키)로 알려 줘요.</small>`;
    msg.querySelector('h2')!.textContent = title;
    msg.querySelector('p')!.textContent = sub;
    const [retry, without] = msg.querySelectorAll('button');
    retry.onclick = start;
    without.onclick = () => { noMic = true; root.classList.add('no-mic'); msg.hidden = true; };
    msg.hidden = false;
  };

  // '교실 소리 맞추기': 5초 조용히, 5초 평소 목소리. 0.1초마다 재서 시끄러움 기준을 정한다
  let calib: { iv: ReturnType<typeof setInterval>; to: ReturnType<typeof setTimeout> } | null = null;
  let noteTimer: ReturnType<typeof setTimeout> | null = null;
  const cancelCalib = () => {
    if (calib) { clearInterval(calib.iv); clearTimeout(calib.to); calib = null; }
    if (noteTimer !== null) { clearTimeout(noteTimer); noteTimer = null; }
  };
  const showNote = (title: string, sub: string, hideAfterMs?: number) => {
    if (noteTimer !== null) { clearTimeout(noteTimer); noteTimer = null; }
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
    const quiet: number[] = [];
    const voice: number[] = [];
    let phase = quiet;
    showNote('조용히 해 주세요', '5초 동안 교실 소리를 재요');
    const iv = setInterval(() => {
      phase.push(m.readDbfs());
      const left = Math.max(1, Math.ceil((CALIB_MS - phase.length * 100) / 1000));
      msg.querySelector('p')!.textContent = phase === quiet ? `${left}초만 기다려 주세요` : `${left}초 동안 평소처럼 이야기해 주세요`;
    }, 100);
    const finish = () => {
      cancelCalib();
      const r = calibrateThreshold(quiet, voice);
      if (r.ok) {
        ctx.store.update(st => { st.noise.thresholdDb = r.thresholdDb; });
        slider.value = String(-r.thresholdDb);
        showNote('기준을 맞췄어요', '우리 교실 소리에 맞춰 반응해요', 2500);
      } else showNote(CALIB_FAIL[r.reason][0], CALIB_FAIL[r.reason][1]);
    };
    const to = setTimeout(() => {
      const first = calibrateThreshold(quiet);
      if (!first.ok) { cancelCalib(); showNote(CALIB_FAIL[first.reason][0], CALIB_FAIL[first.reason][1]); return; }
      phase = voice;
      showNote('이번엔 평소 목소리로 이야기해 주세요', '5초 동안 재요');
      calib!.to = setTimeout(finish, CALIB_MS);
    }, CALIB_MS);
    calib = { iv, to };
  };

  const celebrate = () => {
    showNote('목표 달성!', `우리 반이 오늘 ${cfg().goalMin}분 동안 조용히 했어요`, 6000);
    saveDay();
  };

  // 한 루프가 마이크·「쉿!」·목표 시간을 모두 맡는다
  let last = performance.now();
  let shown: Stage | -1 = -1;
  const tick = (now: number) => {
    const dt = Math.max(0, Math.min(now - last, 1000)); // 탭이 숨었다 돌아와도 한꺼번에 쌓지 않게
    last = now;
    const n = cfg();
    const thresholdDb = levelThreshold(n.thresholdDb, n.level);
    let raw: Stage = 0;
    if (mic && smoother) {
      const db = smoother.update(mic.readDbfs(), dt);
      raw = stageFor(db, thresholdDb);
      renderMeter(db, thresholdDb);
    }
    if (now < shushUntil) raw = 3;
    if (mic || noMic) {
      const stage = Math.min(raw, STAGE_CAP[n.loud] ?? 3) as Stage;
      if (stage !== shown) theme.setStage((shown = stage));
      alertEdge.classList.toggle('on', n.alertBorder && raw >= 2);
      if (clock.tick(dt / 1000, raw <= 1 && !calib, n.goalMin)) celebrate();
      renderGoal();
    }
    raf = requestAnimationFrame(tick);
  };
  renderGoal();
  raf = requestAnimationFrame(tick);

  // 탭이 숨어 있던 동안의 옛 평균을 버리고 돌아온 지금 소리부터 다시 잰다
  const onVisible = () => {
    if (document.hidden) return;
    last = performance.now();
    if (mic && smoother) {
      smoother.value = mic.readDbfs();
      num.textContent = `약 ${displayNumber(smoother.value)}`;
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || t?.closest?.('input:not([type=range]), textarea, select, [contenteditable]')) return;
    if (['0', '1', '2', '3'].includes(e.key)) { setLevel(Number(e.key)); e.preventDefault(); }
    else if (e.code === 'KeyH' || e.key === 'PageUp' || e.key === 'PageDown') { shush(); e.preventDefault(); }
  };
  document.addEventListener('keydown', onKey);

  async function start() {
    msg.hidden = true;
    try {
      const m = await deps.startMic({ bandFilter: cfg().bandFilter });
      if (disposed) return m.stop();
      mic = m;
      noMic = false;
      root.classList.remove('no-mic');
      smoother = new Smoother({ ...NOISE_SMOOTHING, initial: m.readDbfs() });
      last = performance.now();
      num.textContent = `약 ${displayNumber(smoother.value)}`;
      m.onEnd?.(() => {
        if (disposed) return;
        cancelCalib();
        m.stop();
        mic = null;
        showError('nomic');
      });
    } catch (e) {
      if (!disposed) showError(e instanceof MicError ? e.kind : 'unsupported');
    }
  }
  start();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    cancelCalib();
    clearInterval(saveTimer);
    saveDay();
    document.removeEventListener('visibilitychange', onVisible);
    document.removeEventListener('keydown', onKey);
    mic?.stop();
    release();
    theme.destroy();
  };
}

export default { mount: (el, ctx) => mountNoise(el, ctx) } satisfies FeatureModule;
