// The Recovery Console: a black text screen before Windows, from the F8 menu.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { services } from '../core/services.js';
import { recoveryConsole } from '../core/recovery-console.js';

const SWITCHES = [['safeBoot', '/safeboot:minimal'], ['noGuiBoot', '/noguiboot']];
/** Builds the screen. `leave` restarts the computer. */
export function recoveryScreen(scope, os, leave) {
  const engine = recoveryConsole({ vfs: os.vfs, services, flags: { get: () => SWITCHES.filter(([k]) => settings.get(k)).map(([, t]) => t), clear: () => { for (const [k] of SWITCHES) if (settings.get(k)) settings.set(k, false); } } });
  const out = h('div', { class: 'rc-out selectable', role: 'log', 'aria-label': 'Output' }), label = h('label', { for: 'rc-in' }), input = h('input', { id: 'rc-in', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false }), more = h('button', { type: 'button', class: 'rc-more', hidden: true, onclick: () => page() }, 'More:  SPACE=Page  ENTER=Line  ESC=Stop'), line = h('form', { class: 'rc-line' }, label, input), box = h('div', { class: 'rc' }, out, line, more);
  let ask = null, rest = [], at = 0; const past = [];
  const print = (t) => { out.append(h('div', null, t || '\u200b')); while (out.childElementCount > 1000) out.firstChild.remove(); };
  const ready = (text) => { label.textContent = text; input.setAttribute('aria-label', text.trim().endsWith('>') ? `Command, ${text}` : text); line.hidden = false; more.hidden = true; input.value = ''; input.focus(); box.scrollTop = box.scrollHeight; };
  /** Long answers stop after each screen, as they do in XP. */
  const page = (one = false) => { const from = out.offsetHeight, room = Math.max(120, box.clientHeight - 84); do if (rest.length) print(rest.shift()); while (!one && rest.length && out.offsetHeight - from < room); if (rest.length) { line.hidden = true; more.hidden = false; more.focus(); box.scrollTop = box.scrollHeight; } else { print(''); ready(engine.prompt()); } };
  const show = (r) => { if (r.exit) { leave(); return; } if (r.clear) { out.replaceChildren(); ready(engine.prompt()); return; } if (r.ask) { const [last, ...first] = r.ask.split('\n').reverse(); first.reverse().forEach(print); ask = (v) => { if (/^[ya]/i.test(v)) show(r.yes()); else show([]); }; ready(last); return; } rest = r.flatMap((t) => t.split('\n')); page(); };
  const log = (v) => { if (v.trim() === '1') { show([]); } else if (!v.trim()) leave(); else { print('The selection is not valid. Type 1, or press ENTER to cancel.'); hello(); } }, hello = () => { ask = log; ready('Which Windows installation would you like to log onto (To cancel, press ENTER)? '); };
  scope.on(line, 'submit', (e) => { e.preventDefault(); const v = input.value; print(label.textContent + v); if (ask) { const a = ask; ask = null; a(v); return; } if (v.trim()) past.push(v); at = past.length; show(engine.run(v)); });
  scope.on(input, 'keydown', (e) => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d && !ask) { e.preventDefault(); at = Math.min(past.length, Math.max(0, at + d)); input.value = past[at] || ''; } else if (e.key === 'Escape') { e.preventDefault(); input.value = ''; } });
  scope.on(more, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); page(true); } else if (e.key === 'Escape') { e.preventDefault(); rest = []; page(); } });
  scope.on(box, 'click', () => { if (!String(getSelection())) (line.hidden ? more : input).focus(); });
  for (const t of ['Microsoft Windows XP(TM) Recovery Console.', '', 'The Recovery Console provides system repair and recovery functionality.', '', 'Type EXIT to quit the Recovery Console and restart the computer.', '', '1: C:\\', '']) print(t);
  return { box, start: hello };
}
