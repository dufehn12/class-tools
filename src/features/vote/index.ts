// 투표·주사위: 손들기 집계, 주사위 1~3개와 셈 문제, 1~N 번호 뽑기, 돌림판, 가위바위보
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
import { iconEl } from '../../ui/icons';
import { withTranslation } from '../signal/model';
import { addVote, answerOf, archiveVote, arrange, beats, clearVotes, diceFor, drawNumber, MAX_OPTIONS, MIN_OPTIONS, NUMBER_MAX, OPTION_MAX, optionName, parseVote, PIPS, QUESTION_MAX, rollDice, RPS, SIDES, SIGN, topOptions, total, undoVote, WHEEL_MAX, WHEEL_MIN, wheelAngle, wheelItems, wheelLeft, type Calc, type Rps } from './model';
import './vote.css';

const T = {
  ask: { ko: '손을 들어 주세요', tr: { ru: 'Поднимите руку', vi: 'Giơ tay lên nào' } },
  secret: { ko: '결과는 아직 비밀이에요', tr: { ru: 'Результат пока секрет', vi: 'Kết quả vẫn là bí mật' } },
  all: { ko: '모두 골랐어요', tr: { ru: 'Все выбрали', vi: 'Tất cả đã chọn' } },
  spin: { ko: '무엇이 나올까요?', tr: { ru: 'Что выпадет?', vi: 'Sẽ ra gì nhỉ?' } },
  wheelEmpty: { ko: '모두 나왔어요', tr: { ru: 'Всё уже выпало', vi: 'Đã ra hết rồi' } },
  rpsReady: { ko: '선생님과 가위바위보!', tr: { ru: 'Камень, ножницы, бумага!', vi: 'Oẳn tù tì với thầy cô!' } },
  empty: { ko: '번호를 모두 뽑았어요', tr: { ru: 'Все номера выбраны', vi: 'Đã rút hết số' } },
} satisfies Record<string, Translatable>;
const left = (n: number): Translatable => ({ ko: `${n}명 남았어요`, tr: { ru: `Осталось: ${n}`, vi: `Còn ${n} bạn` } });
const sum = (n: number): Translatable => ({ ko: `합 ${n}`, tr: { ru: `Сумма: ${n}`, vi: `Tổng: ${n}` } });
const HANDS: Record<Rps, Translatable> = {
  scissors: { ko: '가위', tr: { ru: 'Ножницы', vi: 'Kéo' } },
  rock: { ko: '바위', tr: { ru: 'Камень', vi: 'Búa' } },
  paper: { ko: '보', tr: { ru: 'Бумага', vi: 'Bao' } },
};
const winner = (r: Rps): Translatable => ({ ko: `이긴 손: ${HANDS[r].ko}`, tr: { ru: `Побеждает: ${HANDS[r].tr.ru}`, vi: `Thắng: ${HANDS[r].tr.vi}` } });
// icons.ts에 없는 손 모양 (같은 32칸·2.4 선)
const HAND_ICON: Record<Rps, string> = {
  scissors: '<circle cx="9" cy="24" r="4"/><circle cx="23" cy="24" r="4"/><path d="M11.500 20.800 21 4M20.500 20.800 11 4"/>',
  rock: '<path d="M6 16v-3a2.500 2.500 0 0 1 5 0M11 13v-1a2.500 2.500 0 0 1 5 0v1M16 12.500a2.500 2.500 0 0 1 5 0v1M21 13.500a2.500 2.500 0 0 1 5 0V20c0 4-3 7-7 7h-5c-5 0-8-3-8-7v-4M6 16c0 2 1.500 3 3.500 3H15a2 2 0 0 0 0-4h-4"/>',
  paper: '<path d="M10 18V8a2 2 0 0 1 4 0v7M14 14V5a2 2 0 0 1 4 0v9M18 14V7a2 2 0 0 1 4 0v8M22 15v-3a2 2 0 0 1 4 0v8c0 5-4 9-9 9-4 0-6-2-8-5l-4-6c-1-2 1-4 3-2l2 2"/>',
};
const handIcon = (r: Rps) => { const el = iconEl('hand'); el.innerHTML = HAND_ICON[r]; return el; };
const SPIN_MS = 3000; // 돌림판이 도는 시간
const RPS_MS = 550; // '가위' '바위' '보' 한 박자
const WHEEL_FILL = ['--sky', '--pink', '--mint', '--butter', '--peach'];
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
  let turned = 0; // 돌림판이 지금 돌아가 있는 각도
  let opened = false; // 이번 투표의 결과를 열어 보았나

  const vote = (i: number, d: number) => { if (addVote(s, i, d)) { opened = false; save(); paint(); if (d > 0) playSound(ctx, 'tick'); } };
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
      if (!keep) archiveVote(s, ymd(deps.now()));
      opened = false;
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

  function logDialog() {
    const list = h('div', { className: 'vote-log' }, ...s.log.map(v => {
      const top = topOptions(v.options);
      return h('div', {}, h('small', {}, v.date.split('-').slice(1).map(Number).join('월 ') + '일'), h('b', {}, v.question || '손들기 투표'),
        h('p', {}, ...v.options.map((o, i) => h('span', { className: top.includes(i) ? 'top' : '' }, `${o.name} ${o.count}명`))));
    }), ...(s.log.length ? [] : [h('p', { className: 'hint' }, '아직 없어요. 새 투표를 시작하면 앞의 투표가 여기에 남아요.')]));
    closeDialog = openDialog('지난 투표', list, h('div', { className: 'actions' }, button('닫기', () => closeDialog(), { kind: 'quiet' })));
  }

  function buildVote() {
    const rows = s.options.map((o, i) => {
      const fill = h('span', { className: 'vote-fill' });
      const num = h('output', { className: 'vote-num' });
      const star = h('span', { className: 'vote-top', hidden: true, title: '가장 많이 골랐어요' }, iconEl('star'));
      const minus = button('', () => vote(i, -1), { icon: 'minus', action: `minus-${i}`, title: `${o.name} 한 명 빼기` });
      const plus = h('button', { type: 'button', className: 'vote-plus', title: `${o.name} 한 명 더하기 (숫자 키 ${i + 1})`, dataset: { action: `plus-${i}` }, onclick: () => vote(i, 1) },
        renderMulti({ ko: o.name, tr: KNOWN[o.name] ?? {} }, ctx.langs(), 'vote-name'), h('span', { className: 'vote-track' }, fill), num);
      return { star, row: h('div', { className: `vote-row hand c${i % 6}` }, plus, star, minus), fill, num, minus };
    });
    const status = h('div', { className: 'vote-status' });
    status.setAttribute('role', 'status');
    const hide = button('', () => { s.hidden = !s.hidden; opened = !s.hidden; save(); paint(); if (opened && total(s)) playSound(ctx, 'pop'); }, { action: 'hide' });
    const undoBtn = button('되돌리기', undo, { icon: 'undo', action: 'undo' });
    const zero = button('0으로', () => { clearVotes(s); save(); paint(); }, { action: 'zero', title: '모두 0으로 (되돌리기로 살릴 수 있어요)' });
    stage.replaceChildren(
      h('div', { className: 'vote-head' }, s.question ? h('p', { className: 'vote-question' }, s.question) : renderMulti(T.ask, ctx.langs(), 'vote-question'), status),
      h('div', { className: `vote-rows n${s.options.length}` }, ...rows.map(r => r.row)),
      h('div', { className: 'vote-foot' }, hide, undoBtn, zero, h('span', {}, `숫자 키 1~${s.options.length}: +1, Shift와 함께: −1`)));
    paint = () => {
      const n = total(s), all = roster();
      const scale = Math.max(all || 10, ...s.options.map(o => o.count)); // 막대 끝 = 우리 반 모두
      // 결과를 열었거나 모두 골랐을 때만 가장 많은 것에 별을 단다
      const top = !s.hidden && (opened || (all > 0 && n >= all)) ? topOptions(s.options) : [];
      rows.forEach((r, i) => {
        r.star.hidden = !top.includes(i);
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
    const count = diceFor(s), calc = s.calc;
    if (faces.length !== count || faces.some(n => n > s.sides)) faces = Array(count).fill(1);
    let rolled = false;
    let asking = false; // 셈 문제의 답을 아직 가리고 있다
    const box = h('div', { className: `dice-box hand focal${calc === 'sum' ? '' : ' calc'} d${count}` });
    const result = h('div', { className: 'dice-sum' });
    result.setAttribute('role', 'status');
    const btn = button('굴리기', () => roll(), { kind: 'primary', icon: 'dice', action: 'roll', title: '굴리기 (Space)' });
    const show = button('답 보기', () => go(), { icon: 'check', action: 'answer', title: '답 보기 (Space)' });
    const roll = () => {
      if (timer) return;
      rolled = asking = false;
      result.replaceChildren();
      paint();
      shake(box, btn, () => { faces = arrange(rollDice(count, deps.rnd, s.sides), calc); rolled = true; asking = calc !== 'sum'; paint(); });
    };
    go = () => { if (asking) { asking = false; paint(); playSound(ctx, 'pop'); } else roll(); };
    const set = (fn: () => void) => { fn(); save(); build(); };
    stage.replaceChildren(box, h('div', { className: 'vote-go' }, result, btn, show),
      h('div', { className: 'vote-foot' },
        segmented('주사위 수', [['1', '1개'], ['2', '2개'], ['3', '3개']] as const, String(count) as '1' | '2' | '3', v => set(() => {
          s.dice = Number(v) as 1 | 2 | 3;
          if (s.dice === 1 || (s.dice === 3 && calc !== 'add')) s.calc = 'sum'; // 그 수로 할 수 없는 셈은 끈다
        })),
        segmented('눈의 수', SIDES.map(n => [String(n), `1~${n}`] as const), String(s.sides), v => set(() => { s.sides = Number(v); })),
        segmented('셈', [['sum', '합'], ['add', '＋ 문제'], ['sub', '− 문제'], ['mul', '× 문제']] as const, calc, (v: Calc) => set(() => { s.calc = v; }))));
    const op = (text: string) => h('span', { className: 'dice-op' }, text);
    paint = () => {
      const kids: Node[] = faces.map(n => {
        const die = s.sides === 6
          ? h('div', { className: 'die', dataset: { n: String(n) } }, ...Array.from({ length: 9 }, (_, i) => h('i', { className: PIPS[n].includes(i) ? 'on' : '' })))
          : h('div', { className: 'die num' }, h('b', {}, String(n)));
        die.setAttribute('role', 'img');
        die.setAttribute('aria-label', `주사위 ${n}`);
        return die;
      });
      if (calc !== 'sum') {
        for (let i = kids.length - 1; i > 0; i--) kids.splice(i, 0, op(SIGN[calc]));
        kids.push(op('='), h('b', { className: 'dice-answer' }, rolled && !asking ? String(answerOf(faces, calc)) : '?'));
      } else if (rolled) result.replaceChildren(count > 1 ? renderMulti(sum(answerOf(faces, calc)), ctx.langs()) : h('strong', {}, String(faces[0])));
      box.replaceChildren(...kids);
      show.hidden = !asking;
    };
  }

  function wheelDialog() {
    const area = h('textarea', { rows: 9, value: s.wheel.items.join('\n'), placeholder: '책 읽기\n그림 그리기', dataset: { field: 'wheel' } });
    const note = h('p', { className: 'hint' }, `한 줄에 하나씩, ${WHEEL_MIN}~${WHEEL_MAX}개를 적어요.`);
    closeDialog = openDialog('돌림판에 적기', note, area, h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }),
      button('저장', () => {
        const items = wheelItems(area.value.split(/\r?\n/));
        if (items.length < WHEEL_MIN) { note.textContent = `서로 다른 것을 ${WHEEL_MIN}개는 적어 주세요.`; return area.focus(); }
        s.wheel.items = items; s.wheel.gone = []; turned = 0;
        save(); closeDialog(); build();
      }, { kind: 'primary', icon: 'check', action: 'save-wheel' })));
  }

  // 돌림판. 어디에 설지는 돌리기 전에 고르게 정하고, 그림은 그 자리까지 돌기만 한다
  function buildWheel() {
    const NS = 'http://www.w3.org/2000/svg';
    const el = (tag: string, attrs: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); return e; };
    let now: string | null = null;
    const disc = el('svg', { viewBox: '-50 -50 100 100', class: 'wheel-disc', 'aria-hidden': 'true' }) as SVGSVGElement;
    const say = h('div', { className: 'wheel-say' });
    say.setAttribute('role', 'status');
    const btn = button('돌리기', () => go(), { kind: 'primary', icon: 'redo', action: 'spin', title: '돌리기 (Space)' });
    const back = button('나온 것 다시 넣기', () => { s.wheel.gone = []; now = null; save(); draw(); paint(); }, { icon: 'undo', action: 'wheel-reset' });
    const draw = () => {
      const items = wheelLeft(s.wheel), n = items.length, at = (deg: number, r: number) => `${(Math.sin(deg * Math.PI / 180) * r).toFixed(2)} ${(-Math.cos(deg * Math.PI / 180) * r).toFixed(2)}`;
      disc.replaceChildren(...items.flatMap((name, i) => {
        const a = i * 360 / n, b = a + 360 / n;
        // 마지막 칸이 첫 칸과 같은 색으로 붙지 않게 한다
        const fill = WHEEL_FILL[i === n - 1 && n > 1 && i % 5 === 0 ? 2 : i % 5];
        const piece = n === 1 ? el('circle', { r: 49 }) : el('path', { d: `M0 0L${at(a, 49)}A49 49 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, 49)}Z` });
        piece.setAttribute('style', `fill: var(${fill})`);
        const text = el('text', { transform: `rotate(${(a + b) / 2 - 90}) translate(43.5 0)`, 'text-anchor': 'end', 'dominant-baseline': 'central', 'font-size': Math.min(n > 8 ? 5 : 6, 32 / Math.max(1, [...name].length)).toFixed(2) });
        text.textContent = name;
        return [piece, text];
      }));
      disc.style.transition = 'none';
      disc.style.transform = `rotate(${turned}deg)`;
    };
    go = () => {
      if (timer) return;
      if (now !== null && s.wheel.out) draw(); // 앞에 나온 칸은 이제 빼고 돌린다
      const items = wheelLeft(s.wheel);
      if (!items.length) return;
      const i = Math.floor(deps.rnd() * items.length);
      now = null;
      paint();
      turned = wheelAngle(turned, i, items.length);
      const end = () => {
        timer = 0;
        turned %= 360;
        now = items[i];
        if (!s.wheel.gone.includes(now)) s.wheel.gone.push(now);
        save(); paint(); playSound(ctx, 'pop');
      };
      const still = reducedMotion();
      void disc.getBoundingClientRect(); // 앞의 자리를 먼저 그려야 거기서부터 돈다
      disc.style.transition = still ? 'none' : `transform ${SPIN_MS}ms cubic-bezier(0.15, 0.7, 0.2, 1)`;
      disc.style.transform = `rotate(${turned}deg)`;
      if (still) return end();
      timer = window.setTimeout(end, SPIN_MS + 50);
      paint();
    };
    stage.replaceChildren(h('div', { className: 'wheel-box hand focal' }, h('div', { className: 'wheel' }, disc, h('i', { className: 'wheel-pin' })), h('div', { className: 'wheel-side' }, say, btn)),
      h('div', { className: 'vote-foot' }, segmented('나온 것', [['keep', '또 나와도 돼요'], ['out', '나온 것은 빼기']] as const, s.wheel.out ? 'out' : 'keep', v => { s.wheel.out = v === 'out'; s.wheel.gone = []; save(); build(); }), back));
    paint = () => {
      const empty = !wheelLeft(s.wheel).length && now === null;
      say.replaceChildren(renderMulti(now !== null ? withTranslation(now, ctx.store.get().phrases) : empty ? T.wheelEmpty : T.spin, ctx.langs(), now !== null ? 'found' : ''));
      btn.disabled = !!timer || !wheelLeft(s.wheel).length;
      back.hidden = !s.wheel.out;
      back.disabled = !!timer || !s.wheel.gone.length;
    };
    draw();
  }

  function buildRps() {
    let hand: Rps | null = null;
    let beat: Rps | null = null; // '가위, 바위, 보' 외치는 중
    const box = h('div', { className: 'rps-box hand focal' });
    box.setAttribute('role', 'status');
    const btn = button('가위바위보', () => go(), { kind: 'primary', icon: 'hand', action: 'rps', title: '가위바위보 (Space)' });
    go = () => {
      if (timer) return;
      const pick = RPS[Math.floor(deps.rnd() * 3)];
      const end = () => { timer = 0; beat = null; hand = pick; paint(); playSound(ctx, 'pop'); };
      hand = null;
      if (reducedMotion()) return end();
      const step = (i: number) => {
        if (i === RPS.length) return end();
        beat = RPS[i];
        paint(); playSound(ctx, 'tick');
        timer = window.setTimeout(() => step(i + 1), RPS_MS);
      };
      step(0);
    };
    stage.replaceChildren(box, h('div', { className: 'vote-go' }, btn), h('div', { className: 'vote-foot' }, h('span', {}, '다 같이 일어서서, 진 친구는 앉아요')));
    paint = () => {
      btn.disabled = !!beat;
      box.classList.toggle('beat', !!beat);
      if (beat) box.replaceChildren(h('b', { className: 'rps-beat' }, `${HANDS[beat].ko}${beat === 'paper' ? '!' : ''}`));
      else if (hand) box.replaceChildren(handIcon(hand), h('div', {}, renderMulti(HANDS[hand], ctx.langs(), 'rps-name'), renderMulti(winner(beats[hand]), ctx.langs(), 'rps-win')));
      else box.replaceChildren(h('div', { className: 'rps-three' }, ...RPS.map(handIcon)), renderMulti(T.rpsReady, ctx.langs(), 'rps-win'));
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
    bar.replaceChildren(segmented('화면 고르기', [['vote', '투표'], ['dice', '주사위'], ['number', '번호 뽑기'], ['wheel', '돌림판'], ['rps', '가위바위보']] as const, s.tab, v => { s.tab = v; save(); build(); }),
      ...(s.tab === 'vote' ? [button('지난 투표', logDialog, { icon: 'calendar', action: 'log' }), button('투표 만들기', voteDialog, { icon: 'pencil', action: 'edit' })] : s.tab === 'wheel' ? [button('돌림판에 적기', wheelDialog, { icon: 'pencil', action: 'edit-wheel' })] : []), soundButton(ctx));
    ({ vote: buildVote, dice: buildDice, number: buildNumber, wheel: buildWheel, rps: buildRps })[s.tab]();
    paint();
  }

  build();
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => (s.tab === 'vote' ? { digit: (n, minus) => vote(n - 1, minus ? -1 : 1), undo } : { space: go }));
  return () => { unbind(); clearTimeout(timer); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountVote(el, ctx) } satisfies FeatureModule;
