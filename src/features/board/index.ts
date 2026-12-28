// 칠판 화면: 펜·형광펜·도형·지우개·글·도장으로 바로 쓰는 판과 가리키기·가리개. 셈은 model.ts, 그리기는 draw.ts
import type { AppContext, FeatureModule } from '../../core/registry';
import { h } from '../../core/dom';
import { readTool, writeTool } from '../../core/tools';
import { iconEl } from '../../ui/icons';
import { button, openDialog, toolFrame } from '../../ui/tool';
import { BACKGROUNDS, BOARD_H, COLORS, ERASER, LINE_HEIGHT, MAX_PAGES, SHAPES, STAMPS, TEXT, addPoint, change, clampPoint, encode, erase, itemAt, newHistory, parseBoard, redo, shapePoints, tooBig, undo,
  type BoardState, type History, type Item, type Level, type Page, type Point, type Shape, type StampItem, type Stroke, type TextItem } from './model';
import { colorsFor, drawBackground, drawItems, drawLive, drawPointer } from './draw';
import './board.css';

type Tool = 'pen' | 'marker' | 'eraser' | 'shape' | 'text' | 'stamp' | 'point';
type Drag = { id: number; prev: Point; start: Point } & (
  | { kind: 'draw'; pts: Point[]; stroke: Stroke; shape: Shape | null }
  | { kind: 'erase'; items: Item[] }
  | { kind: 'move'; item: TextItem | StampItem; now: TextItem | StampItem; moved: boolean });

// icons.ts에 아직 없는 도구 아이콘 (같은 32칸·2.4 선)
const OWN: Record<string, string> = {
  marker: '<path d="M11 18 21 5l6 5-10 13-6-1z"/><path d="M11 18l-3 5 3 3 6-3M5 29h22"/>',
  eraser: '<path d="M6 19 17 7a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3L16 26h-5l-5-5a1.500 1.500 0 0 1 0-2z"/><path d="M12 13l8 9M16 26h11"/>',
  text: '<path d="M7 10V6h18v4M16 6v20M12 26h8"/>',
  shape: '<rect x="4" y="14" width="14" height="14" rx="2"/><circle cx="20" cy="12" r="8"/>',
  point: '<path d="M8 4l18 11-8 2-4 8z"/>',
  line: '<path d="M6 26 26 6"/>',
  arrow: '<path d="M6 26 26 6M14 6h12v12"/>',
  rect: '<rect x="5" y="8" width="22" height="16"/>',
  tri: '<path d="M16 6 28 26H4z"/>',
  oval: '<ellipse cx="16" cy="16" rx="12" ry="9"/>',
  cover: '<path d="M5 5h22v13H5zM16 18v9M12 23l4 4 4-4"/>',
  save: '<path d="M16 5v15M9 14l7 7 7-7M6 27h20"/>',
};
const ownIcon = (name: string) => { const el = iconEl('close'); el.innerHTML = OWN[name]; return el; };
const TOOLS: readonly [Tool, string, string][] = [
  ['pen', '펜', '펜 (Shift를 누르고 그으면 곧은 선)'], ['marker', '형광펜', '형광펜'], ['shape', '도형', '도형 고르기 (Shift를 누르고 끌면 반듯하게)'],
  ['eraser', '지우개', '지우개: 닿은 획을 통째로 지워요'],
  ['text', '글', '글: 빈 곳을 누르면 적고, 적은 글은 끌어서 옮겨요'], ['stamp', '도장', '도장 고르기'], ['point', '가리키기', '가리키기: 마우스를 따라 빨간 점이 보여요. 그려지지는 않아요'],
];
const SIZES = ['가늘게', '보통', '굵게'];
const SAVE_DELAY = 800;
const TRAIL_MS = 700; // 가리키기 자국이 사라지는 시간

export function mountBoard(el: HTMLElement, ctx: AppContext, { now = () => new Date() }: { now?: () => Date } = {}): () => void {
  const state: BoardState = readTool(ctx, 'board', parseBoard);
  const histories = new WeakMap<Page, History>();
  let tool: Tool = 'pen', color = 0, size: Level = 1, stamp = 'star', shape: Shape = 'line';
  let drag: Drag | null = null;
  let editing: { area: HTMLTextAreaElement; item: TextItem; old: TextItem | null } | null = null;
  let closePages = () => {};
  let saveTimer = 0, noteTimer = 0, frame = 0;

  const page = () => state.pages[state.at];
  const history = () => { let x = histories.get(page()); if (!x) histories.set(page(), x = newHistory()); return x; };

  // ── 화면
  const { root, bar, stage } = toolFrame('board', 'board', '칠판');
  const base = h('canvas'), live = h('canvas');
  const ring = h('div', { className: 'board-ring', hidden: true });
  const sheet = h('div', { className: 'board-sheet hand thin' }, base, live, ring);
  sheet.setAttribute('aria-label', '쓰는 판');
  const note = h('p', { className: 'board-note', hidden: true });
  note.setAttribute('role', 'status');
  const foot = h('div', { className: 'board-foot' });
  stage.append(h('div', { className: 'board-area' }, sheet, note), foot);
  el.replaceChildren(root);

  const tools = h('div', { className: 'board-group' }), stampTray = h('div', { className: 'board-tray hand thin', hidden: true }), shapeTray = h('div', { className: 'board-tray hand thin', hidden: true });
  const trays: Partial<Record<Tool, HTMLElement>> = { stamp: stampTray, shape: shapeTray };
  const closeTrays = () => { stampTray.hidden = shapeTray.hidden = true; };
  for (const [id, label, title] of TOOLS) {
    const b = button('', () => pickTool(id), { action: `tool-${id}`, title });
    b.append(id === 'pen' ? iconEl('pencil') : id === 'stamp' ? iconEl(stamp) : ownIcon(id), h('span', {}, label));
    b.classList.add('board-tool');
    tools.append(trays[id] ? h('span', { className: 'board-stamp' }, b, trays[id]) : b);
  }
  for (const [id, label] of STAMPS) stampTray.append(button('', () => { stamp = id; stampTray.hidden = true; paintBar(); }, { icon: id, title: `${label} 도장`, action: `stamp-${id}` }));
  for (const [id, label] of SHAPES) {
    const b = button('', () => { shape = id; shapeTray.hidden = true; paintBar(); }, { title: label, action: `shape-${id}` });
    b.append(ownIcon(id));
    shapeTray.append(b);
  }
  // 글을 적는 중에 눌러도 글상자가 닫히지 않게 초점을 지킨다
  const keep = (b: HTMLButtonElement) => { b.onpointerdown = b.onmousedown = e => e.preventDefault(); return b; };
  const colors = h('div', { className: 'board-group' }, ...Array.from({ length: COLORS }, (_, i) => keep(h('button', { type: 'button', className: 'board-color', dataset: { color: String(i) }, onclick: () => { color = i; if (tool === 'eraser' || tool === 'point') pickTool('pen'); restyle(); } }))));
  const sizes = h('div', { className: 'board-group' }, ...SIZES.map((label, i) => keep(h('button', { type: 'button', className: 'board-size', title: label, ariaLabel: label, dataset: { size: String(i) }, onclick: () => { size = i as Level; restyle(); } }, h('i')))));
  const undoBtn = button('', () => step(undo), { icon: 'undo', action: 'undo', title: '되돌리기 (Ctrl+Z)' });
  const redoBtn = button('', () => step(redo), { icon: 'redo', action: 'redo', title: '다시 하기 (Ctrl+Y)' });
  bar.append(tools, colors, sizes, h('div', { className: 'board-group' }, undoBtn, redoBtn));

  const prevBtn = button('', () => go(state.at - 1), { icon: 'fold', action: 'prev', title: '앞쪽 (PageUp)' });
  const nextBtn = button('', () => go(state.at + 1), { icon: 'fold', action: 'next', title: '다음 쪽 (PageDown)' });
  const count = button('', openPages, { action: 'pages', title: '쪽 모아 보기' });
  count.classList.add('board-count');
  const addBtn = button('새 쪽', addPage, { icon: 'plus', action: 'add-page' });
  const delBtn = button('', removePage, { icon: 'minus', action: 'remove-page', title: '이 쪽 빼기' });
  const clearBtn = button('전체 지우기', () => {
    commitText();
    if (!page().items.length) return;
    edit([]);
    say('모두 지웠어요. 되돌리기를 누르면 돌아와요.');
  }, { icon: 'trash', action: 'clear' });
  const saveBtn = button('그림 저장', savePng, { action: 'png', title: '이 쪽을 그림 파일(PNG)로 저장' });
  saveBtn.prepend(ownIcon('save'));
  const coverBtn = button('가리개', () => setCover(cover ? null : 0), { action: 'cover', title: '가리개: 판을 가리고 위에서부터 조금씩 보여 줘요' });
  coverBtn.prepend(ownIcon('cover'));
  const foldBtn = button('', () => { state.folded = !state.folded; commitText(); paintBar(); later(); }, { action: 'fold' });
  foot.append(h('div', { className: 'board-pages' }, prevBtn, count, nextBtn),
    h('div', { className: 'board-extra' }, addBtn, delBtn, button('바탕', openBackgrounds, { icon: 'grid', action: 'background' }), coverBtn, clearBtn, saveBtn), foldBtn);

  function paintBar(): void {
    root.classList.toggle('folded', state.folded);
    tools.querySelectorAll<HTMLElement>('.board-tool').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.action === `tool-${tool}`)));
    tools.querySelector('[data-action="tool-stamp"] svg')!.replaceWith(iconEl(stamp));
    stampTray.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.action === `stamp-${stamp}`)));
    tools.querySelector('[data-action="tool-shape"] svg')!.replaceWith(ownIcon(shape));
    shapeTray.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.action === `shape-${shape}`)));
    coverBtn.setAttribute('aria-pressed', String(!!cover));
    const palette = colorsFor(page().bg, tool === 'marker');
    colors.querySelectorAll('button').forEach((b, i) => {
      b.style.setProperty('--c', palette[i][1]);
      b.title = palette[i][0];
      b.setAttribute('aria-label', palette[i][0]);
      b.setAttribute('aria-pressed', String(i === color));
    });
    sizes.querySelectorAll('button').forEach((b, i) => { b.disabled = tool === 'eraser' || tool === 'point'; b.setAttribute('aria-pressed', String(i === size)); });
    undoBtn.disabled = !history().past.length;
    redoBtn.disabled = !history().future.length;
    prevBtn.disabled = state.at === 0;
    nextBtn.disabled = state.at === state.pages.length - 1;
    delBtn.disabled = state.pages.length === 1;
    addBtn.disabled = state.pages.length >= MAX_PAGES;
    addBtn.title = addBtn.disabled ? `쪽은 ${MAX_PAGES}장까지예요` : '새 쪽 더하기';
    clearBtn.disabled = !page().items.length;
    count.textContent = `${state.at + 1} / ${state.pages.length}쪽`;
    foldBtn.replaceChildren(iconEl('fold'), state.folded ? '도구 펴기' : '도구 접기');
    foldBtn.setAttribute('aria-expanded', String(!state.folded));
    sheet.dataset.tool = tool;
  }

  function say(text: string, stay = false): void {
    clearTimeout(noteTimer);
    note.textContent = text;
    note.hidden = !text;
    if (text && !stay) noteTimer = window.setTimeout(() => { note.hidden = true; }, 5000);
  }

  // ── 그리기
  const family = () => getComputedStyle(root).fontFamily || 'sans-serif';
  function paint(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    const g = base.getContext('2d');
    if (!g || !base.width) return;
    let items = drag?.kind === 'erase' ? drag.items : page().items;
    if (drag?.kind === 'move') { const { item, now: to } = drag; items = items.map(x => (x === item ? to : x)); }
    if (editing?.old) items = items.filter(x => x !== editing!.old);
    drawBackground(g, base.width, page().bg, family());
    drawItems(g, base.width, items, page().bg, family());
  }
  function paintLive(): void {
    const g = live.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, live.width, live.height);
    if (trail.length) {
      const t = performance.now();
      drawPointer(g, live.width, trail.map(p => ({ x: p.x, y: p.y, age: Math.min(1, (t - p.t) / TRAIL_MS) })));
    }
    if (drag?.kind === 'draw') drawLive(g, live.width, drag.stroke, drag.pts, page().bg);
  }
  // 가리키기: 자국이 다 사라질 때까지만 다시 그린다. 마지막 점은 마우스가 판에 있는 동안 남는다
  let trail: (Point & { t: number })[] = [], trailFrame = 0;
  function fade(): void {
    trailFrame = 0;
    const t = performance.now();
    trail = trail.filter((p, i) => i === trail.length - 1 || t - p.t < TRAIL_MS);
    paintLive();
    if (trail.length > 1) trailFrame = requestAnimationFrame(fade);
  }
  function stopPointing(): void { if (trail.length) { trail = []; paintLive(); } }

  // ── 가리개: 판을 덮는 막. 끌어 내리면 위에서부터 보인다. 쪽을 옮기면 다시 다 가린다
  let cover: { el: HTMLElement; y: number } | null = null;
  function setCover(y: number | null): void {
    commitText();
    if (y === null) { cover?.el.remove(); cover = null; return paintBar(); }
    if (!cover) {
      const el = h('div', { className: 'board-cover' }, h('span', {}, iconEl('fold'), '끌어 내리면 보여요'));
      let from: { y: number; top: number } | null = null;
      const pos = (e: PointerEvent) => { const r = sheet.getBoundingClientRect(); return (e.clientY - r.top) / (r.height || 1); };
      el.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); from = { y: pos(e), top: cover!.y }; el.setPointerCapture?.(e.pointerId); };
      el.onpointermove = e => { e.stopPropagation(); if (from) setCover(Math.min(0.94, Math.max(0, from.top + pos(e) - from.y))); };
      el.onpointerup = el.onpointercancel = e => { e.stopPropagation(); from = null; };
      cover = { el, y };
      sheet.append(el);
      paintBar();
    }
    cover.y = y;
    cover.el.style.top = `${y * 100}%`;
  }
  const soon = () => { frame ||= requestAnimationFrame(paint); };
  // 화면 배율만큼 촘촘한 canvas라 큰 TV에서도 또렷하다
  function fit(): void {
    const w = Math.round(sheet.clientWidth * (window.devicePixelRatio || 1));
    if (w && w !== base.width) for (const c of [base, live]) { c.width = w; c.height = Math.round(w * BOARD_H); }
    if (editing) placeEditor();
    paint(); paintLive();
  }

  // ── 바꾸기와 저장
  const refresh = () => { paint(); paintBar(); };
  function edit(next: Item[]): void {
    if (next === page().items) return;
    change(page(), history(), next);
    refresh(); later();
  }
  function step(fn: typeof undo): void {
    if (drag) return;
    commitText();
    if (fn(page(), history())) { refresh(); later(); }
  }
  function later(): void { clearTimeout(saveTimer); saveTimer = window.setTimeout(save, SAVE_DELAY); }
  let full = false;
  function save(): void {
    clearTimeout(saveTimer);
    saveTimer = 0;
    let ok = !tooBig(state);
    if (ok) {
      const before = ctx.store.get().tools.board;
      try { writeTool(ctx, 'board', state); } catch { // 저장 공간이 꽉 찼다: 다른 도구의 저장까지 막지 않게 되돌린다
        ok = false;
        const all = ctx.store.get().tools;
        if (before === undefined) delete all.board; else all.board = before;
      }
    }
    if (!ok) say('칠판이 꽉 차서 지금부터 그린 것은 저장되지 않아요. 안 쓰는 쪽을 빼 주세요.', true);
    else if (full) say('다시 저장되고 있어요.');
    full = !ok;
  }
  const flush = () => { commitText(); if (saveTimer) save(); };

  // ── 쪽
  function go(i: number): void {
    if (drag || i < 0 || i >= state.pages.length) return;
    commitText();
    state.at = i;
    if (cover) setCover(0);
    refresh(); later();
  }
  function addPage(): void {
    if (state.pages.length >= MAX_PAGES) return;
    commitText();
    state.pages.splice(state.at + 1, 0, { bg: page().bg, items: [] });
    go(state.at + 1);
  }
  function removePage(): void {
    commitText();
    if (state.pages.length === 1 || (page().items.length && !confirm('이 쪽에 쓴 것이 모두 사라져요. 뺄까요?'))) return;
    state.pages.splice(state.at, 1);
    state.at = Math.min(state.at, state.pages.length - 1);
    refresh(); later();
  }
  // 쪽 모아 보기: 눌러서 옮기고, 지금 쪽을 하나 더 만든다
  function openPages(): void {
    commitText();
    const grid = h('div', { className: 'board-bgs' });
    const copy = button('지금 쪽 하나 더', () => {
      if (state.pages.length >= MAX_PAGES) return;
      state.pages.splice(state.at + 1, 0, { bg: page().bg, items: [...page().items] });
      closePages();
      go(state.at + 1);
    }, { icon: 'plus', action: 'copy-page' });
    copy.disabled = state.pages.length >= MAX_PAGES;
    closePages = openDialog('쪽 모아 보기', grid, h('div', { className: 'actions' }, copy, button('닫기', () => closePages(), { kind: 'quiet' })));
    state.pages.forEach((p, i) => {
      const c = h('canvas', { width: 480, height: 240 }), g = c.getContext('2d');
      if (g) { drawBackground(g, 480, p.bg, family()); drawItems(g, 480, p.items, p.bg, family()); }
      const b = h('button', { type: 'button', dataset: { page: String(i) }, onclick: () => { closePages(); go(i); } }, c, `${i + 1}쪽`);
      b.setAttribute('aria-pressed', String(i === state.at));
      grid.append(b);
    });
    grid.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }
  function openBackgrounds(): void {
    commitText();
    const grid = h('div', { className: 'board-bgs' });
    const close = openDialog('바탕 고르기', grid);
    for (const [id, label] of BACKGROUNDS) {
      const c = h('canvas', { width: 320, height: 160 });
      const g = c.getContext('2d');
      if (g) drawBackground(g, 320, id, family());
      const b = h('button', { type: 'button', dataset: { bg: id }, onclick: () => { page().bg = id; close(); refresh(); later(); } }, c, label);
      b.setAttribute('aria-pressed', String(id === page().bg));
      grid.append(b);
    }
    grid.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }
  function savePng(): void {
    commitText();
    const c = h('canvas', { width: 2400, height: 1200 }), g = c.getContext('2d');
    if (!g) return;
    drawBackground(g, 2400, page().bg, family());
    drawItems(g, 2400, page().items, page().bg, family());
    c.toBlob(blob => {
      if (!blob) return say('그림을 만들지 못했어요. 다시 눌러 주세요.');
      const d = now(), two = (n: number) => String(n).padStart(2, '0');
      const a = h('a', { href: URL.createObjectURL(blob), download: `칠판-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${state.at + 1}쪽.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      say('그림 파일로 저장했어요.');
    }, 'image/png');
  }

  // ── 도구와 글
  function pickTool(id: Tool): void {
    commitText();
    const tray = trays[id], open = !!tray?.hidden;
    closeTrays();
    if (tray) tray.hidden = !open;
    if (id !== 'point') stopPointing();
    tool = id;
    ring.hidden = true;
    paintBar();
  }
  function restyle(): void {
    if (editing) { Object.assign(editing.item, { c: color, w: size }); placeEditor(); }
    paintBar();
  }
  function placeEditor(): void {
    const { area, item } = editing!, W = sheet.clientWidth;
    Object.assign(area.style, { left: `${item.x * 100}%`, top: `${item.y / BOARD_H * 100}%`, width: `${(0.99 - item.x) * 100}%`,
      fontSize: `${TEXT[item.w] * W}px`, lineHeight: String(LINE_HEIGHT), color: colorsFor(page().bg)[item.c][1] });
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight}px`;
  }
  function openEditor(item: TextItem, old: TextItem | null): void {
    const area = h('textarea', { className: 'board-text', value: item.t, rows: 1, maxLength: 500, ariaLabel: '판에 적을 글', placeholder: '여기에 적어요' });
    editing = { area, item, old };
    area.oninput = placeEditor;
    area.onblur = commitText;
    area.onkeydown = e => { if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); commitText(); } };
    area.onpointerdown = e => e.stopPropagation();
    sheet.append(area);
    placeEditor(); paint();
    area.focus();
  }
  function commitText(): void {
    if (!editing) return;
    const { area, item, old } = editing;
    editing = null; // 지우면서 blur가 또 와도 한 번만
    const t = area.value.trimEnd();
    area.remove();
    const same = old && old.t === t && old.c === item.c && old.w === item.w;
    const rest = page().items;
    if (same || (!old && !t.trim())) return paint();
    const next = { ...item, t };
    edit(old ? (t.trim() ? rest.map(x => (x === old ? next : x)) : rest.filter(x => x !== old)) : [...rest, next]);
  }

  // ── 마우스·펜·손가락
  const at = (e: PointerEvent): Point => {
    const r = live.getBoundingClientRect();
    return clampPoint((e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.width || 1));
  };
  sheet.onpointerdown = e => {
    if (drag || (e.button !== 0 && e.button !== 5)) return; // 5: 펜 뒤쪽 지우개
    e.preventDefault();
    closeTrays();
    if (editing) return commitText(); // 바깥을 누르면 적던 글만 마친다
    if (tool === 'point' && e.button === 0) return;
    const p = at(e), on = { id: e.pointerId, prev: p, start: p };
    if (tool === 'eraser' || e.button === 5) drag = { ...on, kind: 'erase', items: erase(page().items, p, p) };
    else if (tool === 'text' || tool === 'stamp') {
      const item = itemAt(page().items, p, tool === 'text' ? 't' : 'm');
      if (item) drag = { ...on, kind: 'move', item, now: item, moved: false };
      else if (tool === 'stamp') return edit([...page().items, { k: 'm', c: color, w: size, ...p, i: stamp }]);
      else return openEditor({ k: 't', c: color, w: size, t: '', x: Math.min(p.x, 1 - TEXT[size] * 3), y: Math.min(Math.max(0, p.y - TEXT[size] / 2), BOARD_H - TEXT[size] * LINE_HEIGHT) }, null);
    } else drag = { ...on, kind: 'draw', pts: [p], stroke: { k: 's', c: color, w: size, hl: tool === 'marker', d: '' }, shape: tool === 'shape' ? shape : null };
    sheet.setPointerCapture?.(e.pointerId);
    paint(); paintLive();
  };
  sheet.onpointermove = e => {
    ring.hidden = tool !== 'eraser';
    const p = at(e);
    if (tool === 'eraser') { ring.style.left = `${p.x * 100}%`; ring.style.top = `${p.y / BOARD_H * 100}%`; }
    if (tool === 'point' && !drag) { trail.push({ ...p, t: performance.now() }); trailFrame ||= requestAnimationFrame(fade); return; }
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.kind === 'draw') {
      if (drag.shape) drag.pts = shapePoints(drag.shape, drag.start, p, e.shiftKey);
      else if (e.shiftKey) drag.pts = [drag.pts[0], p];
      else for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) addPoint(drag.pts, at(c));
      paintLive();
    } else if (drag.kind === 'erase') {
      const left = erase(drag.items, drag.prev, p);
      drag.prev = p;
      if (left !== drag.items) { drag.items = left; soon(); }
    } else if (drag.moved || Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 0.006) {
      const { item, start } = drag;
      drag.moved = true;
      drag.now = { ...item, ...clampPoint(item.x + p.x - start.x, item.y + p.y - start.y) };
      soon();
    }
  };
  sheet.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag, p = at(e);
    drag = null;
    if (d.kind === 'draw') {
      if (d.shape && Math.hypot(p.x - d.start.x, p.y - d.start.y) < 0.008) return paintLive(); // 끌지 않고 누르기만 했다
      if (d.pts.length > 1 && !d.shape) addPoint(d.pts, p, 1e-6);
      edit([...page().items, { ...d.stroke, d: encode(d.pts) }]);
      paintLive();
    } else if (d.kind === 'erase') edit(d.items);
    else if (d.moved) edit(page().items.map(x => (x === d.item ? d.now : x)));
    else if (d.item.k === 't') { color = d.item.c; size = d.item.w; paintBar(); openEditor({ ...d.item }, d.item); }
  };
  sheet.onpointercancel = e => { if (drag?.id === e.pointerId) { drag = null; paint(); paintLive(); } };
  sheet.onpointerleave = () => { ring.hidden = true; stopPointing(); };

  // ── 키와 정리
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as Element).closest?.('input, textarea, select') || document.querySelector('.dialog-backdrop, .break-overlay:not(.minimized)')) return;
    const ctrl = e.ctrlKey || e.metaKey; // 한글 자판에서도 되게 글자가 아니라 자리로 본다
    if (ctrl && e.code === 'KeyZ') step(e.shiftKey ? redo : undo);
    else if (ctrl && e.code === 'KeyY') step(redo);
    else if (e.key === 'PageUp') go(state.at - 1);
    else if (e.key === 'PageDown') go(state.at + 1);
    else if (e.key === 'Escape' && !(stampTray.hidden && shapeTray.hidden)) closeTrays();
    else return;
    e.preventDefault();
  };
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
  watch?.observe(sheet);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);
  window.addEventListener('resize', fit);
  document.fonts?.addEventListener('loadingdone', soon); // 고른 글꼴이 늦게 오면 다시 그린다
  paintBar(); fit();

  return () => {
    flush();
    clearTimeout(saveTimer); clearTimeout(noteTimer); cancelAnimationFrame(frame); cancelAnimationFrame(trailFrame);
    closePages();
    watch?.disconnect();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', flush);
    window.removeEventListener('resize', fit);
    document.fonts?.removeEventListener('loadingdone', soon);
    el.replaceChildren();
  };
}

export default { mount: (el, ctx) => mountBoard(el, ctx) } satisfies FeatureModule;
