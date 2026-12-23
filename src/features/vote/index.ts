// 투표·주사위: 손들기 집계, 주사위 1~3개, 1~N 번호 뽑기
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import type { Rnd } from '../../core/roster';
import { presentStudents } from '../../core/roster';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { button, openDialog, segmented, soundButton, toolFrame } from '../../ui/tool';
import { playSound } from '../../ui/sound';
import { bindKeys, reducedMotion } from '../score/keys';
import { addVote, clearVotes, drawNumber, MAX_OPTIONS, MIN_OPTIONS, NUMBER_MAX, OPTION_MAX, optionName, parseVote, PIPS, QUESTION_MAX, rollDice, total, undoVote } from './model';
import './vote.css';

const T = {
  ask: { ko: '손을 들어 주세요', tr: { ru: 'Поднимите руку', vi: 'Giơ tay lên nào' } },
  secret: { ko: '결과는 아직 비밀이에요', tr: { ru: 'Результат пока секрет', vi: 'Kết quả vẫn là bí mật' } },
  all: { ko: '모두 골랐어요', tr: { ru: 'Все выбрали', vi: 'Tất cả đã chọn' } },
  empty: { ko: '번호를 모두 뽑았어요', tr: { ru: 'Все номера выбраны', vi: 'Đã rút hết số' } },
} satisfies Record<string, Translatable>;
const left = (n: number): Translatable => ({ ko: `${n}명 남았어요`, tr: { ru: `Осталось: ${n}`, vi: `Còn ${n} bạn` } });
const sum = (n: number): Translatable => ({ ko: `합 ${n}`, tr: { ru: `Сумма: ${n}`, vi: `Tổng: ${n}` } });
// 자주 쓰는 선택지는 번역도 함께
const KNOWN: Record<string, Record<string, string>> = {
  찬성: { ru: 'За', vi: 'Đồng ý' }, 반대: { ru: 'Против', vi: 'Không đồng ý' }, 네: { ru: 'Да', vi: 'Có' }, 아니요: { ru: 'Нет', vi: 'Không' },
};
const PRESETS = [['찬성', '반대'], ['네', '아니요'], ['1번', '2번', '3번', '4번']];
const ROLL_MS = 700; // 굴리는 움직임 (0.8초 안)

export function mountVote(el: HTMLElement, ctx: AppContext, deps: { now: () => Date; rnd: Rnd } = { now: () => new Date(), rnd: Math.random }): () => void {
  const s = readTool(ctx, 'vote', parseVote);
  const save = () => writeTool(ctx, 'vote', s);
  const { root, bar, stage } = toolFrame('vote', 'hand', '투표·주사위');
  const roster = () => presentStudents(ctx.store.get(), ymd(deps.now())).length;
  const maxNo = () => s.max || Math.min(NUMBER_MAX, Math.max(0, ...ctx.store.get().roster.map(x => x.no))) || 20;
  let paint = () => {};
  let go = () => {}; // 주사위·번호: Space로 하는 일
  let closeDialog = () => {};
  let timer = 0;
  let faces: number[] = [];

  const vote = (i: number, d: number) => { if (addVote(s, i, d)) { save(); paint(); if (d > 0) playSound(ctx, 'tick'); } };
  const undo = () => { if (undoVote(s)) { save(); paint(); } };

  // 흔들리는 동안 기다렸다가 결과를 보여 준다. 움직임 줄이기면 바로
  function shake(box: HTMLElement, btn: HTMLButtonElement, show: () => void) {
    if (timer) return;
    const end = () => { timer = 0; box.classList.remove('rolling'); btn.disabled = false; show(); playSound(ctx, 'pop'); };
    if (reducedMotion()) return end();
    box.classList.add('rolling');
    btn.disabled = true;
    timer = window.setTimeout(end, ROLL_MS);
  }

  function voteDialog() {
    let names = s.options.map(o => o.name);
    const question = h('input', { value: s.question, maxLength: QUESTION_MAX, placeholder: '예: 체육 시간에 무엇을 할까요?', dataset: { field: 'question' } });
    const list = h('div', { className: 'vote-names' });
    const more = button('선택지 더하기', () => { names.push(''); draw(); list.querySelectorAll('input')[names.length - 1].focus(); }, { icon: 'plus', action: 'add-option' });
    const draw = () => {
      list.replaceChildren(...names.map((name, i) => {
        const input = h('input', { value: name, maxLength: OPTION_MAX, placeholder: optionName(i), ariaLabel: `${i + 1}번 선택지`, oninput: () => { names[i] = input.value; } });
        const del = button('', () => { names.splice(i, 1); dropped = true; draw(); }, { icon: 'close', kind: 'quiet', title: `${i + 1}번 선택지 지우기` });
        del.disabled = names.length <= MIN_OPTIONS;
        return h('div', {}, input, del);
      }));
      more.disabled = names.length >= MAX_OPTIONS;
    };
    let dropped = false; // 선택지를 지우면 센 수의 자리가 어긋나므로 새 투표로만
    const done = (keep: boolean) => {
      const old = s.options;
      s.question = question.value.trim();
      s.options = names.map((n, i) => ({ name: n.trim() || optionName(i), count: keep ? old[i]?.count ?? 0 : 0 }));
      s.past = [];
      save(); closeDialog(); build();
    };
    draw();
    const actions = h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }));
    if (total(s)) actions.append(button('글자만 고치기', () => { if (!dropped || confirm('선택지를 지워서 센 수도 0이 돼요. 새 투표로 시작할까요?')) done(!dropped); }, { action: 'save-vote' }));
    actions.append(button('새 투표 시작', () => done(false), { kind: 'primary', icon: 'check', action: 'new-vote' }));
    closeDialog = openDialog('투표 만들기', h('label', { className: 'vote-field' }, '물어볼 것', question),
      h('div', { className: 'row' }, ...PRESETS.map(p => button(p.length > 2 ? '1번~4번' : p.join('·'), () => { names = [...p]; dropped = true; draw(); }))), list, h('div', { className: 'row' }, more), actions);
  }

  function buildVote() {
    const rows = s.options.map((o, i) => {
      const fill = h('span', { className: 'vote-fill' });
      const num = h('output', { className: 'vote-num' });
      const minus = button('', () => vote(i, -1), { icon: 'minus', action: `minus-${i}`, title: `${o.name} 한 명 빼기` });
      const plus = h('button', { type: 'button', className: 'vote-plus', title: `${o.name} 한 명 더하기 (숫자 키 ${i + 1})`, dataset: { action: `plus-${i}` }, onclick: () => vote(i, 1) },
        renderMulti({ ko: o.name, tr: KNOWN[o.name] ?? {} }, ctx.langs(), 'vote-name'), h('span', { className: 'vote-track' }, fill), num);
      return { row: h('div', { className: `vote-row hand c${i % 6}` }, plus, minus), fill, num, minus };
    });
    const status = h('div', { className: 'vote-status' });
    status.setAttribute('role', 'status');
    const hide = button('', () => { s.hidden = !s.hidden; save(); paint(); }, { action: 'hide' });
    const undoBtn = button('되돌리기', undo, { icon: 'undo', action: 'undo' });
    const zero = button('0으로', () => { clearVotes(s); save(); paint(); }, { action: 'zero', title: '모두 0으로 (되돌리기로 살릴 수 있어요)' });
    stage.replaceChildren(
      h('div', { className: 'vote-head' }, s.question ? h('p', { className: 'vote-question' }, s.question) : renderMulti(T.ask, ctx.langs(), 'vote-question'), status),
      h('div', { className: `vote-rows n${s.options.length}` }, ...rows.map(r => r.row)),
      h('div', { className: 'vote-foot' }, hide, undoBtn, zero, h('span', {}, `숫자 키 1~${s.options.length}: +1, Shift와 함께: −1`)));
    paint = () => {
      const n = total(s), all = roster();
      const scale = Math.max(all || 10, ...s.options.map(o => o.count)); // 막대 끝 = 우리 반 모두
      rows.forEach((r, i) => {
        const c = s.options[i].count;
        r.num.textContent = s.hidden ? '?' : String(c);
        r.fill.style.width = s.hidden ? '0' : `${c / scale * 100}%`;
        r.minus.disabled = s.hidden ? !n : !c; // 가린 동안에는 버튼으로도 0인지 티 나지 않게
      });
      hide.textContent = s.hidden ? '결과 열기' : '결과 가리기';
      hide.classList.toggle('primary', s.hidden);
      undoBtn.disabled = !s.past.length;
      zero.disabled = !n;
      status.replaceChildren(h('strong', {}, all ? `${n} / ${all}명` : `${n}명`));
      if (all) status.append(n > all ? h('span', {}, `${n - all}명 더 많아요`) : renderMulti(n === all ? T.all : left(all - n), ctx.langs()));
      if (s.hidden) status.append(renderMulti(T.secret, ctx.langs()));
    };
  }

  function buildDice() {
    if (faces.length !== s.dice) faces = Array(s.dice).fill(1);
    let rolled = false;
    const box = h('div', { className: 'dice-box hand focal' });
    const result = h('div', { className: 'dice-sum' });
    result.setAttribute('role', 'status');
    const btn = button('굴리기', () => go(), { kind: 'primary', icon: 'dice', action: 'roll' });
    go = () => {
      if (timer) return;
      result.replaceChildren();
      shake(box, btn, () => { faces = rollDice(s.dice, deps.rnd); rolled = true; paint(); });
    };
    stage.replaceChildren(box, h('div', { className: 'vote-go' }, result, btn),
      h('div', { className: 'vote-foot' }, segmented('주사위 수', [['1', '1개'], ['2', '2개'], ['3', '3개']] as const, String(s.dice) as '1' | '2' | '3', v => { s.dice = Number(v) as 1 | 2 | 3; save(); build(); }), h('span', {}, 'Space 키로도 굴려요')));
    paint = () => {
      box.replaceChildren(...faces.map(n => {
        const die = h('div', { className: 'die', dataset: { n: String(n) } }, ...Array.from({ length: 9 }, (_, i) => h('i', { className: PIPS[n].includes(i) ? 'on' : '' })));
        die.setAttribute('role', 'img');
        die.setAttribute('aria-label', `주사위 ${n}`);
        return die;
      }));
      if (rolled) result.replaceChildren(s.dice > 1 ? renderMulti(sum(faces.reduce((a, b) => a + b, 0)), ctx.langs()) : h('strong', {}, String(faces[0])));
    };
  }

  function buildNumber() {
    let now: number | null = null;
    let warn = false;
    const box = h('div', { className: 'number-box hand focal' });
    box.setAttribute('role', 'status');
    const past = h('p', { className: 'number-past' });
    const btn = button('번호 뽑기', () => go(), { kind: 'primary', icon: 'dice', action: 'draw' });
    const reset = button('뽑은 번호 비우기', () => { s.drawn = []; now = null; warn = false; save(); paint(); }, { icon: 'undo', action: 'reset-drawn' });
    go = () => {
      if (timer) return;
      const n = drawNumber(maxNo(), s.drawn, s.again, deps.rnd);
      if (n === null) { warn = true; paint(); return; }
      box.textContent = '?';
      shake(box, btn, () => { now = n; s.drawn = [...s.drawn.filter(x => x !== n), n]; save(); paint(); });
    };
    const max = h('input', { type: 'number', min: '2', max: String(NUMBER_MAX), value: String(maxNo()), dataset: { field: 'max' }, onchange: () => {
      const v = Math.floor(Number(max.value));
      if (v >= 1) { s.max = Math.min(NUMBER_MAX, Math.max(2, v)); save(); }
      max.value = String(maxNo()); warn = false; paint();
    } });
    stage.replaceChildren(box, h('div', { className: 'vote-go' }, past, btn),
      h('div', { className: 'vote-foot' }, h('label', {}, '1번부터 ', max, ' 번까지'),
        segmented('겹치기', [['no', '한 번씩만'], ['yes', '또 나와도 돼요']] as const, s.again ? 'yes' : 'no', v => { s.again = v === 'yes'; save(); build(); }), reset));
    paint = () => {
      box.classList.toggle('words', warn);
      box.replaceChildren(warn ? renderMulti(T.empty, ctx.langs()) : String(now ?? '?'));
      const before = s.drawn.filter(n => n !== now).slice(-8).reverse();
      past.textContent = before.length ? `앞에 뽑은 번호: ${before.join(', ')}` : '';
      reset.disabled = !s.drawn.length;
    };
  }

  function build() {
    clearTimeout(timer);
    timer = 0;
    bar.replaceChildren(segmented('화면 고르기', [['vote', '투표'], ['dice', '주사위'], ['number', '번호 뽑기']] as const, s.tab, v => { s.tab = v; save(); build(); }),
      ...(s.tab === 'vote' ? [button('투표 만들기', voteDialog, { icon: 'pencil', action: 'edit' })] : []), soundButton(ctx));
    ({ vote: buildVote, dice: buildDice, number: buildNumber })[s.tab]();
    paint();
  }

  build();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => (s.tab === 'vote' ? { digit: (n, minus) => vote(n - 1, minus ? -1 : 1), undo } : { space: go }));
  return () => { unbind(); clearTimeout(timer); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountVote(el, ctx) } satisfies FeatureModule;
