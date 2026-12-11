'use strict';

/* ============ state ============ */
let DATA = null;
let cards = [];            // sorted by sortOrder
let chapters = [];         // [{name, cards:[...]}]
let formulas = [];         // sorted by sortOrder
let fChapters = [];        // [{name, items:[...]}]
const state = {
  mode: 'cards',           // 'cards' | 'formulas'
  query: '',
  chapter: '全部',
  open: new Set(),         // sortOrder ids
  selecting: false,
  selected: new Set(),     // sortOrder ids
  pager: {},               // sortOrder -> example index
  pagerDir: null,          // pending example-slide animation {id, dir}
  shownDetail: null,       // sortOrder currently shown in detail view (for enter animation)
  chipsOpen: false,
  inPrint: false,
  detailChapter: null,     // tablet detail view: current chapter name
  detailCard: null,        // tablet detail view: selected card sortOrder
  fChapter: null,          // formula mode (tablet): current chapter name
  fItem: null,             // formula mode (tablet): selected entry sortOrder
  shownFDetail: null,      // formula sortOrder currently shown (enter animation)
  fPhoneChapter: '全部',   // formula mode (phone list): chapter filter
  fOpen: new Set(),        // formula mode (phone list): expanded entry sortOrders
  chPickerOpen: false,     // sidebar chapter picker expanded
  mPickerOpen: false,      // phone chapter picker expanded
};

const $ = (s, r) => (r || document).querySelector(s);

/* static web edition version (V1.0 first release, V1.1 master-detail layout,
   V1.2 step badges + motion polish, V1.3 on-demand bottom bar + version display,
   V1.4 fixed-height example pager: box sized by the tallest example of the card,
   V1.8 example bodies split into intro / step / self-check blocks at render
   time, and sidebar scrolling no longer chains into the detail pane,
   V1.9 hint sentences （套路：/记住：/…有讲究：…) inside example bodies are
   lifted into warm gold callout blocks at render time,
   V2.0 new 公式定理 section (plan B): top mode switch 题型卡 | 公式定理,
   formula mode reuses the master-detail shell — chapter tabs + numbered
   entry list on the left, one entry (body / 成立条件 / 备注） on the right,
   V2.1 formula section layout: the chapter switcher collapses to a single
   row (current chapter + chevron) in both modes and on both layouts, and
   formula bodies are laid out one formula / statement per line (blocks
   split on \n in the data; ' || ' inside a line renders as two cells)
   instead of one running paragraph,
   V2.2 fixes: collapsed chapter picker no longer leaves a stray white bar
   under it; example pager restored for cards whose examples arrived merged
   into one body （例题一（…）：…例题二（…）：… is split back into pages at
   render time); 泰勒公式与常用麦克劳林展开 merged into one formula entry,
   V2.3 收藏 + 置顶 (both modes): star / pin toggles in the detail header
   (phone: top of the expanded card), small markers in list rows, a
   「★ 我的收藏」 entry atop the chapter picker listing the current
   board's favorites across chapters, pinned entries float to the top of
   their list; marks persist in localStorage only) */
const APP_VERSION = 'V2.3';

/* ============ favorites & pins （收藏 / 置顶） ============
   Personal marks live in localStorage only — data.json is public and
   carries no per-user fields. Cards have no id in data.json and their
   sortOrder shifts whenever a new card is inserted into an earlier
   chapter, so cards are keyed by title (unique across the board);
   formulas carry a stable id and are keyed by that. The two boards are
   stored separately. Unknown keys (renamed / removed entries) never
   match anything and are pruned after data load. */
const FAV_VIEW = '★ 我的收藏';
const MARKS_KEY = 'zhaozhao.marks.v1';
const marks = {
  cards: { fav: new Set(), pin: new Set() },
  formulas: { fav: new Set(), pin: new Set() },
};
function markKey(mode, item) { return mode === 'cards' ? item.title : item.id; }
function loadMarks() {
  try {
    const raw = JSON.parse(localStorage.getItem(MARKS_KEY) || 'null');
    if (!raw) return;
    for (const mode of ['cards', 'formulas']) {
      for (const kind of ['fav', 'pin']) {
        const arr = raw[mode] && raw[mode][kind];
        if (Array.isArray(arr)) marks[mode][kind] = new Set(arr);
      }
    }
  } catch (e) { /* corrupted storage: start clean */ }
}
function saveMarks() {
  try {
    const out = {};
    for (const mode of ['cards', 'formulas']) {
      out[mode] = { fav: [...marks[mode].fav], pin: [...marks[mode].pin] };
    }
    localStorage.setItem(MARKS_KEY, JSON.stringify(out));
  } catch (e) { /* storage unavailable: marks just won't persist */ }
}
function pruneMarks() {
  let changed = false;
  const prune = (mode, items) => {
    if (!items.length) return;
    const valid = new Set(items.map(it => markKey(mode, it)));
    for (const kind of ['fav', 'pin']) {
      for (const k of [...marks[mode][kind]]) {
        if (!valid.has(k)) { marks[mode][kind].delete(k); changed = true; }
      }
    }
  };
  prune('cards', cards);
  prune('formulas', formulas);
  if (changed) saveMarks();
}
function isFav(mode, item) { return marks[mode].fav.has(markKey(mode, item)); }
function isPin(mode, item) { return marks[mode].pin.has(markKey(mode, item)); }
function favCount(mode) {
  const items = mode === 'cards' ? cards : formulas;
  return items.filter(it => isFav(mode, it)).length;
}
/* Pinned entries float to the top of their list; the partition is stable,
   so pinned entries keep sortOrder among themselves and so do the rest
   (input lists are already sortOrder-sorted). */
function pinnedFirst(mode, list) {
  const pin = [], rest = [];
  for (const it of list) (isPin(mode, it) ? pin : rest).push(it);
  return pin.concat(rest);
}
let justMarked = null; /* "mode:kind:key" — the toggle button to pop once */
function toggleMark(mode, kind, item) {
  const set = marks[mode][kind];
  const key = markKey(mode, item);
  set.has(key) ? set.delete(key) : set.add(key);
  saveMarks();
  justMarked = mode + ':' + kind + ':' + key;
  render();
  justMarked = null;
}
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3H4v2h7v6c0 .55.45 1 1 1s1-.45 1-1v-6h7v-2h-1c-1.66 0-3-1.34-3-3z"/></svg>';
/* The two icon-only toggles shown in a detail header (tablet) or at the
   top of an expanded card (phone): hollow / grey when off, filled star
   in warm gold and filled pin in accent red when on. */
function markButtonsHTML(mode, item) {
  const key = markKey(mode, item);
  const btn = (kind, svg, label) =>
    '<button class="mark-btn ' + kind + (marks[mode][kind].has(key) ? ' on' : '') +
    (justMarked === mode + ':' + kind + ':' + key ? ' pop' : '') +
    '" data-mark="' + kind + '" aria-label="' + label + '" title="' + label + '">' + svg + '</button>';
  return '<span class="mark-btns">' + btn('fav', STAR_SVG, '收藏') + btn('pin', PIN_SVG, '置顶') + '</span>';
}
/* Small markers riding on list rows so marked entries are recognisable
   at a glance without opening them. */
function markBadgesHTML(mode, item) {
  let h = '';
  if (isPin(mode, item)) h += '<span class="mark-badge pin">' + PIN_SVG + '</span>';
  if (isFav(mode, item)) h += '<span class="mark-badge fav">' + STAR_SVG + '</span>';
  return h ? '<span class="mark-badges">' + h + '</span>' : '';
}
loadMarks();

/* ============ text / math ============ */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function fmtInline(text) {
  let h = esc(text);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return h.replace(/\n/g, '<br>');
}
/* Format a field: display math $$...$$ kept intact for KaTeX, rest as inline text. */
function fmt(text) {
  const parts = String(text == null ? '' : text).split(/(\$\$[\s\S]*?\$\$)/g);
  return parts.map(p => {
    if (p.startsWith('$$') && p.endsWith('$$') && p.length >= 4) {
      return '<span class="dispmath">' + esc(p) + '</span>';
    }
    return fmtInline(p);
  }).join('');
}
function typeset(root) {
  if (window.renderMathInElement && root) {
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
        ],
        throwOnError: false,
      });
    } catch (e) { /* KaTeX unavailable (offline): raw TeX stays readable */ }
  }
}
/* Hint sentences inside an example body （套路：…, 记住：…, 小技巧：…,
   …有讲究：…) are lifted out of the running text into warm gold callout
   blocks (.ex-hint) so a tip never stays buried inside a paragraph.
   splitHints partitions a raw text segment into plain / hint pieces: a hint
   runs from its marker to the first '。' — or, when the marker is a lead-in
   line that hands over to a $$ derivation, to the end of that line or the
   start of the $$ block, whichever boundary comes first. The split runs on
   the raw text BEFORE KaTeX typesetting; markers never contain $ and cuts
   never fall inside a $$…$$ pair (verified over all 60 example bodies), so
   no formula can be cut in half. */
const HINT_MARK_RE = /(套路|小技巧|通法|记住结论|记住|提示|注意|关键|诀窍|要点|经验|[^\s，。；\n]{1,6}有讲究)([:：])/g;
function splitHints(text) {
  const out = [];
  let last = 0;
  HINT_MARK_RE.lastIndex = 0;
  let m;
  while ((m = HINT_MARK_RE.exec(text)) !== null) {
    const start = m.index;
    const after = start + m[0].length;
    const rest = text.slice(after);
    let end = text.length;
    const di = rest.indexOf('。');
    const ni = rest.indexOf('\n');
    const mi = rest.indexOf('$$');
    let cut = -1, incl = 0;
    if (di >= 0) { cut = di; incl = 1; }
    if (ni >= 0 && (cut < 0 || ni < cut)) { cut = ni; incl = 0; }
    if (mi >= 0 && (cut < 0 || mi < cut)) { cut = mi; incl = 0; }
    if (cut >= 0) end = after + cut + incl;
    if (start > last) out.push({ hint: false, s: text.slice(last, start) });
    out.push({ hint: true, mark: m[1] + m[2], s: text.slice(after, end) });
    last = end;
    HINT_MARK_RE.lastIndex = end;
  }
  if (last < text.length) out.push({ hint: false, s: text.slice(last) });
  return out;
}
function hintHTML(p) {
  return '<div class="ex-hint"><span class="hint-mark">' + esc(p.mark) + '</span>' +
    fmt(p.s.replace(/^\s+/, '')) + '</div>';
}
/* Render one raw segment (the intro, one step's text, or the self-check
   text) as blocks: hint pieces become .ex-hint callouts, plain pieces
   become paragraphs; when a step / self-check tag is given it rides on the
   first plain piece, and later plain pieces of a self-check stay muted. */
function segmentHTML(seg, tag) {
  const pieces = splitHints(seg);
  let h = '';
  let tagUsed = false;
  for (const p of pieces) {
    if (p.hint) { h += hintHTML(p); continue; }
    const t = p.s.trim();
    if (!t) continue;
    if (tag && !tagUsed) {
      h += '<p class="ex-block ' + (tag.check ? 'ex-check' : 'ex-step') + '">' +
        '<span class="ex-tag' + (tag.check ? ' check' : '') + '">' + tag.marker + '</span>' +
        '<span class="ex-text">' + fmt(t) + '</span></p>';
      tagUsed = true;
    } else {
      h += '<p class="ex-block' + (tag && tag.check ? ' ex-muted' : '') + '">' + fmt(t) + '</p>';
    }
  }
  if (tag && !tagUsed) {
    h = '<p class="ex-block ' + (tag.check ? 'ex-check' : 'ex-step') + '">' +
      '<span class="ex-tag' + (tag.check ? ' check' : '') + '">' + tag.marker + '</span>' +
      '<span class="ex-text"></span></p>' + h;
  }
  return h;
}

/* Lay out one example body as readable blocks. The split runs on the raw
   text BEFORE KaTeX typesetting (the step / self-check markers never contain
   $, so no formula can be cut in half): everything before the first step
   marker is the intro block, each 第X步 starts its own step block with a
   small red tag, and 自检 becomes a muted block of its own. A body with no
   marker stays a single paragraph (the wider .example-body line-height in
   CSS still applies). Hint sentences are lifted out by segmentHTML. */
function exampleBodyHTML(body) {
  const text = String(body == null ? '' : body);
  if (!/(第[一二三四五]步|自检)/.test(text)) return segmentHTML(text, null);
  const parts = text.split(/(第[一二三四五]步|自检)/g);
  let h = segmentHTML(parts[0], null);
  for (let i = 1; i < parts.length; i += 2) {
    const marker = parts[i];
    const rest = (parts[i + 1] || '').replace(/^\s*[，、：:]\s*/, '');
    h += segmentHTML(rest, { marker, check: marker === '自检' });
  }
  return h;
}

/* ============ data ============ */
async function load() {
  try {
    const res = await fetch('data.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    DATA = await res.json();
  } catch (e) {
    $('#content').innerHTML = '<div id="emptyState">数据加载失败：请确认 data.json 与本页在同一目录。</div>';
    return;
  }
  cards = (DATA.cards || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const map = new Map();
  for (const c of cards) {
    if (!map.has(c.chapter)) map.set(c.chapter, []);
    map.get(c.chapter).push(c);
  }
  chapters = Array.from(map, ([name, cs]) => ({ name, cards: cs }));
  formulas = (DATA.formulas || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
  const fmap = new Map();
  for (const f of formulas) {
    if (!fmap.has(f.chapter)) fmap.set(f.chapter, []);
    fmap.get(f.chapter).push(f);
  }
  fChapters = Array.from(fmap, ([name, items]) => ({ name, items }));
  pruneMarks();
  buildNav();
  render();
}

function matchesQuery(c) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const hay = [c.title, c.mnemonic, c.template, c.essence, c.features, c.pitfalls, c.example]
    .join('\n').toLowerCase();
  return hay.includes(q);
}
function cardMatches(c) {
  if (state.chapter !== '全部' && c.chapter !== state.chapter) return false;
  return matchesQuery(c);
}

/* ============ tablet detail view (master-detail, >=768px) ============ */
function isTablet() {
  return !!(window.matchMedia && window.matchMedia('(min-width: 768px)').matches);
}
function ensureDetailSelection() {
  if (!chapters.length) return;
  if (state.detailChapter === FAV_VIEW) {
    const favs = pinnedFirst('cards', cards.filter(c => isFav('cards', c)));
    if (favs.length && !favs.some(c => c.sortOrder === state.detailCard)) {
      state.detailCard = favs[0].sortOrder;
    }
    return;
  }
  if (!state.detailChapter || !chapters.some(ch => ch.name === state.detailChapter)) {
    state.detailChapter = chapters[0].name;
  }
  const ch = chapters.find(x => x.name === state.detailChapter);
  if (ch && ch.cards.length && !ch.cards.some(c => c.sortOrder === state.detailCard)) {
    state.detailCard = pinnedFirst('cards', ch.cards)[0].sortOrder;
  }
}
function detailListCards() {
  if (state.detailChapter === FAV_VIEW) {
    /* favorites across chapters, sortOrder order, pinned first;
       search filters within the favorites */
    return pinnedFirst('cards',
      cards.filter(c => isFav('cards', c) && matchesQuery(c)));
  }
  const ch = chapters.find(x => x.name === state.detailChapter) || chapters[0];
  if (!ch) return [];
  return pinnedFirst('cards', ch.cards.filter(matchesQuery));
}
function setDetailChapter(name) {
  state.detailChapter = name;
  state.chapter = name;
  if (name === FAV_VIEW) {
    const favs = pinnedFirst('cards', cards.filter(c => isFav('cards', c)));
    if (favs.length) state.detailCard = favs[0].sortOrder;
  } else {
    const ch = chapters.find(x => x.name === name);
    if (ch && ch.cards.length) state.detailCard = pinnedFirst('cards', ch.cards)[0].sortOrder;
  }
  render();
}

/* ============ formula section （公式定理， plan B) ============ */
function fMatchesQuery(f) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const hay = [f.title, f.category, f.body, f.conditions, f.note, f.chapter]
    .join('\n').toLowerCase();
  return hay.includes(q);
}
function ensureFSelection() {
  if (!fChapters.length) return;
  if (state.fChapter === FAV_VIEW) {
    const favs = pinnedFirst('formulas', formulas.filter(f => isFav('formulas', f)));
    if (favs.length && !favs.some(f => f.sortOrder === state.fItem)) {
      state.fItem = favs[0].sortOrder;
    }
    return;
  }
  if (!state.fChapter || !fChapters.some(ch => ch.name === state.fChapter)) {
    state.fChapter = fChapters[0].name;
  }
  const ch = fChapters.find(x => x.name === state.fChapter);
  if (ch && ch.items.length && !ch.items.some(f => f.sortOrder === state.fItem)) {
    state.fItem = pinnedFirst('formulas', ch.items)[0].sortOrder;
  }
}
function fDetailListItems() {
  if (state.fChapter === FAV_VIEW) {
    return pinnedFirst('formulas',
      formulas.filter(f => isFav('formulas', f) && fMatchesQuery(f)));
  }
  const ch = fChapters.find(x => x.name === state.fChapter) || fChapters[0];
  if (!ch) return [];
  return pinnedFirst('formulas', ch.items.filter(fMatchesQuery));
}
function setFChapter(name) {
  state.fChapter = name;
  if (name === FAV_VIEW) {
    const favs = pinnedFirst('formulas', formulas.filter(f => isFav('formulas', f)));
    if (favs.length) state.fItem = favs[0].sortOrder;
  } else {
    const ch = fChapters.find(x => x.name === name);
    if (ch && ch.items.length) state.fItem = pinnedFirst('formulas', ch.items)[0].sortOrder;
  }
  render();
}
/* A formula body is stored as lines (split on \n): every line renders as
   its own block so a table of formulas reads one-per-row instead of one
   long running paragraph whose line height jumps with every tall
   fraction. A line containing ' || ' renders as a row of cells (used to
   pair up short table entries two-per-row on wide panes; cells wrap back
   to one-per-row when narrow). A short line without math that ends with
   a colon is a group heading （第一组： / 第二组（差值型）： …). A line that
   is a single $$…$$ formula renders as a centered display block. */
function fBodyBlocks(body) {
  const lines = String(body == null ? '' : body).split('\n')
    .map(s => s.trim()).filter(Boolean);
  return lines.map(line => {
    if (line.includes(' || ')) {
      const cells = line.split(' || ')
        .map(c => '<span class="f-cell">' + fmt(c.trim()) + '</span>').join('');
      return '<div class="f-line f-row">' + cells + '</div>';
    }
    const disp = /^\$\$[\s\S]*\$\$$/.test(line);
    const group = !line.includes('$') && line.length <= 16 && /[:：]$/.test(line);
    return '<div class="f-line' + (disp ? ' disp' : '') + (group ? ' f-group' : '') + '">' +
      fmt(line) + '</div>';
  }).join('');
}
function formulaBodyHTML(f) {
  let h = '<div class="f-body">' + fBodyBlocks(f.body) + '</div>';
  if (f.conditions) h += sectionHTML('成立条件', fmt(f.conditions));
  if (f.note) {
    h += '<div class="ex-hint f-note"><span class="hint-mark">备注：</span>' +
      fmt(String(f.note).replace(/^\s+/, '')) + '</div>';
  }
  return h;
}

/* ============ nav (sidebar: chapter picker + card list; phone: picker) ============ */
/* Collapsible chapter picker, shared by the sidebar (tablet) and the top
   bar (phone) in both modes: collapsed it is a single quiet row — the
   current chapter's name plus a chevron; expanding lists every chapter
   one per row (current highlighted), and picking a chapter collapses it
   again. The open flag lives in state so re-renders keep it. */
/* picker label: the favorites entry's star rides in warm gold */
function pickerNameHTML(name) {
  if (name === FAV_VIEW) return '<span class="fav-star">★</span> 我的收藏';
  return esc(name);
}
function buildChapterPicker(container, opts) {
  if (!container) return;
  container.innerHTML = '';
  if (opts.items.length <= 1) {
    const d = document.createElement('div');
    d.className = 'side-ch-name';
    d.textContent = opts.current || (opts.items[0] ? opts.items[0].name : '');
    container.appendChild(d);
    return;
  }
  const wrap = document.createElement('div');
  wrap.className = 'ch-picker' + (opts.open ? ' open' : '');
  const head = document.createElement('button');
  head.className = 'ch-picker-head';
  head.setAttribute('aria-expanded', opts.open ? 'true' : 'false');
  head.innerHTML = '<span class="ch-picker-name">' + pickerNameHTML(opts.current) + '</span>' +
    '<span class="ch-picker-chev">▾</span>';
  head.onclick = () => opts.toggle();
  wrap.appendChild(head);
  const lw = document.createElement('div');
  lw.className = 'ch-picker-listwrap';
  const list = document.createElement('div');
  list.className = 'ch-picker-list';
  for (const it of opts.items) {
    const b = document.createElement('button');
    b.className = 'ch-picker-item' + (it.name === opts.current ? ' on' : '');
    b.innerHTML = '<span class="ch-picker-iname">' + pickerNameHTML(it.name) + '</span>' +
      (it.count != null ? '<span class="n">' + it.count + '</span>' : '');
    b.onclick = () => opts.pick(it.name);
    list.appendChild(b);
  }
  lw.appendChild(list);
  wrap.appendChild(lw);
  container.appendChild(wrap);
}
function buildSideChapter() {
  buildChapterPicker($('#sideChapter'), {
    items: [{ name: FAV_VIEW, count: favCount('cards') }]
      .concat(chapters.map(ch => ({ name: ch.name, count: ch.cards.length }))),
    current: state.detailChapter,
    open: state.chPickerOpen,
    toggle: () => { state.chPickerOpen = !state.chPickerOpen; buildNav(); },
    pick: (name) => { state.chPickerOpen = false; setDetailChapter(name); },
  });
}
function buildCardNav() {
  const nav = $('#cardNav');
  if (!nav) return;
  nav.innerHTML = '';
  const list = detailListCards();
  if (!list.length && state.detailChapter === FAV_VIEW) {
    const d = document.createElement('div');
    d.className = 'nav-empty';
    d.textContent = favCount('cards') ? '没有匹配的收藏' : '还没有收藏';
    nav.appendChild(d);
  }
  list.forEach((c, i) => {
    const ch = chapters.find(x => x.name === c.chapter);
    const idx = ch ? ch.cards.indexOf(c) + 1 : 0;
    const num = idx > 0 ? idx : i + 1;
    const picked = state.selected.has(c.sortOrder);
    const b = document.createElement('button');
    b.className = 'cnav-item' + (c.sortOrder === state.detailCard ? ' on' : '');
    let h = '<span class="num">' + String(num).padStart(2, '0') + '</span>' +
      '<span class="ttl">' + esc(c.title) + '</span>' + markBadgesHTML('cards', c);
    if (state.selecting) h += '<span class="pick' + (picked ? ' on' : '') + '"></span>';
    b.innerHTML = h;
    b.onclick = () => {
      if (state.selecting) {
        picked ? state.selected.delete(c.sortOrder) : state.selected.add(c.sortOrder);
        render();
      } else {
        state.detailCard = c.sortOrder;
        render();
      }
    };
    nav.appendChild(b);
  });
}
function buildNav() {
  if (state.mode === 'formulas') { buildFNav(); return; }
  ensureDetailSelection();
  buildSideChapter();
  buildCardNav();
  buildChapterPicker($('#chapterChips'), {
    items: [{ name: FAV_VIEW, count: favCount('cards') },
      { name: '全部', count: cards.length }]
      .concat(chapters.map(ch => ({ name: ch.name, count: ch.cards.length }))),
    current: state.chapter,
    open: state.mPickerOpen,
    toggle: () => { state.mPickerOpen = !state.mPickerOpen; buildNav(); },
    pick: (name) => { state.mPickerOpen = false; setChapter(name); },
  });
}
function setChapter(name) {
  state.chapter = name;
  buildNav();
  render();
}
/* formula mode nav: same shell as cards — sidebar chapter picker + numbered
   entry list (with a small category tag), phone chapter picker on top */
function buildFNav() {
  ensureFSelection();
  buildChapterPicker($('#sideChapter'), {
    items: [{ name: FAV_VIEW, count: favCount('formulas') }]
      .concat(fChapters.map(ch => ({ name: ch.name, count: ch.items.length }))),
    current: state.fChapter,
    open: state.chPickerOpen,
    toggle: () => { state.chPickerOpen = !state.chPickerOpen; buildNav(); },
    pick: (name) => { state.chPickerOpen = false; setFChapter(name); },
  });
  const nav = $('#cardNav');
  if (nav) {
    nav.innerHTML = '';
    const list = fDetailListItems();
    if (!list.length && state.fChapter === FAV_VIEW) {
      const d = document.createElement('div');
      d.className = 'nav-empty';
      d.textContent = favCount('formulas') ? '没有匹配的收藏' : '还没有收藏';
      nav.appendChild(d);
    }
    list.forEach((f) => {
      const ch = fChapters.find(x => x.name === f.chapter);
      const idx = ch ? ch.items.indexOf(f) + 1 : 0;
      const b = document.createElement('button');
      b.className = 'cnav-item' + (f.sortOrder === state.fItem ? ' on' : '');
      b.innerHTML = '<span class="num">' + String(idx).padStart(2, '0') + '</span>' +
        '<span class="ttl">' + esc(f.title) + '</span>' + markBadgesHTML('formulas', f) +
        '<span class="ftag">' + esc(f.category) + '</span>';
      b.onclick = () => { state.fItem = f.sortOrder; render(); };
      nav.appendChild(b);
    });
  }
  buildChapterPicker($('#chapterChips'), {
    items: [{ name: FAV_VIEW, count: favCount('formulas') },
      { name: '全部', count: formulas.length }]
      .concat(fChapters.map(ch => ({ name: ch.name, count: ch.items.length }))),
    current: state.fPhoneChapter,
    open: state.mPickerOpen,
    toggle: () => { state.mPickerOpen = !state.mPickerOpen; buildNav(); },
    pick: (name) => { state.mPickerOpen = false; state.fPhoneChapter = name; render(); },
  });
}
/* ============ card rendering ============ */
function sectionHTML(label, bodyHTML, cls) {
  return '<div class="sec ' + (cls || '') + '"><div class="sec-label">' + esc(label) +
    '</div><div class="sec-body">' + bodyHTML + '</div></div>';
}
function methodsHTML(methods) {
  return String(methods || '').split('\n').filter(l => l.trim()).map(l => {
    const m = l.match(/^\s*(\d+)[.、．]\s*([\s\S]*)$/);
    if (m) {
      return '<p class="mline step"><span class="snum">' + m[1] + '</span><span class="stext">' + fmt(m[2]) + '</span></p>';
    }
    return '<p class="mline" style="font-weight:700;margin-top:6px;">' + fmt(l) + '</p>';
  }).join('');
}
/* Some cards' examples arrive merged into a single body written as
   例题一（套路名）：…例题二（套路名）：… (the daily data regeneration only
   splits on 【例题N · 套路名】 markers, so this older writing style came
   through as one page and the pager stacked every example vertically).
   Split such a body back into one page per 例题N（…）： marker, lifting the
   parenthetical into the page title; wording is otherwise untouched. */
function splitMergedExamples(body) {
  const text = String(body || '');
  const re = /(?:^|\n)例题[一二三四五]（([^）]*)）：/g;
  const marks = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    marks.push({ at: m.index + (text[m.index] === '\n' ? 1 : 0), title: m[1], bodyAt: m.index + m[0].length });
  }
  if (marks.length < 2) return null;
  const out = [];
  if (marks[0].at > 0 && text.slice(0, marks[0].at).trim()) {
    out.push({ title: '', body: text.slice(0, marks[0].at).trim() });
  }
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].at : text.length;
    out.push({ title: mk.title, body: text.slice(mk.bodyAt, end).trim() });
  });
  return out;
}
function examplesOf(c) {
  if (Array.isArray(c.examples) && c.examples.length) {
    if (c.examples.length === 1) {
      const split = splitMergedExamples(c.examples[0].body);
      if (split) return split;
    }
    return c.examples;
  }
  return splitMergedExamples(c.example) || [{ title: '', body: c.example || '' }];
}
function exampleHTML(c) {
  const exs = examplesOf(c);
  const idx = Math.min(state.pager[c.sortOrder] || 0, exs.length - 1);
  const ex = exs[idx];
  const dir = (state.pagerDir && state.pagerDir.id === c.sortOrder) ? state.pagerDir.dir : 0;
  if (dir) state.pagerDir = null;
  let h = '<div class="example-box" data-card="' + c.sortOrder + '">';
  h += '<div class="example-head"><span class="t">例题 · 完整过程</span>';
  if (ex.title) h += '<span class="method">' + fmt(ex.title) + '</span>';
  h += '</div>';
  /* All bodies of this card share one grid cell (.example-stack in CSS):
     the stack is as tall as the tallest example, inactive ones are only
     visibility-hidden, so paging never changes the box height and the
     sections below (易错点, 口诀) stay put. */
  h += '<div class="example-stack">';
  exs.forEach((e, i) => {
    let cls = 'example-body';
    if (i === idx) {
      cls += ' active';
      if (dir) cls += dir > 0 ? ' slide-next' : ' slide-prev';
    }
    h += '<div class="' + cls + '">' + exampleBodyHTML(e.body) + '</div>';
  });
  h += '</div>';
  if (exs.length > 1) {
    h += '<div class="pager-nav"><button class="pager-arrow" data-pager="-1" aria-label="上一道">‹</button><div class="pager-dots">';
    exs.forEach((_, i) => { h += '<span class="dot' + (i === idx ? ' on' : '') + '"></span>'; });
    h += '</div><button class="pager-arrow" data-pager="1" aria-label="下一道">›</button></div>';
  }
  return h + '</div>';
}
function cardBodyHTML(c) {
  let h = '';
  h += sectionHTML('题型总述', fmt(c.template));
  h += sectionHTML('本质', fmt(c.essence));
  h += sectionHTML('题干特征', fmt(c.features));
  h += sectionHTML('固定套路', methodsHTML(c.methods));
  if (c.preconditions) h += sectionHTML('前提条件', fmt(c.preconditions));
  h += sectionHTML('例题', exampleHTML(c));
  h += sectionHTML('易错点', fmt(c.pitfalls), 'warn');
  h += '<div class="sec"><div class="sec-label">口诀</div><div class="mnemonic-banner">' + fmt(c.mnemonic) + '</div></div>';
  return h;
}
function renderList() {
  state.shownDetail = null;
  const content = $('#content');
  content.innerHTML = '';
  let visible = 0;
  /* favorites view is one cross-chapter group; otherwise chapter groups */
  const groups = state.chapter === FAV_VIEW
    ? [{ name: FAV_VIEW, all: cards.filter(c => isFav('cards', c)), favView: true }]
    : chapters.map(ch => ({ name: ch.name, all: ch.cards, favView: false }));
  for (const g of groups) {
    const vis = pinnedFirst('cards',
      g.all.filter(c => g.favView ? matchesQuery(c) : cardMatches(c)));
    if (!vis.length) continue;
    const head = document.createElement('div');
    head.className = 'chapter-head';
    let hh = '<h2>' + pickerNameHTML(g.name) + '</h2><span class="ccount">' + g.all.length + ' 张</span><span class="spacer"></span>';
    if (!g.favView) {
      hh += '<button class="link-btn" data-expand="' + esc(g.name) + '">展开本章</button>';
      if (state.selecting) hh += '<button class="link-btn" data-selall="' + esc(g.name) + '">全选本章</button>';
    }
    head.innerHTML = hh;
    content.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cards';
    vis.forEach((c) => {
      visible++;
      const ch = chapters.find(x => x.name === c.chapter);
      const idxInChapter = ch ? ch.cards.indexOf(c) + 1 : 0;
      const el = document.createElement('article');
      el.className = 'card' + (state.open.has(c.sortOrder) ? ' open' : '') + (state.selected.has(c.sortOrder) ? ' selected' : '');
      el.id = 'card-' + c.sortOrder;
      let h = '<div class="card-head">';
      h += '<span class="card-check' + (state.selected.has(c.sortOrder) ? ' on' : '') + '"></span>';
      h += '<span class="card-num">' + String(idxInChapter).padStart(2, '0') + '</span>';
      h += '<div class="card-titles"><div class="card-title">' + esc(c.title) + '</div>';
      h += '<div class="card-mnemonic">口诀：' + fmt(c.mnemonic) + '</div>';
      h += '<div class="card-meta">' + markBadgesHTML('cards', c) + '<span>' + esc(c.source || '') + '</span>';
      if (examplesOf(c).length) h += '<span class="tag">含例题</span>';
      h += '</div></div><span class="card-chev">▾</span></div>';
      if (state.open.has(c.sortOrder)) {
        h += '<div class="card-body"><div class="card-marks">' + markButtonsHTML('cards', c) + '</div>' +
          cardBodyHTML(c) + '</div>';
      }
      el.innerHTML = h;
      el.addEventListener('click', (ev) => onCardClick(ev, c));
      grid.appendChild(el);
    });
    content.appendChild(grid);
  }
  $('#emptyState').hidden = visible > 0;
  updateChrome();
  typeset(content);
}
function updateChrome() {
  const st = $('#statsText');
  /* in the favorites view with nothing favorited yet, the empty state
     says so plainly instead of blaming the search */
  const favViewEmpty =
    (state.mode === 'cards' &&
      (state.chapter === FAV_VIEW || state.detailChapter === FAV_VIEW) &&
      favCount('cards') === 0) ||
    (state.mode === 'formulas' &&
      (state.fPhoneChapter === FAV_VIEW || state.fChapter === FAV_VIEW) &&
      favCount('formulas') === 0);
  if (state.mode === 'formulas') {
    st.textContent = '共 ' + formulas.length + ' 条 · ' + fChapters.length + ' 章';
    $('#emptyState').textContent = favViewEmpty ? '还没有收藏' : '没有找到匹配的条目。';
    $('#btnSelectMode').hidden = true;
    $('#selectTools').hidden = true;
    setBottomBar(false);
    return;
  }
  $('#emptyState').textContent = favViewEmpty ? '还没有收藏' : '没有找到匹配的卡片。';
  if (state.selecting) {
    st.innerHTML = '共 ' + cards.length + ' 张卡 · ' + chapters.length + ' 章&nbsp;&nbsp;·&nbsp;&nbsp;已勾选 <span class="cnt">' +
      state.selected.size + '</span> 张待打印';
  } else {
    st.textContent = '共 ' + cards.length + ' 张卡 · ' + chapters.length + ' 章';
  }
  $('#btnSelectMode').hidden = state.selecting;
  $('#selectTools').hidden = !state.selecting;
  setBottomBar(state.selecting && state.selected.size > 0);
}
/* Bottom bar is on-demand: it slides in only in selection mode once at least
   one card is picked, and slides back out when the selection empties. */
let barTimer = null;
function setBottomBar(show) {
  const bb = $('#bottomBar');
  if (show) {
    $('#bottomCount').innerHTML = '已选 <span class="cnt">' + state.selected.size + '</span> 张';
    clearTimeout(barTimer);
    if (bb.hidden) {
      bb.hidden = false;
      bb.classList.remove('bar-out');
      void bb.offsetWidth; /* restart the slide-in transition */
      bb.classList.add('bar-in');
    }
    document.body.classList.add('bar-shown');
    return;
  }
  document.body.classList.remove('bar-shown');
  if (bb.hidden) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    bb.hidden = true;
    bb.classList.remove('bar-in', 'bar-out');
    return;
  }
  bb.classList.remove('bar-in');
  bb.classList.add('bar-out');
  clearTimeout(barTimer);
  barTimer = setTimeout(() => { bb.hidden = true; bb.classList.remove('bar-out'); }, 240);
}
function hideBottomBarNow() {
  clearTimeout(barTimer);
  const bb = $('#bottomBar');
  bb.hidden = true;
  bb.classList.remove('bar-in', 'bar-out');
  document.body.classList.remove('bar-shown');
}
function renderDetail() {
  ensureDetailSelection();
  const list = detailListCards();
  if (list.length && !list.some(c => c.sortOrder === state.detailCard)) {
    state.detailCard = list[0].sortOrder;
  }
  const content = $('#content');
  content.innerHTML = '';
  const c = cards.find(x => x.sortOrder === state.detailCard);
  if (!c || !list.length) {
    $('#emptyState').hidden = false;
    updateChrome();
    return;
  }
  $('#emptyState').hidden = true;
  const ch = chapters.find(x => x.name === c.chapter);
  const num = ch ? ch.cards.indexOf(c) + 1 : 0;
  const el = document.createElement('article');
  el.className = 'detail' + (state.shownDetail !== c.sortOrder ? ' enter' : '');
  state.shownDetail = c.sortOrder;
  let h = '<div class="detail-head"><span class="card-num">' + String(num).padStart(2, '0') + '</span><div class="card-titles">';
  h += '<div class="detail-title">' + esc(c.title) + '</div>';
  h += '<div class="card-mnemonic">口诀：' + fmt(c.mnemonic) + '</div>';
  h += '<div class="card-meta"><span>' + esc(c.source || '') + '</span>';
  if (examplesOf(c).length) h += '<span class="tag">含例题</span>';
  h += '</div></div>' + markButtonsHTML('cards', c) + '</div>';
  h += '<div class="detail-body">' + cardBodyHTML(c) + '</div>';
  el.innerHTML = h;
  el.addEventListener('click', (ev) => {
    const mb = ev.target.closest('[data-mark]');
    if (mb) { toggleMark('cards', mb.dataset.mark, c); return; }
    const pb = ev.target.closest('[data-pager]');
    if (pb) pagerStep(ev.target.closest('.example-box'), parseInt(pb.dataset.pager, 10));
  });
  content.appendChild(el);
  updateChrome();
  typeset(content);
}
/* formula mode, tablet: one entry's full detail in the right pane */
function renderFDetail() {
  ensureFSelection();
  const list = fDetailListItems();
  if (list.length && !list.some(f => f.sortOrder === state.fItem)) {
    state.fItem = list[0].sortOrder;
  }
  const content = $('#content');
  content.innerHTML = '';
  const f = formulas.find(x => x.sortOrder === state.fItem);
  if (!f || !list.length) {
    $('#emptyState').hidden = false;
    updateChrome();
    return;
  }
  $('#emptyState').hidden = true;
  const ch = fChapters.find(x => x.name === f.chapter);
  const num = ch ? ch.items.indexOf(f) + 1 : 0;
  const el = document.createElement('article');
  el.className = 'detail' + (state.shownFDetail !== f.sortOrder ? ' enter' : '');
  state.shownFDetail = f.sortOrder;
  let h = '<div class="detail-head"><span class="card-num">' + String(num).padStart(2, '0') + '</span><div class="card-titles">';
  h += '<div class="detail-title">' + esc(f.title) + '</div>';
  h += '<div class="card-meta"><span class="ftag big">' + esc(f.category) + '</span><span>' + esc(f.chapter) + '</span></div>';
  h += '</div>' + markButtonsHTML('formulas', f) + '</div>';
  h += '<div class="detail-body">' + formulaBodyHTML(f) + '</div>';
  el.innerHTML = h;
  el.addEventListener('click', (ev) => {
    const mb = ev.target.closest('[data-mark]');
    if (mb) toggleMark('formulas', mb.dataset.mark, f);
  });
  content.appendChild(el);
  updateChrome();
  typeset(content);
}
/* formula mode, phone: chapter-grouped entry list, tap an entry to expand */
function renderFList() {
  state.shownFDetail = null;
  const content = $('#content');
  content.innerHTML = '';
  let visible = 0;
  const groups = state.fPhoneChapter === FAV_VIEW
    ? [{ name: FAV_VIEW, all: formulas.filter(f => isFav('formulas', f)) }]
    : fChapters
      .filter(ch => state.fPhoneChapter === '全部' || ch.name === state.fPhoneChapter)
      .map(ch => ({ name: ch.name, all: ch.items }));
  for (const g of groups) {
    const vis = pinnedFirst('formulas', g.all.filter(fMatchesQuery));
    if (!vis.length) continue;
    const head = document.createElement('div');
    head.className = 'chapter-head';
    head.innerHTML = '<h2>' + pickerNameHTML(g.name) + '</h2><span class="ccount">' + g.all.length + ' 条</span>';
    content.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'cards';
    vis.forEach((f) => {
      visible++;
      const ch = fChapters.find(x => x.name === f.chapter);
      const idxInChapter = ch ? ch.items.indexOf(f) + 1 : 0;
      const el = document.createElement('article');
      el.className = 'card' + (state.fOpen.has(f.sortOrder) ? ' open' : '');
      let h = '<div class="card-head">';
      h += '<span class="card-num">' + String(idxInChapter).padStart(2, '0') + '</span>';
      h += '<div class="card-titles"><div class="card-title">' + esc(f.title) + '</div>';
      h += '<div class="card-meta">' + markBadgesHTML('formulas', f) +
        '<span class="ftag">' + esc(f.category) + '</span></div></div>';
      h += '<span class="card-chev">▾</span></div>';
      if (state.fOpen.has(f.sortOrder)) {
        h += '<div class="card-body"><div class="card-marks">' + markButtonsHTML('formulas', f) + '</div>' +
          formulaBodyHTML(f) + '</div>';
      }
      el.innerHTML = h;
      el.addEventListener('click', (ev) => {
        const mb = ev.target.closest('[data-mark]');
        if (mb) { toggleMark('formulas', mb.dataset.mark, f); return; }
        state.fOpen.has(f.sortOrder) ? state.fOpen.delete(f.sortOrder) : state.fOpen.add(f.sortOrder);
        render();
      });
      grid.appendChild(el);
    });
    content.appendChild(grid);
  }
  $('#emptyState').hidden = visible > 0;
  updateChrome();
  typeset(content);
}
let lastTablet = null;
function render() {
  const t = isTablet();
  if (lastTablet === null) lastTablet = t;
  buildNav();
  if (state.mode === 'formulas') {
    if (t) renderFDetail();
    else renderFList();
    return;
  }
  if (t && !state.selecting) renderDetail();
  else renderList();
}
window.addEventListener('resize', () => {
  const t = isTablet();
  if (lastTablet !== null && t !== lastTablet) render();
  lastTablet = t;
});
function pagerStep(box, d) {
  if (!box) return;
  const id = parseInt(box.dataset.card, 10);
  const c = cards.find(x => x.sortOrder === id);
  if (!c) return;
  const exs = examplesOf(c);
  let idx = (state.pager[id] || 0) + d;
  idx = Math.max(0, Math.min(exs.length - 1, idx));
  if (idx !== (state.pager[id] || 0)) {
    state.pager[id] = idx;
    state.pagerDir = { id, dir: d };
    render();
  }
}
function onCardClick(ev, c) {
  const mb = ev.target.closest('[data-mark]');
  if (mb) { toggleMark('cards', mb.dataset.mark, c); return; }
  if (ev.target.closest('[data-pager]')) {
    pagerStep(ev.target.closest('.example-box'),
      parseInt(ev.target.closest('[data-pager]').dataset.pager, 10));
    return;
  }
  if (state.selecting) {
    state.selected.has(c.sortOrder) ? state.selected.delete(c.sortOrder) : state.selected.add(c.sortOrder);
    render();
    return;
  }
  state.open.has(c.sortOrder) ? state.open.delete(c.sortOrder) : state.open.add(c.sortOrder);
  render();
}

/* swipe on example bodies (delegated) */
let touchX = null;
document.addEventListener('touchstart', (e) => {
  const b = e.target.closest('.example-body');
  touchX = b ? e.touches[0].clientX : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX == null) return;
  const box = e.target.closest('.example-box');
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (!box || Math.abs(dx) < 42) return;
  const id = parseInt(box.dataset.card, 10);
  const c = cards.find(x => x.sortOrder === id);
  if (!c) return;
  const exs = examplesOf(c);
  const d = dx < 0 ? 1 : -1;
  let idx = (state.pager[id] || 0) + d;
  idx = Math.max(0, Math.min(exs.length - 1, idx));
  if (idx !== (state.pager[id] || 0)) {
    state.pager[id] = idx;
    state.pagerDir = { id, dir: d };
    render();
  }
}, { passive: true });

/* chapter head buttons (delegated) */
document.addEventListener('click', (e) => {
  const ex = e.target.closest('[data-expand]');
  if (ex) {
    const ch = chapters.find(x => x.name === ex.dataset.expand);
    if (ch) ch.cards.forEach(c => state.open.add(c.sortOrder));
    render(); return;
  }
  const sa = e.target.closest('[data-selall]');
  if (sa) {
    const ch = chapters.find(x => x.name === sa.dataset.selall);
    if (ch) ch.cards.forEach(c => state.selected.add(c.sortOrder));
    render(); return;
  }
  const pc = e.target.closest('[data-pchip]');
  if (pc) {
    state.selected.delete(parseInt(pc.dataset.pchip, 10));
    buildPrint();
  }
});

/* ============ search / filter ============ */
function bindSearch(inputEl, clearEl, otherInput, otherClear) {
  if (!inputEl) return;
  inputEl.addEventListener('input', () => {
    state.query = inputEl.value.trim();
    clearEl.hidden = !inputEl.value;
    if (otherInput) { otherInput.value = inputEl.value; otherClear.hidden = !inputEl.value; }
    render();
  });
  clearEl.addEventListener('click', () => {
    inputEl.value = ''; state.query = ''; clearEl.hidden = true;
    if (otherInput) { otherInput.value = ''; otherClear.hidden = true; }
    render();
  });
}

/* ============ section mode switch （题型卡 | 公式定理） ============ */
function syncModeSwitch() {
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.mode === state.mode);
  });
  const ph = state.mode === 'formulas' ? '搜索公式、定理、定义…' : '搜索题型、口诀、易错点…';
  const si = $('#searchInput'); if (si) si.placeholder = ph;
  const sm = $('#searchInputM'); if (sm) sm.placeholder = ph;
}
function setMode(m) {
  if (state.mode === m) return;
  if (state.selecting) exitSelect();
  state.mode = m;
  state.chPickerOpen = false;
  state.mPickerOpen = false;
  document.body.classList.toggle('mode-formulas', m === 'formulas');
  syncModeSwitch();
  render();
}

/* ============ selection mode ============ */
function enterSelect() {
  state.selecting = true;
  state.selected.clear();
  document.body.classList.add('selecting');
  render();
}
function exitSelect() {
  state.selecting = false;
  document.body.classList.remove('selecting');
  render();
}

/* ============ print view ============ */
function fmtDate(iso) {
  if (!iso) return '';
  const p = String(iso).split('-');
  if (p.length !== 3) return iso;
  return p[0] + '年' + parseInt(p[1], 10) + '月' + parseInt(p[2], 10) + '日';
}
function enterPrint() {
  state.inPrint = true;
  $('#app').style.display = 'none';
  hideBottomBarNow();
  $('#printView').hidden = false;
  state.chipsOpen = false;
  buildPrint();
  window.scrollTo(0, 0);
}
function exitPrint() {
  state.inPrint = false;
  $('#app').style.display = '';
  $('#printView').hidden = true;
  render();
}
function buildPrint() {
  const sel = cards.filter(c => state.selected.has(c.sortOrder));
  $('#printCount').innerHTML = '已选 <b>' + sel.length + '</b> / ' + cards.length + ' 张';
  const t = $('#chipsToggle');
  t.textContent = '已选卡片清单（' + sel.length + ' 张）· 点开可逐张移除 ' + (state.chipsOpen ? '▴' : '▾');
  t.setAttribute('aria-expanded', state.chipsOpen ? 'true' : 'false');
  const chipsEl = $('#printChips');
  chipsEl.hidden = !state.chipsOpen;
  chipsEl.innerHTML = sel.map((c, i) =>
    '<span class="pchip">' + String(i + 1).padStart(2, '0') + ' ' + esc(c.title) +
    '<button data-pchip="' + c.sortOrder + '" aria-label="移除">×</button></span>').join('');
  const bk = $('#booklet');
  if (!sel.length) {
    bk.innerHTML = '<div id="emptyState">还没有选中的卡片。</div>';
    return;
  }
  const chNames = [...new Set(sel.map(c => c.chapter))].join(' · ');
  let h = '<div class="booklet-cover"><div class="bch">' + esc(chNames) + '</div>' +
    '<div class="bmeta">共 ' + sel.length + ' 张题型卡 · skill v' + esc(DATA.skillVersion || '') +
    ' · ' + fmtDate(DATA.generatedAt) + '</div></div>';
  h += '<div class="toc"><div class="tt">本册目录</div>' + sel.map((c, i) =>
    '<div class="ti"><span class="no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.title) + '</div>').join('') + '</div>';
  sel.forEach((c, i) => {
    h += '<div class="bcard"><h3><span class="no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(c.title) + '</h3>';
    h += sectionHTML('题型总述', fmt(c.template));
    h += sectionHTML('本质', fmt(c.essence));
    h += sectionHTML('题干特征', fmt(c.features));
    h += sectionHTML('固定套路', methodsHTML(c.methods));
    if (c.preconditions) h += sectionHTML('前提条件', fmt(c.preconditions));
    const exs = examplesOf(c);
    let exH = '';
    exs.forEach((ex, j) => {
      exH += '<div class="ex-title">例题' + ['一', '二', '三', '四', '五'][j] + (ex.title ? ' · ' + fmt(ex.title) : '') + '</div>' + fmt(ex.body);
    });
    h += sectionHTML('例题 · 完整过程', exH);
    h += sectionHTML('易错点', fmt(c.pitfalls), 'warn');
    h += '<div class="sec"><div class="sec-label">口诀</div><div class="mnemonic-banner">' + fmt(c.mnemonic) + '</div></div>';
    h += '</div>';
  });
  bk.innerHTML = h;
  typeset(bk);
}

/* ============ wire up ============ */
function togglePanel(panel) {
  panel.hidden = !panel.hidden;
}
document.addEventListener('DOMContentLoaded', () => {
  bindSearch($('#searchInput'), $('#searchClear'), $('#searchInputM'), $('#searchClearM'));
  bindSearch($('#searchInputM'), $('#searchClearM'), $('#searchInput'), $('#searchClear'));
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.addEventListener('click', () => setMode(b.dataset.mode));
  });
  const printAll = () => { state.selected = new Set(cards.map(c => c.sortOrder)); enterPrint(); };
  $('#btnPrintAll').onclick = printAll;
  $('#btnPrintAllM').onclick = printAll;
  $('#btnSkill').onclick = () => togglePanel($('#skillPanel'));
  $('#btnSkillM').onclick = () => togglePanel($('#skillPanelM'));
  $('#btnSelectMode').onclick = enterSelect;
  $('#btnSelectDone').onclick = exitSelect;
  $('#btnBottomDone').onclick = exitSelect;
  $('#btnSelectAll').onclick = () => { cards.forEach(c => state.selected.add(c.sortOrder)); render(); };
  $('#btnSelectNone').onclick = () => { state.selected.clear(); render(); };
  const goPrintFromBar = () => { if (state.selected.size) enterPrint(); };
  $('#btnBottomPrint').onclick = goPrintFromBar;
  $('#btnBack').onclick = exitPrint;
  $('#btnPrintClear').onclick = () => { state.selected.clear(); buildPrint(); };
  $('#chipsToggle').onclick = () => { state.chipsOpen = !state.chipsOpen; buildPrint(); };
  $('#btnDoPrint').onclick = () => { if (state.selected.size) window.print(); };
  $('#sideVersion').textContent = APP_VERSION;
  $('#footVersion').textContent = APP_VERSION;
  load();
});
