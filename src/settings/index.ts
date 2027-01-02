// 설정 화면의 칸들. 탭·찾기·다시 그리기는 frame.ts
import type { AppContext, FeatureModule } from '../core/registry';
import type { Settings, Subject, Phrase, Weekday } from '../core/types';
import { h } from '../core/dom';
import { defaultSettings, importSettings, ImportError } from '../core/storage';
import { DEFAULT_BELL } from '../data/bell';
import { LANGUAGES } from '../i18n/languages';
import { THEMES } from '../features/noise/themes';
import { FONTS, DEFAULT_FONT, fontStack } from '../data/fonts';
import { LOOKS, lookOf } from '../data/looks';
import { searchSchools, cityFromAddress, locate, type SchoolHit } from '../dashboard/data';
import { parseDays, type ParsedDay } from '../dashboard/parseDays';
import { ymd } from '../dashboard/day';
import { FRIENDS, MASCOTS, PORTRAITS, mascotSvg } from '../ui/mascots';
import { iconEl } from '../ui/icons';
import { DEFAULT_MESSAGES } from '../data/messages';
import { backupJson, backupState, connectBackupFile, createBackupFile, resumeBackup, BACKUP_EVENT } from '../core/backup';
import { loadNotices, importNotices } from '../features/notice/store';
import { FEATURES } from '../features';
import { isAway, labelOf } from '../core/roster';
import { openRosterDialog } from '../ui/tool';
import { playSound } from '../ui/sound';
import { ALLERGENS, watchedAllergens } from '../data/allergens';
import { ownPhrases, phraseKey, setPhrase, translate } from '../i18n/phrasebook';
import { findSubject, parseTimetable, type PastedTable } from './parseTimetable';
import { createFrame, type SectionDef } from './frame';
import './settings.css';

const MAX_FAVORITES = 5; // 첫 화면 도구 줄에 들어가는 수
const DAYS: [Weekday, string][] = [[1, '월'], [2, '화'], [3, '수'], [4, '목'], [5, '금']];

const addMinutes = (hm: string, min: number) => {
  const t = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) + min;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<any> }>;

function mount(el: HTMLElement, ctx: AppContext, fetchFn: Fetch = u => fetch(u)): () => void {
  let importMsg = '';
  let schoolHits: SchoolHit[] | null = null;
  let schoolMsg = '';
  const draft: Record<string, string> = {}; // 아직 넣지 않은 글: 칸을 다시 그려도 남는다
  let tableDraft: PastedTable | null = null;
  let dayDraft: (ParsedDay & { pick: boolean })[] | null = null;
  const keep = <E extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(key: string, input: E): E => {
    if (draft[key]) input.value = draft[key];
    input.addEventListener('input', () => { draft[key] = input.value; });
    return input;
  };

  // 시정표를 시각 순서로 맞추고, 시간표의 과목도 자기 교시를 따라 옮긴다
  const setBell = (s: Settings, bell: Settings['bellSchedule']) => {
    const order = bell.map((p, i) => ({ p, i })).sort((a, b) => a.p.start.localeCompare(b.p.start));
    s.bellSchedule = order.map(x => x.p);
    for (const [d] of DAYS) { const row = s.timetable[d]; s.timetable[d] = order.map(x => row[x.i] ?? null); }
  };

  const hint = (text: string) => h('p', { className: 'hint' }, text);
  const onEnter = (input: HTMLInputElement, run: () => void) => { input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) run(); }; };

  const frame = createFrame(el, ctx, ({ save, erase, rebuild, say }) => {
  // 우리 반: 이름 + 학교(급식·날씨용)
  const classroom = (s: Settings) => {
    const name = h('input', { value: s.classroom.name, placeholder: '예: 2학년 3반', dataset: { field: 'class-name' },
      onchange: () => save(st => { st.classroom.name = name.value.trim() || '우리 반'; }) });
    const q = keep('school', h('input', { placeholder: '학교 이름 (예: 한빛초)', dataset: { field: 'school-query' } }));
    const run = async () => {
      const name = q.value.trim();
      if (!name) return q.focus();
      draft.school = name;
      schoolMsg = '찾는 중…'; schoolHits = null; rebuild('class');
      try { schoolHits = await searchSchools(name, fetchFn); schoolMsg = schoolHits.length ? '' : '그런 이름의 학교가 없어요.'; }
      catch { schoolMsg = '학교를 찾지 못했어요. 인터넷 연결을 확인해 주세요.'; }
      rebuild('class');
    };
    onEnter(q, run);
    const pick = async (hit: SchoolHit) => {
      schoolMsg = '위치 찾는 중…'; rebuild('class');
      const city = cityFromAddress(hit.address);
      const pos = await locate(city, fetchFn).catch(() => null);
      save(st => { st.school = { name: hit.name, office: hit.office, code: hit.code, city, lat: pos?.lat ?? 0, lon: pos?.lon ?? 0 }; });
      schoolHits = null; draft.school = '';
      schoolMsg = pos ? '' : '학교는 골랐지만 날씨 위치를 찾지 못했어요. 급식만 나와요.';
      rebuild('class');
    };
    const current = s.school.code
      ? h('p', { className: 'school-now' }, iconEl('school'), h('b', {}, s.school.name), ` · 날씨 지역: ${s.school.city || '-'}`)
      : h('p', { className: 'hint' }, '학교를 고르면 첫 화면에 그 학교 급식과 그 지역 날씨가 나와요.');
    const grade = h('select', { dataset: { field: 'grade' }, onchange: () => save(st => { st.classroom.grade = Number(grade.value); }) },
      ...[0, 1, 2, 3, 4, 5, 6].map(g => h('option', { value: String(g), selected: s.classroom.grade === g }, g ? `${g}학년` : '고르지 않음')));
    return [
      h('label', { className: 'row' }, '반 이름 ', name),
      h('label', { className: 'row' }, '학년 (학사일정에서 우리 학년 행사만) ', grade),
      current,
      h('div', { className: 'row' }, q, h('button', { className: 'btn', dataset: { action: 'search-school' }, onclick: run }, iconEl('search'), '학교 찾기')),
      schoolMsg ? h('p', { className: 'hint' }, schoolMsg) : '',
      schoolHits?.length ? h('div', { className: 'school-hits' }, ...schoolHits.map(hit =>
        h('button', { className: 'school-hit', dataset: { school: hit.code }, onclick: () => pick(hit) }, h('b', {}, hit.name), h('span', {}, hit.address)))) : ''];
  };

  // 처음 준비: 새 컴퓨터에서 무엇을 채우면 되는지. 누르면 그 칸이 있는 탭으로 간다
  const setup = (s: Settings) => {
    const steps: [done: boolean, name: string, note: string, tab: string][] = [
      [!!s.school.code, '학교 고르기', '급식과 날씨가 나와요', 'class'],
      [Object.values(s.timetable).flat().some(Boolean), '시간표 넣기', '표에서 붙여 넣을 수 있어요', 'day'],
      [s.roster.length > 0, '명단 넣기', '뽑기, 모둠, 자리에서 써요', 'class'],
      [backupState().state === 'ok', '백업 파일 연결', '다른 컴퓨터에서도 이어 써요', 'backup'],
    ];
    const jump: Record<string, string> = { '학교 고르기': 'class', '시간표 넣기': 'timetable', '명단 넣기': 'roster', '백업 파일 연결': 'backup' };
    const left = steps.filter(x => !x[0]).length;
    return [hint(left ? '설정은 이 컴퓨터에만 저장돼요. 다른 컴퓨터에서 쓰던 것이 있으면 백업 파일을 불러오면 한 번에 끝나요.' : '준비가 다 됐어요.'),
      h('div', { className: 'setup-steps' }, ...steps.map(([done, name, note, tab]) => h('button', { className: `btn setup-step${done ? ' done' : ''}`, dataset: { setup: jump[name] }, onclick: () => {
        el.querySelector<HTMLElement>(`[data-tab="${tab}"]`)?.click();
        el.querySelector<HTMLElement>(`[data-section="${jump[name]}"]`)?.scrollIntoView?.({ block: 'start' });
      } }, iconEl(done ? 'check' : 'plus'), h('span', {}, h('b', {}, name), h('small', {}, done ? '했어요' : note)))))];
  };

  // 급식 알레르기: 번호만 고른다. 누구의 것인지는 화면에도 저장값에도 남기지 않는다
  const allergy = (s: Settings) => {
    const on = watchedAllergens(s);
    return [hint('고른 재료가 든 음식 옆에 첫 화면에서 재료 이름을 붙여 보여요. 학생 이름은 적지 않아요. 학교가 급식표에 번호를 안 적은 날도 있으니 급식 안내문을 꼭 함께 확인해 주세요.'),
      h('div', { className: 'roster-chips' }, ...ALLERGENS.map((name, i) => {
        const n = i + 1;
        const b = h('button', { className: 'chip', dataset: { allergen: String(n) }, onclick: () => save(st => {
          const now = watchedAllergens(st);
          st.tools.allergy = { watch: now.includes(n) ? now.filter(x => x !== n) : [...now, n] };
        }) }, h('span', { className: 'no' }, String(n)), name);
        b.setAttribute('aria-pressed', String(on.includes(n)));
        return b;
      }))];
  };

  // 우리 반 번역: 한마디·매주 안내·알림장·하루 습관·질문에서 같은 문장이면 번역이 붙는다
  const phrasebook = (s: Settings) => {
    const langs = ctx.langs();
    const own = ownPhrases(s);
    const used = [...s.message.defaults, ...s.weekly.map(w => w.text)];
    const habits = s.tools.routine as { sets?: Record<string, unknown> } | undefined;
    for (const list of Object.values(habits?.sets ?? {})) if (Array.isArray(list)) used.push(...list.filter((x): x is string => typeof x === 'string'));
    const asked = (s.tools.question as { mine?: unknown } | undefined)?.mine;
    if (Array.isArray(asked)) used.push(...asked.filter((x): x is string => typeof x === 'string'));
    const seen = new Set<string>();
    const missing = used.filter(ko => { const k = phraseKey(ko); return k && !seen.has(k) && !!seen.add(k) && langs.some(l => !translate(s, ko).tr[l]); }).slice(0, 12);
    const fields = (ko: string, tr: Record<string, string>) => langs.map(code => h('input', { value: tr[code] ?? '', lang: code, dataset: { field: `tr-${code}` }, placeholder: LANGUAGES.find(l => l.code === code)?.name ?? code,
      onchange: e => save(st => setPhrase(st, ko, { ...translate(st, ko).tr, [code]: (e.target as HTMLInputElement).value })) }));
    const ko = keep('phrase-ko', h('input', { placeholder: '새 문장 (한국어)', dataset: { field: 'phrase-ko' } }));
    const trs = langs.map(code => keep(`phrase-${code}`, h('input', { lang: code, placeholder: LANGUAGES.find(l => l.code === code)?.name ?? code, dataset: { field: `phrase-${code}` } })));
    const add = () => {
      const text = ko.value.trim(), tr = Object.fromEntries(langs.map((l, i) => [l, trs[i].value]));
      if (!text) return ko.focus();
      if (!Object.values(tr).some(v => v.trim())) return trs[0]?.focus();
      for (const k of ['phrase-ko', ...langs.map(l => `phrase-${l}`)]) draft[k] = '';
      ko.value = ''; trs.forEach(i => { i.value = ''; });
      save(st => setPhrase(st, text, tr));
    };
    if (!langs.length) return [hint("'우리 반' 탭에서 함께 보여 줄 언어를 켜면 쓸 수 있어요.")];
    return [hint('선생님 한마디, 매주 안내, 알림장, 하루 습관, 오늘의 질문에서 같은 문장이 나오면 이 번역이 함께 보여요. 자주 쓰는 문장 여러 개는 처음부터 들어 있어요.'),
      missing.length ? h('h3', {}, '아직 번역이 없는 문장') : '',
      ...missing.map(m => h('div', { className: 'row item', dataset: { missing: m } }, h('span', { className: 'phrase-ko' }, m), ...fields(m, translate(s, m).tr))),
      own.length ? h('h3', {}, '적어 둔 번역') : '',
      ...own.map(x => h('div', { className: 'row item', dataset: { phraseOwn: x.ko } }, h('span', { className: 'phrase-ko' }, x.ko), ...fields(x.ko, x.tr),
        h('button', { dataset: { action: 'delete-phrase' }, onclick: () => { if (confirm(`"${x.ko}" 번역을 지울까요?`)) save(st => setPhrase(st, x.ko, {})); } }, '삭제'))),
      h('div', { className: 'row item' }, ko, ...trs, h('button', { dataset: { action: 'add-phrase-tr' }, onclick: add }, '+ 추가'))];
  };

  // 캐릭터: 날마다 바꾸기 또는 하나 고정
  const mascots = (s: Settings) => {
    const card = (id: string, label: string, art: string) => {
      const b = h('button', { className: 'mascot-option' + (s.mascot === id ? ' selected' : ''), dataset: { mascot: id },
        onclick: () => save(st => { st.mascot = id; }) });
      b.setAttribute('aria-pressed', String(s.mascot === id));
      b.innerHTML = art;
      b.append(h('span', {}, label));
      return b;
    };
    const preview = h('div', { className: 'mascot-poses' });
    if ([...FRIENDS, ...PORTRAITS].some(m => m.id === s.mascot)) {
      const labels = { read: '책 읽기', play: '신나요', sit: '바른 자세', quiet: '쉿' };
      for (const pose of ['read', 'play', 'sit', 'quiet'] as const) {
        const item = h('div', {});
        item.innerHTML = mascotSvg(s.mascot, { pose });
        item.append(h('span', {}, labels[pose]));
        preview.append(item);
      }
    }
    return [hint(`한 친구를 고정하거나, ${PORTRAITS.length}종 친구를 하루씩 돌아가며 볼 수 있어요. 동물 친구 5종은 도구마다 달라요.`), h('div', { className: 'mascot-grid' },
      card('friends', '동물 친구 5종', '<span class="mascot-daily">' + MASCOTS.slice(0, 3).map(m => mascotSvg(m.id)).join('') + '</span>'),
      card('portraits', `새 친구 ${PORTRAITS.length}종`, '<span class="mascot-daily">' + PORTRAITS.slice(0, 3).map(m => mascotSvg(m.id)).join('') + '</span>'),
      card('daily', '날마다 바꾸기', '<span class="mascot-daily">' + MASCOTS.slice(-3).map(m => mascotSvg(m.id, {})).join('') + '</span>'),
      ...MASCOTS.map(m => card(m.id, m.name, mascotSvg(m.id, {})))), preview];
  };

  // 선생님 한마디 기본 문구: 한 줄에 하나
  const messages = (s: Settings) => {
    const area = h('textarea', { value: s.message.defaults.join('\n'), rows: 6, dataset: { field: 'default-messages' },
      onchange: () => save(st => { st.message.defaults = area.value.split('\n').map(x => x.trim()).filter(Boolean); }) });
    return [
      h('p', { className: 'hint' }, '그날 쓴 한마디가 없으면 이 문구들이 날마다 돌아가며 보여요. 한 줄에 하나씩 쓰세요. 오늘의 한마디는 첫 화면에서 눌러서 바로 써요.'),
      area,
      h('div', { className: 'row' }, h('button', { className: 'btn', onclick: () => confirm('기본 문구를 처음 것으로 되돌릴까요?') && save(st => { st.message.defaults = [...DEFAULT_MESSAGES]; }) }, '처음 문구로'))];
  };

  // 화풍: 카드 안 작은 '지금' 칸이 그 화풍의 색으로 보인다
  const looks = (s: Settings) => [hint('누르면 바로 바뀌어요. 첫 화면과 모든 도구에 함께 적용돼요.'), h('div', { className: 'look-grid' },
    ...LOOKS.map(l => {
      const on = lookOf(s.look) === l.id;
      const card = h('button', { className: 'look-option' + (on ? ' selected' : ''), dataset: { lookId: l.id }, onclick: () => save(st => { st.look = l.id; }) },
        h('span', { className: 'look-sample hand focal', dataset: { look: l.id } }, h('small', {}, '지금은 2교시'), h('b', {}, '수학')),
        h('span', { className: 'look-name' }, l.name), h('span', { className: 'look-note' }, l.note));
      card.setAttribute('aria-pressed', String(on));
      return card;
    }))];

  // 글꼴: 각 카드를 그 글꼴로 미리 보여 준다
  const fonts = (s: Settings) => {
    const current = FONTS.some(f => f.id === s.font) ? s.font : DEFAULT_FONT;
    return [hint('화면 전체 글씨가 바뀌어요.'), h('div', { className: 'font-grid' },
      ...FONTS.map(f => {
        const btn = h('button', { className: 'font-option' + (f.id === current ? ' selected' : ''), dataset: { font: f.id },
          onclick: () => save(st => { st.font = f.id; }) },
          h('span', { className: 'font-sample' }, '가나다 123'),
          h('span', { className: 'font-name' }, f.name),
          h('span', { className: 'font-note' }, f.note));
        btn.style.fontFamily = fontStack(f.id);
        btn.setAttribute('aria-pressed', String(f.id === current));
        return btn;
      }))];
  };

  const languages = (s: Settings) => [hint('아이들에게 보이는 말은 한국어 아래에 함께 보여 줘요.'),
    ...LANGUAGES.map(l => h('label', { className: 'check', lang: l.code },
      h('input', { type: 'checkbox', checked: s.languages.includes(l.code), dataset: { lang: l.code },
        onchange: e => save(st => {
          const on = (e.target as HTMLInputElement).checked;
          st.languages = on ? [...st.languages, l.code] : st.languages.filter(c => c !== l.code);
        }) }),
      h('img', { className: 'flag', src: l.flag, alt: '' }), l.name))];

  const bell = (s: Settings) => {
    const rows = s.bellSchedule.map((p, i) => {
      const row = h('div', { className: 'row', dataset: { periodRow: String(i) } });
      const label = h('input', { value: p.label, dataset: { field: 'label' } });
      const start = h('input', { type: 'time', value: p.start, dataset: { field: 'start' } });
      const end = h('input', { type: 'time', value: p.end, dataset: { field: 'end' } });
      row.onchange = () => {
        if (!start.value || !end.value || start.value >= end.value) return row.classList.add('invalid');
        row.classList.remove('invalid');
        save(st => setBell(st, st.bellSchedule.map((q, j) => (j === i ? { label: label.value.trim() || q.label, start: start.value, end: end.value } : q))));
      };
      const del = h('button', { dataset: { action: 'delete' }, onclick: () => erase(`${p.label}`, st => {
        st.bellSchedule.splice(i, 1);
        for (const [d] of DAYS) st.timetable[d].splice(i, 1);
      }) }, '삭제');
      label.ariaLabel = '교시 이름'; start.ariaLabel = '시작'; end.ariaLabel = '끝';
      row.append(label, start, '~', end, del, h('span', { className: 'row-error' }, '시작이 끝보다 빨라야 해요'));
      return row;
    });
    const add = h('button', { dataset: { action: 'add-period' }, onclick: () => save(st => {
      const last = st.bellSchedule.at(-1);
      const startAt = last ? addMinutes(last.end, 10) : '09:00';
      setBell(st, [...st.bellSchedule, { label: `${st.bellSchedule.length + 1}교시`, start: startAt, end: addMinutes(startAt, 40) }]);
    }) }, '+ 교시 추가');
    const reset = h('button', { onclick: () => confirm('시정표를 기본값으로 되돌릴까요?') && save(st => setBell(st, structuredClone(DEFAULT_BELL))) }, '기본값');
    return [...rows, h('div', { className: 'row' }, add, reset)];
  };

  const timetable = (s: Settings) => {
    const options = (value: string | null) => {
      const option = (sub: Settings['subjects'][number]) => h('option', { value: sub.id, selected: value === sub.id }, sub.ko);
      if (s.classroom.grade !== 2) return s.subjects.map(option);
      const common = ['korean', 'korean-act', 'math', 'math-work', 'activity'];
      const books = ['me', 'nature', 'village', 'world', 'season', 'figure', 'things', 'memory'];
      const group = (label: string, pick: (id: string) => boolean) =>
        h('optgroup', { label }, ...s.subjects.filter(sub => pick(sub.id)).map(option));
      return [group('2학년 과목', id => common.includes(id)), group('2학년 통합', id => books.includes(id)),
        group('다른 과목과 직접 넣은 과목', id => !common.includes(id) && !books.includes(id))].filter(g => g.childElementCount);
    };
    const table = h('table', { className: 'timetable' },
      h('tr', {}, h('th'), ...DAYS.map(([, name]) => h('th', {}, name))),
      ...s.bellSchedule.map((p, i) => h('tr', {}, h('th', {}, p.label), ...DAYS.map(([d]) => h('td', {},
        h('select', { ariaLabel: `${DAYS[d - 1][1]}요일 ${p.label}`, dataset: { day: String(d), period: String(i) }, onchange: e => save(st => {
          st.timetable[d][i] = (e.target as HTMLSelectElement).value || null;
        }) },
          h('option', { value: '' }, '(없음)'),
          ...options(s.timetable[d][i])))))));
    // 엑셀·한글 표를 붙여 넣으면 알아듣고, 확인한 뒤에 한꺼번에 넣는다
    const text = keep('table', h('textarea', { rows: 4, dataset: { field: 'table-text' }, placeholder: '엑셀이나 한글 파일의 시간표에서 월~금 칸을 복사해 여기에 붙여 넣어 주세요' }));
    const read = h('button', { className: 'btn', dataset: { action: 'parse-table' }, onclick: () => {
      draft.table = text.value;
      tableDraft = parseTimetable(text.value, ctx.store.get().subjects);
      rebuild('timetable');
    } }, '알아보기');
    const drop = () => { tableDraft = null; draft.table = ''; };
    const put = h('button', { className: 'btn primary', dataset: { action: 'apply-table' }, onclick: () => {
      const got = tableDraft!;
      drop();
      save(st => {
        got.fresh.forEach((ko, i) => st.subjects.push({ id: `subj-${Date.now()}-${i}`, ko, tr: {} }));
        const n = st.bellSchedule.length;
        for (const [d] of DAYS) st.timetable[d] = Array.from({ length: n }, (_, i) => { const name = got.rows[i]?.[d - 1]; return name ? findSubject(name, st.subjects)?.id ?? null : null; });
      });
      rebuild('timetable');
    } }, iconEl('check'), '이대로 넣기');
    const got = tableDraft;
    const preview = !got ? [] : !got.rows.length ? [hint('시간표를 알아보지 못했어요. 월~금 칸을 표에서 그대로 복사해 주세요.')] : [
      hint('이렇게 알아들었어요. 넣으면 지금 주간 시간표가 모두 이것으로 바뀌어요.'),
      h('table', { className: 'timetable paste' }, h('tr', {}, h('th'), ...DAYS.map(([, name]) => h('th', {}, name))),
        ...got.rows.map((row, i) => h('tr', {}, h('th', {}, s.bellSchedule[i]?.label ?? '넘침'), ...row.map(c => h('td', {}, c ?? '—'))))),
      got.fresh.length ? hint(`과목 목록에 새로 넣을 이름: ${got.fresh.join(', ')} (번역은 도구 탭의 '과목·책 목록'에서 적을 수 있어요)`) : '',
      got.rows.length > s.bellSchedule.length ? hint(`시정표가 ${s.bellSchedule.length}교시까지라 그 뒤 줄은 빠져요. 먼저 시정표에 교시를 더해 주세요.`) : '',
      h('div', { className: 'row' }, put, h('button', { className: 'btn quiet', onclick: () => { drop(); rebuild('timetable'); } }, '그만두기'))];
    return [hint('쉬는 시간에 다음 과목 책이 미리 골라져요. 1교시부터 채우고 뒤를 비워 두면, 그날은 거기까지만 수업하는 날로 봐요. 하루만 바꿀 때는 첫 화면 시간표의 "하루만 바꾸기"를 눌러요.'), table,
      h('h3', {}, '표에서 붙여 넣기'), text, h('div', { className: 'row' }, read), ...preview];
  };

  // 과목·문구 목록 편집 (한국어 + 켜 둔 언어 번역)
  function list<T extends Subject | Phrase>(kind: 'subject' | 'phrase', items: T[],
    remove: (st: Settings, id: string) => void, make: (ko: string) => T, getList: (st: Settings) => T[]) {
    const langs = ctx.langs();
    const rows = items.map(item => {
      const edit = (fn: (it: T) => void) => save(st => { const it = getList(st).find(x => x.id === item.id); if (it) fn(it); });
      const row = h('div', { className: 'row item', dataset: { [`${kind}Row`]: item.id } });
      if ('icon' in item) row.append(h('input', { className: 'icon-input', value: item.icon, onchange: e => edit(it => { (it as Phrase).icon = (e.target as HTMLInputElement).value.trim() || '📌'; }) }));
      row.append(h('input', { value: item.ko, dataset: { field: 'ko' }, onchange: e => {
        const v = (e.target as HTMLInputElement).value.trim();
        v ? edit(it => { it.ko = v; }) : ((e.target as HTMLInputElement).value = item.ko);
      } }));
      for (const code of langs) row.append(h('input', { value: item.tr[code] ?? '', lang: code, dataset: { field: `tr-${code}` },
        placeholder: LANGUAGES.find(l => l.code === code)?.name ?? code,
        onchange: e => edit(it => { const v = (e.target as HTMLInputElement).value.trim(); v ? (it.tr[code] = v) : delete it.tr[code]; }) }));
      if (item.id !== 'toilet') row.append(h('button', { dataset: { action: 'delete' }, onclick: () => erase(item.ko, st => remove(st, item.id)) }, '삭제'));
      return row;
    });
    const input = keep(kind, h('input', { placeholder: '새 항목 (한국어)', dataset: { field: `new-${kind}` } }));
    const add = () => {
      const v = input.value.trim();
      if (!v) return input.focus();
      draft[kind] = input.value = '';
      save(st => { getList(st).push(make(v)); });
    };
    onEnter(input, add);
    return [...rows, h('div', { className: 'row' }, input, h('button', { dataset: { action: `add-${kind}` }, onclick: add }, '+ 추가'))];
  }

  const noise = (s: Settings) => [
    h('label', { className: 'row' }, '테마 ', h('select', { onchange: e => save(st => { st.noise.theme = (e.target as HTMLSelectElement).value; }) },
      ...THEMES.map(t => h('option', { value: t.id, selected: s.noise.theme === t.id }, t.title.ko)))),
    h('label', { className: 'row' }, '소리 민감도: 둔하게 ',
      // 오른쪽일수록 민감하게: 값은 기준(dB)의 부호를 뒤집은 것
      h('input', { type: 'range', min: '10', max: '60', step: '1', value: String(-s.noise.thresholdDb),
        onchange: e => save(st => { st.noise.thresholdDb = -Number((e.target as HTMLInputElement).value); }) }), ' 민감하게'),
    h('p', { className: 'hint' }, '막대가 너무 쉽게 차면 왼쪽, 잘 오르지 않으면 오른쪽으로. 소음 화면의 「교실 소리 맞추기」로 자동으로 맞출 수도 있어요. 화면의 0~3 목소리 단계(조용히·속삭임·모둠 이야기·발표)를 고르면 기준이 함께 올라가요.'),
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.noise.bandFilter,
      onchange: e => save(st => { st.noise.bandFilter = (e.target as HTMLInputElement).checked; }) }), '말소리 소리만 재기 (에어컨·복도 잡음을 덜 듣습니다. 소음 화면을 다시 열면 적용)'),
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.noise.showNumber,
      onchange: e => save(st => { st.noise.showNumber = (e.target as HTMLInputElement).checked; }) }), '구석에 소리 막대 보이기 (0~100은 우리 교실에 맞춘 소리 크기예요. 데시벨 값은 아니에요)'),
    h('label', { className: 'row' }, '오늘의 목표: 조용히 ',
      h('input', { type: 'number', min: '0', max: '300', step: '1', value: String(s.noise.goalMin), className: 'num-input',
        onchange: e => save(st => { st.noise.goalMin = Math.min(300, Math.max(0, Math.round(Number((e.target as HTMLInputElement).value)) || 0)); }) }),
      '분'),
    hint('0분이면 꺼져요. 하루 동안 조용했던 시간을 모으고, 시끄러워도 모은 시간은 줄지 않아요.'),
    h('label', { className: 'row' }, '시끄러울 때 장면 ', h('select', { onchange: e => save(st => { st.noise.loud = (e.target as HTMLSelectElement).value as Settings['noise']['loud']; }) },
      ...([['full', '끝까지 반응 (3단계까지)'], ['gentle', '부드럽게 (2단계까지만)'], ['still', '그대로 두기 (시간만 멈춤)']] as const)
        .map(([v, label]) => h('option', { value: v, selected: s.noise.loud === v }, label)))),
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.noise.alertBorder,
      onchange: e => save(st => { st.noise.alertBorder = (e.target as HTMLInputElement).checked; }) }), '시끄러울 때 화면 가장자리를 빨갛게 (깜빡이지 않아요)'),
    h('p', { className: 'hint' }, '벌을 주는 도구가 아니에요. 학생 평가나 벌점에 쓰지 말아 주세요. 마이크 소리는 크기만 재고 녹음·저장·전송하지 않아요.')];

  // 다가오는 날: 선생님이 넣는 날 + 숨긴 학교 행사
  const days = (s: Settings) => {
    const text = keep('days', h('textarea', { rows: 4, className: 'days-text', dataset: { field: 'days-text' },
      placeholder: '예: 12월 13일 현장체험학습\n학교 월중계획 표를 통째로 붙여 넣어도 돼요' }));
    const parse = h('button', { className: 'btn', dataset: { action: 'parse-days' }, onclick: () => {
      draft.days = text.value;
      dayDraft = parseDays(text.value, ymd(new Date())).map(d => ({ ...d, pick: !!(d.date && d.name) }));
      rebuild('days');
    } }, '알아보기');
    const add = h('button', { className: 'btn', dataset: { action: 'add-days' }, onclick: () => {
      const picked = (dayDraft ?? []).filter(d => d.pick);
      dayDraft = null; draft.days = '';
      save(st => {
        for (const d of picked) if (!st.events.some(e => e.name === d.name && e.date === d.date)) st.events.push({ name: d.name, date: d.date! });
        st.events.sort((a, b) => a.date.localeCompare(b.date));
      });
      rebuild('days');
    } }, '넣기');
    const cancel = h('button', { className: 'btn quiet', onclick: () => { dayDraft = null; rebuild('days'); } }, '그만두기');
    const preview = dayDraft ? [h('p', { className: 'hint' }, '이렇게 알아들었어요. 넣을 것만 체크해 두세요.'),
      ...dayDraft.map(d => (d.date && d.name
        ? h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: d.pick, dataset: { dayPick: '' },
            onchange: e => { d.pick = (e.target as HTMLInputElement).checked; } }), `${d.date} · ${d.name}`)
        : h('p', { className: 'hint' }, `못 알아들음: ${d.line}`))),
      h('div', { className: 'row' }, add, cancel)] : [];
    return [
      h('p', { className: 'hint' }, '첫 화면에 남은 날짜가 나와요. 학교에서 불러온 행사는 첫 화면에서 눌러 숨길 수 있어요. 여기에는 직접 넣을 날을 적어요.'),
      ...s.events.map((e, i) => h('div', { className: 'row' }, `${e.date} · ${e.name}`,
        h('button', { className: 'btn quiet', dataset: { action: 'remove-event' }, onclick: () => erase(e.name, st => { st.events.splice(i, 1); }) }, '지우기'))),
      text, h('div', { className: 'row' }, parse), ...preview,
      ...(s.hiddenEvents.length ? [h('p', { className: 'hint' }, '숨긴 학교 행사'), ...s.hiddenEvents.map(n => h('div', { className: 'row' }, n,
        h('button', { className: 'btn quiet', dataset: { action: 'unhide-event' }, onclick: () => save(st => { st.hiddenEvents = st.hiddenEvents.filter(x => x !== n); }) }, '다시 보이기')))] : [])];
  };

  // 매주 같은 요일 안내: 첫 화면 선생님 한마디 아래에 그날·전날 나온다
  const weekly = (s: Settings) => {
    const day = keep('weekly-day', h('select', { dataset: { field: 'weekly-day' } }, ...DAYS.map(([d, n]) => h('option', { value: String(d) }, `${n}요일`))));
    const text = keep('weekly', h('input', { placeholder: '예: 체육복 입는 날', dataset: { field: 'weekly-text' } }));
    const add = () => {
      const v = text.value.trim();
      if (!v) return text.focus();
      draft.weekly = text.value = '';
      save(st => { st.weekly.push({ day: Number(day.value) as Weekday, text: v }); st.weekly.sort((a, b) => a.day - b.day); });
    };
    onEnter(text, add);
    return [
      h('p', { className: 'hint' }, '첫 화면 선생님 한마디 아래에 나와요. 그날에는 "오늘:", 전날 낮 12시부터는 "내일:"로 나와요.'),
      ...s.weekly.map((w, i) => h('div', { className: 'row' }, `${DAYS[w.day - 1][1]}요일 · ${w.text}`,
        h('button', { className: 'btn quiet', dataset: { action: 'remove-weekly' }, onclick: () => erase(w.text, st => { st.weekly.splice(i, 1); }) }, '지우기'))),
      h('div', { className: 'row' }, day, text, h('button', { className: 'btn', dataset: { action: 'add-weekly' }, onclick: add }, '추가'))];
  };

  const brk = (s: Settings) => [
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.break.chime,
      onchange: e => save(st => { st.break.chime = (e.target as HTMLInputElement).checked; }) }), '쉬는 시간이 끝날 때 알림음 (기본: 꺼짐)')];

  const sound = (s: Settings) => [
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.sound, dataset: { field: 'sound' },
      onchange: e => save(st => { st.sound = (e.target as HTMLInputElement).checked; }) }), '타이머, 뽑기 같은 도구에서 짧은 효과음 내기'),
    h('div', { className: 'row' }, h('button', { className: 'btn', disabled: !s.sound, dataset: { action: 'try-sound' }, onclick: () => playSound(ctx, 'done') }, iconEl('speaker'), '들어 보기'))];

  // 명단: 인원과 오늘 결석. 이름을 누르면 결석이 켜지고 꺼진다
  const roster = (s: Settings) => {
    const today = ymd(new Date());
    const edit = h('button', { className: 'btn', dataset: { action: 'edit-roster' }, onclick: () => openRosterDialog(ctx, () => {
      say('저장됐어요');
      el.querySelector<HTMLElement>('[data-action="edit-roster"]')?.focus();
    }) }, iconEl('group'), s.roster.length ? '명단 고치기' : '명단 넣기');
    if (!s.roster.length) return [hint('명단을 넣으면 뽑기, 모둠, 자리, 1인 1역에서 함께 써요. 이 컴퓨터와 백업 파일에만 저장돼요.'), edit];
    const away = s.roster.filter(x => isAway(x, today)).length;
    return [
      h('p', { className: 'roster-count' }, h('b', {}, `모두 ${s.roster.length}명`), ` · 오늘 결석 ${away}명`),
      hint('이름을 누르면 오늘 결석이 돼요. 다시 누르면 풀리고, 내일은 저절로 풀려요.'),
      h('div', { className: 'roster-chips' }, ...s.roster.map(x => {
        const b = h('button', { className: 'chip', dataset: { student: x.id }, onclick: () => save(st => {
          const now = ymd(new Date());
          const it = st.roster.find(y => y.id === x.id);
          if (it) it.away = isAway(it, now) ? '' : now;
        }) }, h('span', { className: 'no' }, String(x.no)), labelOf(x), isAway(x, today) ? h('b', { className: 'away' }, '결석') : '');
        b.setAttribute('aria-pressed', String(isAway(x, today)));
        return b;
      })),
      h('div', { className: 'row' }, edit)];
  };

  // 첫 화면에 꺼낼 도구: 순서대로 최대 5개
  const favorites = (s: Settings) => {
    const list = s.favorites.filter(id => FEATURES.some(f => f.id === id)).slice(0, MAX_FAVORITES);
    const set = (next: string[]) => save(st => { st.favorites = next; });
    const swap = (i: number, j: number) => { const a = [...list]; [a[i], a[j]] = [a[j], a[i]]; set(a); };
    const move = (id: string, name: string, i: number, by: -1 | 1) => h('button', { className: 'btn', ariaLabel: `${name} ${by < 0 ? '앞으로' : '뒤로'}`,
      disabled: i + by < 0 || i + by >= list.length, dataset: { action: by < 0 ? 'fav-up' : 'fav-down', fav: id }, onclick: () => swap(i, i + by) }, by < 0 ? '▲' : '▼');
    const full = list.length >= MAX_FAVORITES;
    return [hint(`첫 화면 아래에 이 순서로 나와요. ${MAX_FAVORITES}개까지 꺼낼 수 있고, 나머지는 '도구 모음'에 있어요.`),
      h('ol', { className: 'fav-list' }, ...list.map((id, i) => {
        const f = FEATURES.find(x => x.id === id)!;
        return h('li', { className: 'row', dataset: { favRow: id } }, iconEl(f.icon), h('b', {}, f.title.ko), move(id, f.title.ko, i, -1), move(id, f.title.ko, i, 1),
          h('button', { className: 'btn quiet', dataset: { action: 'fav-remove' }, onclick: () => set(list.filter(x => x !== id)) }, '빼기'));
      })),
      hint(full ? `${MAX_FAVORITES}개가 다 찼어요. 바꾸려면 먼저 하나를 빼 주세요.` : '눌러서 꺼내기'),
      h('div', { className: 'roster-chips' }, ...FEATURES.filter(f => !list.includes(f.id)).map(f =>
        h('button', { className: 'chip', disabled: full, dataset: { favAdd: f.id }, onclick: () => set([...list, f.id]) }, iconEl(f.icon), f.title.ko)))];
  };

  const backup = () => {
    const file = h('input', { type: 'file', accept: '.json,application/json' });
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const next = importSettings(text);
        const now = ctx.store.get();
        if ((now.roster.length || Object.keys(now.tools).length)
          && !confirm('지금 이 컴퓨터의 설정, 우리 반 명단, 점수, 자리 같은 도구 기록이 파일 내용으로 바뀌어요. 불러올까요?\n알림장 기록은 지워지지 않고 합쳐져요.')) return void (file.value = '');
        ctx.store.replace(next);
        importNotices(text); // 알림장은 합치기만 (지금 기록은 그대로)
        importMsg = '설정, 명단, 도구 기록, 알림장을 불러왔어요.';
      } catch (e) {
        importMsg = e instanceof ImportError ? e.message : '파일을 읽지 못했어요.';
      }
      rebuild('backup');
    };
    const exp = h('button', { dataset: { action: 'export-settings' }, onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([backupJson(ctx.store.get(), loadNotices())], { type: 'application/json' })),
        download: `수업도구-백업-${ymd(new Date())}.json` });
      a.click();
      URL.revokeObjectURL(a.href);
    } }, '백업 파일 내보내기');
    const reset = h('button', { className: 'danger', onclick: () => confirm('모든 설정을 처음 상태로 되돌릴까요?\n우리 반 명단, 점수, 자리, 모둠, 1인 1역 같은 도구 기록도 모두 지워지고 되돌릴 수 없어요.\n날짜별로 쓴 알림장 글은 남아요.') && ctx.store.replace(defaultSettings()) }, '모두 초기화');
    const b = backupState();
    const when = b.savedAt ? new Date(b.savedAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    const auto = b.state === 'unsupported' ? h('p', { className: 'hint' }, '이 브라우저는 자동 백업을 못 해요. Chrome이나 Edge에서 써 주세요.') : h('div', {},
      h('div', { className: 'row' },
        h('button', { className: 'btn', dataset: { action: 'connect-backup' }, onclick: () => void connectBackupFile(ctx) }, '이미 있는 백업 파일 연결'),
        h('button', { className: 'btn', dataset: { action: 'create-backup' }, onclick: () => void createBackupFile(ctx) }, '새 백업 파일 만들기'),
        b.state === 'needs-permission' ? h('button', { className: 'btn primary', dataset: { action: 'resume-backup' }, onclick: () => void resumeBackup(ctx) }, '백업 이어 가기 (허용 누르기)') : ''),
      h('p', { className: 'hint' }, '처음에는 "새 백업 파일 만들기"로 MYBOX 폴더에 파일을 만들어요. 새 PC에서는 그 파일을 "연결"해요. (새로 만들기에서 이미 있는 파일을 고르면 그 파일이 비워져요)'),
      h('p', { className: 'hint' }, b.state === 'none' ? '아직 자동 백업 파일이 없어요.'
        : b.state === 'error' ? b.message
        : b.state === 'needs-permission' ? '브라우저를 새로 켜서 백업이 멈췄어요. 위 버튼을 누르고 "방문할 때마다 허용"을 골라 주세요.'
        : `자동 백업 중 · 마지막 백업 ${when || '-'}`));
    return [hint('알림장 기록, 우리 반 명단과 도구 기록도 백업 파일에 들어가요. 학생 이름이 있으니 파일을 다른 사람에게 보내지 마세요.'), auto,
      h('div', { className: 'row' }, exp, h('label', { className: 'file' }, '백업 파일 가져오기 ', file)),
      importMsg ? h('p', { className: 'import-msg', role: 'status' }, importMsg) : '',
      h('div', { className: 'row reset' }, reset)];
  };

  const offline = () => {
    const local = import.meta.env.MODE === 'offline';
    return [h('div', { className: 'offline-copy' },
      local ? '' : h('a', { className: 'btn primary', download: '수업도구.html',
        href: import.meta.env.BASE_URL + 'offline.html' }, iconEl('download'), '오프라인 버전 다운로드'),
      h('div', {},
        h('strong', {}, local ? '지금 이 컴퓨터에 저장된 HTML을 쓰고 있어요.' : '저장한 HTML 파일을 더블클릭해 열어요.'),
        hint('명단과 기록은 설정의 백업 메뉴에서 따로 옮겨요. 최신 날씨와 급식은 인터넷이 필요해요.')))];
  };

  const defs: SectionDef[] = [
    { id: 'setup', tab: 'class', title: '처음 준비', words: '시작 새 컴퓨터 이사', deps: s => [s.school.code, s.timetable, s.roster.length], build: setup },
    { id: 'offline', tab: 'class', title: '오프라인 버전', words: '다운로드 로컬 HTML 인터넷 USB', deps: () => 0, build: offline },
    { id: 'class', tab: 'class', title: '반과 학교', words: '우리 반 이름 학년 급식 날씨', deps: s => [s.classroom, s.school], build: classroom },
    { id: 'roster', tab: 'class', title: '우리 반 명단', words: '학생 이름 번호 결석 인원', deps: s => [s.roster, ymd(new Date())], build: roster },
    { id: 'languages', tab: 'class', title: '함께 보여 줄 언어', words: '번역 다문화', deps: s => s.languages, build: languages },
    { id: 'phrasebook', tab: 'class', title: '우리 반 번역', words: '러시아어 베트남어 다문화 문장 사전', deps: s => [s.tools.phrasebook, s.languages, s.message.defaults, s.weekly, (s.tools.routine as { sets?: unknown } | undefined)?.sets, (s.tools.question as { mine?: unknown } | undefined)?.mine], build: phrasebook },
    { id: 'allergy', tab: 'class', title: '급식 알레르기 표시', words: '급식 음식 우유 달걀 땅콩', deps: s => s.tools.allergy, build: allergy },
    { id: 'timetable', tab: 'day', title: '주간 시간표', words: '과목 요일 붙여넣기 엑셀 표', deps: s => [s.classroom.grade, s.bellSchedule.map(p => p.label), s.timetable, s.subjects.map(x => [x.id, x.ko])], build: timetable },
    { id: 'bell', tab: 'day', title: '시정표', words: '교시 시각 시간', deps: s => s.bellSchedule, build: bell },
    { id: 'days', tab: 'day', title: '다가오는 날', words: '행사 디데이 d-day 학사일정', deps: s => [s.events, s.hiddenEvents], build: days },
    { id: 'weekly', tab: 'day', title: '매주 안내', words: '요일 준비물', deps: s => s.weekly, build: weekly },
    { id: 'messages', tab: 'day', title: '선생님 한마디 기본 문구', deps: s => s.message.defaults, build: messages },
    { id: 'looks', tab: 'screen', title: '화풍', words: '디자인 테마 색 그림책 색연필 칠판 배경', deps: s => s.look, build: looks },
    { id: 'favorites', tab: 'screen', title: '첫 화면에 꺼낼 도구', words: '즐겨찾기 순서', deps: s => s.favorites, build: favorites },
    { id: 'mascots', tab: 'screen', title: '캐릭터', words: '그림', deps: s => s.mascot, build: mascots },
    { id: 'fonts', tab: 'screen', title: '글꼴', words: '글씨 폰트', deps: s => s.font, build: fonts },
    { id: 'sound', tab: 'tools', title: '효과음', words: '소리', deps: s => s.sound, build: sound },
    { id: 'break', tab: 'tools', title: '쉬는 시간', words: '알림음 소리', deps: s => s.break, build: brk },
    { id: 'noise', tab: 'tools', title: '소음 화면', words: '조용히 마이크 소리 민감도 테마', deps: s => ({ ...s.noise, today: 0 }), build: noise },
    { id: 'phrases', tab: 'tools', title: '쉬는 시간 할 일 문구', words: '번역', deps: s => [s.phrases, s.languages], build: s => list('phrase', s.phrases,
      (st, id) => { st.phrases = st.phrases.filter(x => x.id !== id); st.lastExtras = st.lastExtras.filter(x => x !== id); },
      ko => ({ id: `custom-${Date.now()}`, icon: '📌', ko, tr: {}, custom: true }), st => st.phrases) },
    { id: 'subjects', tab: 'tools', title: '과목·책 목록', words: '번역', deps: s => [s.subjects.map(({ page, ...x }) => x), s.languages], build: s => list('subject', s.subjects,
      (st, id) => { st.subjects = st.subjects.filter(x => x.id !== id); for (const [d] of DAYS) st.timetable[d] = st.timetable[d].map(v => (v === id ? null : v)); },
      ko => ({ id: `subj-${Date.now()}`, ko, tr: {} }), st => st.subjects) },
    { id: 'backup', tab: 'backup', title: '백업', words: '저장 파일 내보내기 가져오기 초기화 복원', deps: () => 0, build: backup },
  ];
  return defs;
  });

  const onBackup = () => { frame.rebuild('backup'); frame.rebuild('setup'); };
  window.addEventListener(BACKUP_EVENT, onBackup);
  return () => { frame.destroy(); window.removeEventListener(BACKUP_EVENT, onBackup); };
}

export default { mount } satisfies FeatureModule;
export { mount as mountSettings };
