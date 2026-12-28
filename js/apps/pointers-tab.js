// The Pointers page of Mouse Properties: schemes, and a different picture for any one pointer.
import { h, pickFiles } from '../core/util.js';
import { POINTERS, SCHEMES, pointerFile, pointerPicture } from '../shell/pointer.js';
import { btn, group, listKeys } from './control.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Every pointer there is, to use in the place of another. Resolves to 'scheme:name', { url, x, y } or null. */
const browse = (os, owner, label) => os.dialogs.modal({ title: 'Browse', owner, width: 380, build(win, done) {
  const err = h('p', { class: 'field-error', role: 'alert' });
  const own = async () => { const [f] = await pickFiles('.cur,.ico,.png,.gif,image/*'); if (!f || win.closed) return; try { done(await pointerFile(f)); } catch { err.textContent = `${f.name} is not a picture that this browser can show.`; } };
  const all = SCHEMES.map(([scheme, title]) => group(title, h('div', { class: 'ptr-grid' }, POINTERS.map(([name, what]) => { const img = h('img', { alt: '' }); pointerPicture(name, scheme).then((u) => { if (u) img.src = u; }, () => {}); return h('button', { type: 'button', 'aria-label': `${what}, ${title}`, title: what, onclick: () => done(`${scheme}:${name}`) }, img); }))));
  win.body.append(h('div', { class: 'display-tab ptr-browse' }, h('p', null, `Click a picture for ${label}, or use one of your own. A .cur file keeps its hot spot.`), all, err), h('div', { class: 'button-row' }, btn('From this computer...', own), btn('Cancel', () => done(null))));
} });

export function pointersTab(os, win, { draft, set, check }) {
  let at = 'arrow'; const list = h('div', { class: 'pick-list tall', role: 'listbox', tabIndex: 0, 'aria-label': 'Pointers' }), big = h('div', { class: 'ptr-big', 'aria-hidden': 'true' }), pictures = new Map();
  const sel = h('select', { class: 'field', id: `ps-${win.id}` }), mine = () => draft.pointerSchemes.find((s) => s.base === draft.pointerScheme && same(s.custom, draft.pointerCustom));
  const what = (name) => POINTERS.find(([n]) => n === name)[1];
  const save = btn('Save As...', async () => {
    const name = (await os.dialogs.prompt({ title: 'Save Scheme', owner: win, text: 'Save this cursor scheme as:', value: mine()?.name || '', validate: (v) => (!v.trim() ? 'Type a name for the scheme.' : v.trim().length > 40 ? 'Use 40 letters or fewer.' : SCHEMES.some(([, t]) => t.toLowerCase() === v.trim().toLowerCase()) ? 'That name belongs to a scheme that comes with Windows.' : null) }))?.trim(); if (!name || win.closed) return;
    set('pointerSchemes', [...draft.pointerSchemes.filter((s) => s.name.toLowerCase() !== name.toLowerCase()).slice(-19), { name, base: draft.pointerScheme, custom: draft.pointerCustom }]); fill();
  }, { 'aria-label': 'Save As pointer scheme' });
  const remove = btn('Delete', async () => { const m = mine(); if (!m || !await os.dialogs.confirm({ title: 'Mouse Properties', owner: win, icon: 'question', text: `Are you sure you want to delete the scheme "${m.name}"?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }) || win.closed) return; set('pointerSchemes', draft.pointerSchemes.filter((s) => s !== m)); set('pointerScheme', 'xp'); set('pointerCustom', {}); fill(); draw(); sel.focus(); }, { 'aria-label': 'Delete pointer scheme' });
  const usual = btn('Use Default', () => { const { [at]: _, ...rest } = draft.pointerCustom; put(rest); }, { 'aria-label': 'Use Default pointer' }), look = btn('Browse...', change, { 'aria-label': 'Browse for a pointer' });
  async function change() { const v = await browse(os, win, what(at)); if (v && !win.closed) { put({ ...draft.pointerCustom, [at]: v }); list.focus(); } }
  const put = (custom) => { set('pointerCustom', custom); fill(); draw(); };
  /** The schemes of Windows, then those saved here. A mix that has no name yet says so. */
  function fill() {
    const m = mine(), plain = !Object.keys(draft.pointerCustom).length; sel.replaceChildren(...SCHEMES.map(([v, t]) => h('option', { value: v, selected: plain && v === draft.pointerScheme }, t)), ...draft.pointerSchemes.map((s) => h('option', { value: `own:${s.name}`, selected: !plain && s === m }, s.name)), ...(plain || m ? [] : [h('option', { value: '', selected: true }, '(not saved)')])); remove.disabled = !m;
  }
  const mark = () => { for (const o of list.children) { const on = o.dataset.name === at; o.setAttribute('aria-selected', String(on)); if (on) list.setAttribute('aria-activedescendant', o.id); } usual.disabled = !(at in draft.pointerCustom); big.replaceChildren(h('img', { src: pictures.get(at) || 'data:,', alt: '' })); };
  let turn = 0;
  async function draw() {
    const now = ++turn, got = await Promise.all(POINTERS.map(([n]) => pointerPicture(n, draft.pointerScheme, draft.pointerCustom).catch(() => null))); if (now !== turn) return;
    list.replaceChildren(...POINTERS.map(([n, label], i) => { pictures.set(n, got[i]); return h('div', { class: 'pick pointer-row', role: 'option', id: `ptr-${win.id}-${n}`, 'aria-selected': 'false', dataset: { name: n }, onclick: () => { at = n; mark(); }, ondblclick: change }, h('span', null, label), h('img', { src: got[i] || 'data:,', alt: '' })); })); mark();
  }
  sel.addEventListener('change', () => { const s = draft.pointerSchemes.find((x) => `own:${x.name}` === sel.value); if (!s && !sel.value) return; set('pointerScheme', s ? s.base : sel.value); set('pointerCustom', s ? s.custom : {}); fill(); draw(); });
  listKeys(list, () => POINTERS.map(([n]) => n), () => at, (n) => { at = n; mark(); }); fill(); draw();
  return h('div', { class: 'display-tab' }, h('div', { class: 'ptr-top' }, group('Scheme', h('label', { class: 'visually-hidden', for: sel.id }, 'Scheme'), sel, h('div', { class: 'ptr-row' }, save, remove)), big), h('div', null, h('span', null, 'Customize:'), list), h('div', { class: 'ptr-row' }, check('pointerShadow', 'Enable pointer shadow'), usual, look));
}
