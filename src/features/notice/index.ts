// 알림장 화면: TV에 크게 띄워 아이들이 옮겨 적고, 선생님은 복사해서 학부모 앱에 붙인다.
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { iconEl } from '../../ui/icons';
import { ymd } from '../../dashboard/day';
import { loadNotices, saveDay, addCopy, noticeText, schoolYear, exportYear } from './store';
import './notice.css';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const shift = (day: string, n: number) => ymd(new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + n));
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

export function mountNotice(el: HTMLElement, ctx: AppContext, now: () => Date = () => new Date()): () => void {
  const root = h('div', { className: 'notice' });
  el.append(root);
  let day = ymd(now());
  let cur: string[] = [];
  let status = '';
  let timer = 0;

  const save = () => {
    timer = 0;
    let ok: boolean;
    try { ok = saveDay(day, cur, now()); } catch {
      // 쓴 글은 화면에 그대로 두고 알린다 (다시 그리면 저장 안 된 글이 사라짐)
      status = '저장하지 못했어요! 브라우저 저장 공간을 확인해 주세요.';
      return false;
    }
    if (ok) { status = `자동 저장됨 · ${hm(now())}`; return true; }
    render(); // 자정이 지나 잠긴 날이 됨
    return false;
  };
  const flush = () => { if (!timer) return true; clearTimeout(timer); return save(); };
  const schedule = () => { clearTimeout(timer); timer = window.setTimeout(() => { save(); setStatus(); }, 500); };
  const statusEl = h('p', { className: 'notice-status', ariaLive: 'polite' });
  const setStatus = () => { statusEl.textContent = status; };

  const go = (d: string) => { flush(); day = d; status = ''; render(); };
  const setSize = (n: number) => { ctx.store.update(st => { st.notice.size = Math.min(5, Math.max(1, st.notice.size + n)); }); render(); };

  const copy = async () => {
    if (!flush()) return;
    if (!cur.some(l => l.trim())) { status = '적은 내용이 없어요.'; return setStatus(); }
    const text = noticeText(day, cur);
    try {
      await navigator.clipboard.writeText(text);
      addCopy(day, text, now()); // 실제로 보낸 글을 남긴다
      status = `복사했어요 · ${hm(now())} (기록에 남았어요)`;
    } catch {
      status = '복사하지 못했어요. 다시 눌러 주세요.';
    }
    render();
  };

  const loadPrev = () => {
    const all = loadNotices();
    const prev = Object.keys(all).filter(d => d < day && all[d].lines.some(l => l.trim())).sort().pop();
    if (!prev) { status = '불러올 지난 알림장이 없어요.'; return render(); }
    cur = [...all[prev].lines];
    save();
    render();
  };

  const exportTxt = () => {
    const year = schoolYear(day);
    const a = h('a', { href: URL.createObjectURL(new Blob([exportYear(loadNotices(), year)], { type: 'text/plain' })), download: `${year}학년도 알림장.txt` });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const lineEditor = (i: number) => {
    const a = h('textarea', { rows: 1, value: cur[i], placeholder: i === 0 ? '알림장 내용을 적어요' : '', dataset: { line: String(i) } });
    a.oninput = () => { cur[i] = a.value; schedule(); };
    a.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'Enter') { e.preventDefault(); cur.splice(i + 1, 0, ''); schedule(); render(i + 1); }
      if (e.key === 'Backspace' && a.value === '' && cur.length > 1) { e.preventDefault(); cur.splice(i, 1); schedule(); render(Math.max(0, i - 1)); }
    };
    return h('li', {}, a);
  };

  function render(focus?: number) {
    const today = ymd(now());
    const locked = day < today;
    const n = loadNotices()[day];
    if (locked || !timer) cur = n?.lines.length ? [...n.lines] : [''];
    const d = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
    const date = h('input', { type: 'date', value: day, dataset: { field: 'day' } });
    date.onchange = () => { if (/^\d{4}-\d{2}-\d{2}$/.test(date.value)) go(date.value); };
    const empty = !cur.some(l => l.trim());

    const bar = h('div', { className: 'notice-bar' },
      h('button', { className: 'btn quiet', dataset: { action: 'prev' }, ariaLabel: '전날', onclick: () => go(shift(day, -1)) }, '◀'),
      h('h1', { className: 'notice-title' }, `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일 알림장`),
      date,
      h('button', { className: 'btn quiet', dataset: { action: 'next' }, ariaLabel: '다음 날', onclick: () => go(shift(day, 1)) }, '▶'),
      h('span', { className: 'notice-gap' }),
      h('button', { className: 'btn quiet', dataset: { action: 'smaller' }, ariaLabel: '글씨 작게', onclick: () => setSize(-1) }, '가-'),
      h('button', { className: 'btn quiet', dataset: { action: 'bigger' }, ariaLabel: '글씨 크게', onclick: () => setSize(1) }, '가+'),
      !locked && day === today && empty
        ? h('button', { className: 'btn quiet', dataset: { action: 'load-prev' }, onclick: loadPrev }, '어제 것 불러오기') : '',
      h('button', { className: 'btn primary', dataset: { action: 'copy' }, onclick: () => void copy() }, iconEl('check'), '복사'),
      h('button', { className: 'btn quiet', dataset: { action: 'export' }, onclick: exportTxt }, `${schoolYear(day)}학년도 내보내기`));

    const lines = h('ol', { className: 'notice-lines', style: `--size:${ctx.store.get().notice.size}` } as any,
      ...(locked ? cur.filter(l => l.trim()).map(l => h('li', {}, l)) : cur.map((_, i) => lineEditor(i))));

    const copies = n?.copies.length ? h('details', { className: 'notice-copies' }, h('summary', {}, `복사한 기록 (${n.copies.length})`),
      ...n.copies.map(c => h('div', {}, h('b', {}, hm(new Date(c.at))), h('pre', {}, c.text)))) : '';

    root.replaceChildren(bar, lines,
      locked ? h('p', { className: 'notice-locked' }, '지난 알림장은 고칠 수 없어요. 보기와 복사만 돼요.') : '',
      copies, statusEl);
    setStatus();
    if (focus !== undefined) root.querySelector<HTMLTextAreaElement>(`[data-line="${focus}"]`)?.focus();
  }

  render();
  // 켜 둔 채 날짜가 바뀌면 다시 그린다 (어제 알림장은 잠김)
  let shown = ymd(now());
  const tick = setInterval(() => { const t = ymd(now()); if (t !== shown) { shown = t; flush(); render(); } }, 15e3);
  return () => { clearInterval(tick); flush(); root.remove(); };
}

export default { mount: (el, ctx) => mountNotice(el, ctx) } satisfies FeatureModule;
