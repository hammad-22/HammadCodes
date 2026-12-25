// Narrator reads what has the focus, and Utility Manager starts the
// accessibility programs. Speech comes from the voices installed on the
// visitor's own computer. Voices that need a server are left out, so nothing
// on the screen is sent anywhere.
import { register, launch, getApp } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { h, isEditable } from '../core/util.js';
import { icon } from '../core/icons.js';
import { describe, keyName } from '../core/describe.js';

const speech = () => globalThis.speechSynthesis;
export const voices = () => (speech()?.getVoices() || []).filter((v) => v.localService);
const wanted = () => { const all = voices(), name = settings.get('narratorVoice'), lang = (navigator.language || 'en').slice(0, 2); return all.find((v) => v.name === name) || all.find((v) => v.default && v.lang.startsWith(lang)) || all.find((v) => v.lang.startsWith(lang)) || all[0] || null; };

/** Says a sentence, dropping whatever was being said unless `after`. */
function say(text, { after = false } = {}) {
  const s = speech(), voice = wanted();
  if (!s || !voice || !text) return;
  if (!after) s.cancel();
  if (settings.get('muted')) return;
  const u = new SpeechSynthesisUtterance(text);
  Object.assign(u, { voice, lang: voice.lang, rate: settings.get('narratorRate'), pitch: settings.get('narratorPitch'), volume: settings.get('narratorVolume') * settings.get('volume') });
  s.speak(u);
}

function voiceSettings(os, owner) {
  return os.dialogs.modal({ title: 'Voice Settings', owner, width: 340, build(win, done) {
    const id = (k) => `nv-${k}-${win.id}`, keys = ['narratorVoice', 'narratorRate', 'narratorVolume', 'narratorPitch'], before = Object.fromEntries(keys.map((k) => [k, settings.get(k)]));
    const list = h('select', { class: 'field', id: id('voice'), 'data-autofocus': '' }, voices().map((v) => h('option', { value: v.name, selected: v === wanted() }, `${v.name} (${v.lang})`)));
    list.addEventListener('change', () => { settings.set('narratorVoice', list.value); say('This is how I sound.'); });
    const slide = (k, label, min, max) => { const r = h('input', { type: 'range', id: id(k), min, max, step: 0.1, value: settings.get(k) }); r.addEventListener('change', () => { settings.set(k, Number(r.value)); say('This is how I sound.'); }); return [h('label', { for: r.id }, label), r]; };
    let kept = false;
    win.on('close', () => { if (!kept) for (const k of keys) settings.set(k, before[k]); });
    win.body.append(h('div', { class: 'nv-grid' }, h('label', { for: list.id }, 'Voice:'), list, slide('narratorRate', 'Speed:', 0.5, 2), slide('narratorVolume', 'Volume:', 0.1, 1), slide('narratorPitch', 'Pitch:', 0.5, 1.5)),
      h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { kept = true; done(true); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')));
  } });
}

register({
  id: 'narrator', name: 'Narrator', icon: 'narrator', category: 'Accessories', width: 370, height: 0, minWidth: 290, resizable: false, single: true, keywords: 'accessibility read aloud speech voice screen reader',
  open(win, args, os) {
    const s = win.scope;
    const line = h('p', { class: 'nr-line' }), note = h('p', { class: 'hint' });
    let last = '', at = 0;
    /** Reads one thing. The same thing twice in a moment is read once. */
    const read = (text, o) => { const now = performance.now(); if (!text || (text === last && now - at < 400)) return; last = text; at = now; line.textContent = text; say(text, o); };
    const check = (key, label) => { const box = h('input', { type: 'checkbox', checked: settings.get(key) }); s.on(box, 'change', () => settings.set(key, box.checked)); return h('label', { class: 'check-row' }, box, ` ${label}`); };
    const bVoice = h('button', { type: 'button', class: 'btn', onclick: () => voiceSettings(os, win) }, 'Voice...');
    const ready = () => { const v = wanted(); bVoice.disabled = !v; note.textContent = v ? `Speaking with ${v.name}, a voice on this computer. Press Ctrl to stop it.` : 'This browser has no voice of its own, so Narrator only shows what it would say.'; win.refit(); };
    win.body.append(h('div', { class: 'mag-settings' },
      h('p', null, 'Narrator reads aloud the part of the screen you are using.'),
      h('div', { class: 'nr-opts' }, check('narratorEvents', 'Announce events on screen'), check('narratorKeys', 'Read typed characters')),
      h('fieldset', null, h('legend', null, 'Reading'), line), note,
      h('div', { class: 'button-row' }, bVoice, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Exit'))));

    let front = null;
    const focused = (e) => {
      const el = e.target; if (!el?.getAttribute) return;
      const w = os.wm.windows.find((x) => x.el.contains(el)), title = w && w !== front ? `${w.title}, window. ` : ''; front = w || null;
      read(title + describe(el));
    };
    s.on(document, 'focusin', focused);
    // Lists keep the focus and move a mark instead.
    const see = new MutationObserver((all) => { for (const m of all) { const t = m.target; if (t !== document.activeElement) continue; if (m.attributeName !== 'aria-activedescendant' || t.getAttribute('aria-activedescendant') !== m.oldValue) read(describe(t)); } });
    see.observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['aria-activedescendant', 'aria-expanded', 'aria-pressed'] });
    const heard = new MutationObserver(() => { const t = document.getElementById('announcer').textContent; if (t && settings.get('narratorEvents')) read(t, { after: true }); });
    heard.observe(document.getElementById('announcer'), { childList: true, characterData: true, subtree: true });
    s.add(() => { see.disconnect(); heard.disconnect(); speech()?.cancel(); });
    s.on(document, 'change', (e) => { if (e.target.matches?.('input[type="checkbox"], input[type="radio"], input[type="range"], select')) read(describe(e.target)); }, true);
    s.on(document, 'keydown', (e) => { if (e.key === 'Control') { speech()?.cancel(); return; } if (settings.get('narratorKeys') && isEditable(e.target)) { last = ''; read(keyName(e)); } }, true);
    if (speech()?.addEventListener) s.on(speech(), 'voiceschanged', ready);
    ready();
    read('Narrator is running.');
  },
});

// ---- Utility Manager ----
const TOOLS = ['magnifier', 'narrator', 'osk'];
register({
  id: 'utilman', name: 'Utility Manager', icon: 'access', category: 'Accessories', width: 390, height: 0, minWidth: 290, resizable: false, single: true, keywords: 'accessibility magnifier narrator keyboard',
  open(win, args, os) {
    let at = TOOLS[0];
    const running = (id) => os.wm.windows.find((w) => w.appId === id && !w.closed);
    const list = h('div', { class: 'fav-list um-list', role: 'listbox', 'aria-label': 'Programs', tabIndex: 0, 'data-autofocus': '' });
    const start = h('button', { type: 'button', class: 'btn', onclick: () => { if (!running(at)) launch(at); win.focus(); } }, 'Start'), stop = h('button', { type: 'button', class: 'btn', onclick: () => running(at)?.close() }, 'Stop');
    const auto = h('input', { type: 'checkbox' }), autoText = h('span'), legend = h('legend');
    auto.addEventListener('change', () => settings.set('autoTools', TOOLS.filter((id) => (id === at ? auto.checked : settings.get('autoTools').includes(id)))));
    function draw() {
      list.replaceChildren(...TOOLS.map((id) => h('div', { role: 'option', id: `um-${win.id}-${id}`, 'aria-selected': String(id === at), onclick: () => { at = id; draw(); } }, icon(getApp(id).icon, 16), h('span', null, `${getApp(id).name} is ${running(id) ? 'running' : 'not running'}`))));
      list.setAttribute('aria-activedescendant', `um-${win.id}-${at}`);
      start.disabled = !!running(at); stop.disabled = !running(at); legend.textContent = `Options for ${getApp(at).name}`; autoText.textContent = ' Start automatically when Windows starts'; auto.checked = settings.get('autoTools').includes(at);
    }
    list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); at = TOOLS[Math.max(0, Math.min(TOOLS.length - 1, TOOLS.indexOf(at) + d))]; draw(); });
    win.scope.on(os.wm, 'change', draw); win.scope.on(settings, 'autoTools', draw);
    win.body.append(h('div', { class: 'mag-settings' }, list, h('div', { class: 'button-row um-row' }, start, stop), h('fieldset', null, legend, h('label', { class: 'check-row' }, auto, autoText)), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'OK'))));
    draw();
  },
});
/** The tools chosen in Utility Manager, opened when a visit starts. */
export function startTools() { for (const id of settings.get('autoTools')) launch(id); }
