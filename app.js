'use strict';

/* ============ state ============ */
let DATA = null;
let cards = [];            // sorted by sortOrder
let chapters = [];         // [{name, cards:[...]}]
let formulas = [];         // sorted by sortOrder
let fChapters = [];        // [{name, items:[...]}]
const state = {
  mode: 'cards',           // 'cards' | 'formulas' | 'practice'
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
   their list; marks persist in localStorage only,
   V2.4 AI 出题： a third mode 「练一练」 (random draw / by chapter / by
   card type, 基础/中档， problem first, stepped solution on reveal,
   会了/没会 recorded in local stats) plus an 「AI 出一道同类题」 button
   at the foot of every card detail; calls the user's own DeepSeek / GLM
   key (typed into the in-app settings, kept in localStorage only,
   never in code or data.json) straight from the browser),
   V2.5 practice scope pickers （按章节 / 按题型） are custom dark
   dropdowns in the chapter-picker style instead of native <select>
   (whose expanded list is a white sheet that clashes with the theme);
   the three mode-switch labels stay on one line (nowrap + tighter
   padding/font so 公式定理 no longer wraps in the sidebar); and the
   practice sidebar (previously empty) holds 统计 + 错题本： grading
   没会 saves the problem (cap 100, localStorage) for later review,
   with per-chapter practice stats alongside the totals,
   V2.6 motion lightened across the board (junhao: switching felt too
   heavy): every transition/animation <=200ms ease-out, no overshoot
   or scale pop, slide/fade offsets shrunk — light and quick, kept,
   V2.7 练一练真题模式： scope gains a fourth segment 真题 with the
   2021–2026 数学二 papers (22 questions each: stem + options +
   reference answer + chapter tag, lazy-loaded from exams.json so the
   daily data.json regeneration never touches it); whole-paper order
   or random draw, answer shown on reveal, and the 解析 is generated
   on the spot by the user's own AI key in 固定套路 step format and
   cached in localStorage per year+number (no third-party 解析 text
   is shipped); grading feeds the same stats / 错题本. Same release:
   the tablet sidebar folds away via an edge toggle (state kept in
   localStorage, shared across all three boards; phones unaffected),
   V2.8 AI 解析公式定界符归一化：DeepSeek 偶尔用 \[...\] / \(...\)
   定界公式（原始 LaTeX 直接显示），渲染入口统一转成 $$...$$ /
   $...$ 再走 KaTeX——既有 $ 内容与真题题干里的 \\( 换行不误伤，
   旧错题本 / 真题解析缓存自动恢复正常显示；出题与解析提示词同时
   明令禁止这两种定界符,
   V2.9 练一练扩功能第一批（刷题体验）：真题自动判分（选择点选提交、
   填空输入比对带等价写法容错归一化、比对不上自判兜底，解答题
   保持自评）；做题计时（题目区 mm:ss，统计记平均用时）；分级
   提示（AI 三级、逐条展开、不泄露答案，真题提示按年份+题号缓存）；
   错题重练（遮答案重答、做对移出/做错保留更新日期、超 3 天标
   「该复习了」）；收藏题目（题目区星标，左栏收藏题列表与错题本
   并列）。统计/错题/收藏同存 localStorage，旧存档兼容 */
const APP_VERSION = 'V2.9';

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
/* AI replies sometimes delimit math with \[...\] / \(...\) instead of
   $$...$$ / $...$ (DeepSeek does this intermittently), which the KaTeX
   setup here never sees, so the raw TeX shows through in 解析. Normalize
   those delimiters to $ form before any splitting or rendering.
   Existing $...$ / $$...$$ spans are copied verbatim, and a \[ or \(
   that is really a LaTeX line break \\ followed by a bracket (cases
   rows like \\(x+1) in the 真题 stems) is left alone. Idempotent, so
   错题本 / 真题解析 text cached before this fix renders correctly
   again without clearing storage. */
function normalizeMathDelims(text) {
  const s = String(text == null ? '' : text);
  if (!s.includes('\\[') && !s.includes('\\(')) return s;
  /* delimiters nested inside an outer \[..\] / \(..\) pair are already
     math: drop the inner delimiter characters (and any stray $) so the
     converted $$..$$ / $..$ stays valid KaTeX */
  const stripInner = (inner) => {
    let r = '';
    for (let k = 0; k < inner.length; k++) {
      const c = inner[k];
      if (c === '\\' && '[]()'.includes(inner[k + 1] || '') && inner[k - 1] !== '\\') { k++; continue; }
      if (c === '$' && inner[k - 1] !== '\\') continue;
      r += c;
    }
    return r;
  };
  let out = '';
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('$$', i)) {
      const end = s.indexOf('$$', i + 2);
      if (end < 0) { out += s.slice(i); break; }
      out += s.slice(i, end + 2); i = end + 2; continue;
    }
    if (s[i] === '$' && s[i - 1] !== '\\') {
      const nl = s.indexOf('\n', i + 1);
      const end = s.indexOf('$', i + 1);
      if (end > 0 && (nl < 0 || end < nl)) { out += s.slice(i, end + 1); i = end + 1; continue; }
      out += s[i]; i++; continue;
    }
    if (s[i] === '\\' && (s[i + 1] === '[' || s[i + 1] === '(') && s[i - 1] !== '\\') {
      const disp = s[i + 1] === '[';
      const close = disp ? '\\]' : '\\)';
      let j = s.indexOf(close, i + 2);
      while (j >= 0 && s[j - 1] === '\\') j = s.indexOf(close, j + 1);
      if (j >= 0) {
        const inner = stripInner(s.slice(i + 2, j));
        out += disp ? '$$' + inner + '$$' : '$' + inner + '$';
        i = j + 2; continue;
      }
    }
    out += s[i]; i++;
  }
  return out;
}
/* Format a field: display math $$...$$ kept intact for KaTeX, rest as inline text. */
function fmt(text) {
  const parts = normalizeMathDelims(text).split(/(\$\$[\s\S]*?\$\$)/g);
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
  /* normalize first so splitHints sees $$ boundaries (not \[) and never
     cuts a hint in the middle of a display formula */
  const text = normalizeMathDelims(body);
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
  if (state.mode === 'practice') {
    /* the practice board has no chapter nav; clear the containers so
       nothing stale shows when switching back */
    for (const sel of ['#sideChapter', '#cardNav', '#chapterChips']) {
      const n = $(sel);
      if (n) n.innerHTML = '';
    }
    return;
  }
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
  h += aiCardSectionHTML(c);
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
  if (state.mode === 'practice') {
    $('#btnSelectMode').hidden = true;
    $('#selectTools').hidden = true;
    setBottomBar(false);
    return;
  }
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
    if (onCardAIClick(ev, c)) return;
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
  if (state.mode === 'practice') { renderPractice(); return; }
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
  if (!state.selecting && onCardAIClick(ev, c)) return;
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

/* ============ section mode switch （题型卡 | 公式定理 | 练一练） ============ */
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
  document.body.classList.toggle('mode-practice', m === 'practice');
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

/* ============ AI 出题 （练一练 + 同类题） ============
   The API key is junhao's own, typed into the in-app settings panel and
   kept in localStorage on this device only — it is never written into
   code or data.json (the repo is public). Two providers, each with its
   own saved key / base URL / model; generation calls the selected one
   straight from the browser (OpenAI-compatible /chat/completions).
   Verified 2026-12-11: DeepSeek's CORS preflight passes, so browser
   calls work; GLM's preflight returns no Access-Control-Allow-*
   headers, so browsers block direct calls — the settings panel says so
   when GLM is selected. */
const AI_SETTINGS_KEY = 'zhaozhao.ai.v1';
const AI_PROVIDERS = {
  deepseek: { label: 'DeepSeek', base: 'https://api.deepseek.com', model: 'deepseek-chat' },
  glm: { label: 'GLM（智谱）', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
};
const aiSettings = {
  provider: 'deepseek',
  providers: {
    deepseek: { key: '', base: AI_PROVIDERS.deepseek.base, model: AI_PROVIDERS.deepseek.model },
    glm: { key: '', base: AI_PROVIDERS.glm.base, model: AI_PROVIDERS.glm.model },
  },
};
function loadAISettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || 'null');
    if (!raw) return;
    if (raw.provider && aiSettings.providers[raw.provider]) aiSettings.provider = raw.provider;
    for (const p of Object.keys(aiSettings.providers)) {
      const s = raw.providers && raw.providers[p];
      if (!s) continue;
      if (typeof s.key === 'string') aiSettings.providers[p].key = s.key;
      if (s.base) aiSettings.providers[p].base = s.base;
      if (s.model) aiSettings.providers[p].model = s.model;
    }
  } catch (e) { /* corrupted storage: presets stand */ }
}
function saveAISettings() {
  try { localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(aiSettings)); } catch (e) { /* won't persist */ }
}
function aiCurrent() { return aiSettings.providers[aiSettings.provider]; }
loadAISettings();

/* practice stats + 错题本： shared by the 练一练 board and the card
   同类题 button. Stored together under zhaozhao.practice.v1; the shape
   grew from {total, ok} to also carry byChapter counts and the wrong
   list — old saves load with the new fields defaulting empty, so
   previously recorded practice is never lost. */
const PRACTICE_STATS_KEY = 'zhaozhao.practice.v1';
const WRONG_CAP = 100;
const FAV_CAP = 100;
/* timeTotal/timeCount feed 平均用时； favorites is 收藏题 (same entry
   shape as wrong). Both default empty so pre-V2.9 saves load intact. */
const practiceStats = {
  total: 0, ok: 0, byChapter: {}, wrong: [],
  timeTotal: 0, timeCount: 0, favorites: [],
};
function loadPracticeStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRACTICE_STATS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.total === 'number') practiceStats.total = raw.total;
    if (typeof raw.ok === 'number') practiceStats.ok = raw.ok;
    if (raw.byChapter && typeof raw.byChapter === 'object') {
      for (const ch of Object.keys(raw.byChapter)) {
        const s = raw.byChapter[ch];
        if (s && typeof s.total === 'number') {
          practiceStats.byChapter[ch] = {
            total: s.total,
            ok: typeof s.ok === 'number' ? s.ok : 0,
          };
        }
      }
    }
    if (Array.isArray(raw.wrong)) {
      practiceStats.wrong = raw.wrong.filter(w =>
        w && typeof w.problem === 'string' && w.problem.trim());
    }
    if (typeof raw.timeTotal === 'number') practiceStats.timeTotal = raw.timeTotal;
    if (typeof raw.timeCount === 'number') practiceStats.timeCount = raw.timeCount;
    if (Array.isArray(raw.favorites)) {
      practiceStats.favorites = raw.favorites.filter(w =>
        w && typeof w.problem === 'string' && w.problem.trim());
    }
  } catch (e) { /* start clean */ }
}
function savePracticeStats() {
  try { localStorage.setItem(PRACTICE_STATS_KEY, JSON.stringify(practiceStats)); } catch (e) { /* won't persist */ }
}
/* grading a quiz: bump totals + its chapter (+ elapsed time into the
   平均用时 pool), and a 没会 also files the problem into the 错题本
   (newest last, oldest dropped past the cap). opts.wrongId marks a
   错题重练 grade: 做对 removes that entry instead of filing anything,
   做错 keeps it and refreshes its date (no duplicate entry). */
function recordGrade(quiz, ok, seconds, opts) {
  practiceStats.total += 1;
  if (ok) practiceStats.ok += 1;
  if (typeof seconds === 'number' && isFinite(seconds) && seconds >= 1) {
    practiceStats.timeTotal += seconds;
    practiceStats.timeCount += 1;
  }
  const ch = quiz.chapter || '';
  if (ch) {
    const s = practiceStats.byChapter[ch] ||
      (practiceStats.byChapter[ch] = { total: 0, ok: 0 });
    s.total += 1;
    if (ok) s.ok += 1;
  }
  const redoId = opts && opts.wrongId;
  if (redoId) {
    if (ok) {
      practiceStats.wrong = practiceStats.wrong.filter(w => w.id !== redoId);
    } else {
      const w = practiceStats.wrong.find(x => x.id === redoId);
      if (w) {
        w.date = new Date().toISOString().slice(0, 10);
        if (!w.solution && quiz.solution) w.solution = quiz.solution;
        if (!w.answer && quiz.answer) w.answer = quiz.answer;
      }
    }
  } else if (!ok) {
    practiceStats.wrong.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      problem: quiz.problem,
      solution: quiz.solution || '',
      answer: quiz.answer || '',
      qtype: quiz.qtype || '',
      options: quiz.options || null,
      examYear: quiz.examYear || null,
      examNo: quiz.examNo || null,
      tag: quiz.tag || ch,
      chapter: ch,
      cardTitle: quiz.cardTitle || '',
      difficulty: quiz.difficulty || '基础',
      date: new Date().toISOString().slice(0, 10),
    });
    while (practiceStats.wrong.length > WRONG_CAP) practiceStats.wrong.shift();
  }
  savePracticeStats();
}
function removeWrong(id) {
  practiceStats.wrong = practiceStats.wrong.filter(w => w.id !== id);
  savePracticeStats();
}
/* a wrong entry untouched for over 3 days is due for review */
function wrongDue(w) {
  if (!w || !w.date) return false;
  const then = new Date(w.date + 'T00:00:00');
  if (isNaN(then)) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.floor((today - then) / 86400000) > 3;
}
loadPracticeStats();

/* ---- 收藏题 (favorite problems, localStorage with the stats) ---- */
function favKeyOf(e) {
  return e && e.examYear && e.examNo
    ? 'exam-' + e.examYear + '-' + e.examNo
    : 'p:' + (e ? e.problem : '');
}
function isFavQuestion(e) {
  const k = favKeyOf(e);
  return practiceStats.favorites.some(f => f.key === k);
}
function toggleFavQuestion(e) {
  const k = favKeyOf(e);
  if (practiceStats.favorites.some(f => f.key === k)) {
    practiceStats.favorites = practiceStats.favorites.filter(f => f.key !== k);
  } else {
    practiceStats.favorites.push(Object.assign({}, e, {
      key: k,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date: new Date().toISOString().slice(0, 10),
    }));
    while (practiceStats.favorites.length > FAV_CAP) practiceStats.favorites.shift();
  }
  savePracticeStats();
}
function removeFav(id) {
  practiceStats.favorites = practiceStats.favorites.filter(f => f.id !== id);
  savePracticeStats();
}

/* ---- 做题计时： one running clock for whichever question is on
   screen; starts when a question appears, stops on reveal/submit,
   resets on the next question. The interval only rewrites the
   [data-timer] text node, never a full render. ---- */
const quizTimer = { key: '', startedAt: 0, base: 0, running: false, iv: null };
function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}
function timerElapsed() {
  return quizTimer.base +
    (quizTimer.running ? (Date.now() - quizTimer.startedAt) / 1000 : 0);
}
function tickTimer() {
  const t = fmtClock(timerElapsed());
  document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = t; });
}
function timerStartNew(key) {
  quizTimer.key = key;
  quizTimer.base = 0;
  quizTimer.running = true;
  quizTimer.startedAt = Date.now();
  if (!quizTimer.iv) quizTimer.iv = setInterval(tickTimer, 500);
}
function timerStop() {
  if (quizTimer.running) {
    quizTimer.base = timerElapsed();
    quizTimer.running = false;
  }
  tickTimer();
  return quizTimer.base;
}
function timerSpanHTML(key, storedSec, running) {
  const live = running && quizTimer.key === key && quizTimer.running;
  return '<span class="quiz-timer"' + (live ? ' data-timer' : '') + '>' +
    fmtClock(live ? timerElapsed() : storedSec) + '</span>';
}

/* ---- 自动判分： fill-in answer comparison with tolerant
   normalization (spaces / $ / \dfrac / \left\right / \frac12 vs
   1/2 / sqrt(3) vs \sqrt3 / pi vs \pi / numeric equivalence), so
   equivalent writings are not marked wrong; anything still
   unmatched falls back to 我对了/我错了 self-judging in the UI. ---- */
function normalizeAnswer(s) {
  let t = String(s == null ? '' : s);
  t = t.replace(/\$/g, '');
  t = t.replace(/\\displaystyle|\\limits/g, '');
  t = t.replace(/\\[dt]frac/g, '\\frac');
  t = t.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '');
  t = t.replace(/\\(?:mathrm|text|operatorname|mathbf|boldsymbol|mathbb)\{([^{}]*)\}/g, '$1');
  t = t.replace(/\\quad|\\qquad/g, '');
  t = t.replace(/\\[,;:!]/g, '');
  let prev;
  do {
    prev = t;
    t = t.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  } while (t !== prev);
  t = t.replace(/\\frac(\d)(\d)/g, '($1)/($2)');
  t = t.replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)').replace(/\\sqrt(\d)/g, 'sqrt($1)');
  t = t.replace(/\^\{([^{}]+)\}/g, '^($1)').replace(/_\{([^{}]+)\}/g, '_($1)');
  t = t.replace(/\\pi/g, 'pi');
  t = t.replace(/\\([a-zA-Z]+)/g, '$1');
  t = t.replace(/[{}\\]/g, '');
  t = t.replace(/\((\d+(?:\.\d+)?)\)/g, '$1');
  t = t.replace(/[，。；、：]/g, '');
  t = t.replace(/[一-鿿]/g, '');
  t = t.replace(/（/g, '(').replace(/）/g, ')').replace(/，/g, ',');
  t = t.replace(/\s+/g, '').toLowerCase();
  return t;
}
function numericValue(t) {
  let e = t.replace(/pi/g, '(' + Math.PI + ')');
  if (!/^[\d.+\-*/^()e]+$/.test(e) || !/\d/.test(e)) return null;
  e = e.replace(/([\d)])e/g, '$1*E').replace(/e(?=[\d(])/g, 'E*')
    .replace(/e/g, '(' + Math.E + ')');
  e = e.replace(/([\d)])\(/g, '$1*(').replace(/\^/g, '**');
  try {
    const v = Function('"use strict";return(' + e + ')')();
    return typeof v === 'number' && isFinite(v) ? v : null;
  } catch (err) { return null; }
}
function answersMatch(input, answer) {
  const a = normalizeAnswer(input);
  const b = normalizeAnswer(answer);
  if (!a || !b) return false;
  if (a === b) return true;
  const na = numericValue(a), nb = numericValue(b);
  return na != null && nb != null &&
    Math.abs(na - nb) <= 1e-9 * Math.max(1, Math.abs(nb));
}

/* one quiz instance's state machine:
   idle → loading → problem → revealed → graded (error from loading) */
function newQuiz() {
  return {
    status: 'idle', tag: '', problem: '', solution: '', error: '', graded: null,
    chapter: '', cardTitle: '', difficulty: '基础',
    hints: [], hintLoading: false, hintError: '',
    elapsedSec: 0, timerKey: '',
  };
}
const practice = {
  scope: 'random',     // 'random' | 'chapter' | 'card' | 'exam'
  chapter: null,       // chapter name for scope=chapter （公式手册九章）
  cardTitle: null,     // card title for scope=card
  difficulty: '基础',   // '基础' | '中档'
  quiz: newQuiz(),
  reviewId: null,      // 错题本 entry open in the review view (tablet)
  favId: null,         // 收藏题 entry open in the review view (tablet)
  redo: null,          // 错题重练 state (see startRedo)
  examYear: '全部年份', // scope=exam: '全部年份' | '2021'..'2026'
  examWay: 'rand',     // scope=exam: 'seq' 整卷顺序 | 'rand' 随机抽题
};
/* 真题 mode state: papers lazy-load from exams.json on first entry
   (kept out of data.json, which the daily sync regenerates); the
   解析 is AI-generated on reveal and cached per year+number */
const EXAM_SOL_KEY = 'zhaozhao.examSol.v1';
const exam = {
  data: null,          // {years:[{year, questions:[...]}]}
  loading: false,
  error: '',
  cur: null,           // {year, q} currently shown
  revealed: false,
  graded: null,        // 'ok' | 'no' for the current question
  gradedKeys: new Set(), // 'year-no' already graded this session
  solStatus: 'idle',   // idle | loading | done | none | error
  solution: '',
  solError: '',
  picked: null,        // 选择题： letter chosen before submit
  fill: '',            // 填空题： typed answer
  submitted: false,    // 自动判分 submitted (vs peeked via 看答案）
  correct: null,       // auto-grade result; null while self-judge pending
  selfJudgePending: false, // 填空比对不上，等我对了/我错了
  wasGraded: false,    // already graded earlier this session
  hints: [], hintLoading: false, hintError: '',
  elapsedSec: 0, timerKey: '',
};
function examSolCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_SOL_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) { return {}; }
}
function examSolGet(year, no) {
  const v = examSolCache()[year + '-' + no];
  return typeof v === 'string' && v.trim() ? v : '';
}
function examSolPut(year, no, text) {
  try {
    const cache = examSolCache();
    cache[year + '-' + no] = text;
    localStorage.setItem(EXAM_SOL_KEY, JSON.stringify(cache));
  } catch (e) { /* won't persist */ }
}
/* 分级提示 for 真题 are cached per year+number, like the 解析 */
const EXAM_HINT_KEY = 'zhaozhao.examHint.v1';
function examHintGet(year, no) {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_HINT_KEY) || 'null');
    const v = raw && raw[year + '-' + no];
    return Array.isArray(v) ? v.filter(h => typeof h === 'string') : [];
  } catch (e) { return []; }
}
function examHintPut(year, no, hints) {
  try {
    const raw = JSON.parse(localStorage.getItem(EXAM_HINT_KEY) || 'null');
    const cache = raw && typeof raw === 'object' ? raw : {};
    cache[year + '-' + no] = hints;
    localStorage.setItem(EXAM_HINT_KEY, JSON.stringify(cache));
  } catch (e) { /* won't persist */ }
}
async function loadExams() {
  if (exam.data || exam.loading) return;
  exam.loading = true;
  exam.error = '';
  try {
    const res = await fetch('exams.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    if (!j || !Array.isArray(j.years) || !j.years.length) throw new Error('empty');
    exam.data = j;
  } catch (e) {
    exam.error = '真题数据加载失败，请检查网络后重试。';
  }
  exam.loading = false;
  if (state.mode === 'practice' && practice.scope === 'exam') render();
}
function examYears() {
  return exam.data ? exam.data.years.map(y => y.year) : [];
}
function examPool() {
  if (!exam.data) return [];
  const out = [];
  for (const y of exam.data.years) {
    if (practice.examYear !== '全部年份' && String(y.year) !== practice.examYear) continue;
    for (const q of y.questions) out.push({ year: y.year, q });
  }
  return out;
}
function examSetCur(entry) {
  exam.cur = entry;
  exam.revealed = false;
  exam.graded = null;
  exam.solStatus = 'idle';
  exam.solution = '';
  exam.solError = '';
  exam.picked = null;
  exam.fill = '';
  exam.submitted = false;
  exam.correct = null;
  exam.selfJudgePending = false;
  exam.wasGraded = exam.gradedKeys.has(entry.year + '-' + entry.q.no);
  exam.hints = examHintGet(entry.year, entry.q.no);
  exam.hintLoading = false;
  exam.hintError = '';
  exam.elapsedSec = 0;
  exam.timerKey = 'exam-' + entry.year + '-' + entry.q.no + '-' + Date.now();
  timerStartNew(exam.timerKey);
}
function examDrawRandom() {
  const pool = examPool();
  if (!pool.length) return;
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && exam.cur &&
      next.year === exam.cur.year && next.q.no === exam.cur.q.no) {
    next = pool[(pool.indexOf(next) + 1) % pool.length];
  }
  examSetCur(next);
}
function examSeqGo(idx) {
  const y = exam.data && exam.data.years.find(v => String(v.year) === practice.examYear);
  if (!y || !y.questions.length) return;
  const i = Math.max(0, Math.min(y.questions.length - 1, idx));
  examSetCur({ year: y.year, q: y.questions[i] });
}
/* AI 解析 for a 真题： prompt carries stem + options + reference
   answer; the stepped solution must land on that answer. Cached in
   localStorage so each question is generated at most once. */
async function examExplain() {
  if (!exam.cur) return;
  const { year, q } = exam.cur;
  const cached = examSolGet(year, q.no);
  if (cached) { exam.solution = cached; exam.solStatus = 'done'; return; }
  if (!aiCurrent().key) { exam.solStatus = 'none'; return; }
  exam.solStatus = 'loading';
  exam.solError = '';
  render();
  const opts = (q.options && q.options.length)
    ? '\n选项：\n' + q.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
  const messages = [
    { role: 'system', content: '你是考研数学二老师，讲解真题时按固定套路分步写，结论必须与给定的参考答案一致。' },
    { role: 'user', content:
      '这是 ' + year + ' 年考研数学二真题第 ' + q.no + ' 题（' + q.type + '题，' + q.chapter + '）。\n' +
      '题干：\n' + q.stem + opts + '\n参考答案：' + q.answer + '\n' +
      '请写这道题的解析，要求：\n' +
      '1. 先一句话点明题型/考点，再「第一步 ……」「第二步 ……」分步写，每步标明在干什么；\n' +
      '2. 最后一行「自检：……」核对结果，结论必须与参考答案一致；可以带一句「套路：……」提示；\n' +
      '3. 公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符；\n' +
      '4. 只输出解析正文，不要重复题干，不要 markdown 代码围栏。' },
  ];
  try {
    const text = (await aiChat(messages, 0.3)).trim();
    if (!text) throw new Error('empty');
    /* the question may have changed while generating */
    if (exam.cur && exam.cur.year === year && exam.cur.q.no === q.no) {
      exam.solution = text;
      exam.solStatus = 'done';
    }
    examSolPut(year, q.no, text);
  } catch (e) {
    if (exam.cur && exam.cur.year === year && exam.cur.q.no === q.no) {
      exam.solStatus = 'error';
      exam.solError = (e && e.message) || '解析生成失败，请重试。';
    }
  }
  render();
}
function examEntry() {
  const { year, q } = exam.cur;
  return {
    problem: q.stem,
    solution: exam.solStatus === 'done' ? exam.solution : examSolGet(year, q.no),
    answer: q.answer,
    qtype: q.type,
    options: q.options || null,
    examYear: year,
    examNo: q.no,
    tag: year + ' 真题第 ' + q.no + ' 题 · ' + q.chapter,
    chapter: q.chapter,
    cardTitle: '',
    difficulty: '基础',
  };
}
/* record the grade once per question per session (auto or self) */
function examFinishGrade(ok) {
  const { year, q } = exam.cur;
  exam.graded = ok ? 'ok' : 'no';
  if (exam.gradedKeys.has(year + '-' + q.no)) return;
  exam.gradedKeys.add(year + '-' + q.no);
  recordGrade(examEntry(), ok, exam.elapsedSec);
}
function examGrade(ok) {
  if (!exam.cur || !exam.revealed || exam.graded) return;
  examFinishGrade(ok);
}
/* 自动判分 submit for 选择/填空： choice compares the letter, fill-in
   compares normalized text — a mismatch is not auto-failed, it shows
   the reference answer and waits for 我对了/我错了 self-judging so
   equivalent writings are never misjudged. */
function examSubmit() {
  if (!exam.cur || exam.submitted || exam.revealed) return;
  const { q } = exam.cur;
  if (q.type === '选择' && !exam.picked) return;
  if (q.type === '填空' && !exam.fill.trim()) return;
  exam.elapsedSec = timerStop();
  exam.submitted = true;
  exam.revealed = true;
  if (q.type === '选择') {
    exam.correct = exam.picked === q.answer;
    examFinishGrade(exam.correct);
  } else if (answersMatch(exam.fill, q.answer)) {
    exam.correct = true;
    examFinishGrade(true);
  } else {
    exam.correct = null;
    exam.selfJudgePending = true;
  }
  render();
  examExplain().then(() => render());
}
function examSelfJudge(ok) {
  if (!exam.selfJudgePending) return;
  exam.selfJudgePending = false;
  exam.correct = ok;
  examFinishGrade(ok);
  render();
}

/* ---- 分级提示： three levels, one click each, never the answer ---- */
const HINT_LEVELS = [
  '只给思路方向：点明这是什么题型、第一步应该想什么，不给具体公式和计算。',
  '给关键一步：指出关键变形或要用的公式/定理，但不要把题做完。',
  '给接近完整的方法：列出主要步骤框架（每步做什么），但不写出最终答案。',
];
function buildHintPrompt(ctx, level, prevHints) {
  const system = '你是考研数学二老师，给学生分级提示：只启发，不代做，绝不泄露最终答案。';
  let user = '题目：\n' + ctx.problem + '\n';
  if (ctx.answer) user += '参考答案（仅供你把握方向，绝不能告诉学生）：' + ctx.answer + '\n';
  if (ctx.solution) user += '参考解析（仅供你把握方向，不要照抄，不要泄露最终答案）：\n' + ctx.solution + '\n';
  if (prevHints.length) {
    user += '已经给过的提示：\n' + prevHints.map((h, i) => '提示' + (i + 1) + '：' + h).join('\n') + '\n';
  }
  user += '现在给第 ' + level + ' 级提示，要求：' + HINT_LEVELS[level - 1] + '\n' +
    '只输出提示本身，一到三句话，不要重复题目，不要 markdown 代码围栏。' +
    '公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
/* holder: quiz / exam / redo object carrying hints+hintLoading+hintError;
   ctx.isCurrent() guards against the question changing mid-flight */
async function fetchHint(holder, ctx) {
  if (holder.hintLoading || holder.hints.length >= 3) return;
  if (!aiCurrent().key) { openAISettings(true); return; }
  const level = holder.hints.length + 1;
  holder.hintLoading = true;
  holder.hintError = '';
  render();
  try {
    const text = (await aiChat(buildHintPrompt(ctx, level, holder.hints), 0.3)).trim();
    if (!text) throw new Error('empty');
    if (ctx.isCurrent()) {
      holder.hints.push(text);
      if (ctx.cacheKey) examHintPut(ctx.cacheKey.year, ctx.cacheKey.no, holder.hints);
    }
  } catch (e) {
    if (ctx.isCurrent()) {
      holder.hintError = (e && e.message) || '提示生成失败，请重试。';
    }
  }
  holder.hintLoading = false;
  render();
}
function hintsHTML(holder) {
  let h = '';
  holder.hints.forEach((hint, i) => {
    h += '<div class="hint-item"><span class="hint-lv">提示 ' + (i + 1) + '</span>' +
      '<span class="hint-text">' + fmt(hint) + '</span></div>';
  });
  if (holder.hintError) {
    h += '<div class="hint-item hint-err">' + esc(holder.hintError) + '</div>';
  }
  return h ? '<div class="hint-list">' + h + '</div>' : '';
}
function hintButtonHTML(holder, actAttr) {
  if (holder.hints.length >= 3) return '';
  const label = holder.hintLoading ? '提示生成中…'
    : holder.hints.length ? '再提示（' + (holder.hints.length + 1) + '/3）' : '提示';
  return '<button class="btn btn-ghost" ' + actAttr +
    (holder.hintLoading ? ' disabled' : '') + '>' + label + '</button>';
}
/* 收藏星标 for a question area; entry is what gets stored */
function favStarHTML(entry, actAttr) {
  const on = isFavQuestion(entry);
  return '<button class="mark-btn fav' + (on ? ' on' : '') + '" ' + actAttr +
    ' aria-label="收藏这道题" title="收藏这道题">' + STAR_SVG + '</button>';
}
const cardAI = {};     // card title -> {difficulty, quiz}
function cardAIState(c) {
  if (!cardAI[c.title]) cardAI[c.title] = { difficulty: '基础', quiz: newQuiz() };
  return cardAI[c.title];
}

/* ---- prompt ---- */
function stripMath(s) { return String(s || '').replace(/\$\$/g, '').replace(/\$/g, ''); }
function buildAIPrompt(opts) {
  const diff = opts.difficulty === '中档'
    ? '中档难度：在套路之上多一步变形，或组合两个知识点，但不要偏题怪题。'
    : '基础难度：套路直接套用，一步到两步能做完。';
  let scope;
  if (opts.card) {
    const c = opts.card;
    scope = '题型：「' + c.title + '」（' + c.chapter + '）\n' +
      '题干特征：' + stripMath(c.features) + '\n' +
      '固定套路：\n' + stripMath(c.methods) + '\n' +
      '口诀：' + stripMath(c.mnemonic) + '\n' +
      '请针对这个题型的套路出一道变式题：换数字、换函数形式都可以，但考的套路必须和上面一致；不要照抄任何现成例题。';
  } else {
    scope = '章节：「' + opts.chapter + '」\n' +
      '请从这一章的高频题型里选一个出题（固定套路型、稳拿分的那种），不要偏题怪题。';
  }
  const system = '你是考研数学二命题老师，只出数学二范围的题（高等数学+线性代数，不含概率论）。' +
    '你出的题题干完整、数字简单、结果整齐，解析按固定套路分步写。';
  const user = scope + '\n' + diff + '\n要求：\n' +
    '1. 题干必须完整自洽：已知条件和所求都写清，读者不用猜。\n' +
    '2. 出题后先自己完整算一遍，确认答案正确、结果整齐，再输出。\n' +
    '3. 解析按固定套路格式写：「第一步 ……」「第二步 ……」分步，每步标明在干什么；' +
    '最后一行「自检：……」核对结果；可以带一句「套路：……」提示。\n' +
    '4. 公式只能用 LaTeX 的 $...$（行内）与 $$...$$（独立公式）两种定界符，禁止使用 \\[...\\] 或 \\(...\\) 定界符。\n' +
    '5. 只输出一个 JSON 对象，不要 markdown 代码围栏，不要任何多余文字：' +
    '{"problem":"题干","solution":"解析"}。JSON 字符串里的换行写 \\n，反斜杠按 JSON 规则转义。';
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}
/* Tolerant parse of the model's reply: strip a markdown fence, try JSON,
   then the first {...} block, then split on a 解析/解答 marker. Returns
   null when nothing usable came back (caller shows a retry). */
function parseAIProblem(text) {
  let t = String(text == null ? '' : text).trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const tryParse = (s) => {
    try {
      const j = JSON.parse(s);
      if (j && typeof j.problem === 'string' && j.problem.trim()) {
        return { problem: j.problem.trim(), solution: String(j.solution || '').trim() };
      }
    } catch (e) { /* not JSON */ }
    return null;
  };
  let r = tryParse(t);
  if (r) return r;
  const m = t.match(/\{[\s\S]*\}/);
  if (m) { r = tryParse(m[0]); if (r) return r; }
  const idx = t.search(/【解析】|【解答】|解析[:：]|解答[:：]/);
  if (idx > 0) {
    const problem = t.slice(0, idx).replace(/^(题目|题干)[:：]\s*/, '').trim();
    const solution = t.slice(idx).replace(/^【?(解析|解答)】?[:：]?\s*/, '').trim();
    if (problem && solution) return { problem, solution };
  }
  return null;
}
/* one chat completion against the selected provider; returns the
   message text, throws a user-readable Error otherwise */
async function aiChat(messages, temperature) {
  const s = aiCurrent();
  const url = String(s.base || '').replace(/\/+$/, '') + '/chat/completions';
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 90000) : null;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + s.key },
      body: JSON.stringify({ model: s.model, messages, temperature }),
      signal: ctrl ? ctrl.signal : undefined,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('请求超时，请重试。');
    throw new Error('网络请求失败：可能是网络问题，或该接口不支持浏览器直连（GLM 就不支持，请在设置里换 DeepSeek）。');
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (!res.ok) {
    let msg = '';
    try { const j = await res.json(); msg = (j && j.error && j.error.message) || ''; } catch (e) { /* no JSON body */ }
    if (res.status === 401 || res.status === 403) {
      throw new Error('接口拒绝了请求（HTTP ' + res.status + '），多半是 API Key 不对，请到设置里检查。' + (msg ? '（' + msg + '）' : ''));
    }
    throw new Error('接口报错 HTTP ' + res.status + (msg ? '：' + msg : '') + '，请重试。');
  }
  const j = await res.json().catch(() => null);
  return j && j.choices && j.choices[0] && j.choices[0].message
    ? String(j.choices[0].message.content || '') : '';
}
async function aiGenerate(opts) {
  const content = await aiChat(buildAIPrompt(opts), 0.7);
  const parsed = parseAIProblem(content);
  if (!parsed || !parsed.solution) throw new Error('AI 返回的内容不完整，没法用，请重试一次。');
  return parsed;
}
/* shared generate flow for both entry points; no key yet → settings */
async function runQuiz(quiz, opts) {
  if (!aiCurrent().key) { openAISettings(true); return; }
  quiz.status = 'loading';
  quiz.error = '';
  quiz.graded = null;
  render();
  try {
    const r = await aiGenerate(opts);
    quiz.problem = r.problem;
    quiz.solution = r.solution;
    quiz.tag = opts.tag || '';
    quiz.chapter = opts.card ? opts.card.chapter : (opts.chapter || '');
    quiz.cardTitle = opts.card ? opts.card.title : '';
    quiz.difficulty = opts.difficulty || '基础';
    quiz.hints = [];
    quiz.hintLoading = false;
    quiz.hintError = '';
    quiz.elapsedSec = 0;
    quiz.timerKey = 'quiz-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    quiz.status = 'problem';
    timerStartNew(quiz.timerKey);
  } catch (e) {
    quiz.status = 'error';
    quiz.error = (e && e.message) || '出题失败，请重试。';
  }
  render();
}
function gradeQuiz(quiz, ok) {
  if (quiz.status !== 'revealed') return;
  quiz.status = 'graded';
  quiz.graded = ok ? 'ok' : 'no';
  recordGrade(quiz, ok, quiz.elapsedSec);
}
function quizFavEntry(quiz) {
  return {
    problem: quiz.problem,
    solution: quiz.solution || '',
    answer: '',
    qtype: '',
    options: null,
    examYear: null,
    examNo: null,
    tag: quiz.tag || quiz.chapter,
    chapter: quiz.chapter || '',
    cardTitle: quiz.cardTitle || '',
    difficulty: quiz.difficulty || '基础',
  };
}
/* problem statement: plain paragraphs (one per line), KaTeX inline;
   the solution reuses the example block layout (step tags, self-check
   row, gold hint callouts) via exampleBodyHTML */
function quizProblemHTML(problem) {
  /* normalize before the per-line split so a \[...\] pair spanning
     lines still pairs up; lines inside an unclosed $$...$$ are then
     rejoined into one paragraph */
  const lines = normalizeMathDelims(problem).split('\n')
    .map(s => s.trim()).filter(Boolean);
  const paras = [];
  for (const line of lines) {
    const prev = paras[paras.length - 1];
    if (prev != null && (prev.match(/\$\$/g) || []).length % 2 === 1) {
      paras[paras.length - 1] = prev + '\n' + line;
    } else paras.push(line);
  }
  return paras.map(line => '<p class="ex-block">' + fmt(line) + '</p>').join('');
}
function quizBlockHTML(quiz, ctx) {
  if (quiz.status === 'idle') return '';
  if (quiz.status === 'loading') {
    return '<div class="quiz-box"><div class="quiz-loading">出题中<span class="quiz-dots">…</span></div></div>';
  }
  if (quiz.status === 'error') {
    return '<div class="quiz-box"><div class="quiz-error">' + esc(quiz.error) + '</div>' +
      '<div class="quiz-actions"><button class="btn btn-ghost" data-ai-act="retry">重试</button></div></div>';
  }
  let h = '<div class="quiz-box">';
  h += '<div class="quiz-head"><span class="quiz-tag">' + esc(quiz.tag) + '</span>' +
    '<span class="quiz-head-right">' +
    favStarHTML(quizFavEntry(quiz), 'data-ai-act="fav"') +
    timerSpanHTML(quiz.timerKey, quiz.elapsedSec, quiz.status === 'problem') +
    '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(quiz.problem) + '</div>';
  h += hintsHTML(quiz);
  if (quiz.status === 'problem') {
    h += '<div class="quiz-actions">' + hintButtonHTML(quiz, 'data-ai-act="hint"') +
      '<button class="btn btn-accent" data-ai-act="reveal">看解析</button></div>';
  } else {
    h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
      '<div class="example-body">' + exampleBodyHTML(quiz.solution) + '</div></div>';
    if (quiz.status === 'revealed') {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-ai-act="ok">会了</button>' +
        '<button class="btn btn-ghost" data-ai-act="no">没会</button></div>';
    } else if (quiz.status === 'graded') {
      h += '<div class="quiz-actions"><span class="quiz-graded">' +
        (quiz.graded === 'ok' ? '记下了：会了 ✓' : '记下了：没会，已加入错题本') + '</span>';
      if (ctx === 'practice') h += '<button class="btn btn-accent" data-ai-act="next">下一题</button>';
      h += '</div>';
    }
  }
  return h + '</div>';
}

/* ---- 练一练 board ---- */
const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>';
function practiceGenerateOpts() {
  if (practice.scope === 'chapter') {
    const ch = practice.chapter || (fChapters[0] && fChapters[0].name) || '';
    return { chapter: ch, difficulty: practice.difficulty, tag: ch };
  }
  let card = null;
  if (practice.scope === 'card') {
    card = cards.find(c => c.title === practice.cardTitle) || cards[0];
  } else {
    card = cards[Math.floor(Math.random() * cards.length)];
  }
  return {
    card,
    difficulty: practice.difficulty,
    tag: card ? card.chapter + ' · ' + card.title : '',
  };
}
/* Custom dark dropdown for the practice scope pickers, in the same style
   as the collapsible chapter picker (native <select> expands to a white
   system sheet that clashes with the dark theme). Collapsed: one row,
   current value + chevron. Expanding animates the dark list open in
   place (class toggle on the live node, no re-render); picking a value
   updates the head label, moves the highlight and collapses again.
   groups: [{label|null, items:[value,...]}] */
function practicePickerHTML(current, groups) {
  let h = '<div class="ch-picker practice-picker" id="practicePicker">' +
    '<button class="ch-picker-head" data-picker-head aria-expanded="false">' +
    '<span class="ch-picker-name">' + esc(current) + '</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="ch-picker-listwrap"><div class="ch-picker-list">';
  for (const g of groups) {
    if (g.label) h += '<div class="ch-picker-group">' + esc(g.label) + '</div>';
    for (const v of g.items) {
      h += '<button class="ch-picker-item' + (v === current ? ' on' : '') +
        '" data-picker-value="' + esc(v) + '">' +
        '<span class="ch-picker-iname">' + esc(v) + '</span></button>';
    }
  }
  return h + '</div></div></div>';
}
/* ---- 错题本 + 统计 (practice sidebar on tablet, collapsible on phone) ---- */
function wrongFirstLine(problem) {
  return String(problem || '').replace(/\$\$?/g, '').replace(/\\[\[\]()]/g, '')
    .replace(/\s+/g, ' ').trim();
}
function wrongActionsHTML(w) {
  return '<div class="quiz-actions">' +
    '<button class="btn btn-accent" data-wrong-act="redo" data-wrong-id="' + esc(w.id) + '">重练这道题</button>' +
    '<button class="btn btn-ghost" data-wrong-act="remove" data-wrong-id="' + esc(w.id) + '">懂了，移出错题本</button>' +
    '<button class="btn btn-ghost" data-wrong-act="again" data-wrong-id="' + esc(w.id) + '">再来一道同类题</button></div>';
}
function dueBadgeHTML(w) {
  return wrongDue(w) ? '<span class="due-badge">该复习了</span>' : '';
}
/* shared detail body for 错题 / 收藏题： problem, options (answer
   highlighted), reference answer, solution (falling back to the
   cached 真题解析 when the entry itself carries none) */
function savedDetailHTML(w) {
  let h = '<div class="quiz-problem">' + quizProblemHTML(w.problem) + '</div>';
  if (w.options && w.options.length) {
    h += '<div class="exam-options">' + w.options.map((o, i) => {
      const letter = 'ABCD'[i];
      return '<div class="exam-opt' + (w.answer === letter ? ' right' : '') + '">' +
        '<span class="exam-letter">' + letter + '</span>' +
        '<span class="exam-opt-body">' + fmt(o) + '</span></div>';
    }).join('') + '</div>';
  }
  if (w.answer) {
    h += '<div class="exam-answer">参考答案：<strong>' + fmt(w.answer) + '</strong></div>';
  }
  const sol = w.solution ||
    (w.examYear && w.examNo ? examSolGet(w.examYear, w.examNo) : '');
  if (sol) {
    h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
      '<div class="example-body">' + exampleBodyHTML(sol) + '</div></div>';
  }
  return h;
}
function wrongDetailHTML(w) {
  return savedDetailHTML(w) + wrongActionsHTML(w);
}
function favDetailHTML(f) {
  return savedDetailHTML(f) +
    '<div class="quiz-actions">' +
    '<button class="btn btn-ghost" data-fav-act="remove" data-fav-id="' + esc(f.id) + '">取消收藏</button></div>';
}
/* tablet: review view replaces the controls + quiz area in the right
   pane; the back link at the top always leads back to 出题 */
function reviewHTML(w) {
  return '<div class="quiz-box review-box">' +
    '<div class="review-head">' +
    '<button class="link-btn review-back" data-wrong-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">' + esc(w.tag || w.chapter) +
    (w.date ? ' · ' + esc(w.date) : '') + '</span>' + dueBadgeHTML(w) + '</div>' +
    wrongDetailHTML(w) + '</div>';
}
function favReviewHTML(f) {
  return '<div class="quiz-box review-box">' +
    '<div class="review-head">' +
    '<button class="link-btn review-back" data-fav-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">★ ' + esc(f.tag || f.chapter) +
    (f.date ? ' · ' + esc(f.date) : '') + '</span></div>' +
    favDetailHTML(f) + '</div>';
}
/* phone: collapsible 错题本 under the quiz area, items expand in place
   (hidden on tablet, where the sidebar carries the list instead) */
function phoneWrongHTML() {
  const wrong = practiceStats.wrong;
  let h = '<div class="wrong-book" id="wrongBook">' +
    '<button class="wrong-book-head" data-wrong-book-head aria-expanded="false">' +
    '<span>错题本（' + wrong.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of wrong.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-wrong-toggle="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || w.chapter) + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(wrongFirstLine(w.problem)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + wrongDetailHTML(w) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}
function phoneFavHTML() {
  const favs = practiceStats.favorites;
  let h = '<div class="wrong-book" id="favBook">' +
    '<button class="wrong-book-head" data-fav-book-head aria-expanded="false">' +
    '<span>收藏题（' + favs.length + '）</span>' +
    '<span class="ch-picker-chev">▾</span></button>' +
    '<div class="wrong-book-wrap"><div class="wrong-book-list">';
  if (!favs.length) {
    h += '<div class="side-wrong-empty">还没有收藏题，题目区的星标可以收藏</div>';
  } else {
    for (const f of favs.slice().reverse()) {
      h += '<div class="wrong-item">' +
        '<button class="wrong-item-head" data-fav-expand="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || f.chapter) + '</span>' +
        '<span class="wrong-first">' + esc(wrongFirstLine(f.problem)) + '</span></button>' +
        '<div class="wrong-detail" hidden>' + favDetailHTML(f) + '</div></div>';
    }
  }
  return h + '</div></div></div>';
}
/* tablet sidebar in practice mode: stats on top （总数 / 会了 / 正确率，
   then one row per practiced chapter), 错题本 list below */
function buildPracticeSide() {
  const side = $('#practiceSide');
  if (!side) return;
  const st = practiceStats;
  const rate = st.total ? Math.round(st.ok / st.total * 100) + '%' : '—';
  let h = '<div class="side-stats"><div class="side-sec-title">统计</div>' +
    '<div class="side-stats-main">已练 ' + st.total + ' 题 · 会了 ' + st.ok + ' 题</div>' +
    '<div class="side-stats-rate">正确率 ' + rate +
    (st.timeCount ? ' · 平均用时 ' + fmtClock(st.timeTotal / st.timeCount) : '') +
    '</div>';
  const order = fChapters.map(ch => ch.name)
    .concat(Object.keys(st.byChapter).filter(ch => !fChapters.some(f => f.name === ch)));
  for (const ch of order) {
    const s = st.byChapter[ch];
    if (!s || !s.total) continue;
    h += '<div class="side-ch-row"><span class="side-ch-name">' + esc(ch) + '</span>' +
      '<span class="n">练 ' + s.total + ' · 会 ' + s.ok + '</span></div>';
  }
  h += '</div><div class="side-wrong"><div class="side-sec-title">错题本（' +
    st.wrong.length + '）</div>';
  if (!st.wrong.length) {
    h += '<div class="side-wrong-empty">还没有错题</div>';
  } else {
    for (const w of st.wrong.slice().reverse()) {
      h += '<button class="wrong-row' + (w.id === practice.reviewId ? ' on' : '') +
        '" data-wrong-open="' + esc(w.id) + '">' +
        '<span class="wrong-tag">' + esc(w.tag || w.chapter) + dueBadgeHTML(w) + '</span>' +
        '<span class="wrong-first">' + esc(wrongFirstLine(w.problem)) + '</span></button>';
    }
  }
  h += '</div><div class="side-wrong"><div class="side-sec-title">收藏题（' +
    st.favorites.length + '）</div>';
  if (!st.favorites.length) {
    h += '<div class="side-wrong-empty">还没有收藏题</div>';
  } else {
    for (const f of st.favorites.slice().reverse()) {
      h += '<button class="wrong-row' + (f.id === practice.favId ? ' on' : '') +
        '" data-fav-open="' + esc(f.id) + '">' +
        '<span class="wrong-tag">★ ' + esc(f.tag || f.chapter) + '</span>' +
        '<span class="wrong-first">' + esc(wrongFirstLine(f.problem)) + '</span></button>';
    }
  }
  side.innerHTML = h + '</div>';
  side.onclick = (ev) => {
    const wb = ev.target.closest('[data-wrong-open]');
    if (wb) {
      practice.reviewId = wb.dataset.wrongOpen;
      practice.favId = null;
      practice.redo = null;
      render();
      return;
    }
    const fb = ev.target.closest('[data-fav-open]');
    if (fb) {
      practice.favId = fb.dataset.favOpen;
      practice.reviewId = null;
      practice.redo = null;
      render();
    }
  };
}
/* 再来一道同类题 from a wrong entry: same card type when it came from
   one, else same chapter; same difficulty; normal generate flow */
function regenerateFromWrong(w) {
  practice.reviewId = null;
  practice.difficulty = w.difficulty === '中档' ? '中档' : '基础';
  if (w.cardTitle && cards.some(c => c.title === w.cardTitle)) {
    practice.scope = 'card';
    practice.cardTitle = w.cardTitle;
  } else {
    practice.scope = 'chapter';
    if (w.chapter) practice.chapter = w.chapter;
  }
  runQuiz(practice.quiz, practiceGenerateOpts());
}

/* ---- 错题重练： re-answer a wrong entry with the answer hidden;
   选择/填空 auto-grade like 真题， everything else self-grades after
   reveal. 做对 removes the entry, 做错 keeps it with today's date. ---- */
async function startRedo(w) {
  let qtype = w.qtype || '';
  let options = w.options || null;
  let answer = w.answer || '';
  let problem = w.problem;
  if (w.examYear && w.examNo) {
    if (!exam.data) await loadExams();
    const y = exam.data && exam.data.years.find(v => v.year === w.examYear);
    const q = y && y.questions.find(x => x.no === w.examNo);
    if (q) { qtype = q.type; options = q.options || null; answer = q.answer; problem = q.stem; }
  }
  practice.redo = {
    wrongId: w.id,
    problem,
    solution: w.solution ||
      (w.examYear && w.examNo ? examSolGet(w.examYear, w.examNo) : ''),
    answer, qtype, options,
    examYear: w.examYear || null, examNo: w.examNo || null,
    tag: w.tag || w.chapter, chapter: w.chapter || '',
    cardTitle: w.cardTitle || '', difficulty: w.difficulty || '基础',
    picked: null, fill: '', submitted: false, revealed: false,
    correct: null, selfJudgePending: false, graded: null,
    hints: [], hintLoading: false, hintError: '',
    elapsedSec: 0,
    timerKey: 'redo-' + w.id + '-' + Date.now(),
  };
  practice.reviewId = null;
  practice.favId = null;
  timerStartNew(practice.redo.timerKey);
  render();
}
function redoFinishGrade(ok) {
  const r = practice.redo;
  r.graded = ok ? 'ok' : 'no';
  recordGrade(r, ok, r.elapsedSec, { wrongId: r.wrongId });
}
function redoSubmit() {
  const r = practice.redo;
  if (!r || r.submitted || r.revealed) return;
  if (r.qtype === '选择' && !r.picked) return;
  if (r.qtype === '填空' && !r.fill.trim()) return;
  r.elapsedSec = timerStop();
  r.submitted = true;
  r.revealed = true;
  if (r.qtype === '选择') {
    r.correct = r.picked === r.answer;
    redoFinishGrade(r.correct);
  } else if (answersMatch(r.fill, r.answer)) {
    r.correct = true;
    redoFinishGrade(true);
  } else {
    r.correct = null;
    r.selfJudgePending = true;
  }
  render();
}
function redoSelfJudge(ok) {
  const r = practice.redo;
  if (!r || !r.selfJudgePending) return;
  r.selfJudgePending = false;
  r.correct = ok;
  redoFinishGrade(ok);
  render();
}
function redoReveal() {
  const r = practice.redo;
  if (!r || r.revealed) return;
  r.elapsedSec = timerStop();
  r.revealed = true;
  render();
}
function redoGrade(ok) {
  const r = practice.redo;
  if (!r || !r.revealed || r.graded) return;
  redoFinishGrade(ok);
  render();
}
/* options as pickable buttons before submit, static with the right
   one highlighted (and a wrong pick marked red) after */
function optionsHTML(options, picked, revealed, answer, pickAttr) {
  return '<div class="exam-options">' + options.map((o, i) => {
    const letter = 'ABCD'[i];
    let cls = 'exam-opt';
    if (revealed && answer === letter) cls += ' right';
    else if (revealed && picked === letter) cls += ' wrongpick';
    else if (!revealed && picked === letter) cls += ' picked';
    return '<button type="button" class="' + cls + '" ' + pickAttr + '="' + letter + '"' +
      (revealed ? ' disabled' : '') + '>' +
      '<span class="exam-letter">' + letter + '</span>' +
      '<span class="exam-opt-body">' + fmt(o) + '</span></button>';
  }).join('') + '</div>';
}
function fillInputHTML(value, submitted, ctx) {
  if (submitted) {
    return '<div class="fill-yours">你的答案：<strong>' + esc(value) + '</strong></div>';
  }
  return '<div class="fill-row"><input class="fill-input" data-fill="' + ctx +
    '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
    'placeholder="填你的答案，如 1/2、sqrt(3)、pi/12、e^(1/2)" value="' +
    esc(value).replace(/"/g, '&quot;') + '"></div>';
}
function judgeBannerHTML(correct, selfJudgePending) {
  if (selfJudgePending) {
    return '<div class="judge-banner pending">和参考答案写法不一致，对照一下再自判：</div>';
  }
  if (correct === true) return '<div class="judge-banner ok">答对了 ✓</div>';
  if (correct === false) return '<div class="judge-banner no">答错了</div>';
  return '';
}
function redoHTML(r) {
  let h = '<div class="quiz-box review-box">';
  h += '<div class="review-head">' +
    '<button class="link-btn review-back" data-redo-act="back">← 返回出题</button>' +
    '<span class="quiz-tag">错题重练 · ' + esc(r.tag) + '</span>' +
    '<span class="quiz-head-right">' +
    timerSpanHTML(r.timerKey, r.elapsedSec, !r.revealed) + '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(r.problem) + '</div>';
  if (r.options && r.options.length) {
    h += optionsHTML(r.options, r.picked, r.revealed, r.answer, 'data-redo-pick');
  }
  if (r.qtype === '填空') h += fillInputHTML(r.fill, r.submitted, 'redo');
  h += hintsHTML(r);
  if (!r.revealed) {
    h += '<div class="quiz-actions">';
    if (r.qtype === '选择' || r.qtype === '填空') {
      h += '<button class="btn btn-accent" data-redo-act="submit">提交判分</button>';
    }
    h += hintButtonHTML(r, 'data-redo-act="hint"');
    h += '<button class="btn ' +
      (r.qtype === '选择' || r.qtype === '填空' ? 'btn-ghost' : 'btn-accent') +
      '" data-redo-act="reveal">看答案与解析</button></div>';
  } else {
    h += judgeBannerHTML(r.correct, r.selfJudgePending);
    if (r.answer) {
      h += '<div class="exam-answer">参考答案：<strong>' + fmt(r.answer) + '</strong></div>';
    }
    if (r.solution) {
      h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
        '<div class="example-body">' + exampleBodyHTML(r.solution) + '</div></div>';
    }
    if (r.selfJudgePending) {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-redo-act="self-ok">我对了（等价写法）</button>' +
        '<button class="btn btn-ghost" data-redo-act="self-no">我错了</button></div>';
    } else if (r.graded) {
      h += '<div class="quiz-actions"><span class="quiz-graded">' +
        (r.graded === 'ok' ? '做对了，已移出错题本 ✓' : '还不对，留在错题本里，下次再练') +
        '</span><button class="btn btn-accent" data-redo-act="back">返回</button></div>';
    } else {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-redo-act="ok">会了，移出错题本</button>' +
        '<button class="btn btn-ghost" data-redo-act="no">没会，保留</button></div>';
    }
  }
  return h + '</div>';
}
/* ---- 真题 question area ---- */
function examBlockHTML() {
  if (exam.loading) {
    return '<div class="quiz-box"><div class="quiz-loading">真题加载中<span class="quiz-dots">…</span></div></div>';
  }
  if (exam.error) {
    return '<div class="quiz-box"><div class="quiz-error">' + esc(exam.error) + '</div>' +
      '<div class="quiz-actions"><button class="btn btn-ghost" data-exam-act="reload">重试</button></div></div>';
  }
  if (!exam.cur) {
    return '<div class="quiz-box"><div class="quiz-loading">' +
      (practice.examWay === 'seq' ? '选好年份，点「从第 1 题开始」整卷做' : '选好年份，点「抽一道」开始') +
      '</div></div>';
  }
  const { year, q } = exam.cur;
  const total = (exam.data.years.find(y => y.year === year) || { questions: [] }).questions.length;
  let h = '<div class="quiz-box">';
  h += '<div class="quiz-head"><span class="quiz-tag">' + year + ' 真题 · 第 ' + q.no + '/' + total + ' 题 · ' +
    esc(q.type) + '题（' + q.score + ' 分）· ' + esc(q.chapter) + '</span>' +
    '<span class="quiz-head-right">' +
    favStarHTML(examEntry(), 'data-exam-act="fav"') +
    timerSpanHTML(exam.timerKey, exam.elapsedSec, !exam.revealed) +
    '</span></div>';
  h += '<div class="quiz-problem">' + quizProblemHTML(q.stem) + '</div>';
  if (q.options && q.options.length) {
    h += optionsHTML(q.options, exam.picked, exam.revealed, q.answer, 'data-exam-pick');
  }
  if (q.type === '填空') h += fillInputHTML(exam.fill, exam.submitted, 'exam');
  h += hintsHTML(exam);
  if (!exam.revealed) {
    h += '<div class="quiz-actions">';
    if (q.type === '选择' || q.type === '填空') {
      h += '<button class="btn btn-accent" data-exam-act="submit">提交判分</button>';
    }
    h += hintButtonHTML(exam, 'data-exam-act="hint"');
    h += '<button class="btn ' +
      (q.type === '选择' || q.type === '填空' ? 'btn-ghost' : 'btn-accent') +
      '" data-exam-act="reveal">看答案与解析</button></div>';
  } else {
    h += judgeBannerHTML(exam.correct, exam.selfJudgePending);
    h += '<div class="exam-answer">参考答案：<strong>' + fmt(q.answer) + '</strong></div>';
    if (exam.solStatus === 'done') {
      h += '<div class="quiz-solution"><div class="quiz-sol-head">解析</div>' +
        '<div class="example-body">' + exampleBodyHTML(exam.solution) + '</div></div>';
    } else if (exam.solStatus === 'loading') {
      h += '<div class="quiz-solution"><div class="quiz-loading">AI 解析生成中<span class="quiz-dots">…</span></div></div>';
    } else if (exam.solStatus === 'error') {
      h += '<div class="quiz-solution"><div class="quiz-error">' + esc(exam.solError) + '</div>' +
        '<div class="quiz-actions"><button class="btn btn-ghost" data-exam-act="explain">重试生成解析</button></div></div>';
    } else {
      h += '<div class="quiz-solution"><div class="exam-sol-hint">' +
        '填了 AI 的 API Key 后，这里会按固定套路生成分步解析（点右上角齿轮设置）。</div></div>';
    }
    if (exam.selfJudgePending) {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-exam-act="self-ok">我对了（等价写法）</button>' +
        '<button class="btn btn-ghost" data-exam-act="self-no">我错了</button></div>';
    } else if (exam.graded) {
      h += '<div class="quiz-actions"><span class="quiz-graded">' +
        (exam.wasGraded ? '这道刚才记过了'
          : exam.graded === 'ok' ? '记下了：会了 ✓' : '记下了：没会，已加入错题本') +
        '</span></div>';
    } else if (exam.gradedKeys.has(year + '-' + q.no)) {
      h += '<div class="quiz-actions"><span class="quiz-graded">这道刚才记过了</span></div>';
    } else {
      h += '<div class="quiz-actions">' +
        '<button class="btn btn-accent" data-exam-act="ok">会了</button>' +
        '<button class="btn btn-ghost" data-exam-act="no">没会</button></div>';
    }
  }
  if (practice.examWay === 'seq') {
    h += '<div class="exam-nav">' +
      '<button class="btn btn-ghost" data-exam-act="prev"' + (q.no <= 1 ? ' disabled' : '') + '>上一题</button>' +
      '<span class="exam-pos">第 ' + q.no + ' / ' + total + ' 题</span>' +
      '<button class="btn btn-ghost" data-exam-act="next"' + (q.no >= total ? ' disabled' : '') + '>下一题</button></div>';
  }
  return h + '</div>';
}
function renderPractice() {
  if (!practice.chapter && fChapters.length) practice.chapter = fChapters[0].name;
  if (!practice.cardTitle && cards.length) practice.cardTitle = cards[0].title;
  const content = $('#content');
  content.innerHTML = '';
  $('#emptyState').hidden = true;
  const el = document.createElement('div');
  el.className = 'practice';
  let h = '<div class="practice-head"><div class="practice-title">练一练</div>' +
    '<button class="gear-btn" data-ai-act="settings" aria-label="AI 出题设置" title="AI 出题设置">' +
    GEAR_SVG + '</button></div>';
  h += '<div class="practice-stats">' +
    (practiceStats.total
      ? '已练 ' + practiceStats.total + ' 题 · 会了 ' + practiceStats.ok + ' 题' +
        (practiceStats.timeCount
          ? ' · 平均用时 ' + fmtClock(practiceStats.timeTotal / practiceStats.timeCount) : '')
      : '还没练过，抽一道试试') + '</div>';
  const review = practice.reviewId
    ? practiceStats.wrong.find(w => w.id === practice.reviewId) : null;
  if (practice.reviewId && !review) practice.reviewId = null;
  const favReview = practice.favId
    ? practiceStats.favorites.find(f => f.id === practice.favId) : null;
  if (practice.favId && !favReview) practice.favId = null;
  if (practice.redo) {
    h += redoHTML(practice.redo);
  } else if (review) {
    h += reviewHTML(review);
  } else if (favReview) {
    h += favReviewHTML(favReview);
  } else {
  h += '<div class="practice-controls">';
  h += '<div class="seg">' + [['random', '随机'], ['chapter', '按章节'], ['card', '按题型'], ['exam', '真题']]
    .map(([v, l]) => '<button class="seg-btn' + (practice.scope === v ? ' on' : '') +
      '" data-scope="' + v + '">' + l + '</button>').join('') + '</div>';
  if (practice.scope === 'chapter') {
    h += practicePickerHTML(practice.chapter,
      [{ label: null, items: fChapters.map(ch => ch.name) }]);
  } else if (practice.scope === 'card') {
    h += practicePickerHTML(practice.cardTitle,
      chapters.map(ch => ({ label: ch.name, items: ch.cards.map(c => c.title) })));
  } else if (practice.scope === 'exam') {
    const years = examYears().slice().sort((a, b) => b - a).map(String);
    h += practicePickerHTML(practice.examYear,
      [{ label: null, items: ['全部年份'].concat(years.length ? years : ['2026', '2025', '2024', '2023', '2022', '2021']) }]);
  }
  if (practice.scope === 'exam') {
    h += '<div class="practice-row"><div class="seg seg-sm">' +
      [['seq', '整卷顺序'], ['rand', '随机抽题']].map(([v, l]) =>
        '<button class="seg-btn' + (practice.examWay === v ? ' on' : '') +
        '" data-exam-way="' + v + '">' + l + '</button>').join('') + '</div>' +
      '<button class="btn btn-accent practice-go" data-exam-act="draw"' +
      (exam.loading ? ' disabled' : '') + '>' +
      (practice.examWay === 'seq' ? '从第 1 题开始' : (exam.cur ? '换一道' : '抽一道')) +
      '</button></div>';
  } else {
    h += '<div class="practice-row"><div class="seg seg-sm">' +
      ['基础', '中档'].map(d => '<button class="seg-btn' + (practice.difficulty === d ? ' on' : '') +
        '" data-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
      '<button class="btn btn-accent practice-go" data-ai-act="generate"' +
      (practice.quiz.status === 'loading' ? ' disabled' : '') + '>' +
      (practice.quiz.status === 'idle' || practice.quiz.status === 'error' ? '出题' : '换一道') +
      '</button></div>';
  }
  h += '</div>';
  h += practice.scope === 'exam' ? examBlockHTML() : quizBlockHTML(practice.quiz, 'practice');
  }
  h += phoneWrongHTML();
  h += phoneFavHTML();
  el.innerHTML = h;
  el.addEventListener('click', onPracticeClick);
  el.addEventListener('input', onPracticeInput);
  el.addEventListener('keydown', onPracticeKey);
  content.appendChild(el);
  buildPracticeSide();
  updateChrome();
  typeset(content);
}
function onPracticeClick(ev) {
  /* custom scope dropdown: toggle / pick in place so the open-close
     animation runs on the live node instead of a re-render */
  const pickerHead = ev.target.closest('[data-picker-head]');
  if (pickerHead) {
    const picker = pickerHead.closest('.practice-picker');
    const open = picker.classList.toggle('open');
    pickerHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const pickerItem = ev.target.closest('[data-picker-value]');
  if (pickerItem) {
    const v = pickerItem.dataset.pickerValue;
    if (practice.scope === 'exam') {
      practice.examYear = v;
      if (practice.examWay === 'seq' && v === '全部年份') practice.examWay = 'rand';
      exam.cur = null;
      render();
      return;
    }
    if (practice.scope === 'chapter') practice.chapter = v;
    else if (practice.scope === 'card') practice.cardTitle = v;
    const picker = pickerItem.closest('.practice-picker');
    picker.querySelector('.ch-picker-name').textContent = v;
    picker.querySelectorAll('.ch-picker-item').forEach(b =>
      b.classList.toggle('on', b === pickerItem));
    picker.classList.remove('open');
    picker.querySelector('[data-picker-head]').setAttribute('aria-expanded', 'false');
    return;
  }
  /* 收藏题： review back / remove, phone collapsible */
  const favAct = ev.target.closest('[data-fav-act]');
  if (favAct) {
    const a = favAct.dataset.favAct;
    if (a === 'back') { practice.favId = null; render(); }
    else if (a === 'remove') {
      removeFav(favAct.dataset.favId);
      if (practice.favId === favAct.dataset.favId) practice.favId = null;
      render();
    }
    return;
  }
  const favBookHead = ev.target.closest('[data-fav-book-head]');
  if (favBookHead) {
    const book = favBookHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    favBookHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const favExpand = ev.target.closest('[data-fav-expand]');
  if (favExpand) {
    const item = favExpand.closest('.wrong-item');
    const detail = item.querySelector('.wrong-detail');
    detail.hidden = !detail.hidden;
    item.classList.toggle('open', !detail.hidden);
    return;
  }
  /* 错题重练 */
  const redoPick = ev.target.closest('[data-redo-pick]');
  if (redoPick && practice.redo && !practice.redo.revealed) {
    practice.redo.picked = redoPick.dataset.redoPick;
    render();
    return;
  }
  const redoAct = ev.target.closest('[data-redo-act]');
  if (redoAct && practice.redo) {
    const a = redoAct.dataset.redoAct;
    const r = practice.redo;
    if (a === 'back') { practice.redo = null; render(); }
    else if (a === 'submit') redoSubmit();
    else if (a === 'reveal') redoReveal();
    else if (a === 'self-ok') redoSelfJudge(true);
    else if (a === 'self-no') redoSelfJudge(false);
    else if (a === 'ok') redoGrade(true);
    else if (a === 'no') redoGrade(false);
    else if (a === 'hint') {
      const opts = (r.options && r.options.length)
        ? '\n选项：\n' + r.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
      fetchHint(r, {
        problem: r.problem + opts, answer: r.answer, solution: r.solution,
        isCurrent: () => practice.redo === r,
      });
    }
    return;
  }
  /* 错题本： review back / remove / regenerate / redo, phone collapsible */
  const wrongAct = ev.target.closest('[data-wrong-act]');
  if (wrongAct) {
    const a = wrongAct.dataset.wrongAct;
    if (a === 'back') { practice.reviewId = null; render(); }
    else if (a === 'remove') {
      removeWrong(wrongAct.dataset.wrongId);
      if (practice.reviewId === wrongAct.dataset.wrongId) practice.reviewId = null;
      render();
    } else if (a === 'again') {
      const w = practiceStats.wrong.find(x => x.id === wrongAct.dataset.wrongId);
      if (w) regenerateFromWrong(w);
    } else if (a === 'redo') {
      const w = practiceStats.wrong.find(x => x.id === wrongAct.dataset.wrongId);
      if (w) startRedo(w);
    }
    return;
  }
  const wrongBookHead = ev.target.closest('[data-wrong-book-head]');
  if (wrongBookHead) {
    const book = wrongBookHead.closest('.wrong-book');
    const open = book.classList.toggle('open');
    wrongBookHead.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  const wrongToggle = ev.target.closest('[data-wrong-toggle]');
  if (wrongToggle) {
    const item = wrongToggle.closest('.wrong-item');
    const detail = item.querySelector('.wrong-detail');
    detail.hidden = !detail.hidden;
    item.classList.toggle('open', !detail.hidden);
    return;
  }
  const scopeBtn = ev.target.closest('[data-scope]');
  if (scopeBtn) {
    practice.scope = scopeBtn.dataset.scope;
    if (practice.scope === 'exam') loadExams();
    render();
    return;
  }
  const wayBtn = ev.target.closest('[data-exam-way]');
  if (wayBtn) {
    practice.examWay = wayBtn.dataset.examWay;
    if (practice.examWay === 'seq' && practice.examYear === '全部年份') {
      const years = examYears();
      practice.examYear = years.length ? String(Math.max(...years)) : '2026';
    }
    exam.cur = null;
    render();
    return;
  }
  const examPick = ev.target.closest('[data-exam-pick]');
  if (examPick && exam.cur && !exam.revealed) {
    exam.picked = examPick.dataset.examPick;
    render();
    return;
  }
  const examAct = ev.target.closest('[data-exam-act]');
  if (examAct) {
    const a = examAct.dataset.examAct;
    if (a === 'reload') { exam.error = ''; loadExams(); render(); }
    else if (a === 'draw') {
      if (!exam.data) { loadExams(); render(); }
      else if (practice.examWay === 'seq') { examSeqGo(0); render(); }
      else { examDrawRandom(); render(); }
    } else if (a === 'prev' && exam.cur) { examSeqGo(exam.cur.q.no - 2); render(); }
    else if (a === 'next' && exam.cur) { examSeqGo(exam.cur.q.no); render(); }
    else if (a === 'submit') { examSubmit(); }
    else if (a === 'self-ok') { examSelfJudge(true); }
    else if (a === 'self-no') { examSelfJudge(false); }
    else if (a === 'fav' && exam.cur) { toggleFavQuestion(examEntry()); render(); }
    else if (a === 'hint' && exam.cur) {
      const { year, q } = exam.cur;
      const opts = (q.options && q.options.length)
        ? '\n选项：\n' + q.options.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') : '';
      fetchHint(exam, {
        problem: q.stem + opts, answer: q.answer,
        cacheKey: { year, no: q.no },
        isCurrent: () => exam.cur && exam.cur.year === year && exam.cur.q.no === q.no,
      });
    } else if (a === 'reveal') {
      exam.elapsedSec = timerStop();
      exam.revealed = true;
      render();
      examExplain().then(() => render());
    } else if (a === 'explain') {
      exam.solStatus = 'idle';
      examExplain().then(() => render());
    } else if (a === 'ok' || a === 'no') { examGrade(a === 'ok'); render(); }
    return;
  }
  const diffBtn = ev.target.closest('[data-diff]');
  if (diffBtn) { practice.difficulty = diffBtn.dataset.diff; render(); return; }
  const act = ev.target.closest('[data-ai-act]');
  if (!act) return;
  const a = act.dataset.aiAct;
  if (a === 'settings') openAISettings(false);
  else if (a === 'generate' || a === 'next' || a === 'retry') runQuiz(practice.quiz, practiceGenerateOpts());
  else if (a === 'reveal') {
    practice.quiz.elapsedSec = timerStop();
    practice.quiz.status = 'revealed';
    render();
  } else if (a === 'hint') {
    const q = practice.quiz;
    fetchHint(q, {
      problem: q.problem, solution: q.solution,
      isCurrent: () => practice.quiz === q && q.status === 'problem',
    });
  } else if (a === 'fav') { toggleFavQuestion(quizFavEntry(practice.quiz)); render(); }
  else if (a === 'ok' || a === 'no') { gradeQuiz(practice.quiz, a === 'ok'); render(); }
}
/* 填空输入： keep the typed answer in state across re-renders
   (hint clicks etc. must not wipe it); Enter submits */
function onPracticeInput(ev) {
  const inp = ev.target.closest('[data-fill]');
  if (!inp) return;
  if (inp.dataset.fill === 'exam') exam.fill = inp.value;
  else if (inp.dataset.fill === 'redo' && practice.redo) practice.redo.fill = inp.value;
}
function onPracticeKey(ev) {
  const inp = ev.target.closest('[data-fill]');
  if (!inp || ev.key !== 'Enter') return;
  ev.preventDefault();
  if (inp.dataset.fill === 'exam') examSubmit();
  else if (inp.dataset.fill === 'redo') redoSubmit();
}

/* ---- card detail: AI 出一道同类题 ---- */
function aiCardSectionHTML(c) {
  const st = cardAIState(c);
  let h = '<div class="ai-box">';
  h += '<div class="ai-box-head"><span class="ai-box-title">AI 同类题</span>' +
    '<div class="seg seg-sm">' +
    ['基础', '中档'].map(d => '<button class="seg-btn' + (st.difficulty === d ? ' on' : '') +
      '" data-ai-diff="' + d + '">' + d + '</button>').join('') + '</div>' +
    '<button class="btn btn-outline ai-gen-btn" data-ai-act="generate"' +
    (st.quiz.status === 'loading' ? ' disabled' : '') + '>' +
    (st.quiz.status === 'idle' ? 'AI 出一道同类题' : '再来一道') + '</button></div>';
  h += quizBlockHTML(st.quiz, 'card');
  return h + '</div>';
}
/* returns true when the click belonged to the AI box (so card open/close
   toggling and pager handling must not also fire) */
function onCardAIClick(ev, c) {
  const diffBtn = ev.target.closest('[data-ai-diff]');
  if (diffBtn) { cardAIState(c).difficulty = diffBtn.dataset.aiDiff; render(); return true; }
  const act = ev.target.closest('[data-ai-act]');
  if (!act) return false;
  const st = cardAIState(c);
  const a = act.dataset.aiAct;
  if (a === 'generate' || a === 'retry') {
    runQuiz(st.quiz, { card: c, difficulty: st.difficulty, tag: c.chapter + ' · ' + c.title });
  } else if (a === 'reveal') {
    st.quiz.elapsedSec = timerStop();
    st.quiz.status = 'revealed';
    render();
  } else if (a === 'hint') {
    const q = st.quiz;
    fetchHint(q, {
      problem: q.problem, solution: q.solution,
      isCurrent: () => st.quiz === q && q.status === 'problem',
    });
  } else if (a === 'fav') { toggleFavQuestion(quizFavEntry(st.quiz)); render(); }
  else if (a === 'ok' || a === 'no') { gradeQuiz(st.quiz, a === 'ok'); render(); }
  return true;
}

/* ---- settings panel ---- */
let aiSettingsProvider = aiSettings.provider; /* provider being edited */
function fillAISettingsForm() {
  document.querySelectorAll('#aiProviderSeg .seg-btn').forEach(b => {
    b.classList.toggle('on', b.dataset.provider === aiSettingsProvider);
  });
  const s = aiSettings.providers[aiSettingsProvider];
  $('#aiKeyInput').value = s.key || '';
  $('#aiBaseInput').value = s.base || '';
  $('#aiModelInput').value = s.model || '';
  $('#aiGlmHint').hidden = aiSettingsProvider !== 'glm';
}
function stashAISettingsForm() {
  const s = aiSettings.providers[aiSettingsProvider];
  s.key = $('#aiKeyInput').value.trim();
  s.base = $('#aiBaseInput').value.trim() || AI_PROVIDERS[aiSettingsProvider].base;
  s.model = $('#aiModelInput').value.trim() || AI_PROVIDERS[aiSettingsProvider].model;
  saveAISettings();
}
function openAISettings(needKey) {
  aiSettingsProvider = aiSettings.provider;
  fillAISettingsForm();
  $('#aiSetHint').hidden = !needKey;
  $('#aiSettings').hidden = false;
}
function closeAISettings() { $('#aiSettings').hidden = true; }
function wireAISettings() {
  document.querySelectorAll('#aiProviderSeg .seg-btn').forEach(b => {
    b.addEventListener('click', () => {
      stashAISettingsForm();
      aiSettingsProvider = b.dataset.provider;
      fillAISettingsForm();
    });
  });
  $('#aiSetSave').addEventListener('click', () => {
    stashAISettingsForm();
    aiSettings.provider = aiSettingsProvider;
    saveAISettings();
    closeAISettings();
  });
  $('#aiSetClose').addEventListener('click', closeAISettings);
  $('#aiSettings').addEventListener('click', (e) => {
    if (e.target.id === 'aiSettings') closeAISettings();
  });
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
  const sideToggle = $('#sideToggle');
  if (sideToggle) {
    sideToggle.onclick = () => {
      const collapsed = document.body.classList.toggle('side-collapsed');
      try { localStorage.setItem('zhaozhao.sideCollapsed.v1', collapsed ? '1' : '0'); } catch (e) { /* won't persist */ }
    };
  }
  wireAISettings();
  load();
});
