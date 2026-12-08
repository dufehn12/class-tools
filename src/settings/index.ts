import type { AppContext, FeatureModule } from '../core/registry';
import type { Settings, Subject, Phrase, Weekday } from '../core/types';
import { h } from '../core/dom';
import { defaultSettings, exportSettings, importSettings, ImportError } from '../core/storage';
import { DEFAULT_BELL } from '../data/bell';
import { LANGUAGES } from '../i18n/languages';
import { THEMES } from '../features/noise/themes';
import { sortedBell } from '../features/break/schedule';
import './settings.css';

const DAYS: [Weekday, string][] = [[1, '월'], [2, '화'], [3, '수'], [4, '목'], [5, '금']];

const addMinutes = (hm: string, min: number) => {
  const t = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) + min;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

function mount(el: HTMLElement, ctx: AppContext): () => void {
  const page = h('div', { className: 'settings' });
  el.append(page);
  let importMsg = '';
  const save = (fn: (s: Settings) => void) => ctx.store.update(fn);

  // 교시 수를 바꾸면 요일별 시간표 칸 수도 맞춘다
  const setBell = (s: Settings, bell: Settings['bellSchedule']) => {
    s.bellSchedule = sortedBell(bell);
    for (const [d] of DAYS) {
      const row = s.timetable[d].slice(0, bell.length);
      while (row.length < bell.length) row.push(null);
      s.timetable[d] = row;
    }
  };

  const section = (title: string, ...kids: (Node | string)[]) => h('section', {}, h('h2', {}, title), ...kids);

  const languages = (s: Settings) => section('언어 (한국어 아래에 함께 표시)',
    ...LANGUAGES.map(l => h('label', { className: 'check' },
      h('input', { type: 'checkbox', checked: s.languages.includes(l.code), dataset: { lang: l.code },
        onchange: e => save(st => {
          const on = (e.target as HTMLInputElement).checked;
          st.languages = on ? [...st.languages, l.code] : st.languages.filter(c => c !== l.code);
        }) }),
      h('img', { className: 'flag', src: l.flag, alt: '' }), l.name)));

  const bell = (s: Settings) => {
    const rows = s.bellSchedule.map((p, i) => {
      const row = h('div', { className: 'row', dataset: { periodRow: String(i) } });
      const label = h('input', { value: p.label, dataset: { field: 'label' } });
      const start = h('input', { type: 'time', value: p.start, dataset: { field: 'start' } });
      const end = h('input', { type: 'time', value: p.end, dataset: { field: 'end' } });
      row.onchange = () => {
        if (!start.value || !end.value || start.value >= end.value) return row.classList.add('invalid');
        save(st => setBell(st, st.bellSchedule.map((q, j) => (j === i ? { label: label.value.trim() || q.label, start: start.value, end: end.value } : q))));
      };
      const del = h('button', { dataset: { action: 'delete' }, onclick: () => save(st => {
        st.bellSchedule.splice(i, 1);
        for (const [d] of DAYS) st.timetable[d].splice(i, 1);
      }) }, '삭제');
      row.append(label, start, '~', end, del);
      return row;
    });
    const add = h('button', { dataset: { action: 'add-period' }, onclick: () => save(st => {
      const last = st.bellSchedule.at(-1);
      const startAt = last ? addMinutes(last.end, 10) : '09:00';
      setBell(st, [...st.bellSchedule, { label: `${st.bellSchedule.length + 1}교시`, start: startAt, end: addMinutes(startAt, 40) }]);
    }) }, '+ 교시 추가');
    const reset = h('button', { onclick: () => confirm('시정표를 기본값으로 되돌릴까요?') && save(st => setBell(st, structuredClone(DEFAULT_BELL))) }, '기본값');
    return section('시정표', ...rows, h('div', { className: 'row' }, add, reset));
  };

  const timetable = (s: Settings) => {
    const table = h('table', { className: 'timetable' },
      h('tr', {}, h('th'), ...DAYS.map(([, name]) => h('th', {}, name))),
      ...s.bellSchedule.map((p, i) => h('tr', {}, h('th', {}, p.label), ...DAYS.map(([d]) => h('td', {},
        h('select', { dataset: { day: String(d), period: String(i) }, onchange: e => save(st => {
          st.timetable[d][i] = (e.target as HTMLSelectElement).value || null;
        }) },
          h('option', { value: '' }, '(없음)'),
          ...s.subjects.map(sub => h('option', { value: sub.id, selected: s.timetable[d][i] === sub.id }, sub.ko))))))));
    return section('주간 시간표 (쉬는 시간에 다음 과목 책이 미리 골라져요)', table);
  };

  // 과목·문구 목록 편집 (한국어 + 켜 둔 언어 번역)
  function list<T extends Subject | Phrase>(title: string, kind: 'subject' | 'phrase', items: T[],
    remove: (st: Settings, id: string) => void, make: (ko: string) => T, getList: (st: Settings) => T[]) {
    const langs = ctx.langs();
    const rows = items.map(item => {
      const edit = (fn: (it: T) => void) => save(st => { const it = getList(st).find(x => x.id === item.id); if (it) fn(it); });
      const row = h('div', { className: 'row', dataset: { [`${kind}Row`]: item.id } });
      if ('icon' in item) row.append(h('input', { className: 'icon-input', value: item.icon, onchange: e => edit(it => { (it as Phrase).icon = (e.target as HTMLInputElement).value.trim() || '📌'; }) }));
      row.append(h('input', { value: item.ko, dataset: { field: 'ko' }, onchange: e => {
        const v = (e.target as HTMLInputElement).value.trim();
        v ? edit(it => { it.ko = v; }) : ((e.target as HTMLInputElement).value = item.ko);
      } }));
      for (const code of langs) row.append(h('input', { value: item.tr[code] ?? '', lang: code, dataset: { field: `tr-${code}` },
        placeholder: LANGUAGES.find(l => l.code === code)?.name ?? code,
        onchange: e => edit(it => { const v = (e.target as HTMLInputElement).value.trim(); v ? (it.tr[code] = v) : delete it.tr[code]; }) }));
      if (item.id !== 'toilet') row.append(h('button', { dataset: { action: 'delete' }, onclick: () => save(st => remove(st, item.id)) }, '삭제'));
      return row;
    });
    const input = h('input', { placeholder: '새 항목 (한국어)' });
    const add = h('button', { onclick: () => { const v = input.value.trim(); if (v) save(st => { getList(st).push(make(v)); }); } }, '+ 추가');
    return section(title, ...rows, h('div', { className: 'row' }, input, add));
  }

  const noise = (s: Settings) => section('소음 화면',
    h('label', { className: 'row' }, '테마 ', h('select', { onchange: e => save(st => { st.noise.theme = (e.target as HTMLSelectElement).value; }) },
      ...THEMES.map(t => h('option', { value: t.id, selected: s.noise.theme === t.id }, t.title.ko)))),
    h('label', { className: 'row' }, '시끄러움 기준 (왼쪽일수록 예민함) ',
      h('input', { type: 'range', min: '-60', max: '-10', step: '1', value: String(s.noise.thresholdDb),
        onchange: e => save(st => { st.noise.thresholdDb = Number((e.target as HTMLInputElement).value); }) })),
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.noise.showNumber,
      onchange: e => save(st => { st.noise.showNumber = (e.target as HTMLInputElement).checked; }) }), '구석에 소음 숫자 작게 보이기'));

  const brk = (s: Settings) => section('쉬는 시간',
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.break.chime,
      onchange: e => save(st => { st.break.chime = (e.target as HTMLInputElement).checked; }) }), '끝날 때 알림음 (기본: 꺼짐)'));

  const backup = (s: Settings) => {
    const file = h('input', { type: 'file', accept: '.json,application/json' });
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        ctx.store.replace(importSettings(await f.text()));
        importMsg = '설정을 불러왔어요.';
      } catch (e) {
        importMsg = e instanceof ImportError ? e.message : '파일을 읽지 못했어요.';
      }
      render();
    };
    const exp = h('button', { onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([exportSettings(s)], { type: 'application/json' })),
        download: `class-tools-settings-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      URL.revokeObjectURL(a.href);
    } }, '설정 파일 내보내기');
    const reset = h('button', { className: 'danger', onclick: () => confirm('모든 설정을 처음 상태로 되돌릴까요?') && ctx.store.replace(defaultSettings()) }, '모두 초기화');
    return section('백업 (교실·PC를 옮길 때)', h('div', { className: 'row' }, exp, h('label', { className: 'file' }, '설정 파일 가져오기 ', file), reset),
      importMsg ? h('p', { className: 'import-msg' }, importMsg) : '');
  };

  const render = () => {
    const s = ctx.store.get();
    const top = page.scrollTop;
    page.replaceChildren(h('h1', {}, '⚙️ 설정'),
      languages(s), bell(s), timetable(s),
      list('과목·책 목록', 'subject', s.subjects,
        (st, id) => { st.subjects = st.subjects.filter(x => x.id !== id); for (const [d] of DAYS) st.timetable[d] = st.timetable[d].map(v => (v === id ? null : v)); },
        ko => ({ id: `subj-${Date.now()}`, ko, tr: {} }), st => st.subjects),
      list('쉬는 시간 할 일 문구', 'phrase', s.phrases,
        (st, id) => { st.phrases = st.phrases.filter(x => x.id !== id); st.lastExtras = st.lastExtras.filter(x => x !== id); },
        ko => ({ id: `custom-${Date.now()}`, icon: '📌', ko, tr: {}, custom: true }), st => st.phrases),
      noise(s), brk(s), backup(s));
    page.scrollTop = top;
  };

  render();
  return ctx.store.subscribe(render);
}

export default { mount } satisfies FeatureModule;
