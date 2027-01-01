import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 받아쓰기: 번호만 보이는 듣고 쓰기로 시작한다. 미리 보기에서만 전체 문장을 연다.
import type { AppContext, FeatureModule } from '../../core/registry';
import type { Translatable } from '../../core/types';
import { h } from '../../core/dom';
import { splitLines } from '../../core/lines';
import { readTool, writeTool } from '../../core/tools';
import { renderMulti } from '../../i18n/multi';
import { privateView, button, openDialog, segmented, toolFrame } from '../../ui/tool';
import { bindKeys } from '../score/keys';
import { LINE_LEN, LINES_MAX, NAME_LEN, parseDict, setOf, SETS_MAX } from './model';
import { canSpeak, onVoices, speak, stopSpeaking } from './speak';
import '../../ui/foot.css';
import './dictation.css';

type Phase = 'study' | 'write' | 'answer';
const T = {
  listen: { ko: '잘 듣고 써 보세요', tr: { ru: 'Слушай и пиши', vi: 'Nghe và viết nhé' } },
  end: { ko: '다 썼어요. 다시 살펴봐요', tr: { ru: 'Всё! Проверь себя', vi: 'Xong rồi! Kiểm tra lại nhé' } },
} satisfies Record<string, Translatable>;

export function mountDictation(el: HTMLElement, ctx: AppContext): () => void {
  const s = readTool(ctx, 'dictation', parseDict);
  const save = () => writeTool(ctx, 'dictation', s);
  const { root, bar, stage } = toolFrame('dictation', 'dictate', '받아쓰기', ctx);
  let phase: Phase = 'write';
  let at = 0; // 듣고 쓰기: 지금 번호. 줄 수와 같으면 다 쓴 것
  let open = new Set<number>(); // 글이 보이는 줄
  let closeDialog = () => {};
  let space = () => {};
  const lines = () => setOf(s).lines;

  const enter = (p: Phase) => {
    stopSpeaking();
    phase = p; at = 0;
    open = new Set(p === 'study' ? lines().map((_, i) => i) : []);
    build();
  };

  function editDialog(id: string | null) {
    const set = s.sets.find(x => x.id === id);
    const name = h('input', { value: set?.name ?? `${s.sets.length + 1}급`, maxLength: NAME_LEN, dataset: { field: 'name' } });
    const area = h('textarea', { rows: 11, value: set?.lines.join('\n') ?? '', placeholder: '나비가 날아요.\n하늘이 파래요.', dataset: { field: 'lines' } });
    const note = h('p', { className: 'hint', role: 'status' }, `한 줄에 한 문장씩, ${LINES_MAX}줄까지 적어요. 앞에 붙은 번호는 저절로 빠져요.`);
    const actions = h('div', { className: 'actions' });
    if (set && s.sets.length > 1) actions.append(button('지우기', () => {
      if (!confirm(`'${set.name}'을(를) 지울까요?`)) return;
      s.sets = s.sets.filter(x => x !== set);
      s.current = s.sets[0].id;
      save(); closeDialog(); enter('write');
    }, { kind: 'danger', icon: 'trash', action: 'delete-set' }));
    actions.append(button('취소', () => closeDialog(), { kind: 'quiet' }), button('저장', () => {
      const list = splitLines(area.value, LINE_LEN, LINES_MAX);
      if (!list.length) { note.textContent = '문장을 한 줄 넘게 적어 주세요.'; area.focus(); return; }
      const next = { id: set?.id ?? crypto.randomUUID(), name: name.value.trim() || set?.name || `${s.sets.length + 1}급`, lines: list };
      if (set) s.sets[s.sets.indexOf(set)] = next; else s.sets.push(next);
      s.current = next.id;
      save(); closeDialog(); enter('write');
    }, { kind: 'primary', icon: 'check', action: 'save-set' }));
    closeDialog = openDialog(set ? '문장 고치기' : '새 받아쓰기', h('div', { className: 'row' }, h('label', {}, '이름 ', name)), note, area, actions);
  }

  function listStage(): HTMLElement {
    const n = lines().length;
    const box = h('ol', { className: `dict-list hand focal ${n > 5 ? 'two' : ''} ${n > 12 ? 'many' : ''}` });
    box.style.setProperty('--rows', String(n > 5 ? Math.ceil(n / 2) : n));
    lines().forEach((line, i) => {
      const on = open.has(i);
      // 띄어 쓰는 자리 ∨ 표시
      const words = s.spaces ? line.split(' ').flatMap((w, k) => (k ? [h('i', { className: 'dict-gap' }, '∨'), w] : [w])) : [line];
      const b = h('button', { type: 'button', className: `dict-line ${on ? '' : 'closed'}`, dataset: { line: String(i) }, title: on ? '누르면 가려요' : '누르면 보여요',
        onclick: () => { if (on) open.delete(i); else open.add(i); build(); } }, h('b', {}, String(i + 1)), h('span', {}, ...(on ? words : [])));
      b.setAttribute('aria-label', on ? `${i + 1}번 ${line}` : `${i + 1}번 가려짐`);
      box.append(h('li', {}, b));
    });
    return box;
  }

  function writeStage(): HTMLElement {
    const done = at >= lines().length;
    const voice = canSpeak();
    const read = button('읽어 주기', () => { if (!speak(lines()[at], s)) build(); }, { icon: 'speaker', kind: 'primary', action: 'speak' });
    read.disabled = !voice;
    const prev = button('앞 번호', () => { stopSpeaking(); at--; build(); }, { action: 'prev' });
    prev.disabled = at === 0;
    const next = button(at === lines().length - 1 ? '다 썼어요' : '다음 번호', () => { stopSpeaking(); at++; build(); }, { action: 'next', kind: voice ? undefined : 'primary' });
    return h('div', { className: 'dict-write hand focal' },
      h('div', { className: 'dict-dots' }, ...lines().map((_, i) => h('i', { className: i < at ? 'past' : i === at ? 'now' : '' }))),
      done ? h('div', { className: 'dict-finish' }, classFriend(ctx, 'play', 'dictation'), renderMulti(T.end, ctx.langs(), 'dict-end')) : h('div', { className: 'dict-no' }, h('strong', {}, String(at + 1)), '번'),
      ...(done ? [] : [renderMulti(T.listen, ctx.langs(), 'dict-say')]),
      h('div', { className: 'dict-go' }, prev, ...(done ? [button('답 맞추기', () => enter('answer'), { kind: 'primary', icon: 'check', action: 'to-answer' })] : [read, next])));
  }

  function build() {
    const pickSet = h('select', { ariaLabel: '받아쓰기 고르기', dataset: { field: 'set' }, onchange: () => { s.current = pickSet.value; save(); enter('write'); } },
      ...s.sets.map(x => h('option', { value: x.id, selected: x.id === s.current }, x.name)));
    const add = button('새로 만들기', () => editDialog(null), { icon: 'plus', action: 'new-set' });
    add.disabled = s.sets.length >= SETS_MAX;
    bar.replaceChildren(segmented('순서', [['study', '미리 보기'], ['write', '듣고 쓰기'], ['answer', '답 맞추기']] as const, phase, enter),
      pickSet, button('고치기', () => privateView('문장 고치기', () => editDialog(s.current)), { icon: 'pencil', action: 'edit-set' }), add);

    const foot = h('div', { className: 'foot' });
    space = () => {};
    if (phase === 'write') {
      const slow = h('input', { type: 'checkbox', checked: s.slow, onchange: () => { s.slow = slow.checked; save(); } });
      foot.append(segmented('읽는 횟수', [['1', '한 번'], ['2', '두 번'], ['3', '세 번']] as const, String(s.times) as '1', v => { s.times = Number(v) as 1; save(); build(); }),
        h('label', {}, slow, '천천히'),
        h('span', { className: 'foot-note' }, canSpeak() ? 'Space 키를 누르면 읽어 줘요' : '이 컴퓨터에 한국어 목소리가 없어요. 선생님이 읽어 주세요.'));
      space = () => { if (at < lines().length) speak(lines()[at], s); };
    } else {
      const all = open.size === lines().length;
      const spaces = h('input', { type: 'checkbox', checked: s.spaces, dataset: { field: 'spaces' }, onchange: () => { s.spaces = spaces.checked; save(); build(); } });
      foot.append(button(all ? '모두 가리기' : '모두 보기', () => { open = new Set(all ? [] : lines().map((_, i) => i)); build(); }, { action: 'toggle-all' }),
        h('label', {}, spaces, '띄어쓰기 ∨ 표시'), h('span', { className: 'foot-note' }, '줄을 누르면 가리거나 보여요. Space 키는 다음 줄을 보여 줘요.'));
      space = () => { const i = lines().findIndex((_, k) => !open.has(k)); if (i >= 0) { open.add(i); build(); } };
    }
    stage.replaceChildren(phase === 'write' ? writeStage() : listStage(), foot);
  }

  enter('write');
  el.replaceChildren(root);
  const unbind = bindKeys(root, () => ({ space: () => space() }));
  const offVoices = onVoices(() => { if (phase === 'write') build(); });
  return () => { unbind(); offVoices(); stopSpeaking(); closeDialog(); el.replaceChildren(); };
}

export default { mount: mountDictation } satisfies FeatureModule;
