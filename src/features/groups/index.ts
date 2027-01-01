import '../../ui/classroom.css';
// 모둠 짜기 화면: 한 번 눌러 섞기, 이름 둘을 눌러 맞바꾸기, 교사 창에서 짝 규칙
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Student, Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { isAway, labelOf, presentStudents, type Rnd } from '../../core/roster';
import { readTool, writeTool } from '../../core/tools';
import { ymd } from '../../dashboard/day';
import { renderMulti } from '../../i18n/multi';
import { iconEl } from '../../ui/icons';
import { lessonFriend, mascotSvg } from '../../ui/mascots';
import { playSound } from '../../ui/sound';
import { privateView, button, openDialog, openRosterDialog, rosterEmpty, segmented, soundButton, toolFrame } from '../../ui/tool';
import { onActionKey } from '../pick/keys';
import { nameWidth } from '../pick/logic';
import { bestLayout, brokenRules, cleanRole, groupCount, groupsFromSeats, LIMIT, makeGroups, matesOf, MAX_ROLES, MAX_SAVED, moveId, parseGroupsState, ROLES, rolesOf, samePair, swapIds, type Broken, type Group, type GroupsState, type Rules } from './logic';
import './groups.css';

const READY: Translatable = { ko: '모둠을 만들어 볼까요?', tr: { ru: 'Разделимся на группы?', vi: 'Chúng ta chia nhóm nhé?' } };
const WHY: Record<Broken['why'], string> = {
  clash: '떨어뜨릴 짝과 같이 둘 짝이 서로 부딪혀요. 둘 중 하나를 지워 주세요.',
  big: '같이 둘 친구가 한 모둠 인원보다 많아요. 한 모둠 인원을 늘려 주세요.',
  few: '지금 모둠 수와 인원으로는 다 지키지 못했어요. 다시 섞거나 모둠 수를 바꿔 주세요.',
};

export function mountGroups(el: HTMLElement, ctx: AppContext, { now = () => new Date(), rnd = Math.random as Rnd } = {}): () => void {
  const today = () => ymd(now());
  const load = () => readTool(ctx, 'groups', parseGroupsState);
  const set = (change: Partial<GroupsState>) => writeTool(ctx, 'groups', { ...load(), ...change });
  const { root, bar, stage } = toolFrame('groups', 'group', '모둠 짜기', ctx);
  let picked = ''; // 맞바꾸려고 먼저 누른 학생
  let undo: Group[][] = [];
  let closeDialog = () => {};

  const present = () => presentStudents(ctx.store.get(), today());
  const change = (groups: Group[]) => { undo = [...undo.slice(-19), load().groups]; picked = ''; set({ groups }); };

  function shuffleNow(): void {
    const here = present().map(s => s.id);
    if (!here.length) return;
    const s = load();
    // 하루 안에서 여러 번 섞어도 견줄 모둠은 '지난번'에 쓰던 것 그대로다
    if (s.groups.length && s.day !== today()) { s.before = s.groups; set({ before: s.before }); }
    set({ day: today() });
    const made = makeGroups(here, groupCount(here.length, s), s, rnd, s.fresh ? matesOf(s.before) : []);
    change(made.map((ids, i) => ({ name: s.groups[i]?.name ?? `${i + 1}모둠`, ids }))); // 바꾼 모둠 이름은 그대로
    render();
    stage.querySelector('.groups-grid')?.classList.add('fresh');
    playSound(ctx, 'pop');
  }

  const sizeText = (s: GroupsState) => {
    const n = present().length, g = groupCount(n, s);
    if (!g) return '오늘 온 친구가 없어요';
    const lo = Math.floor(n / g), hi = Math.ceil(n / g);
    return `${n}명 → ${g}모둠, ${lo === hi ? lo : `${lo}~${hi}`}명씩`;
  };

  function renderBar(): void {
    const s = load();
    const key = s.by;
    const [lo, hi] = LIMIT[key];
    const step = (d: number, action: string) => {
      const b = button('', () => { set({ [key]: Math.min(hi, Math.max(lo, load()[key] + d)) }); render(); bar.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus(); },
        { icon: d > 0 ? 'plus' : 'minus', action, title: d > 0 ? '늘리기' : '줄이기' });
      b.disabled = d > 0 ? s[key] >= hi : s[key] <= lo;
      return b;
    };
    const check = brokenRules(s.groups, s).length > 0;
    bar.replaceChildren(
      segmented<'count' | 'size'>('나누는 방법', [['count', '모둠 수'], ['size', '한 모둠 인원']], key, v => { set({ by: v }); render(); bar.querySelector<HTMLElement>(`[data-value="${v}"]`)?.focus(); }),
      h('div', { className: 'groups-step' }, step(-1, 'less'), h('b', {}, `${s[key]}${key === 'count' ? '모둠' : '명'}`), step(1, 'more')),
      button('역할', openRoles, { icon: 'star', action: 'roles' }),
      button('결석', openAway, { icon: 'calendar', action: 'away' }),
      button(check ? '선생님 창 · 확인' : '선생님 창', () => privateView('규칙 보기', openRules), { icon: 'lock', action: 'rules' }), // 아이들 화면에는 까닭을 적지 않는다
      button('보관함', openSaved, { icon: 'book', action: 'saved' }),
      soundButton(ctx));
  }

  function nameChip(st: Student, fs: number, cell: number, roles: string[] = []): HTMLElement {
    const away = isAway(st, today());
    const text = h('span', {}, labelOf(st));
    const b = h('button', { type: 'button', className: `groups-name${picked === st.id ? ' picked' : ''}${away ? ' away' : ''}`, title: labelOf(st), dataset: { student: st.id }, onclick: () => tapName(st.id) }, text);
    b.style.fontSize = `calc(var(--u) * ${Math.max(Math.min(2.4, fs), Math.min(fs, cell / (nameWidth(labelOf(st)) + (away ? 1.2 : 0)))).toFixed(2)})`;
    if (away) b.append(h('small', {}, '결석'));
    if (roles.length) { b.classList.add('with-role'); b.append(h('em', {}, roles.join(' · '))); }
    b.setAttribute('aria-pressed', String(picked === st.id));
    return b;
  }

  function tapName(id: string): void {
    const { groups } = load();
    if (!picked || picked === id) picked = picked === id ? '' : id;
    else {
      const inGroup = (x: string) => groups.some(g => g.ids.includes(x));
      if (inGroup(picked) || inGroup(id)) change(swapIds(groups, picked, id));
      else picked = id; // 둘 다 모둠이 없으면 고른 친구만 바꾼다
    }
    render();
    stage.querySelector<HTMLElement>(`[data-student="${CSS.escape(id)}"]`)?.focus();
  }

  function render(): void {
    const { roster, mascot } = ctx.store.get();
    if (!roster.length) { bar.replaceChildren(); stage.replaceChildren(rosterEmpty(ctx, render)); return; }
    renderBar();
    const s = load();
    const byId = new Map(roster.map(x => [x.id, x]));
    if (!s.groups.length) {
      const pet = h('div', { className: 'groups-pet' });
      pet.innerHTML = mascotSvg(lessonFriend(mascot, now(), 'groups'), { pose: 'play' }); // 고정 그림
      const go = button('모둠 짜기', shuffleNow, { icon: 'group', kind: 'primary', action: 'shuffle' });
      go.classList.add('groups-go');
      stage.replaceChildren(h('div', { className: 'groups-start hand focal' }, pet, renderMulti(READY, ctx.langs(), 'groups-say'), h('p', {}, sizeText(s)), go));
      return;
    }
    const view = s.groups.map(g => g.ids.flatMap(id => byId.get(id) ?? [])); // 명단에서 지운 학생은 건너뛴다
    const chars = Math.min(4.4, Math.max(3, ...view.flat().map(x => nameWidth(labelOf(x)))));
    const { on } = s.roles;
    const l = bestLayout(view.length, Math.max(1, ...view.map(v => v.length)), chars, on);
    const grid = h('div', { className: 'groups-grid' }, ...view.map((list, i) => {
      const name = h('input', { type: 'text', value: s.groups[i].name, maxLength: 10, ariaLabel: `${i + 1}번째 모둠 이름`, title: '눌러서 모둠 이름 바꾸기', dataset: { group: String(i) } });
      name.onchange = () => {
        const groups = load().groups;
        if (groups[i]) groups[i].name = name.value.trim() || `${i + 1}모둠`;
        name.value = groups[i]?.name ?? '';
        set({ groups });
      };
      name.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) name.blur(); };
      const head = h('div', { className: 'groups-head' }, name);
      if (picked && !s.groups[i].ids.includes(picked)) head.append(button('여기로', () => { change(moveId(load().groups, picked, i)); render(); }, { action: 'move' }));
      const names = h('div', { className: 'groups-names' }, ...list.map((x, k) => nameChip(x, l.fs, l.cell, on ? rolesOf(k, list.length, s.roles) : [])));
      names.style.gridTemplateColumns = `repeat(${l.nameCols}, minmax(0, 1fr))`;
      return h('section', { className: `groups-card hand thin c${i % 5}` }, head, names);
    }));
    grid.style.gridTemplateColumns = `repeat(${l.cols}, minmax(0, 1fr))`;

    const inside = new Set(s.groups.flatMap(g => g.ids));
    const out = present().filter(x => !inside.has(x.id));
    const back = button('되돌리기', () => { const last = undo.pop(); if (last) { picked = ''; set({ groups: last }); render(); } }, { icon: 'undo', action: 'undo' });
    back.disabled = !undo.length;
    const turn = button('역할 돌리기', () => { const { roles } = load(); set({ roles: { ...roles, turn: (roles.turn + 1) % 5040 } }); render(); playSound(ctx, 'pop'); }, { icon: 'redo', action: 'turn-roles' });
    const again = button('다시 섞기', shuffleNow, { icon: 'group', kind: 'primary', action: 'shuffle' });
    const foot = h('div', { className: 'groups-foot' }, again, back, ...(on ? [turn] : []));
    if (picked) foot.append(h('p', {}, '바꿀 친구를 눌러 주세요'));
    else if (!out.length) foot.append(h('p', {}, sizeText(s)));
    if (out.length) foot.append(h('p', {}, '모둠이 없는 친구'), ...out.slice(0, 4).map(x => nameChip(x, 2.4, 9)), ...(out.length > 4 ? [h('p', {}, `외 ${out.length - 4}명`)] : []));
    stage.replaceChildren(h('div', { className: 'groups-layout' }, grid, ...(on ? [legend(s.roles.names)] : []), foot));
  }

  // 역할 이름을 러시아어·베트남어와 함께 알려 주는 줄
  const roleText = (ko: string) => ROLES.find(r => r.ko === ko) ?? { ko, tr: {} };
  const legend = (names: string[]) => h('div', { className: 'groups-legend' }, ...names.map(n => renderMulti(roleText(n), ctx.langs())));

  function openRoles(): void {
    const names = [...load().roles.names];
    const inputs = Array.from({ length: MAX_ROLES }, (_, i) => h('input', { type: 'text', value: names[i] ?? '', maxLength: 6, placeholder: '비워 두기', ariaLabel: `${i + 1}번째 역할`, dataset: { role: String(i) } }));
    const save = (on: boolean) => {
      const list = inputs.map(x => cleanRole(x.value)).filter(Boolean);
      set({ roles: { on, names: list.length ? list : ROLES.map(r => r.ko), turn: load().roles.turn } });
      closeDialog(); render();
    };
    closeDialog = openDialog('모둠 안 역할', h('p', { className: 'hint' }, '이름 아래에 한 가지씩 붙어요. 친구보다 역할이 많으면 한 친구가 둘을 맡아요.'),
      h('div', { className: 'groups-roles' }, ...inputs),
      h('div', { className: 'actions' }, ...(load().roles.on ? [button('역할 없애기', () => save(false), { kind: 'quiet', action: 'roles-off' })] : [button('취소', () => closeDialog(), { kind: 'quiet' })]),
        button('역할 붙이기', () => save(true), { kind: 'primary', icon: 'check', action: 'roles-on' })));
  }

  function openAway(): void {
    const list = h('div', { className: 'groups-away' });
    const draw = () => list.replaceChildren(...ctx.store.get().roster.map(st => {
      const away = isAway(st, today());
      const b = button(`${labelOf(st)}${away ? ' · 결석' : ''}`, () => {
        ctx.store.update(s => { const t = s.roster.find(x => x.id === st.id); if (t) t.away = away ? '' : today(); });
        draw(); render();
        list.querySelector<HTMLElement>(`[data-away="${CSS.escape(st.id)}"]`)?.focus();
      }, { kind: away ? 'primary' : undefined });
      b.dataset.away = st.id;
      b.setAttribute('aria-pressed', String(away));
      return b;
    }));
    draw();
    closeDialog = openDialog('오늘 결석한 친구', h('p', { className: 'hint' }, '누른 친구는 오늘 하루 뽑기와 모둠에서 빠져요.'), list,
      h('div', { className: 'actions' }, button('명단 고치기', () => { closeDialog(); openRosterDialog(ctx, render); }, { kind: 'quiet', action: 'roster' }),
        button('다 했어요', () => closeDialog(), { kind: 'primary', icon: 'check' })));
  }

  // 떨어뜨릴 짝은 이 창에서만 보인다
  function openRules(): void {
    const body = h('div', { className: 'groups-rules' });
    const label = (id: string) => { const st = ctx.store.get().roster.find(x => x.id === id); return st ? labelOf(st) : ''; };
    const pick = (field: string) => h('select', { ariaLabel: field === 'a' ? '첫 번째 친구' : '두 번째 친구', dataset: { field } }, h('option', { value: '' }, '친구 고르기'),
      ...ctx.store.get().roster.map(st => h('option', { value: st.id }, st.name ? `${st.no} ${st.name}` : labelOf(st))));
    const a = pick('a'), b = pick('b');
    const msg = h('p', { className: 'groups-msg', role: 'status' });
    const add = (kind: keyof Rules) => {
      const s = load();
      msg.textContent = '';
      if (!a.value || !b.value || a.value === b.value) { msg.textContent = '서로 다른 친구 두 명을 골라 주세요.'; return; }
      if ([...s.apart, ...s.together].some(p => samePair(p, a.value, b.value))) { msg.textContent = '이미 정한 짝이에요. 바꾸려면 먼저 지워 주세요.'; return; }
      set({ [kind]: [...s[kind], [a.value, b.value]] });
      a.value = b.value = '';
      draw();
    };
    const draw = () => {
      const s = load();
      const part = (kind: keyof Rules, title: string) => h('section', { className: kind }, h('h3', {}, title),
        ...(s[kind].some(p => label(p[0]) && label(p[1])) ? [] : [h('p', {}, '아직 없어요')]),
        ...s[kind].filter(p => label(p[0]) && label(p[1])).map(p => h('div', { className: 'groups-pair' }, `${label(p[0])} · ${label(p[1])}`,
          button('', () => { set({ [kind]: load()[kind].filter(q => !samePair(q, p[0], p[1])) }); draw(); }, { icon: 'close', kind: 'quiet', action: 'pair-remove', title: `${label(p[0])}, ${label(p[1])} 지우기` }))));
      const broken = brokenRules(s.groups, s).filter(x => label(x.pair[0]) && label(x.pair[1]));
      body.replaceChildren(h('div', { className: 'groups-two' }, part('apart', '떨어뜨릴 짝'), part('together', '같이 둘 짝')));
      if (broken.length) body.append(h('div', { className: 'groups-broken' }, h('strong', {}, '지금 모둠이 못 지킨 약속'),
        ...broken.map(x => h('p', {}, `${label(x.pair[0])} · ${label(x.pair[1])} (${x.kind === 'apart' ? '떨어뜨리기' : '같이 두기'}): ${WHY[x.why]}`))));
      renderBar();
    };
    draw();
    closeDialog = openDialog('선생님 창: 짝 정하기',
      h('p', { className: 'hint' }, '짝을 정한 뒤 이대로 섞기를 눌러 주세요.'),
      h('div', { className: 'row' }, a, b),
      h('div', { className: 'row' }, button('떨어뜨리기', () => add('apart'), { icon: 'plus', action: 'add-apart' }), button('같이 두기', () => add('together'), { icon: 'plus', action: 'add-together' })),
      msg, body,
      h('label', { className: 'row' }, h('input', { type: 'checkbox', checked: load().fresh, dataset: { field: 'fresh' }, onchange: e => set({ fresh: (e.target as HTMLInputElement).checked }) }), '지난번(다른 날) 모둠과 되도록 다른 친구끼리'),
      h('div', { className: 'actions' }, button('닫기', () => closeDialog(), { kind: 'quiet' }),
        button('이대로 섞기', () => { shuffleNow(); if (brokenRules(load().groups, load()).length) draw(); else closeDialog(); }, { kind: 'primary', icon: 'group', action: 'rules-shuffle' })));
  }

  function openSaved(): void {
    const d = now();
    const name = h('input', { type: 'text', maxLength: 20, value: `${d.getMonth() + 1}월 ${d.getDate()}일 모둠`, ariaLabel: '보관할 이름', dataset: { field: 'save-name' } });
    const list = h('div', { className: 'groups-saved' });
    const msg = h('p', { className: 'groups-msg', role: 'status' });
    const draw = () => {
      const { saved } = load();
      list.replaceChildren(...(saved.length ? saved.map((x, i) => h('div', { className: 'groups-pair' }, h('span', {}, `${x.name} (${x.groups.length}모둠)`),
        button('열기', () => { change(structuredClone(x.groups)); closeDialog(); render(); }, { action: 'open' }),
        button('', () => { if (confirm(`'${x.name}'을(를) 지울까요?`)) { set({ saved: load().saved.filter((_, k) => k !== i) }); draw(); } }, { icon: 'trash', kind: 'quiet', action: 'saved-remove', title: `${x.name} 지우기` })))
        : [h('p', { className: 'hint' }, '아직 보관한 모둠이 없어요.')]));
    };
    const keep = button('지금 모둠 보관', () => {
      const s = load();
      if (s.saved.length >= MAX_SAVED) { msg.textContent = `${MAX_SAVED}개까지 보관할 수 있어요. 안 쓰는 것을 지워 주세요.`; return; }
      set({ saved: [{ name: name.value.trim() || '모둠', groups: s.groups }, ...s.saved] });
      msg.textContent = '보관했어요.';
      draw();
    }, { kind: 'primary', icon: 'check', action: 'keep' });
    const seated = (kind: 'col' | 'four') => () => {
      const groups = groupsFromSeats(ctx.store.get().tools.seats, present().map(s => s.id), kind);
      if (!groups.length) { msg.textContent = '자리 바꾸기에서 자리를 먼저 정해 주세요.'; return; }
      change(groups); closeDialog(); render();
    };
    keep.disabled = !load().groups.length;
    draw();
    closeDialog = openDialog('모둠 보관함', h('div', { className: 'row' }, name, keep),
      h('div', { className: 'row' }, '지금 자리표로 ', button('분단대로', seated('col'), { icon: 'seat', action: 'seat-col' }), button('앞뒤 네 명씩', seated('four'), { icon: 'seat', action: 'seat-four' })), msg, list,
      h('div', { className: 'actions' }, button('닫기', () => closeDialog(), { kind: 'quiet' })));
  }

  el.replaceChildren(root);
  render();
  const offKey = onActionKey(shuffleNow);
  return () => { offKey(); closeDialog(); el.replaceChildren(); };
}

export default { mount: (el, ctx) => mountGroups(el, ctx) } satisfies FeatureModule;
