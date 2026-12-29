// The password box of the Welcome screen, and the classic Log On window.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { play } from '../core/sound.js';
import { opens } from '../core/accounts.js';

/** What to say about a password that does not fit, or ''. */
export async function wrong(a, text, withHint) {
  if (await opens(a.pass, text)) return ''; play('error');
  return `The password is incorrect. Please retype your password. Letters must be typed using the correct case.${withHint && a.pass.hint ? ` Password hint: ${a.pass.hint}` : ''}`;
}
/** Opens the box under a name. */
export function askPassword(box, a, enter) {
  const was = document.querySelector('.login-pass'); if (was && box.contains(was)) { was.querySelector('input').focus(); return; } was?.remove();
  const input = h('input', { class: 'field', type: 'password', autocomplete: 'off', 'aria-label': `Password for ${a.name}` }), word = h('p', { role: 'alert' }), hint = a.pass.hint;
  const form = h('form', { class: 'login-pass', onsubmit: async (e) => { e.preventDefault(); const bad = await wrong(a, input.value); if (!form.isConnected) return; if (bad) { word.textContent = bad; input.select(); } else { form.remove(); enter(); } } },
    h('span', null, 'Type your password'), h('div', null, input, h('button', { type: 'submit', class: 'pass-go', 'aria-label': 'Sign in', title: 'Sign in' }, icon('go', 24)), hint ? h('button', { type: 'button', class: 'pass-hint', 'aria-label': 'Password hint', title: 'Password hint', onclick: () => { word.textContent = `Password hint: ${hint}`; } }, '?') : null), word);
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { form.remove(); box.querySelector('button').focus(); } }); box.append(form); input.focus();
}

/** The classic Log On window. all[0] is who is signed in here already, or whose page this is. */
export function classic(all, n, { brand, shutDown, keep, enterAs }) {
  const [my] = all, say = h('p', { class: 'logon-say', role: 'status' }), row = (label, el) => h('div', { class: 'logon-row' }, h('label', { for: el.id }, label), el);
  const user = all.length > 1 ? h('select', { class: 'field', id: 'logon-user' }, all.map((a) => h('option', null, a.name))) : h('input', { class: 'field', type: 'text', id: 'logon-user', value: my.name, readOnly: true }), pass = h('input', { class: 'field', type: 'password', id: 'logon-pass', autocomplete: 'off' }), second = row('Password:', pass);
  const chosen = () => all[user.selectedIndex ?? 0] || my, show = () => { const a = chosen(); second.hidden = !a.pass; pass.value = ''; say.textContent = n && a === my ? `${n} program${n === 1 ? ' is' : 's are'} running.` : a.pass ? 'Type your password, and press OK to sign in.' : 'No password is needed. Press OK to sign in.'; };
  user.addEventListener('change', show); show();
  const go = async (e) => { e.preventDefault(); const a = chosen(), stop = keep(a) || (a.pass && await wrong(a, pass.value, true)); if (stop) { say.textContent = stop; pass.select(); } else enterAs(a); };
  return h('form', { class: 'logon', role: 'dialog', 'aria-label': 'Log On to Windows', onsubmit: go }, h('div', { class: 'logon-title' }, 'Log On to Windows'), h('div', { class: 'logon-brand' }, brand(56)), h('div', { class: 'logon-body' }, row('User name:', user), second, say, h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn login-ok' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => shutDown() }, 'Shut Down...'))));
}
