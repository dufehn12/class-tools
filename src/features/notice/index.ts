import '../../ui/classroom.css';
import { classFriend } from '../../ui/tool';
// 알림장 화면: TV에 크게 띄워 아이들이 옮겨 적고, 선생님은 복사해서 학부모 앱에 붙인다.
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { BACKUP_EVENT } from '../../core/backup';
import { toolFrame, button, segmented, openDialog } from '../../ui/tool';
import { iconEl } from '../../ui/icons';
import { renderMulti, translationsFor } from '../../i18n/multi';
import { LANGUAGES } from '../../i18n/languages';
import { ownPhrases, phraseKey, setPhrase, translate } from '../../i18n/phrasebook';
import { isAway, labelOf } from '../../core/roster';
import { browserSynth, speak, voiceFor } from '../../ui/speech';
import { ymd } from '../../dashboard/day';
import { getSchoolEvents, type DayEvent } from '../../dashboard/data';
import { loadNotices, saveDay, addCopy, noticeText, noticeTextMulti, schoolYear, exportYear, NOTICES_KEY } from './store';
import { DAYS, toDate, shift, parseNoticeTool, cleanPhrases, prepLines, searchNotices, type NoticeTool } from './prep';
import './notice.css';

const HEAD = { ko: '알림장', tr: { ru: 'Дневник', vi: 'Sổ liên lạc' } };
const DONE = { ko: '다 쓴 친구', tr: { ru: 'Кто уже всё записал', vi: 'Bạn nào viết xong rồi' } };
const FAIL = '저장하지 못했어요! 브라우저 저장 공간을 확인해 주세요.';
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const filled = (list: string[]) => list.filter(l => l.trim());

interface Draft { day: string; cur: string[]; edited: Date; base: string }
let rescue: Draft | null = null; // 저장 공간이 없어 못 남긴 글: 다른 도구에 다녀와도 다시 보여 준다

export function mountNotice(el: HTMLElement, ctx: AppContext, now: () => Date = () => new Date(), synth = browserSynth()): () => void {
  const { root, bar, stage } = toolFrame('notice', 'pencil', '', ctx);
  const title = root.querySelector<HTMLElement>('.tool-title')!;
  el.append(root);

  let day = ymd(now());
  let cur: string[] = [];
  let dirty = false;           // 아직 저장하지 못한 글이 있다
  let edited = now();          // 마지막으로 고친 시각: 자정 직전에 쓴 글은 그날 글이다
  let base = '';               // 화면이 마지막으로 본 글의 updatedAt
  let status = '';
  let timer = 0;
  let reading = false;         // 같이 읽기
  let lit = -1;                // 같이 읽는 줄
  let late: string[] = [];     // 날이 바뀐 줄 모르고 어제 칸에 쓴 글
  let undo: { i: number; text: string } | null = null;
  let schoolEvents: DayEvent[] = [];
  let closeDialog = () => {};
  if (rescue) { ({ day, cur, edited, base } = rescue); rescue = null; dirty = true; status = FAIL; }

  const tool = () => readTool(ctx, 'notice', parseNoticeTool);
  const setTool = (v: Partial<NoticeTool>) => writeTool(ctx, 'notice', { ...tool(), ...v });

  // ── 저장: 고친 글은 저장이 끝날 때까지 dirty로 남고, 그동안 화면을 저장값으로 덮지 않는다
  const save = (): boolean => {
    clearTimeout(timer);
    timer = 0;
    if (!dirty) return true;
    let ok: boolean;
    try { ok = saveDay(day, cur, edited, base); } catch { status = FAIL; return false; }
    dirty = false;
    if (ok) { base = edited.toISOString(); status = `자동 저장됨 · ${hm(now())}`; return true; }
    // 날이 바뀌어 잠긴 날이 됨: 새로 쓴 줄은 오늘로 옮길 수 있게 들고 있는다
    const kept = loadNotices()[day]?.lines ?? [];
    late = [...late, ...filled(cur).filter(l => !kept.includes(l))];
    status = '';
    render();
    return false;
  };
  const edit = (fn: () => void) => {
    if (dirty && ymd(edited) !== ymd(now())) save(); // 자정 전에 쓴 것까지는 그날 글로 먼저 남긴다
    fn();
    dirty = true;
    edited = now();
    undo = null;
    clearTimeout(timer);
    timer = window.setTimeout(() => { save(); drawStatus(); }, 500);
  };
  const act = (fn: () => void, focus?: number) => { edit(fn); save(); render(focus); };
  const add = (list: string[]) => act(() => { cur = [...filled(cur), ...list.filter(l => !cur.includes(l))]; });

  const go = (d: string) => {
    stopReading();
    if (save() || !dirty) { day = d; status = ''; undo = null; lit = -1; }
    render();
  };

  const trOf = (line: string) => translationsFor(translate(ctx.store.get(), line), ctx.langs());
  // 번역이 있는 언어마다 한 벌씩 붙인다. 번역이 없는 줄은 한국어 그대로 둔다
  const multiText = (d: string): string | null => {
    const lines = filled(cur).map(l => l.trim());
    const others = ctx.langs().map(code => ({ name: LANGUAGES.find(l => l.code === code)?.name ?? code, tr: lines.map(l => trOf(l).find(x => x.lang === code)?.text) }))
      .filter(o => o.tr.some(Boolean)).map(o => ({ name: o.name, lines: o.tr.map((x, i) => x ?? lines[i]) }));
    return others.length ? noticeTextMulti(d, lines, others) : null;
  };

  const copy = async (multi = false) => {
    if (!save()) return drawStatus();
    const d = day;
    if (!filled(cur).length) { status = '적은 내용이 없어요.'; return drawStatus(); }
    const text = multi ? multiText(d) : noticeText(d, cur);
    if (text === null) { status = '번역이 있는 문장이 없어요. 줄 옆 지구 모양 단추로 번역을 적어 주세요.'; return drawStatus(); }
    const missing = multi ? filled(cur).filter(l => !trOf(l).length).length : 0;
    try { await navigator.clipboard.writeText(text); } catch {
      status = '복사하지 못했어요. 다시 눌러 주세요.';
      return render();
    }
    try {
      addCopy(d, text, now()); // 실제로 보낸 글을 남긴다
      status = `복사했어요 · ${hm(now())} (기록에 남았어요)${missing ? ` · 번역 없는 줄 ${missing}개는 한국어로 들어갔어요` : ''}`;
    } catch { status = '복사는 됐지만 기록을 남기지 못했어요! 브라우저 저장 공간을 확인해 주세요.'; }
    render();
  };

  const loadPrev = () => {
    const all = loadNotices();
    const prev = Object.keys(all).filter(d => d < day && filled(all[d].lines).length).sort().pop();
    if (!prev) { status = '불러올 지난 알림장이 없어요.'; return drawStatus(); }
    act(() => { cur = [...all[prev].lines]; });
  };

  const addPrep = () => {
    const list = prepLines(day, ctx.store.get(), schoolEvents);
    if (list.some(l => !cur.includes(l))) return add(list);
    status = list.length ? '내일 준비는 이미 다 넣었어요.' : '넣을 내용이 없어요. 설정에서 시간표와 매주 안내를 적어 주세요.';
    drawStatus();
  };

  const exportTxt = () => {
    const year = schoolYear(day);
    const a = h('a', { href: URL.createObjectURL(new Blob([exportYear(loadNotices(), year)], { type: 'text/plain' })), download: `${year}학년도 알림장.txt` });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // ── 창: 지난 알림장 찾기, 자주 쓰는 문장 고치기
  const openSearch = () => {
    save();
    const all = loadNotices();
    const input = h('input', { type: 'search', placeholder: '찾을 글자 (예: 체험 학습)', ariaLabel: '찾을 글자', dataset: { field: 'search' } });
    const list = h('div', { className: 'notice-hits' });
    const draw = () => {
      const hits = searchNotices(all, input.value);
      list.replaceChildren(...hits.slice(0, 200).map(x => {
        const d = toDate(x.day);
        return h('button', { type: 'button', dataset: { day: x.day }, onclick: () => { closeDialog(); go(x.day); } },
          h('b', {}, `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. (${DAYS[d.getDay()]})`), h('span', {}, x.text));
      }), hits.length ? '' : h('p', { className: 'hint' }, input.value.trim() ? '그 글자가 든 알림장이 없어요.' : '아직 적은 알림장이 없어요.'));
    };
    input.oninput = draw;
    draw();
    closeDialog = openDialog('지난 알림장 찾기', input, list, h('div', { className: 'actions' },
      button(`${schoolYear(day)}학년도 내보내기`, exportTxt, { kind: 'quiet', action: 'export' }), button('닫기', () => closeDialog())));
  };

  const openPhrases = () => {
    const area = h('textarea', { rows: 10, value: tool().phrases.join('\n'), ariaLabel: '자주 쓰는 문장', dataset: { field: 'phrases' } });
    closeDialog = openDialog('자주 쓰는 문장', h('p', { className: 'hint' }, '한 줄에 한 문장씩 적어요. 지우고 싶은 문장은 줄을 지우면 돼요.'), area,
      h('div', { className: 'actions' }, button('취소', () => closeDialog(), { kind: 'quiet' }),
        button('저장', () => { setTool({ phrases: cleanPhrases(area.value.split('\n')) }); closeDialog(); render(); }, { kind: 'primary', icon: 'check', action: 'save-phrases' })));
  };

  // 한 문장의 번역을 적어 두면 한마디·매주 안내에서도 같은 문장에 붙는다
  const openTranslate = (ko: string) => {
    const known = translate(ctx.store.get(), ko);
    const inputs = ctx.langs().map(code => h('input', { value: known.tr[code] ?? '', placeholder: LANGUAGES.find(l => l.code === code)?.name ?? code, ariaLabel: LANGUAGES.find(l => l.code === code)?.name ?? code, lang: code, dataset: { tr: code } }));
    const own = ownPhrases(ctx.store.get()).some(x => phraseKey(x.ko) === phraseKey(ko));
    const store = (clear: boolean) => {
      ctx.store.update(s => setPhrase(s, ko, clear ? {} : Object.fromEntries(inputs.map(i => [i.dataset.tr!, i.value]))));
      closeDialog();
      status = clear ? '적어 둔 번역을 지웠어요.' : '번역을 적어 뒀어요. 같은 문장에는 저절로 붙어요.';
      render();
    };
    closeDialog = openDialog('번역 적기', h('p', { className: 'notice-tr-ko' }, ko), ...inputs.map(i => h('div', { className: 'row' }, i)),
      h('p', { className: 'hint' }, '통역 선생님이나 학부모님께 확인받은 번역을 적으면 좋아요.'),
      h('div', { className: 'actions' }, own ? button('적은 번역 지우기', () => store(true), { kind: 'quiet', action: 'clear-tr' }) : '', button('취소', () => closeDialog(), { kind: 'quiet' }),
        button('저장', () => store(false), { kind: 'primary', icon: 'check', action: 'save-tr' })));
  };

  // 다 쓴 친구: 이름을 누르면 표시된다. 오늘 것만 기억하고, 평가 기록으로 남기지 않는다
  const openDone = () => {
    save();
    let numbers = true;
    const box = h('div', { className: 'notice-done' }), left = h('p', { className: 'notice-left', role: 'status' });
    const draw = () => {
      const today = ymd(now()), d = tool().done, ids = d.day === today ? d.ids : [];
      const here = ctx.store.get().roster.filter(x => !isAway(x, today));
      const n = here.filter(x => !ids.includes(x.id)).length;
      left.textContent = n ? `아직 쓰고 있는 친구 ${n}명` : '모두 다 썼어요!';
      box.replaceChildren(...here.map(x => {
        const on = ids.includes(x.id);
        const b = h('button', { type: 'button', className: on ? 'on' : '', dataset: { done: x.id }, onclick: () => { setTool({ done: { day: today, ids: on ? ids.filter(i => i !== x.id) : [...ids, x.id] } }); draw(); box.querySelector<HTMLElement>(`[data-done="${x.id}"]`)?.focus(); } }, on ? iconEl('check') : '', numbers ? `${x.no}번` : labelOf(x));
        b.setAttribute('aria-pressed', String(on));
        return b;
      }));
    };
    draw();
    closeDialog = openDialog('다 쓴 친구', renderMulti(DONE, ctx.langs(), 'notice-done-title'), left, box, h('div', { className: 'actions' },
      h('label', {}, h('input', { type: 'checkbox', checked: numbers, onchange: () => { numbers = !numbers; draw(); } }), '번호로 보기'),
      button('닫기', () => closeDialog(), { action: 'done-close' })));
    box.closest('.dialog')!.classList.add('notice-done-dialog');
  };

  // 같이 읽기: 고른 줄부터 끝까지 한국어로 천천히 읽어 주고, 읽는 줄을 밝힌다
  let speaking = 0;
  const stopReading = () => { speaking++; synth?.cancel(); };
  const readAloud = () => {
    const lines = filled(cur), from = Math.max(0, lit), my = ++speaking;
    synth?.cancel();
    lines.slice(from).forEach((text, i) => speak(synth, text, 'ko', { queue: true, onstart: () => { if (my === speaking) light(from + i); },
      onend: () => { if (my === speaking && from + i === lines.length - 1) light(-1); } }));
  };

  // ── 글씨 크기: 아이들이 한 번에 보고 쓰도록 모든 줄이 들어오는 가장 큰 크기를 찾는다.
  // '화면에 맞추기'가 꺼져 있으면 고른 크기가 가장 큰 크기이고, 그래도 넘치면 줄인다
  let list = h('ol');
  let shrunk = false; // 고른 크기로는 다 안 들어와서 줄였다
  const manual = () => 2.4 + ctx.store.get().notice.size * 0.72;
  const fit = () => {
    if (!list.clientHeight) return;
    let lo = 0.7, hi = !tool().fit ? manual() : list.querySelector('textarea') ? 4.8 : 6; // 쓸 때는 옆 칸이 있어 조금 작게
    const ok = (k: number) => {
      const tight = Math.min(1, Math.max(0, (4.5 - k) / 2.5)); // 작아질수록 자간과 줄 사이도 좁힌다
      list.style.fontSize = `calc(var(--u) * ${k})`;
      list.style.letterSpacing = `${-0.05 * tight}em`;
      list.style.lineHeight = String(1.3 - 0.15 * tight);
      return list.scrollHeight <= list.clientHeight;
    };
    list.style.overflow = 'hidden'; // 스크롤 막대가 생기면 칸이 좁아져 같은 크기도 다르게 재어진다
    shrunk = !ok(hi);
    if (!shrunk) return;
    for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
    if (!ok(lo)) list.style.overflow = ''; // 가장 작게 해도 넘칠 때만 스크롤
  };
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit()); // 아래 안내가 두 줄이 되는 등 칸 크기가 바뀔 때
  const setSize = (n: number) => {
    setTool({ fit: false });
    ctx.store.update(st => { st.notice.size = Math.min(5, Math.max(1, st.notice.size + n)); });
    status = '';
    render();
    if (n > 0 && shrunk) { status = '한 화면에 다 보이는 가장 큰 크기예요.'; drawStatus(); }
  };

  // ── 줄
  const lineEditor = (i: number) => {
    const a = h('textarea', { rows: 1, value: cur[i], placeholder: i === 0 ? '알림장 내용을 적어요' : '', ariaLabel: `${i + 1}번째 줄`, dataset: { line: String(i) } });
    a.oninput = () => {
      const parts = a.value.includes('\n') ? filled(a.value.split(/\r?\n/)) : [a.value]; // 여러 줄 붙여 넣기
      edit(() => { cur.splice(i, 1, ...(parts.length ? parts : [''])); });
      if (parts.length !== 1 || parts[0] !== a.value) render(i + Math.max(0, parts.length - 1)); else { drawStatus(); fit(); }
    };
    a.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); edit(() => cur.splice(i + 1, 0, '')); render(i + 1); }
      if (e.key === 'Backspace' && a.value === '' && cur.length > 1) { e.preventDefault(); edit(() => cur.splice(i, 1)); render(Math.max(0, i - 1)); }
    };
    const tiny = (action: string, name: string, face: string | Node, onclick: () => void, disabled = false) =>
      h('button', { type: 'button', title: name, ariaLabel: `${i + 1}번째 줄 ${name}`, disabled, dataset: { action, i: String(i) }, onclick }, face);
    const move = (n: number) => act(() => { const [x] = cur.splice(i, 1); cur.splice(i + n, 0, x); }, i + n);
    return h('li', {}, h('div', { className: 'notice-row' }, a, h('span', { className: 'notice-line-tools' },
      tiny('up', '위로', '▲', () => move(-1), i === 0),
      tiny('down', '아래로', '▼', () => move(1), i === cur.length - 1),
      tiny('keep', '자주 쓰는 문장에 담기', iconEl('star'), () => {
        if (!cur[i].trim()) return;
        setTool({ phrases: cleanPhrases([cur[i], ...tool().phrases]) });
        status = '자주 쓰는 문장에 담았어요.';
        render(i);
      }),
      ...(ctx.langs().length ? [tiny('translate', '번역 적기', iconEl('globe'), () => { save(); if (cur[i].trim()) openTranslate(cur[i].trim()); })] : []),
      tiny('remove', '지우기', iconEl('trash'), () => {
        const text = cur[i];
        act(() => { cur.splice(i, 1); if (!cur.length) cur = ['']; }, Math.max(0, i - 1));
        if (text.trim() && !dirty) { undo = { i, text }; status = '한 줄 지웠어요.'; drawStatus(); }
      }))));
  };

  const light = (i: number) => {
    lit = i;
    list.classList.toggle('has-lit', lit >= 0);
    list.querySelectorAll<HTMLElement>('.notice-read').forEach((b, k) => { b.classList.toggle('lit', k === lit); b.setAttribute('aria-pressed', String(k === lit)); });
    list.querySelector<HTMLElement>('.lit')?.scrollIntoView?.({ block: 'nearest' });
  };
  const lineReader = (text: string, i: number) =>
    h('li', {}, h('button', { type: 'button', className: 'notice-read', onclick: () => { stopReading(); light(lit === i ? -1 : i); } }, text,
      ...(tool().tr ? [h('span', { className: 'notice-tr' }, ...trOf(text).map(x => h('span', { lang: x.lang }, x.text)))] : [])));

  // ── 아래 줄: 글씨 크기, 저장 상태
  const statusEl = h('p', { className: 'notice-status', ariaLive: 'polite' });
  const drawStatus = () => {
    statusEl.replaceChildren(status, undo ? button('되돌리기', () => { const u = undo!; act(() => cur.splice(u.i, 0, u.text), u.i); }, { icon: 'undo', action: 'undo' }) : '');
  };

  function render(focus?: number) {
    const today = ymd(now());
    const locked = day < today;
    const n = loadNotices()[day];
    if (!dirty) { cur = n?.lines.length ? [...n.lines] : ['']; base = n?.updatedAt ?? ''; }
    const { phrases, fit: fitOn } = tool();
    const d = toDate(day);
    const read = reading || locked;

    title.replaceChildren(classFriend(ctx, 'read', 'notice'), `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일 알림장`);
    const date = h('input', { type: 'date', value: day, ariaLabel: '날짜 고르기', dataset: { field: 'day' } });
    date.onchange = () => { if (/^\d{4}-\d{2}-\d{2}$/.test(date.value)) go(date.value); };
    bar.replaceChildren(
      h('span', { className: 'notice-days' },
        button('◀', () => go(shift(day, -1)), { kind: 'quiet', action: 'prev', title: '전날' }), date,
        button('▶', () => go(shift(day, 1)), { kind: 'quiet', action: 'next', title: '다음 날' }),
        day !== today ? button('오늘', () => go(today), { action: 'today' }) : ''),
      h('span', { className: 'notice-gap' }),
      locked ? '' : segmented('화면', [['write', '적기'], ['read', '크게 보기']] as const, reading ? 'read' : 'write', v => { save(); stopReading(); reading = v === 'read'; lit = -1; render(); }),
      button('찾기', openSearch, { kind: 'quiet', icon: 'search', action: 'search', title: '지난 알림장 찾기' }),
      button('복사', () => void copy(), { kind: 'primary', icon: 'check', action: 'copy' }));

    const show = filled(cur);
    if (lit >= show.length) lit = -1;
    list = h('ol', { className: 'notice-lines' }, ...(read ? show.map(lineReader) : cur.map((_, i) => lineEditor(i))));
    list.style.fontSize = `calc(var(--u) * ${manual()})`;
    const paper = h('section', { className: 'notice-paper hand' }, renderMulti(HEAD, ctx.langs(), 'notice-head'), list,
      read && !show.length ? h('p', { className: 'notice-blank' }, '적은 내용이 없어요.') : '');

    const side = read ? '' : h('aside', { className: 'notice-side hand' },
      button('내일 준비 넣기', addPrep, { icon: 'calendar', action: 'prep', title: '다음 수업일 시간표, 매주 안내, 3일 안의 다가오는 날을 한 번에 넣어요' }),
      day === today && !filled(cur).length ? button('어제 것 불러오기', loadPrev, { icon: 'undo', action: 'load-prev' }) : '',
      h('h2', {}, '자주 쓰는 문장', button('고치기', openPhrases, { kind: 'quiet', action: 'edit-phrases' })),
      h('div', { className: 'notice-phrases' }, ...phrases.map(p => h('button', { type: 'button', dataset: { phrase: p }, onclick: () => add([p]) }, p))));

    const old = n?.history ?? [];
    const copies = n?.copies.length || old.length ? h('details', { className: 'notice-copies' },
      h('summary', {}, n!.copies.length ? `복사한 기록 (${n!.copies.length})` : '바뀌기 전 글'),
      h('div', { className: 'notice-log hand' },
        ...n!.copies.map(c => h('div', {}, h('b', {}, `${hm(new Date(c.at))}에 보낸 글`), h('pre', {}, c.text))),
        ...old.map(v => h('div', {}, h('b', {}, '합치면서 바뀌기 전 글'), h('pre', {}, noticeText(day, v.lines)))))) : '';

    const fitBtn = button('화면에 맞추기', () => { setTool({ fit: !fitOn }); render(); }, { icon: fitOn ? 'check' : 'full', action: 'fit' });
    fitBtn.setAttribute('aria-pressed', String(fitOn));
    fitBtn.classList.toggle('on', fitOn);
    const trOn = tool().tr;
    const trBtn = button('번역 보기', () => { setTool({ tr: !trOn }); render(); }, { icon: trOn ? 'check' : 'globe', action: 'show-tr' });
    trBtn.setAttribute('aria-pressed', String(trOn));
    trBtn.classList.toggle('on', trOn);
    const foot = h('footer', { className: 'notice-foot' },
      button('가-', () => setSize(-1), { kind: 'quiet', action: 'smaller', title: '글씨 작게' }),
      button('가+', () => setSize(1), { kind: 'quiet', action: 'bigger', title: '글씨 크게' }), fitBtn, read && ctx.langs().length ? trBtn : '', copies,
      read && filled(cur).length && voiceFor(synth, 'ko') ? button('읽어 주기', readAloud, { icon: 'speaker', action: 'read-aloud', title: '고른 줄부터 읽어 주기' }) : '',
      day === today && ctx.store.get().roster.length ? button('다 쓴 친구', openDone, { icon: 'group', action: 'done-list' }) : '',
      ctx.langs().length ? button('번역 함께 복사', () => void copy(true), { icon: 'globe', action: 'copy-multi', title: '한국어 아래에 번역을 붙여 복사' }) : '',
      late.length ? h('p', { className: 'notice-late' }, '날이 바뀌어 어제 알림장은 잠겼어요. 방금 쓴 글은 아직 저장되지 않았어요.',
        button('오늘 알림장에 넣기', () => { const list = late; go(ymd(now())); if (dirty) return; late = []; add(list); }, { kind: 'primary', action: 'move-today' }))
        : locked ? h('p', { className: 'notice-locked' }, iconEl('lock'), '지난 알림장은 고칠 수 없어요. 보기와 복사만 돼요.') : '',
      statusEl);

    root.classList.toggle('reading', read);
    stage.replaceChildren(paper, side, foot);
    drawStatus();
    light(lit);
    fit();
    sized?.disconnect();
    sized?.observe(list);
    if (focus !== undefined) root.querySelector<HTMLTextAreaElement>(`[data-line="${focus}"]`)?.focus();
  }

  render();
  void document.fonts?.ready.then(fit);
  const { school, classroom } = ctx.store.get();
  if (school.code) void getSchoolEvents(school, classroom.grade, ymd(now())).then(list => { if (list !== 'error') schoolEvents = list; });

  // 켜 둔 채 날짜가 바뀌면 다시 그린다 (어제 알림장은 잠김)
  let shown = ymd(now());
  const checkDay = () => {
    const t = ymd(now());
    if (t === shown) return;
    shown = t;
    if (save()) status = '';
    render();
  };
  const tick = setInterval(checkDay, 15e3);

  // 다른 창이나 백업이 이 날의 글을 바꿨으면 보여 준다 (쓰던 중이면 그대로 두고, 저장할 때 밀린 글을 남긴다)
  const sync = () => {
    if (dirty || (loadNotices()[day]?.updatedAt ?? '') === base) return;
    const at = (document.activeElement as HTMLElement | null)?.dataset?.line;
    render(at === undefined ? undefined : Number(at));
  };
  const stopping = new AbortController();
  const on = (t: EventTarget, type: string, fn: (e: any) => void) => t.addEventListener(type, fn, { signal: stopping.signal });
  on(window, BACKUP_EVENT, sync);
  on(window, 'storage', (e: StorageEvent) => { if (e.key === NOTICES_KEY) sync(); });
  on(window, 'resize', fit);
  if (document.fonts) on(document.fonts, 'loadingdone', fit); // 처음 쓰는 글자의 글꼴은 늦게 온다
  if (synth?.addEventListener) on(synth, 'voiceschanged', () => { if (reading && !speaking) render(); });
  on(window, 'pagehide', () => { save(); });
  on(window, 'beforeunload', (e: Event) => { if (!save() && dirty) e.preventDefault(); }); // 못 남긴 글이 있으면 닫기 전에 묻는다
  on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden') save(); else checkDay(); drawStatus(); });
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (!list.querySelector('.notice-read') || document.querySelector('.dialog-backdrop')) return;
    const t = e.target as HTMLElement;
    if (t.closest?.('input, textarea, select') || (e.key === ' ' && t.closest?.('button, a, summary'))) return;
    const last = list.children.length - 1;
    if (e.key === 'ArrowDown' || e.key === ' ') light(Math.min(last, lit + 1));
    else if (e.key === 'ArrowUp') light(Math.max(0, lit - 1));
    else if (e.key === 'Escape') light(-1);
    else return;
    e.preventDefault();
  });

  return () => {
    stopReading();
    clearInterval(tick);
    stopping.abort();
    sized?.disconnect();
    if (!save() && dirty) rescue = { day, cur, edited, base };
    clearTimeout(timer);
    closeDialog();
    root.remove();
  };
}

export default { mount: (el, ctx) => mountNotice(el, ctx) } satisfies FeatureModule;
