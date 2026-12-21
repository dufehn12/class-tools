import type { AppContext, FeatureModule } from '../core/registry';
import type { Settings, Subject, Phrase, Weekday } from '../core/types';
import { h } from '../core/dom';
import { defaultSettings, importSettings, ImportError } from '../core/storage';
import { DEFAULT_BELL } from '../data/bell';
import { LANGUAGES } from '../i18n/languages';
import { THEMES } from '../features/noise/themes';
import { sortedBell } from '../features/break/schedule';
import { FONTS, DEFAULT_FONT, fontStack } from '../data/fonts';
import { searchSchools, cityFromAddress, locate, type SchoolHit } from '../dashboard/data';
import { parseDays, type ParsedDay } from '../dashboard/parseDays';
import { ymd } from '../dashboard/day';
import { MASCOTS, mascotSvg } from '../ui/mascots';
import { iconEl } from '../ui/icons';
import { DEFAULT_MESSAGES } from '../data/messages';
import { backupJson, backupState, connectBackupFile, createBackupFile, resumeBackup, BACKUP_EVENT } from '../core/backup';
import { loadNotices, importNotices } from '../features/notice/store';
import './settings.css';

const DAYS: [Weekday, string][] = [[1, '월'], [2, '화'], [3, '수'], [4, '목'], [5, '금']];

const addMinutes = (hm: string, min: number) => {
  const t = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)) + min;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<any> }>;

function mount(el: HTMLElement, ctx: AppContext, fetchFn: Fetch = u => fetch(u)): () => void {
  const page = h('div', { className: 'settings' });
  el.append(page);
  let importMsg = '';
  let schoolQuery = '';
  let schoolHits: SchoolHit[] | null = null;
  let schoolMsg = '';
  let dayText = ''; // 다가오는 날 넣기 칸 (알아보기 전까지)
  let dayDraft: (ParsedDay & { pick: boolean })[] | null = null;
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

  const section = (title: string, ...kids: (Node | string)[]) => h('section', { className: 'hand thin' }, h('h2', {}, title), ...kids);

  // 우리 반: 이름 + 학교(급식·날씨용)
  const classroom = (s: Settings) => {
    const name = h('input', { value: s.classroom.name, placeholder: '예: 2학년 3반', dataset: { field: 'class-name' },
      onchange: () => save(st => { st.classroom.name = name.value.trim() || '우리 반'; }) });
    const q = h('input', { value: schoolQuery, placeholder: '학교 이름 (예: 한빛초)', dataset: { field: 'school-query' } });
    const run = async () => {
      schoolQuery = q.value.trim();
      if (!schoolQuery) return;
      schoolMsg = '찾는 중…'; schoolHits = null; render();
      try { schoolHits = await searchSchools(schoolQuery, fetchFn); schoolMsg = schoolHits.length ? '' : '그런 이름의 학교가 없어요.'; }
      catch { schoolMsg = '학교를 찾지 못했어요. 인터넷 연결을 확인해 주세요.'; }
      render();
    };
    q.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) run(); };
    const pick = async (hit: SchoolHit) => {
      schoolMsg = '위치 찾는 중…'; render();
      const city = cityFromAddress(hit.address);
      const pos = await locate(city, fetchFn).catch(() => null);
      save(st => { st.school = { name: hit.name, office: hit.office, code: hit.code, city, lat: pos?.lat ?? 0, lon: pos?.lon ?? 0 }; });
      schoolHits = null; schoolQuery = '';
      schoolMsg = pos ? '' : '학교는 골랐지만 날씨 위치를 찾지 못했어요. 급식만 나와요.';
      render();
    };
    const current = s.school.code
      ? h('p', { className: 'school-now' }, iconEl('school'), h('b', {}, s.school.name), ` · 날씨 지역: ${s.school.city || '-'}`)
      : h('p', { className: 'hint' }, '학교를 고르면 첫 화면에 그 학교 급식과 그 지역 날씨가 나와요.');
    const grade = h('select', { dataset: { field: 'grade' }, onchange: () => save(st => { st.classroom.grade = Number(grade.value); }) },
      ...[0, 1, 2, 3, 4, 5, 6].map(g => h('option', { value: String(g), selected: s.classroom.grade === g }, g ? `${g}학년` : '고르지 않음')));
    return section('우리 반',
      h('label', { className: 'row' }, '반 이름 ', name),
      h('label', { className: 'row' }, '학년 (학사일정에서 우리 학년 행사만) ', grade),
      current,
      h('div', { className: 'row' }, q, h('button', { className: 'btn', dataset: { action: 'search-school' }, onclick: run }, iconEl('search'), '학교 찾기')),
      schoolMsg ? h('p', { className: 'hint' }, schoolMsg) : '',
      schoolHits?.length ? h('div', { className: 'school-hits' }, ...schoolHits.map(hit =>
        h('button', { className: 'school-hit', dataset: { school: hit.code }, onclick: () => pick(hit) }, h('b', {}, hit.name), h('span', {}, hit.address)))) : '');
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
    return section('캐릭터 (첫 화면·쉬는 시간·소음 화면)', h('div', { className: 'mascot-grid' },
      card('daily', '날마다 바꾸기', '<span class="mascot-daily">' + MASCOTS.slice(0, 3).map(m => mascotSvg(m.id, {})).join('') + '</span>'),
      ...MASCOTS.map(m => card(m.id, m.name, mascotSvg(m.id, {})))));
  };

  // 선생님 한마디 기본 문구: 한 줄에 하나
  const messages = (s: Settings) => {
    const area = h('textarea', { value: s.message.defaults.join('\n'), rows: 6, dataset: { field: 'default-messages' },
      onchange: () => save(st => { st.message.defaults = area.value.split('\n').map(x => x.trim()).filter(Boolean); }) });
    return section('선생님 한마디 기본 문구',
      h('p', { className: 'hint' }, '그날 쓴 한마디가 없으면 이 문구들이 날마다 돌아가며 보여요. 한 줄에 하나씩 쓰세요. 오늘의 한마디는 첫 화면에서 눌러서 바로 써요.'),
      area,
      h('div', { className: 'row' }, h('button', { className: 'btn', onclick: () => confirm('기본 문구를 처음 것으로 되돌릴까요?') && save(st => { st.message.defaults = [...DEFAULT_MESSAGES]; }) }, '처음 문구로')));
  };

  // 글꼴: 각 카드를 그 글꼴로 미리 보여 준다
  const fonts = (s: Settings) => {
    const current = FONTS.some(f => f.id === s.font) ? s.font : DEFAULT_FONT;
    return section('글꼴 (화면 전체 글씨)', h('div', { className: 'font-grid' },
      ...FONTS.map(f => {
        const btn = h('button', { className: 'font-option' + (f.id === current ? ' selected' : ''), dataset: { font: f.id },
          onclick: () => save(st => { st.font = f.id; }) },
          h('span', { className: 'font-sample' }, '가나다 123'),
          h('span', { className: 'font-name' }, f.name),
          h('span', { className: 'font-note' }, f.note));
        btn.style.fontFamily = fontStack(f.id);
        btn.setAttribute('aria-pressed', String(f.id === current));
        return btn;
      })));
  };

  const languages = (s: Settings) => section('언어 (한국어 아래에 함께 표시)',
    ...LANGUAGES.map(l => h('label', { className: 'check', lang: l.code },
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
    h('label', { className: 'row' }, '소리 민감도 둔하게 ',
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
      '분 (0이면 끔. 하루 동안 조용했던 시간을 모아요. 시끄러워도 모은 시간은 줄지 않아요)'),
    h('label', { className: 'row' }, '시끄러울 때 장면 ', h('select', { onchange: e => save(st => { st.noise.loud = (e.target as HTMLSelectElement).value as Settings['noise']['loud']; }) },
      ...([['full', '끝까지 반응 (3단계까지)'], ['gentle', '부드럽게 (2단계까지만)'], ['still', '그대로 두기 (시간만 멈춤)']] as const)
        .map(([v, label]) => h('option', { value: v, selected: s.noise.loud === v }, label)))),
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.noise.alertBorder,
      onchange: e => save(st => { st.noise.alertBorder = (e.target as HTMLInputElement).checked; }) }), '시끄러울 때 화면 가장자리를 빨갛게 (깜빡이지 않아요)'),
    h('p', { className: 'hint' }, '벌을 주는 도구가 아니에요. 학생 평가나 벌점에 쓰지 말아 주세요. 마이크 소리는 크기만 재고 녹음·저장·전송하지 않아요.'));

  // 다가오는 날: 선생님이 넣는 날 + 숨긴 학교 행사
  const days = (s: Settings) => {
    const text = h('textarea', { value: dayText, rows: 4, className: 'days-text', dataset: { field: 'days-text' },
      placeholder: '예: 12월 13일 현장체험학습\n학교 월중계획 표를 통째로 붙여 넣어도 돼요' });
    const parse = h('button', { className: 'btn', dataset: { action: 'parse-days' }, onclick: () => {
      dayText = text.value;
      dayDraft = parseDays(dayText, ymd(new Date())).map(d => ({ ...d, pick: !!(d.date && d.name) }));
      render();
    } }, '알아보기');
    const add = h('button', { className: 'btn', dataset: { action: 'add-days' }, onclick: () => {
      const picked = (dayDraft ?? []).filter(d => d.pick);
      dayDraft = null; dayText = '';
      save(st => {
        for (const d of picked) if (!st.events.some(e => e.name === d.name && e.date === d.date)) st.events.push({ name: d.name, date: d.date! });
        st.events.sort((a, b) => a.date.localeCompare(b.date));
      });
    } }, '넣기');
    const cancel = h('button', { className: 'btn quiet', onclick: () => { dayDraft = null; render(); } }, '그만두기');
    const preview = dayDraft ? [h('p', { className: 'hint' }, '이렇게 알아들었어요. 넣을 것만 체크해 두세요.'),
      ...dayDraft.map(d => (d.date && d.name
        ? h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: d.pick, dataset: { dayPick: '' },
            onchange: e => { d.pick = (e.target as HTMLInputElement).checked; } }), `${d.date} · ${d.name}`)
        : h('p', { className: 'hint' }, `못 알아들음: ${d.line}`))),
      h('div', { className: 'row' }, add, cancel)] : [];
    return section('다가오는 날 (첫 화면 맨 위에 D-Day로)',
      h('p', { className: 'hint' }, '학교를 고르면 나이스 학사일정이 자동으로 나와요. 여기에는 직접 넣을 날을 적어요.'),
      ...s.events.map((e, i) => h('div', { className: 'row' }, `${e.date} · ${e.name}`,
        h('button', { className: 'btn quiet', dataset: { action: 'remove-event' }, onclick: () => save(st => { st.events.splice(i, 1); }) }, '지우기'))),
      text, h('div', { className: 'row' }, parse), ...preview,
      ...(s.hiddenEvents.length ? [h('p', { className: 'hint' }, '숨긴 학교 행사'), ...s.hiddenEvents.map(n => h('div', { className: 'row' }, n,
        h('button', { className: 'btn quiet', dataset: { action: 'unhide-event' }, onclick: () => save(st => { st.hiddenEvents = st.hiddenEvents.filter(x => x !== n); }) }, '다시 보이기')))] : []));
  };

  // 매주 같은 요일 안내: 첫 화면 선생님 한마디 아래에 그날·전날 나온다
  const weekly = (s: Settings) => {
    const day = h('select', { dataset: { field: 'weekly-day' } }, ...DAYS.map(([d, n]) => h('option', { value: String(d) }, `${n}요일`)));
    const text = h('input', { placeholder: '예: 체육복 입는 날', dataset: { field: 'weekly-text' } });
    const add = h('button', { className: 'btn', dataset: { action: 'add-weekly' }, onclick: () => {
      if (!text.value.trim()) return text.focus();
      save(st => { st.weekly.push({ day: Number(day.value) as Weekday, text: text.value.trim() }); st.weekly.sort((a, b) => a.day - b.day); });
    } }, '추가');
    return section('매주 안내 (첫 화면 선생님 한마디 아래에)',
      h('p', { className: 'hint' }, '그날에는 "오늘:", 전날 낮 12시부터는 "내일:"로 나와요.'),
      ...s.weekly.map((w, i) => h('div', { className: 'row' }, `${DAYS[w.day - 1][1]}요일 · ${w.text}`,
        h('button', { className: 'btn quiet', dataset: { action: 'remove-weekly' }, onclick: () => save(st => { st.weekly.splice(i, 1); }) }, '지우기'))),
      h('div', { className: 'row' }, day, text, add));
  };

  const brk = (s: Settings) => section('쉬는 시간',
    h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: s.break.chime,
      onchange: e => save(st => { st.break.chime = (e.target as HTMLInputElement).checked; }) }), '끝날 때 알림음 (기본: 꺼짐)'));

  const backup = (s: Settings) => {
    const file = h('input', { type: 'file', accept: '.json,application/json' });
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        ctx.store.replace(importSettings(text));
        importNotices(text); // 알림장은 합치기만 (지금 기록은 그대로)
        importMsg = '설정과 알림장 기록을 불러왔어요.';
      } catch (e) {
        importMsg = e instanceof ImportError ? e.message : '파일을 읽지 못했어요.';
      }
      render();
    };
    const exp = h('button', { dataset: { action: 'export-settings' }, onclick: () => {
      const a = h('a', { href: URL.createObjectURL(new Blob([backupJson(s, loadNotices())], { type: 'application/json' })),
        download: `수업도구-백업-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      URL.revokeObjectURL(a.href);
    } }, '백업 파일 내보내기');
    const reset = h('button', { className: 'danger', onclick: () => confirm('모든 설정을 처음 상태로 되돌릴까요? (알림장 기록은 남아요)') && ctx.store.replace(defaultSettings()) }, '모두 초기화');
    const b = backupState();
    const when = b.at ? new Date(b.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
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
    return section('백업 (알림장 기록 포함)', auto,
      h('div', { className: 'row' }, exp, h('label', { className: 'file' }, '백업 파일 가져오기 ', file), reset),
      importMsg ? h('p', { className: 'import-msg' }, importMsg) : '');
  };

  const render = () => {
    const s = ctx.store.get();
    const top = page.scrollTop;
    page.replaceChildren(h('h1', {}, iconEl('gear'), '설정'),
      classroom(s), days(s), weekly(s), messages(s), mascots(s), fonts(s), languages(s), bell(s), timetable(s),
      list('과목·책 목록', 'subject', s.subjects,
        (st, id) => { st.subjects = st.subjects.filter(x => x.id !== id); for (const [d] of DAYS) st.timetable[d] = st.timetable[d].map(v => (v === id ? null : v)); },
        ko => ({ id: `subj-${Date.now()}`, ko, tr: {} }), st => st.subjects),
      list('쉬는 시간 할 일 문구', 'phrase', s.phrases,
        (st, id) => { st.phrases = st.phrases.filter(x => x.id !== id); st.lastExtras = st.lastExtras.filter(x => x !== id); },
        ko => ({ id: `custom-${Date.now()}`, icon: '📌', ko, tr: {}, custom: true }), st => st.phrases),
      noise(s), brk(s), backup(s));
    // 위쪽 바로가기: 설정이 길어서 원하는 칸으로 바로 간다
    const nav = h('nav', { className: 'settings-nav', ariaLabel: '설정 바로가기' });
    page.querySelectorAll('section').forEach((sec, i) => {
      sec.id = `set-${i}`;
      const title = sec.querySelector('h2')?.textContent?.replace(/\s*\(.*\)$/, '') ?? '';
      nav.append(h('a', { href: `#set-${i}`, onclick: e => { e.preventDefault(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, title));
    });
    page.querySelector('h1')!.after(nav);
    page.scrollTop = top;
  };

  render();
  const unsub = ctx.store.subscribe(render);
  window.addEventListener(BACKUP_EVENT, render);
  return () => { unsub(); window.removeEventListener(BACKUP_EVENT, render); };
}

export default { mount } satisfies FeatureModule;
export { mount as mountSettings };
