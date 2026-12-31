import '../../ui/classroom.css';
// 점수·칭찬 온도계: 모둠 점수판, 우리 반 목표 온도계, 친구 칭찬(praise.ts)
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { iconEl } from '../../ui/icons';
import { lessonFriend, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { bindKeys } from './keys';
import { buildPraise } from './praise';
import { addAll, addPraise, addScore, clampInt, defaultName, GOAL_MAX, groupNames, keepWon, MAX_TEAMS, MIN_TEAMS, NAME_MAX, parseScore, pourTeams, praiseStudent, resize, REWARD_MAX, setTeams, ticks, undoPraise, undoStudent, undoTeams, type Tab } from './model';
import './score.css';

const DONE: Translatable = { ko: '목표를 이뤘어요!', tr: { ru: 'Мы достигли цели!', vi: 'Chúng ta đã đạt mục tiêu!' } };
const left = (n: number): Translatable => ({ ko: `${n}개 남았어요`, tr: { ru: `Осталось: ${n}`, vi: `Còn ${n}` } });
const TOTAL = (n: number): Translatable => ({ ko: `모두 합쳐 ${n}점!`, tr: { ru: `Всего очков: ${n}`, vi: `Tổng cộng ${n} điểm` } });
const PARTY_MS = 6000;

export function mountScore(el: HTMLElement, ctx: AppContext, deps: { now: () => Date } = { now: () => new Date() }): () => void {
  const s = readTool(ctx, 'score', parseScore);
  const save = () => writeTool(ctx, 'score', s);
  const { root, bar, stage } = toolFrame('score', 'plus', '점수·칭찬 온도계', ctx);
  let paint = () => {};
  let closeDialog = () => {};
  let closeResult = () => {};
  let partyTimer = 0;
  const endParty = () => { clearTimeout(partyTimer); stage.querySelector('.score-party')?.remove(); };
  const today = () => ymd(deps.now());

  const score = (i: number, d: number) => { if (!stage.querySelector('.score-result') && addScore(s, i, d)) { save(); paint(); if (d > 0) playSound(ctx, 'pop'); } };
  const praise = (d: number) => {
    const r = addPraise(s.thermo, d);
    if (!r) return;
    save(); paint();
    playSound(ctx, r === 'goal' ? 'done' : 'pop');
    if (r === 'goal') party();
  };
  const undo = () => {
    endParty();
    closeResult();
    if (s.tab === 'teams' ? undoTeams(s) : s.tab === 'praise' ? undoStudent(s) : undoPraise(s.thermo)) { save(); build(); }
  };

  function party() {
    endParty();
    const art = document.createElement('template');
    art.innerHTML = mascotSvg(lessonFriend(ctx.store.get().mascot, deps.now(), 'score'), { pose: 'play', cls: 'score-mascot' });
    const box = h('div', { className: 'score-party hand', onclick: endParty }, art.content, renderMulti(DONE, ctx.langs()),
      h('p', { className: 'score-party-reward' }, iconEl('star'), s.thermo.reward, iconEl('star')));
    box.setAttribute('role', 'status');
    stage.append(box);
    partyTimer = window.setTimeout(endParty, PARTY_MS);
  }

  // 마무리: 점수가 많은 모둠부터. 순위 대신 가장 많이 모은 모둠에 별을, 모두의 합을 크게 보여 준다
  function results() {
    const sum = s.teams.reduce((a, t) => a + t.score, 0), top = Math.max(...s.teams.map(t => t.score));
    const rows = s.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score || a.i - b.i);
    const close = () => { box.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.dialog-backdrop')) { e.stopPropagation(); close(); } };
    const pour = button('온도계에 모으기', () => {
      if (!confirm(`모둠 점수 ${sum}점을 우리 반 온도계에 넣고, 모둠 점수는 0부터 다시 시작할까요?`)) return;
      const r = pourTeams(s);
      if (!r) return;
      close();
      s.tab = 'thermo';
      save(); build();
      playSound(ctx, r === 'goal' ? 'done' : 'pop');
      if (r === 'goal') party();
    }, { icon: 'star', action: 'pour', title: '모둠 점수를 모두 더해 칭찬 온도계에 넣어요' });
    pour.disabled = !sum || s.thermo.count >= s.thermo.goal;
    const box = h('div', { className: 'score-result hand' }, renderMulti(TOTAL(sum), ctx.langs()),
      h('div', { className: 'score-rows' }, ...rows.map(t => {
        const bar = h('div', { className: `score-bar c${t.i % 6}` });
        bar.style.width = `${top ? Math.max(2, t.score / top * 100) : 2}%`;
        return h('div', { className: 'score-row' }, h('b', {}, t.name), h('div', { className: 'score-track' }, bar),
          h('span', {}, String(t.score), ...(t.score && t.score === top ? [iconEl('star')] : [])));
      })),
      h('div', { className: 'score-result-btns' }, button('점수판으로', () => close(), { kind: 'primary', action: 'result-close' }), pour));
    closeResult(); closeResult = close;
    document.addEventListener('keydown', onKey, true);
    stage.append(box);
    playSound(ctx, 'done');
  }

  function wonDialog() {
    closeDialog = openDialog('우리 반이 이룬 목표', h('ol', { className: 'score-won' }, ...[...s.won].reverse().map(w =>
      h('li', {}, iconEl('star'), h('b', {}, w.reward), h('span', {}, `칭찬 ${w.goal}개 · ${Number(w.day.slice(5, 7))}월 ${Number(w.day.slice(8))}일`)))),
      h('div', { className: 'actions' }, button('닫기', () => closeDialog(), { kind: 'primary' })));
  }

  function teamDialog(focus = 0) {
    let n = s.teams.length;
    const names = Array.from({ length: MAX_TEAMS }, (_, i) => s.teams[i]?.name ?? defaultName(i));
    const list = h('div', { className: 'score-names' });
    const pick = h('div', { className: 'row' });
    const draw = () => {
      pick.replaceChildren('모둠 수 ', segmented('모둠 수', Array.from({ length: MAX_TEAMS - MIN_TEAMS + 1 }, (_, i) => [String(i + MIN_TEAMS), String(i + MIN_TEAMS)] as const), String(n), v => { n = Number(v); draw(); }));
      list.replaceChildren(...names.slice(0, n).map((name, i) => {
        const input = h('input', { value: name, maxLength: NAME_MAX, ariaLabel: `${i + 1}번째 모둠 이름`, oninput: () => { names[i] = input.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) ok(); } });
        return input;
      }));
    };
    const ok = () => {
      setTeams(s, resize(s.teams, n).map((t, i) => ({ ...t, name: names[i].trim() || defaultName(i) })));
      save(); closeDialog(); build();
    };
    draw();
    const made = groupNames(ctx.store.get().tools.groups);
    const kids: Node[] = [pick, list];
    if (made.length >= MIN_TEAMS) kids.push(h('div', { className: 'row' }, button('모둠 짜기에서 이름 가져오기', () => { n = made.length; made.forEach((x, i) => { names[i] = x; }); draw(); }, { icon: 'group', action: 'import-groups' })));
    closeDialog = openDialog('모둠 정하기', ...kids, h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', ok, { kind: 'primary', icon: 'check', action: 'save-teams' })));
    const input = list.querySelectorAll('input')[focus];
    input?.focus(); input?.select();
  }

  function goalDialog() {
    const goal = h('input', { type: 'number', min: '1', max: String(GOAL_MAX), value: String(s.thermo.goal), dataset: { field: 'goal' } });
    const reward = h('input', { value: s.thermo.reward, maxLength: REWARD_MAX, dataset: { field: 'reward' } });
    closeDialog = openDialog('우리 반 목표',
      h('label', { className: 'row' }, '칭찬을 ', goal, ' 개 모으면'),
      h('label', { className: 'row' }, reward, ' 하기'),
      h('p', { className: 'hint' }, '지금까지 모은 칭찬은 그대로 있어요.'),
      h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', () => {
        // 이미 모은 것보다 작은 목표로 바꾸면 모은 칭찬이 잘린다: 모은 만큼을 가장 작은 목표로
        s.thermo.goal = Math.max(s.thermo.count, clampInt(Number(goal.value), 1, GOAL_MAX, s.thermo.goal));
        s.thermo.reward = reward.value.trim() || s.thermo.reward;
        save(); closeDialog(); build();
      }, { kind: 'primary', icon: 'check', action: 'save-goal' })));
  }

  function buildTeams() {
    const undoBtn = button('되돌리기', undo, { icon: 'undo', action: 'undo' });
    const zero = button('0으로', () => { setTeams(s, s.teams.map(t => ({ ...t, score: 0 }))); save(); paint(); }, { action: 'zero', title: '모든 모둠 점수를 0으로 (되돌리기로 살릴 수 있어요)' });
    const all = button('모두 +1', () => { addAll(s, 1); save(); paint(); playSound(ctx, 'pop'); }, { icon: 'plus', action: 'all' });
    const result = button('결과 보기', results, { icon: 'star', action: 'result' });
    const tiles = s.teams.map((t, i) => {
      const num = h('output', { className: 'score-num' });
      const minus = button('', () => score(i, -1), { icon: 'minus', action: `minus-${i}`, title: `${t.name} 1점 빼기` });
      const tile = h('div', { className: `score-tile hand c${i % 6}` },
        h('button', { type: 'button', className: `score-name${t.name.length > 6 ? ' long' : ''}`, title: '눌러서 이름 바꾸기', onclick: () => teamDialog(i) }, t.name),
        num, h('div', { className: 'score-btns' }, minus, button('+1', () => score(i, 1), { kind: 'primary', action: `plus-${i}`, title: `${t.name} 1점 더하기` })));
      return { tile, num, minus };
    });
    const grid = h('div', { className: `score-grid n${s.teams.length}` }, ...tiles.map(t => t.tile));
    stage.replaceChildren(grid, h('div', { className: 'score-foot' }, undoBtn, zero, all, result, h('span', {}, `숫자 키 1~${s.teams.length}: +1, Shift: −1`)));
    paint = () => {
      tiles.forEach(({ num, minus }, i) => { num.textContent = String(s.teams[i].score); minus.disabled = !s.teams[i].score; });
      undoBtn.disabled = !s.past.length;
      zero.disabled = result.disabled = s.teams.every(t => !t.score);
    };
  }

  function buildThermo() {
    const t = s.thermo;
    const fill = h('div', { className: 'thermo-fill' });
    const scale = h('div', { className: 'thermo-scale' }, ...ticks(t.goal).map(n => {
      const row = h('span', {}, String(n));
      row.style.bottom = `${n / t.goal * 100}%`;
      return row;
    }));
    const tube = h('div', { className: 'thermo' }, h('div', { className: 'thermo-draw' }, h('div', { className: 'thermo-bulb' }), h('div', { className: 'thermo-tube' }, fill)), scale);
    const now = h('span', { className: 'thermo-now' });
    const rest = h('div', { className: 'thermo-left' });
    const btns = h('div', { className: 'thermo-btns' });
    const undoBtn = button('되돌리기', undo, { icon: 'undo', action: 'undo' });
    stage.replaceChildren(h('div', { className: 'thermo-row' },
      h('div', { className: 'thermo-panel hand' }, tube),
      h('div', { className: 'thermo-info hand' },
        h('p', { className: 'thermo-reward' }, iconEl('star'), h('span', {}, t.reward)),
        h('p', { className: 'thermo-count' }, now, h('span', { className: 'thermo-goal' }, ` / ${t.goal}`)), rest, btns)),
      h('div', { className: 'score-foot' }, undoBtn, ...(s.won.length ? [button(`이룬 목표 ${s.won.length}번`, wonDialog, { icon: 'star', action: 'won' })] : []), h('span', {}, 'Space 키: 칭찬 +1')));
    let wasDone: boolean | null = null;
    paint = () => {
      const done = t.count >= t.goal;
      fill.style.setProperty('--p', String(t.count / t.goal));
      now.textContent = String(t.count);
      rest.replaceChildren(renderMulti(done ? DONE : left(t.goal - t.count), ctx.langs()));
      undoBtn.disabled = !t.past.length;
      if (done === wasDone) return;
      wasDone = done;
      btns.replaceChildren(...(done
        ? [button('새로 시작하기', () => { if (confirm('온도계를 0부터 다시 시작할까요?')) { endParty(); keepWon(s, today()); save(); build(); } }, { kind: 'primary', action: 'restart' })]
        : [button('+1', () => praise(1), { kind: 'primary', action: 'praise-1', title: '칭찬 1개 더하기' }), button('+5', () => praise(5), { action: 'praise-5', title: '칭찬 5개 더하기' })]));
    };
  }

  function build() {
    endParty();
    closeResult();
    const teams = s.tab === 'teams';
    bar.replaceChildren(
      segmented<Tab>('화면 고르기', [['teams', '모둠 점수'], ['thermo', '칭찬 온도계'], ['praise', '친구 칭찬']], s.tab, v => { s.tab = v; save(); build(); }),
      ...(teams ? [button('모둠 정하기', () => teamDialog(), { icon: 'group', action: 'teams' })] : s.tab === 'thermo' ? [button('목표 정하기', goalDialog, { icon: 'pencil', action: 'goal' })] : []),
      soundButton(ctx));
    if (s.tab === 'praise') paint = buildPraise(stage, ctx, s, { today, save, undo, rebuild: build,
      give: id => { const r = praiseStudent(s, id, today()); save(); paint(); playSound(ctx, r === 'goal' ? 'done' : 'pop'); if (r === 'goal') party(); } });
    else (teams ? buildTeams : buildThermo)();
    paint();
  }

  build();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => s.tab === 'teams'
    ? { digit: (n, minus) => score(n - 1, minus ? -1 : 1), undo }
    : s.tab === 'praise' ? { undo } : { space: () => praise(1), undo });
  return () => { unbind(); endParty(); closeResult(); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountScore(el, ctx) } satisfies FeatureModule;
