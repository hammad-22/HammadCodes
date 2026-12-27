// WordPad: rich text, saved as real .rtf files.
import { UNITS, fromInches, readLength, rulerMarks, showLength, toInches } from '../core/measure.js';
import { noteRecent, recentItems } from '../core/recent.js';
import { dateText, dateTimeText, timeText } from '../core/region.js';
import { pageSetup, printPreview } from '../shell/paper.js';
import { register, launch } from '../core/registry.js';
import { h, download, pickFiles, svg } from '../core/util.js';
import { settings } from '../core/settings.js';
import { tabs } from '../core/tabs.js';
import { icon } from '../core/icons.js';
import { isText } from '../core/pictures.js';
import { TRASH, extOf } from '../core/vfs.js';
import { FONTS, PLAIN, fromRtf, fromText, isRtf, paragraph, run, tidy, toRtf, toText, indents, tabStops, nextStop } from '../core/rtf.js';
import { pictureNode, pictureRun, pictures } from './wp-pictures.js';

const FILTERS = [{ label: 'Rich Text Format (*.rtf)', exts: ['rtf'] }, { label: 'Text Documents (*.txt)', exts: ['txt'] }, { label: 'All Files', exts: null }];
// Points against the seven sizes a browser's own editing commands know.
const SIZES = [[8, 'x-small', 10], [10, 'small', 13], [12, 'medium', 16], [14, 'large', 18], [18, 'x-large', 24], [24, 'xx-large', 32], [36, 'xxx-large', 48]];
const near = (px) => SIZES.reduce((a, s) => (Math.abs(s[2] - px) < Math.abs(a[2] - px) ? s : a));
const hex = (c) => { const m = /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(c); return m ? `#${m.slice(1, 4).map((v) => (+v).toString(16).padStart(2, '0')).join('')}` : PLAIN.color; };
const family = (f) => { const first = f.split(',')[0].replace(/["']/g, '').trim(); return first || PLAIN.font; };

const PX = 96;
const indentStyle = (p) => ({ marginLeft: p.left ? `${p.left * PX}px` : '', marginRight: p.right ? `${p.right * PX}px` : '', textIndent: p.first ? `${p.first * PX}px` : '' });
/** Draws a document. Text only ever goes in as text. */
export function toNodes(doc) {
  const out = []; let ul = null;
  for (const p of doc) {
    const el = h(p.bullet ? 'li' : 'p', { style: { textAlign: p.align === 'left' ? '' : p.align, ...(p.bullet ? {} : indentStyle(p)) } });
    if (p.tabs.length && !p.bullet) el.dataset.tabs = p.tabs.join(' ');
    for (const r of p.runs) el.append(r.pic ? pictureNode(r.pic) : h('span', { style: { fontFamily: r.font === PLAIN.font ? '' : `"${r.font.replace(/["\\]/g, '')}", "XP Private"`, fontSize: r.size === PLAIN.size ? '' : SIZES.find((s) => s[0] === r.size)?.[1] || `${r.size}pt`, fontWeight: r.b ? 'bold' : '', fontStyle: r.i ? 'italic' : '', textDecoration: [r.u && 'underline', r.s && 'line-through'].filter(Boolean).join(' '), color: r.color === PLAIN.color ? '' : r.color } }, r.text));
    if (!p.runs.length) el.append(h('br'));
    if (p.bullet) { if (!ul) out.push(ul = h('ul')); ul.append(el); } else { ul = null; out.push(el); }
  }
  return out;
}
const stopsOf = (el) => tabStops((el?.dataset.tabs || '').split(' ').filter(Boolean).map(Number));
/** The tabs in a paragraph, each in an element with no other tab of its own. */
function tabsIn(p) {
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), out = [], texts = []; let n;
  while ((n = walk.nextNode())) if (n.data.includes('\t')) texts.push(n);
  for (n of texts) {
    for (let i = n.data.indexOf('\t'), seen = false; i >= 0; i = n.data.indexOf('\t'), seen = true) {
      const more = n.data.indexOf('\t', i + 1) >= 0, own = n.parentElement;
      if (!seen && !more && own !== p && own.tagName === 'SPAN' && !out.some((t) => t.own === own)) { out.push({ own, n, i }); break; }
      const tab = i ? n.splitText(i) : n; n = tab.splitText(1); const span = h('span'); tab.before(span); span.append(tab); out.push({ own: span, n: tab, i: 0 });
    }
  }
  return out;
}
/**
 * CSS only knows even tab stops. A tab as wide as the place of the next stop ends
 * exactly there, so measure where each one starts and set that on its own element.
 */
function layTabs(blocks) {
  for (const p of blocks) {
    if (!p.textContent.includes('\t')) continue;
    const stops = stopsOf(p), left = (parseFloat(p.style.marginLeft) || 0) / PX, box = p.getBoundingClientRect(), scale = box.width / p.offsetWidth || 1;
    for (const { own, n, i } of tabsIn(p)) {
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
      const x = ((r.getClientRects()[0]?.left ?? box.left) - box.left) / scale / PX + left;
      own.style.tabSize = `${Math.max(1, Math.round((nextStop(stops, x) - left) * PX * 100) / 100)}px`;
    }
  }
}
const indentOf = (el, page) => { if (!el || el === page || !page.contains(el)) return {}; const n = (k) => Math.round((parseFloat(el.style[k]) || 0) / PX * 100) / 100; return { ...indents({ left: n('marginLeft'), right: n('marginRight'), first: n('textIndent') }), tabs: stopsOf(el) }; };
/** Reads the page back, whatever shape the browser's editing left it in. */
export function fromPage(page) {
  const doc = []; let cur = null;
  const lines = (n, look) => {
    if (n.nodeType === 3) { if (n.data) { const [first, ...rest] = n.data.replace(/\u200b/g, '').split('\n'); cur ||= start(n.parentElement); if (first) cur.runs.push(run(first, look)); for (const t of rest) { doc.push(cur); cur = start(n.parentElement); if (t) cur.runs.push(run(t, look)); } } return; }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'IMG') { const r = pictureRun(n); if (r) { cur ||= start(n.parentElement); cur.runs.push(r); } return; }
    if (n.tagName === 'BR') { cur ||= start(n.parentElement); doc.push(cur); cur = null; return; }
    const st = getComputedStyle(n), block = st.display !== 'inline', deco = st.textDecorationLine || '';
    if (block && cur) { doc.push(cur); cur = null; }
    const px = parseFloat(st.fontSize), named = near(px), size = Math.abs(named[2] - px) < 0.8 ? named[0] : Math.round(px * 1.5) / 2;
    const mine = { b: +st.fontWeight >= 600, i: st.fontStyle === 'italic', u: (look.u && !block) || deco.includes('underline'), s: (look.s && !block) || deco.includes('line-through'), font: family(st.fontFamily), size, color: hex(st.color) };
    for (const k of n.childNodes) lines(k, mine);
    if (block && cur) { doc.push(cur); cur = null; }
  };
  const start = (el) => { const st = getComputedStyle(el), li = el.closest('li'); return paragraph([], { align: { center: 'center', right: 'right', end: 'right' }[st.textAlign] || 'left', bullet: !!li && page.contains(li), ...(li || el === page ? {} : indentOf(el.closest('p, div'), page)) }); };
  for (const k of page.childNodes) lines(k, PLAIN);
  if (cur) doc.push(cur);
  return tidy(doc.length ? doc : [paragraph()]);
}

register({
  id: 'wordpad', name: 'WordPad', icon: 'wordpad', category: 'Accessories', width: 640, height: 480, minWidth: 300, minHeight: 260, exts: ['rtf', 'doc'], keywords: 'write rich text document word processor',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope;
    let fileId = null, name = 'Document', saved = '', plain = false, range = null, askedRuler = win.body.clientWidth > 500;
    /** How this kind of document is shown: a text file and a rich one each have their own bars and wrapping. */
    const lookKey = () => (plain ? 'wordText' : 'wordRich'), look = () => settings.get(lookKey()), unit = () => settings.get('wordUnit');
    const page = h('div', { class: 'wp-page scroll', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document', spellcheck: false, 'data-autofocus': '' });
    const doc = () => fromPage(page);
    const body = () => (plain ? toText(doc()) : toRtf(doc()));
    const dirty = () => toRtf(doc()) !== saved; // formatting counts, even in a text file
    win.unsaved = dirty;
    const title = () => { const t = `${name} - WordPad`; if (win.title !== t) win.setTitle(t); };
    const show = (d) => { page.replaceChildren(...toNodes(d)); page.scrollTop = 0; range = null; layTabs(page.children); };
    const settled = () => { saved = toRtf(doc()); title(); bars(); sync(); };
    function load(n) {
      if (!isText(n.content)) { dialogs.error(`"${n.name}" is not a document WordPad can read.`, 'WordPad', win); return; }
      fileId = n.id; name = n.name; const rich = isRtf(n.content); plain = !rich && extOf(n.name) !== 'rtf';
      show(rich ? fromRtf(n.content) : fromText(n.content)); settled();
    }
    async function settle() { if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name, title: 'WordPad', owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    const formatted = () => doc().some((p) => p.align !== 'left' || p.bullet || p.left || p.right || p.first || p.tabs.length || p.runs.some((r) => r.pic || Object.keys(PLAIN).some((k) => r[k] !== PLAIN[k])));
    /** Saving as text drops formatting, so say so first, as WordPad does. */
    const okPlain = async () => !formatted() || dialogs.confirm({ title: 'WordPad', owner: win, icon: 'warning', text: 'You are about to save the document in a Text-Only format, which will remove all formatting. Are you sure you want to do this?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] });
    async function save() {
      const n = fileId && vfs.get(fileId);
      if (!n || n.system || vfs.isInside(fileId, TRASH)) return saveAs();
      if (plain && !(await okPlain())) return saveAs();
      try { vfs.update(fileId, body()); settled(); return true; } catch (err) { await dialogs.error(err.message, 'WordPad', win); return false; }
    }
    async function saveAs() {
      const r = await dialogs.file({ mode: 'save', owner: win, name: fileId ? name.replace(/\.\w+$/, '') : '', folder: vfs.get(fileId)?.parent, filters: FILTERS, defaultExt: 'rtf' });
      if (!r || win.closed) return false;
      const text = extOf(r.name) !== 'rtf';
      if (text && !(await okPlain())) return false;
      plain = text;
      try { const n = vfs.write(r.parent, r.name, body()); fileId = n.id; name = n.name; settled(); return true; } catch (err) { await dialogs.error(err.message, 'WordPad', win); return false; }
    }
    const fresh = async () => { if (await settle()) { fileId = null; name = 'Document'; plain = false; show([paragraph()]); settled(); page.focus(); } };
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: [{ label: 'Documents', exts: ['rtf', 'txt', 'doc'] }, { label: 'All Files', exts: null }] }); if (r && !win.closed) load(r.node); }, reopen = async (n) => { if ((await settle()) && !win.closed && vfs.get(n.id)) { noteRecent(n); load(n); } };
    const upload = async () => { if (!(await settle())) return; const [f] = await pickFiles('.rtf,.txt,text/plain,text/rtf'); if (!f || win.closed) return; if (f.size > 1_000_000) { dialogs.error('That file is larger than 1 MB, which is too big for WordPad.', 'WordPad', win); return; } const t = await f.text(); if (win.closed) return; fileId = null; name = f.name; plain = !isRtf(t); show(plain ? fromText(t) : fromRtf(t)); settled(); };
    const sheet = () => { const a = h('article', { class: 'wp-print wp-measure' }, toNodes(doc())); win.body.append(a); layTabs(a.children); a.remove(); a.classList.remove('wp-measure'); return a; }, print = () => os.print(sheet(), name);
    const preview = () => printPreview(os, win, { title: name, node: sheet(), print });

    // The browser's own editing commands keep typing, undo and formatting in one history.
    const back = () => { if (page.contains(document.activeElement) || !range) { page.focus(); return; } page.focus(); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); };
    const exec = (cmd, value) => { back(); document.execCommand('styleWithCSS', false, true); const ok = document.execCommand(cmd, false, value); sync(); return ok; };
    const state = (cmd) => { try { return document.queryCommandState(cmd); } catch { return false; } };
    const insert = (text) => exec('insertText', text);
    const pics = pictures(win, os, page, { exec, back });
    /** The first picture among pasted or dropped files. */
    const pictureFile = (list) => [...(list || [])].find((f) => f.type.startsWith('image/'));
    const paste = async () => { try {
      for (const it of await navigator.clipboard.read?.() || []) {
        if (it.types.includes('text/html') && pics.fromHtml(await (await it.getType('text/html')).text())) return;
        const kind = !it.types.includes('text/plain') && it.types.find((t) => t.startsWith('image/')); if (kind) { await pics.addFile(await it.getType(kind)); return; }
      }
      insert(await navigator.clipboard.readText()); } catch { dialogs.alert({ title: 'WordPad', owner: win, text: 'This browser does not let pages read the clipboard from a menu. Press Ctrl+V or Command+V to paste.' }); } };
    const dateTime = async () => {
      const d = Date.now(), all = [dateText(d), dateText(d, { dateStyle: 'long' }), dateText(d, { dateStyle: 'full' }), timeText(d), dateTimeText(d)];
      const pick = await dialogs.modal({ title: 'Date and Time', owner: win, width: 300, build(w, done) { const l = h('select', { class: 'field', size: 6, 'aria-label': 'Available formats', 'data-autofocus': '', ondblclick: () => done(l.value) }, all.map((t) => h('option', { value: t }, t))); l.selectedIndex = 0; l.style.width = '100%'; w.body.append(h('form', { class: 'dialog-form', onsubmit: (e) => { e.preventDefault(); done(l.value); } }, h('label', null, 'Available formats:'), l, h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')))); } });
      if (pick && !win.closed) insert(pick);
    };
    const find = async () => {
      const q = await dialogs.prompt({ title: 'Find', owner: win, text: 'Find what:', value: last, ok: 'Find Next' });
      if (q && !win.closed) { last = q; findNext(); }
    };
    let last = '', swap = '';
    const chosen = () => (range && !range.collapsed ? range.toString() : '');
    let swapper = null;
    // Replace stays open beside the page, which can still be typed in.
    const replace = () => { if (swapper && !swapper.closed) { swapper.focus(); return; } dialogs.modal({ title: 'Replace', owner: win, width: 360, modeless: true, build(w, done) {
      swapper = w;
      const f = h('input', { class: 'field', id: `wf-${w.id}`, value: last, autocomplete: 'off', 'data-autofocus': '' }), r = h('input', { class: 'field', id: `wr-${w.id}`, value: swap, autocomplete: 'off' });
      const take = () => { last = f.value; swap = r.value; for (const b of [bNext, bOne, bAll]) b.disabled = !last; };
      const bNext = dialogs.button('&Find Next', () => { take(); if (findNext()) f.focus(); }), bAll = dialogs.button('Replace &All', () => { take(); const n = replaceAll(); done(null); dialogs.alert({ title: 'WordPad', owner: win, text: n ? `WordPad made ${n} replacement${n === 1 ? '' : 's'}.` : `WordPad cannot find "${last}".` }); });
      const bOne = dialogs.button('&Replace', () => { take(); if (chosen().toLowerCase() === last.toLowerCase()) { insert(swap); } if (findNext()) r.focus(); });
      f.addEventListener('input', take); r.addEventListener('input', take);
      w.body.append(h('div', { class: 'nv-grid wp-replace' }, h('label', { for: f.id }, 'Find what:'), f, h('label', { for: r.id }, 'Replace with:'), r), h('div', { class: 'button-row' }, bNext, bOne, bAll, dialogs.button('Close', () => done(null)))); take();
    } }); };
    function replaceAll() {
      let n = 0, from = 0; const q = last.toLowerCase();
      for (;;) { const { all, spot } = words(), i = all.toLowerCase().indexOf(q, from); if (i < 0 || n > 9999) break; mark(spot(i), spot(i + last.length, true)); if (!(swap ? insert(swap) : exec('delete'))) break; n++; from = i + swap.length; }
      return n;
    }
    /** The text of the page as one string, and where each part of it sits. */
    function words() { const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT), spots = []; let all = '', n; while ((n = walk.nextNode())) { spots.push([all.length, n]); all += n.data; } return { all, spots, spot: (i, end) => { const k = spots.findLast((x) => (end ? x[0] < i : x[0] <= i)); return [k[1], i - k[0]]; } }; }
    function mark(a, b) { const r = document.createRange(); r.setStart(...a); r.setEnd(...b); range = r; page.focus(); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); return r; }
    /** The paragraphs the selection touches. Bulleted ones keep their own indents. */
    const chosenBlocks = () => {
      if ([...page.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) document.execCommand('formatBlock', false, 'p');
      const r = range || getSelection().getRangeAt(0); return [...page.children].filter((el) => r.intersectsNode(el) && el.tagName !== 'UL');
    };
    const setStops = (blocks, list) => { const t = tabStops(list).join(' '); for (const b of blocks) if (t) b.dataset.tabs = t; else delete b.dataset.tabs; layTabs(blocks); sync(); };
    const tabsBox = async () => {
      back();
      const blocks = chosenBlocks(); if (!blocks.length) { dialogs.alert({ title: 'WordPad', owner: win, text: 'Tab stops cannot be set in a bulleted list. Click in another paragraph first.' }); return; }
      const got = await dialogs.modal({ title: 'Tabs', owner: win, width: 280, build(w, done) {
        let stops = stopsOf(blocks[0]);
        const at = h('input', { class: 'field', id: `wp-tab-${w.id}`, autocomplete: 'off', inputmode: 'decimal', 'data-autofocus': '' }), list = h('select', { class: 'field', size: 6, 'aria-label': 'Tab stops' }), bad = h('p', { class: 'field-error', role: 'alert' });
        const value = () => { const v = readLength(at.value, unit()); return v === undefined ? undefined : stops.find((t) => Math.abs(t - v) < 0.02) ?? tabStops([v])[0]; };
        const draw = () => { list.replaceChildren(...stops.map((t) => h('option', { value: t }, showLength(t, unit())))); bSet.disabled = !at.value.trim(); bClear.disabled = !stops.includes(value()); bAll.disabled = !stops.length; };
        const put = () => { const v = value(); if (v === undefined) { bad.textContent = `Type a number of ${UNITS[unit()][0].toLowerCase()} between 0 and ${fromInches(20, unit())}.`; at.select(); at.focus(); return false; } stops = tabStops([...stops, v]); at.value = ''; bad.textContent = ''; draw(); at.focus(); return true; };
        const bSet = dialogs.button('&Set', put), bClear = dialogs.button('Cl&ear', () => { const v = value(); stops = stops.filter((t) => t !== v); at.value = ''; draw(); at.focus(); }), bAll = dialogs.button('Clear &All', () => { stops = []; draw(); at.focus(); });
        at.addEventListener('input', () => { bad.textContent = ''; draw(); }); list.addEventListener('change', () => { at.value = showLength(+list.value, unit()); bad.textContent = ''; draw(); });
        w.body.append(h('form', { class: 'wp-tabs', onsubmit: (e) => { e.preventDefault(); if (!at.value.trim() || put()) done(stops); } }, h('div', null, h('label', { for: at.id }, `Tab stop position (${UNITS[unit()][0].toLowerCase()}):`), at, list, bad), h('div', { class: 'wp-tabs-side' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), dialogs.button('Cancel', () => done(null)), bSet, bClear, bAll))); draw();
      } });
      if (got && !win.closed) { setStops(blocks, got); page.focus(); }
    };
    const paragraphs = async () => {
      back();
      const blocks = chosenBlocks();
      const now = blocks[0] ? indentOf(blocks[0], page) : { left: 0, right: 0, first: 0 }, align = state('justifyCenter') ? 'justifyCenter' : state('justifyRight') ? 'justifyRight' : 'justifyLeft';
      const got = await dialogs.modal({ title: 'Paragraph', owner: win, width: 290, build(w, done) {
        const f = {}, line = (k, label, min, max) => { f[k] = h('input', { class: 'field', id: `wp-${k}-${w.id}`, type: 'number', step: unit() === 'pt' ? 1 : 0.1, min: fromInches(min, unit()), max: fromInches(max, unit()), value: fromInches(now[k] || 0, unit()), disabled: !blocks.length }); return [h('label', { for: f[k].id }, label), f[k]]; };
        const a = h('select', { class: 'field', id: `wp-a-${w.id}` }, [['justifyLeft', 'Left'], ['justifyRight', 'Right'], ['justifyCenter', 'Center']].map(([v, t]) => h('option', { value: v, selected: v === align }, t)));
        const fields = [line('left', 'Left:', 0, 4), line('right', 'Right:', 0, 2), line('first', 'First line:', -4, 2)]; f.left.dataset.autofocus = '';
        w.body.append(h('form', { noValidate: true, onsubmit: (e) => { e.preventDefault(); done({ align: a.value, ...indents(Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.valueAsNumber === fromInches(now[k] || 0, unit()) ? now[k] || 0 : toInches(el.valueAsNumber, unit())]))) }); } }, h('div', { class: 'wp-para' }, h('fieldset', null, h('legend', null, `Indentation (${UNITS[unit()][0].toLowerCase()})`), h('div', { class: 'nv-grid' }, fields)), h('div', { class: 'nv-grid' }, h('label', { for: a.id }, 'Alignment:'), a)), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done('tabs') }, 'Tabs...'), dialogs.button('Cancel', () => done(null)))));
      } });
      if (!got || win.closed) return;
      if (got === 'tabs') { tabsBox(); return; }
      for (const b of blocks) Object.assign(b.style, indentStyle(got));
      layTabs(blocks);
      exec(got.align);
    };
    function findNext() {
      if (!last) { find(); return false; }
      const { all, spots, spot } = words();
      const from = range ? (spots.find((x) => x[1] === range.endContainer)?.[0] ?? -range.endOffset) + range.endOffset : 0;
      let i = all.toLowerCase().indexOf(last.toLowerCase(), from); if (i < 0) i = all.toLowerCase().indexOf(last.toLowerCase());
      if (i < 0) { dialogs.alert({ title: 'WordPad', owner: win, text: 'WordPad has finished searching the document.' }); return false; }
      const r = mark(spot(i), spot(i + last.length, true)); r.startContainer.parentElement.scrollIntoView({ block: 'nearest' }); sync(); return true;
    }

    const tool = (ic, label, fn, key) => { const b = h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: key ? `${label} (${key})` : label, onclick: fn }, typeof ic === 'string' ? icon(ic, 16) : ic); b.addEventListener('pointerdown', (e) => e.preventDefault()); return b; };
    const gap = () => h('i', { 'aria-hidden': 'true' });
    const font = h('select', { class: 'field', 'aria-label': 'Font', onchange: () => exec('fontName', font.value) }, FONTS.map((f) => h('option', { value: f }, f)));
    const size = h('select', { class: 'field', 'aria-label': 'Font size', onchange: () => exec('fontSize', String(SIZES.findIndex((x) => x[0] === +size.value) + 1)) }, SIZES.map(([p]) => h('option', { value: p }, String(p))));
    const pen = h('input', { type: 'color', value: '#000000', 'aria-label': 'Color', oninput: () => exec('foreColor', pen.value) });
    const color = h('label', { class: 'tool-btn wp-color', title: 'Color' }, h('span', { 'aria-hidden': 'true' }, 'A'), pen);
    const T = { bold: tool(h('b', null, 'B'), 'Bold', () => exec('bold'), 'Ctrl+B'), italic: tool(h('em', null, 'I'), 'Italic', () => exec('italic'), 'Ctrl+I'), underline: tool(h('u', null, 'U'), 'Underline', () => exec('underline'), 'Ctrl+U'), justifyLeft: tool('align-left', 'Align Left', () => exec('justifyLeft')), justifyCenter: tool('align-center', 'Center', () => exec('justifyCenter')), justifyRight: tool('align-right', 'Align Right', () => exec('justifyRight')), insertUnorderedList: tool('bullets', 'Bullets', () => exec('insertUnorderedList')) };
    const tools = h('div', { class: 'toolbar wp-tools', role: 'toolbar', 'aria-label': 'Standard' }, tool('file', 'New', fresh), tool('folder-open', 'Open', open, 'Ctrl+O'), tool('save', 'Save', save, 'Ctrl+S'), gap(), tool('print', 'Print', print, 'Ctrl+P'), tool('viewer', 'Print Preview', preview), tool('search', 'Find', find, 'Ctrl+F'), gap(), tool('cut', 'Cut', () => exec('cut'), 'Ctrl+X'), tool('copy', 'Copy', () => exec('copy'), 'Ctrl+C'), tool('paste', 'Paste', paste, 'Ctrl+V'), gap(), tool('datetime', 'Date and Time', dateTime));
    const format = h('div', { class: 'toolbar wp-tools', role: 'toolbar', 'aria-label': 'Formatting' }, font, size, gap(), T.bold, T.italic, T.underline, color, gap(), T.justifyLeft, T.justifyCenter, T.justifyRight, T.insertUnorderedList);
    const inch = 96, ruler = h('div', { class: 'wp-ruler', 'aria-hidden': 'true' });
    const drawRuler = () => { ruler.querySelector('svg')?.remove(); ruler.prepend(svg(`<svg width="${inch * 20}" height="22"><rect x="14" y="4" width="${inch * 20}" height="14" fill="#fff" stroke="#aca899"/>${rulerMarks(unit(), 20).map(([x, size, n]) => (size === 2 ? `<text x="${14 + x * inch}" y="15" font-size="10" text-anchor="middle" fill="#222">${n}</text>` : `<path d="M${14 + x * inch} ${size ? 8 : 10}v${size ? 6 : 3}" stroke="#555"/>`)).join('')}</svg>`)); };
    drawRuler();
    // The ruler is a mouse shortcut for Paragraph and Tabs: click for a tab stop, drag it along or off, and drag the indents.
    const marks = h('div', { class: 'wp-marks' }); ruler.append(marks);
    const here = () => { const n = range?.startContainer, el = n && (n.nodeType === 3 ? n.parentElement : n)?.closest('p, div'); return el && el !== page && page.contains(el) ? el : null; };
    const wide = () => (page.clientWidth - 14 - parseFloat(getComputedStyle(page).paddingRight)) / inch;
    function drawMarks(p = indentOf(here(), page)) {
      const { left = 0, right = 0, first = 0, tabs = [] } = p, at = (x) => `${14 + x * inch}px`;
      marks.replaceChildren(...[['first', left + first], ['left', left], ['right', wide() - right], ...tabs.map((t) => ['tab', t])].map(([k, x]) => h('i', { class: `wp-mark ${k}`, 'data-kind': k, 'data-at': x, style: { left: at(x) } })));
    }
    s.on(ruler, 'pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); back();
      const blocks = chosenBlocks(); if (!blocks.length) return;
      const box = ruler.getBoundingClientRect(), was = indentOf(blocks[0], page), scale = box.width / ruler.offsetWidth || 1, kind = e.target.dataset?.kind || 'tab', old = e.target.dataset?.kind === 'tab' ? +e.target.dataset.at : null;
      const others = was.tabs.filter((t) => t !== old), spot = (ev) => Math.round(((ev.clientX - box.left) / scale - 14) / inch * 16) / 16;
      const next = (ev) => { const x = spot(ev);
        if (kind === 'tab') return { ...was, tabs: ev.clientY > box.bottom + 24 || ev.clientY < box.top - 24 ? others : tabStops([...others, x]) };
        return { ...was, ...indents(kind === 'left' ? { ...was, left: x, first: was.first } : kind === 'first' ? { ...was, first: x - was.left } : { ...was, right: wide() - x }) }; };
      let now = kind === 'tab' ? next(e) : was; drawMarks(now); ruler.setPointerCapture(e.pointerId);
      const move = (ev) => { now = next(ev); drawMarks(now); };
      const up = (ev) => { ruler.removeEventListener('pointermove', move); if (ev.type === 'pointercancel') { drawMarks(); return; } for (const b of blocks) Object.assign(b.style, indentStyle(now)); setStops(blocks, now.tabs); };
      ruler.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) ruler.addEventListener(t, up, { once: true });
    });
    const status = h('div', { class: 'statusbar' }, h('span', null, 'For Help, press F1'));
    function sync() {
      for (const [k, b] of Object.entries(T)) b.setAttribute('aria-pressed', String(state(k)));
      const sel = getSelection(), at = sel.rangeCount && page.contains(sel.anchorNode) ? (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode) : page, st = getComputedStyle(at);
      drawMarks(); const f = family(st.fontFamily); font.value = FONTS.includes(f) ? f : PLAIN.font; size.value = String(near(parseFloat(st.fontSize))[0]); const c = hex(st.color); pen.value = c; color.style.setProperty('--pen', c);
    }
    // Coming back from a menu or a dialog, the caret returns to where it was, not to the top.
    let kept = null, pressed = false;
    s.on(page, 'blur', () => { kept = range; }); s.on(page, 'pointerdown', () => { pressed = true; }); s.on(document, 'pointerup', () => { pressed = false; });
    s.on(page, 'focus', () => { if (kept && !pressed && page.contains(kept.startContainer)) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(kept); } kept = null; });
    s.on(document, 'selectionchange', () => { const sel = getSelection(); if (sel.rangeCount && page.contains(sel.anchorNode)) { range = sel.getRangeAt(0).cloneRange(); sync(); } });
    // Pasted text comes in without another page's markup.
    s.on(page, 'paste', (e) => { e.preventDefault(); const d = e.clipboardData, t = d.getData('text/plain'), f = pictureFile(d.files); if (pics.fromHtml(d.getData('text/html'))) return; if (f && !t) pics.addFile(f); else insert(t); });
    s.on(page, 'drop', (e) => { e.preventDefault(); const f = pictureFile(e.dataTransfer?.files); if (f) { e.stopPropagation(); pics.addFile(f); return; } const t = e.dataTransfer?.getData('text/plain'); if (t) insert(t); });
    s.on(page, 'keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); exec('insertHTML', '<span>\t</span>'); } });
    s.on(page, 'input', () => { const sel = getSelection(); if (sel.rangeCount && page.contains(sel.anchorNode)) range = sel.getRangeAt(0).cloneRange(); /* the news of a moved caret can come after the letter */ const at = range && [...page.children].filter((el) => range.intersectsNode(el)); if (at) layTabs(at); });
    const ro = new ResizeObserver(() => { layTabs(page.children); drawMarks(); pics.place(); }); ro.observe(page); s.add(() => ro.disconnect());
    function bars() { const v = look(); ruler.hidden = !v.ruler || !askedRuler; status.hidden = !v.status; tools.hidden = !v.tools; format.hidden = !v.format; if (page.dataset.wrap !== v.wrap) { page.dataset.wrap = v.wrap; layTabs(page.children); } }
    const flipBar = (k) => { if (k === 'ruler' && !askedRuler) { askedRuler = true; settings.set(lookKey(), { ...look(), ruler: true }); bars(); } else settings.set(lookKey(), { ...look(), [k]: !look()[k] }); };
    for (const k of ['wordText', 'wordRich']) s.on(settings, k, () => { bars(); drawMarks(); }); s.on(settings, 'wordUnit', drawRuler);
    const options = () => dialogs.modal({ title: 'Options', owner: win, width: 380, build(w, done) {
      const next = { unit: unit(), wordText: { ...settings.get('wordText') }, wordRich: { ...settings.get('wordRich') } };
      const radio = (group, value, now, label, set) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `${group}-${w.id}`, checked: value === now, onchange: () => set(value) }), ` ${label}`);
      const kind = (k) => () => h('div', { class: 'display-tab wp-options' }, h('fieldset', null, h('legend', null, 'Word wrap'), [['none', 'No wrap'], ['window', 'Wrap to window'], ['ruler', 'Wrap to ruler']].map(([v, l]) => radio('wrap', v, next[k].wrap, l, (x) => { next[k].wrap = x; }))),
        h('fieldset', null, h('legend', null, 'Toolbars'), [['tools', 'Toolbar'], ['format', 'Format bar'], ['ruler', 'Ruler'], ['status', 'Status bar']].map(([b, l]) => h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: next[k][b], onchange: (e) => { next[k][b] = e.target.checked; } }), ` ${l}`))));
      const t = tabs([{ id: 'options', label: 'Options', build: () => h('div', { class: 'display-tab' }, h('fieldset', null, h('legend', null, 'Measurement units'), Object.entries(UNITS).map(([v, [l]]) => radio('unit', v, next.unit, l, (x) => { next.unit = x; })))) }, { id: 'text', label: 'Text', build: kind('wordText') }, { id: 'rich', label: 'Rich Text', build: kind('wordRich') }], { label: 'Options' });
      w.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, dialogs.button('OK', () => { settings.set('wordUnit', next.unit); settings.set('wordText', next.wordText); settings.set('wordRich', next.wordRich); done(null); }), dialogs.button('Cancel', () => done(null)))); t.show(plain ? 'text' : 'options');
    } });
    const send = () => launch('compose', { to: '', subject: name.replace(/\.\w+$/, ''), body: toText(doc()) });
    win.setMenu(() => {
      const sel = !getSelection().isCollapsed && page.contains(getSelection().anchorNode);
      return [
        { label: '&File', items: [{ label: '&New', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: save }, { label: 'Save &As...', shortcut: 'Ctrl+Shift+S', action: saveAs }, { sep: true }, { label: 'Open from this &computer...', action: upload }, { label: '&Download a copy', action: () => download(plain || /\.rtf$/i.test(name) ? name : `${name.replace(/\.\w+$/, '')}.rtf`, new Blob([body()], { type: plain ? 'text/plain' : 'application/rtf' })) }, { sep: true }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { label: 'Print Pre&view', action: preview }, { label: 'Page Set&up...', action: () => pageSetup(os, win) }, { sep: true }, ...recentItems(vfs, ['rtf', 'txt', 'doc'], reopen), { sep: true }, { label: 'Sen&d...', icon: 'mail', action: send }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
        { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', action: () => exec('undo') }, { label: '&Redo', shortcut: 'Ctrl+Y', action: () => exec('redo') }, { sep: true }, { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: !sel, action: () => exec('cut') }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !sel, action: () => exec('copy') }, { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', action: paste }, { label: 'Cle&ar', shortcut: 'Del', disabled: !sel, action: () => exec('delete') }, { label: 'Select A&ll', shortcut: 'Ctrl+A', action: () => exec('selectAll') }, { sep: true }, { label: '&Find...', shortcut: 'Ctrl+F', action: find }, { label: 'Find &Next', shortcut: 'F3', disabled: !last, action: () => findNext() }, { label: '&Replace...', shortcut: 'Ctrl+H', action: replace }, { sep: true }, { label: '&Object Properties...', shortcut: 'Alt+Enter', disabled: !pics.picked(), action: pics.properties }] },
        { label: '&View', items: [...[['tools', '&Toolbar', tools], ['format', '&Format Bar', format], ['ruler', '&Ruler', ruler], ['status', '&Status Bar', status]].map(([k, label, el]) => ({ label, checked: !el.hidden, action: () => flipBar(k) })), { sep: true }, { label: '&Options...', action: options }] },
        { label: '&Insert', items: [{ label: '&Date and Time...', action: dateTime }, { label: '&Picture...', icon: 'image', action: pics.fromDisk }, { label: 'Picture from this &computer...', action: pics.fromComputer }] },
        { label: 'F&ormat', items: [...[['&Bold', 'bold'], ['&Italic', 'italic'], ['&Underline', 'underline'], ['Stri&keout', 'strikeThrough']].map(([label, k]) => ({ label, checked: state(k), action: () => exec(k) })), { sep: true }, { label: 'Bullet St&yle', checked: state('insertUnorderedList'), action: () => exec('insertUnorderedList') }, { sep: true }, ...[['Align &Left', 'justifyLeft'], ['&Center', 'justifyCenter'], ['Align &Right', 'justifyRight']].map(([label, k]) => ({ label, radio: state(k), action: () => exec(k) })), { sep: true }, { label: '&Paragraph...', action: paragraphs }, { label: '&Tabs...', action: tabsBox }] },
        { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
      ];
    });
    win.keys({ 'Mod+S': save, 'Mod+Shift+S': saveAs, 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+P': print, 'Mod+F': find, 'Mod+H': replace, F3: () => findNext(), 'Mod+B': () => exec('bold'), 'Mod+I': () => exec('italic'), 'Mod+U': () => exec('underline'), 'Alt+Enter': () => pics.properties() });
    s.on(vfs, 'change', () => { const n = fileId && vfs.get(fileId); if (n && n.name !== name) { name = n.name; title(); } });
    win.resume = () => (fileId ? { file: fileId } : {});
    win.beforeClose = settle;
    win.body.append(tools, format, ruler, h('div', { class: 'wp-view' }, page, pics.frame), status);
    document.execCommand('defaultParagraphSeparator', false, 'p');
    show([paragraph()]); bars(); settled();
    if (args.file && vfs.get(args.file)) load(vfs.get(args.file));
    win.debug = { doc };
  },
});
