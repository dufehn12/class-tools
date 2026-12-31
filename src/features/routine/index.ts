import '../../ui/classroom.css';
// 하루 습관 안내: 아침·점심·청소·하교 때 할 일을 크게 보여 주고, 다 한 일을 눌러 표시한다
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { translate } from '../../i18n/phrasebook';
import { button, openDialog, segmented, toolFrame } from '../../ui/tool';
import { iconEl } from '../../ui/icons';
import { lessonFriend, mascotSvg } from '../../ui/mascots';
import { dayState, ymd } from '../../dashboard/day';
import { fitBox, keepFit } from '../jobs/fit';
import { DEFAULTS, MAX_ITEMS, SETS, cleanItems, parseHabits, setFor, type SetId } from './model';
import './routine.css';

const ALL_DONE = { ko: '모두 했어요!', tr: { ru: 'Всё сделано!', vi: 'Xong hết rồi!' } };

export function mountRoutine(el: HTMLElement, ctx: AppContext, now: () => Date = () => new Date()): () => void {
  const { root, bar, stage } = toolFrame('routine', 'list', '하루 습관', ctx);
  el.append(root);
  let pick: SetId = setFor(dayState(now(), ctx.store.get()).kind); // 열면 지금 때에 맞는 묶음부터
  let closeDialog = () => {};
  const data = () => readTool(ctx, 'routine', parseHabits);
  const keyOf = (item: string) => `${pick}:${item}`;
  const doneKeys = () => { const d = data().done; return d.date === ymd(now()) ? d.keys : []; };
  const setDone = (keys: string[]) => { writeTool(ctx, 'routine', { ...data(), done: { date: ymd(now()), keys } }); draw(); };

  const edit = () => {
    const area = h('textarea', { rows: MAX_ITEMS + 1, value: data().sets[pick].join('\n'), ariaLabel: '할 일', dataset: { field: 'habits' } });
    const save = (list: string[]) => { const d = data(); writeTool(ctx, 'routine', { ...d, sets: { ...d.sets, [pick]: list } }); closeDialog(); draw(); };
    closeDialog = openDialog(`${SETS.find(x => x.id === pick)!.title.ko} 고치기`,
      h('p', { className: 'hint' }, `한 줄에 하나씩, ${MAX_ITEMS}개까지 적어요. 새로 적은 말의 번역은 설정의 '우리 반 번역'에서 넣을 수 있어요.`), area,
      h('div', { className: 'actions' }, button('처음 것으로', () => save([...DEFAULTS[pick]]), { kind: 'quiet', action: 'habit-reset' }), button('취소', () => closeDialog(), { kind: 'quiet' }),
        button('저장', () => save(cleanItems(area.value.split('\n'))), { kind: 'primary', icon: 'check', action: 'save-habits' })));
  };

  function draw(): void {
    const s = ctx.store.get(), items = data().sets[pick], keys = doneKeys();
    const set = SETS.find(x => x.id === pick)!;
    bar.replaceChildren(segmented('때', SETS.map(x => [x.id, x.title.ko] as const), pick, v => { pick = v; draw(); }),
      button('표시 지우기', () => setDone(doneKeys().filter(k => !k.startsWith(`${pick}:`))), { kind: 'quiet', icon: 'undo', action: 'habit-clear' }),
      button('고치기', edit, { icon: 'pencil', action: 'habit-edit' }));
    const all = items.length > 0 && items.every(x => keys.includes(keyOf(x)));
    const art = h('div', { className: 'rt-art' });
    art.innerHTML = mascotSvg(lessonFriend(s.mascot, now(), 'routine'), { pose: all ? 'play' : 'sit' }); // 우리가 넣어 둔 그림 파일뿐이라 안전하다
    stage.replaceChildren(
      h('aside', { className: `rt-head hand focal${all ? ' all' : ''}` }, iconEl(set.icon), renderMulti(all ? ALL_DONE : set.title, ctx.langs()), art),
      h('ol', { className: 'rt-list' }, ...items.map((x, i) => {
        const on = keys.includes(keyOf(x));
        const b = h('button', { type: 'button', className: `rt-item hand${on ? ' done' : ''}`, dataset: { habit: String(i) }, title: '다 했으면 눌러요',
          onclick: () => { const k = doneKeys(); setDone(on ? k.filter(y => y !== keyOf(x)) : [...k, keyOf(x)]); stage.querySelector<HTMLElement>(`[data-habit="${i}"]`)?.focus(); } },
          h('span', { className: 'rt-no' }, on ? iconEl('check') : String(i + 1)), renderMulti(translate(s, x), ctx.langs()));
        b.setAttribute('aria-pressed', String(on));
        return h('li', {}, b);
      }), items.length ? '' : h('li', { className: 'tool-empty' }, h('p', {}, '할 일을 적어 주세요.'), button('적기', edit, { kind: 'primary', icon: 'pencil' }))));
    fit();
  }
  function fit(): void {
    const all = [...stage.querySelectorAll<HTMLElement>('.rt-item')];
    all.forEach(c => fitBox(c, 1.3, 0.55));
    const min = Math.min(1.3, ...all.map(c => Number(c.style.getPropertyValue('--fit')) || 1));
    all.forEach(c => c.style.setProperty('--fit', String(min)));
  }
  draw();
  const stopFit = keepFit(fit);
  // 켜 둔 채 자정이 지나면 표시를 비워 보인다
  let day = ymd(now());
  const tick = setInterval(() => { if (ymd(now()) !== day) { day = ymd(now()); draw(); } }, 30e3);
  return () => { clearInterval(tick); stopFit(); closeDialog(); root.remove(); };
}

export default { mount: (el, ctx) => mountRoutine(el, ctx) } satisfies FeatureModule;
