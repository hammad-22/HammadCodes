// User Accounts: this account, the ones other people have here, and the guest.
import { launch } from '../core/registry.js';
import { h, pickFiles } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { PICTURES, ownPicture, pictureOf, squarePicture } from '../core/avatars.js';
import { current, fullName, isAdmin, isGuest, isOwner, others } from '../core/account.js';
import { TYPES, badName, change, create, keepFiles, opens, remove, seal, setPicture } from '../core/accounts.js';
import { radio } from '../core/wizard.js';
import { btn } from './control.js';

const TITLE = 'User Accounts';
export const ABOUT = { admin: ['Create, change and delete accounts', 'Change settings for the whole computer', 'Open every program'], limited: ['Change your own picture and password', 'Keep your own desktop, files and settings', 'Programs that change the whole computer ask for an administrator'] };

export const app = {
  open(win, args, os) {
    const me = 'me', link = (label, ic, fn) => h('button', { type: 'button', class: 'help-task', onclick: fn }, icon(ic, 24), h('span', null, label)), h2 = (t) => h('h2', null, t), p = (t) => h('p', null, t), row = (...kids) => h('div', { class: 'button-row' }, kids);
    const tile = (name, about, art, fn) => h('button', { type: 'button', class: 'user-tile', onclick: fn }, art, h('span', null, h('strong', null, name), h('small', null, about))), face = (id, own) => h('span', { class: `avatar${id === 'person' && !own ? '' : ' photo'}` }, own ? h('img', { src: own, alt: '', width: 48, height: 48 }) : pictureOf(id, 48));
    /** The account a page is about: me, Hammad when somebody else is signed in, or one that was created here. */
    const rest = () => others(settings).filter((a) => a.id !== 'guest'), find = (id) => (id === me ? { name: fullName, ...current(), id: current()?.id ?? null, picture: settings.get('userPicture'), own: null, mine: true } : rest().find((a) => String(a.id) === id));
    const kind = (a) => `${a.mine && isGuest ? 'Guest account' : TYPES[a.type || 'admin']}${a.pass ? ', password protected' : ''}`, tileOf = (a, fn) => tile(a.name, kind(a), face(a.picture, a.own), fn), keyOf = (a) => (a.mine ? me : String(a.id));
    const try_ = (fn) => { try { fn(); return true; } catch (e) { os.dialogs.error(e.message, TITLE, win); return false; } };
    // ---- Pictures ----
    let pick = ''; const grid = h('div', { class: 'pic-grid', role: 'radiogroup', 'aria-label': 'Pictures' }), now = h('span');
    const ok = btn('Change Picture', () => { const a = find(at.id); if (!a) return; if (a.mine) { settings.set('userPicture', pick); draw(); } else if (try_(() => setPicture(a.id, pick))) draw(); });
    function draw() {
      const a = find(at.id), had = grid.contains(document.activeElement), all = [...PICTURES, ...((a.mine ? ownPicture() : a.own) ? [{ id: 'own', name: 'Your picture' }] : [])], art = (id) => (id === 'own' && !a.mine ? h('img', { src: a.own, alt: '', width: 48, height: 48 }) : pictureOf(id, 48));
      now.replaceChildren(face(a.picture, a.own)); ok.disabled = pick === a.picture;
      grid.replaceChildren(...all.map((x) => h('button', { type: 'button', role: 'radio', class: 'pic', 'aria-checked': String(x.id === pick), tabIndex: x.id === pick ? 0 : -1, title: x.name, 'aria-label': x.name, onclick: () => { pick = x.id; draw(); } }, art(x.id)))); if (had) grid.querySelector('[aria-checked=true]')?.focus();
    }
    grid.addEventListener('keydown', (e) => { const l = [...grid.children], i = l.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || i < 0) return; e.preventDefault(); l[(i + d + l.length) % l.length].click(); });
    const browse = async () => {
      const [f] = await pickFiles('image/*'); if (!f || win.closed) return;
      try { const kept = storage.write('picture', await squarePicture(f)); pick = 'own'; settings.set('userPicture', 'own'); settings.emit('userPicture', 'own'); if (at.page === 'picture') draw(); if (!kept) os.dialogs.alert({ title: TITLE, owner: win, text: 'Your picture is in use, but this browser could not save it for your next visit.' }); } catch { os.dialogs.error(`"${f.name}" is not a picture Windows can use. Try a JPEG or PNG file.`, TITLE, win); }
    };
    const logon = () => os.dialogs.modal({ title: 'Select logon and logoff options', owner: win, width: 380, build(w, done) {
      const c = h('input', { type: 'checkbox', checked: !settings.get('classicLogon'), 'data-autofocus': '' });
      w.body.append(h('div', { class: 'tool-pad' }, h('label', { class: 'check-row' }, c, ' Use the Welcome screen'), p('With the Welcome screen, you click your name to sign in. If you turn it off, the classic Log On window appears instead.')), row(btn('Apply Options', () => { settings.set('classicLogon', !c.checked); done(true); }), btn('Cancel', () => done(null))));
    } });
    // ---- The pages, with Back and Home above them ----
    const learn = h('aside', { class: 'users-learn' }, h2('Learn About'), [['User accounts and guests', 'accounts'], ['Programs that open when you log on', 'startup'], ['Making Windows easier to use', 'access']].map(([t, topic]) => h('button', { type: 'button', class: 'pane-link', onclick: () => launch('help', { topic }) }, icon('help', 16), h('span', null, t))));
    const back = []; let at = { page: 'home', id: me }; const page = h('div', { class: 'users-page scroll', tabIndex: -1, 'data-autofocus': '' });
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', onclick: fn }, icon(ic, 24), h('span', null, label)), leave = () => { at = back.pop() || { page: 'home', id: me }; show(true); }, bBack = tool('Back', 'back', () => { if (back.length) leave(); });
    const go = (to, id = me) => { if (to === at.page && id === at.id) return; back.push(at); at = { page: to, id }; show(true); }, home = () => { back.length = 0; at = { page: 'home', id: me }; show(true); };
    const field = (label, props = {}) => { const id = `ua-${win.id}-${label.replace(/\W/g, '')}`, input = h('input', { class: 'field', type: 'text', id, autocomplete: 'off', spellcheck: false, ...props }); return { input, el: h('div', { class: 'ua-field' }, h('label', { for: id }, label), input) }; };
    /** A page with boxes to fill in. fn answers what is wrong, or nothing when it is done. */
    const form = (verb, kids, fn) => { const err = h('p', { class: 'field-error', role: 'alert' }), f = h('form', { class: 'ua-form', onsubmit: async (e) => { e.preventDefault(); err.textContent = ''; try { err.textContent = (await fn()) || ''; } catch (x) { err.textContent = x.message; } } }, kids, err, row(h('button', { type: 'submit', class: 'btn' }, verb), btn('Cancel', leave))); return f; };
    const types = (type, set) => { let t = type; const list = h('ul'), say = () => list.replaceChildren(...ABOUT[t].map((x) => h('li', null, x))); say(); return [h('div', { role: 'radiogroup', 'aria-label': 'Account type', class: 'ua-types' }, Object.entries({ admin: 'Computer administrator', limited: 'Limited' }).map(([v, label]) => radio(`ua-type-${win.id}`, v, label, v === t, () => { t = v; set(v); say(); }))), h('p', null, 'With this type of account, you can:'), list]; };
    const PAGES = {
      home: () => [h2('Pick a task...'), link('Change an account', 'users', () => (isAdmin && rest().length ? go('choose') : go('account'))), isAdmin && link('Create a new account', 'about', () => go('create')), isAdmin && link('Change the way users log on or off', 'settings', logon), h2(isAdmin ? 'or pick an account to change' : 'or pick your account to change'), tiles()],
      choose: () => [h2('Pick an account to change'), tiles()],
      account: (a) => {
        const who = a.mine ? 'your' : `${a.name}'s`, made = a.id !== null, my = a.mine ? 'my' : 'the', id = keyOf(a);
        return [h2(`What do you want to change about ${who} account?`),
          made && isAdmin && link(`Change ${my} name`, 'about', () => go('name', id)), ...(made && (a.mine || isAdmin) ? [link(a.pass ? `Change ${my} password` : 'Create a password', 'key', () => go('password', id)), a.pass && link(`Remove ${my} password`, 'delete', () => go('unlock', id))] : []),
          (a.mine || made) && link(`Change ${my} picture`, 'image', () => go('picture', id)), made && isAdmin && link(`Change ${my} account type`, 'settings', () => go('type', id)), made && !a.mine && link('Delete the account', 'delete', () => go('delete', id)), !a.mine && link('Switch to this account', 'logoff', () => os.shell.switchUser()),
          h('div', { class: 'user-tiles' }, tileOf(a, () => (a.mine || made) && go('picture', id))),
          p(a.mine && isGuest ? 'Files and settings you change as a guest are gone when you log off.' : !made && !a.mine ? `This is the first account of this computer. Only ${a.name.split(' ')[0]} can change it.` : a.mine && isOwner ? 'This account has no password, so anyone can look around.' : a.pass ? 'A password is asked for on the Welcome screen.' : 'This account has no password, so anyone can sign in to it.')].filter(Boolean);
      },
      create: () => { const f = field('Type a name for the new account:', { maxLength: 20 }); let type = 'admin'; return [h2('Name the new account'), form('Create Account', [f.el, p('This name appears on the Welcome screen and on the Start menu.'), h2('Pick an account type'), ...types(type, (t) => { type = t; })], () => { const bad = badName(f.input.value); if (bad) { f.input.focus(); f.input.select(); return bad; } const used = rest().map((a) => a.picture), face = PICTURES.find((x) => x.id !== 'person' && x.id !== settings.get('userPicture') && !used.includes(x.id)); const a = create(f.input.value, type, face?.id); os.announce(`The account ${a.name} was created.`); home(); return null; })]; },
      name: (a) => { const f = field('Type a new name:', { value: a.name, maxLength: 20 }); return [h2(`Provide a new name for ${a.mine ? 'your' : `${a.name}'s`} account`), form('Change Name', [f.el, p('This name appears on the Welcome screen and on the Start menu.')], () => { const bad = badName(f.input.value, a.id); if (bad) { f.input.focus(); f.input.select(); return bad; } change(a.id, { name: f.input.value }); if (a.mine) settings.emit('userPicture', settings.get('userPicture')); leave(); return null; })]; },
      password: (a) => {
        const secret = { type: 'password', maxLength: 64 }, old = a.mine && a.pass ? field('Type your current password:', secret) : null, one = field('Type a new password:', secret), two = field('Type the new password again to confirm:', secret), hint = field('Type a word or phrase to use as a password hint:', { maxLength: 100 });
        return [h2(`${a.pass ? 'Change' : 'Create'} a password for ${a.mine ? 'your' : `${a.name}'s`} account`), form(a.pass ? 'Change Password' : 'Create Password', [old?.el, one.el, two.el, p('If the password has capital letters, type them the same way every time.'), hint.el, p('Everybody who uses this computer can see the hint.'), h('p', { class: 'ua-note' }, 'This only keeps accounts apart on the Welcome screen. The files stay in this browser and are not encrypted, so do not use a password you use anywhere else.')].filter(Boolean), async () => {
          if (old && !(await opens(a.pass, old.input.value))) { old.input.select(); old.input.focus(); return 'The current password you typed is not correct.'; } if (!one.input.value) { one.input.focus(); return 'Type a password.'; } if (one.input.value !== two.input.value) { two.input.value = ''; two.input.focus(); return 'The passwords you typed do not match. Type them again.'; }
          if (hint.input.value && hint.input.value.toLowerCase().includes(one.input.value.toLowerCase())) { hint.input.focus(); return 'The hint contains the password. Type a different hint.'; }
          change(a.id, { pass: await seal(one.input.value, hint.input.value) }); leave(); return null;
        })];
      },
      unlock: (a) => { const old = a.mine ? field('Type your current password:', { type: 'password' }) : null; return [h2(`Are you sure you want to remove ${a.mine ? 'your' : `${a.name}'s`} password?`), form('Remove Password', [p('Without a password, anyone can sign in to this account from the Welcome screen.'), old?.el].filter(Boolean), async () => { if (old && !(await opens(a.pass, old.input.value))) { old.input.select(); old.input.focus(); return 'The password you typed is not correct.'; } change(a.id, { pass: undefined }); leave(); return null; })]; },
      type: (a) => { let type = a.type; return [h2(`Pick a new account type for ${a.mine ? 'yourself' : a.name}`), form('Change Account Type', types(type, (t) => { type = t; }), () => { change(a.id, { type }); if (a.mine && type !== current().type) os.dialogs.alert({ title: TITLE, owner: win, text: 'The new account type counts from the next time you sign in.' }); leave(); return null; })]; },
      delete: (a) => { const sure = (keep) => async () => {
        if (!(await os.dialogs.confirm({ title: TITLE, owner: win, icon: 'warning', text: keep ? `Delete ${a.name}'s account? The files on the desktop and in My Documents are copied to a folder named "${a.name}" on your desktop. Settings and mail are deleted.` : `Delete ${a.name}'s account and all of its files? This cannot be undone.`, buttons: [{ label: 'Delete Account', value: true, isDefault: true }, { label: 'Cancel', value: false }] })) || win.closed) return;
        if (try_(() => { const n = keep ? keepFiles(os.vfs, a.id) : 0; remove(a.id); os.announce(`${a.name}'s account was deleted.`); if (keep) os.notify({ title: 'Account deleted', icon: 'users', text: n ? `${n} file${n === 1 ? ' is' : 's are'} in a folder on your desktop.` : 'There were no files to keep.' }); })) home();
      }; return [h2(`Do you want to keep ${a.name}'s files?`), p(`Before you delete ${a.name}'s account, Windows can save what is on ${a.name}'s desktop and in My Documents to a new folder on your desktop. Settings and mail cannot be saved.`), row(btn('Keep Files', sure(true)), btn('Delete Files', sure(false)), btn('Cancel', leave))]; },
      guest: () => (settings.get('guestAccount')
        ? [h2('What do you want to change about the guest account?'), link('Turn off the guest account', 'shutdown', () => { settings.set('guestAccount', false); leave(); }), link('Switch to the guest account', 'logoff', () => os.shell.switchUser())]
        : [h2('Do you want to turn on the guest account?'), p('If you turn it on, the Welcome screen also offers Guest. A guest starts with a fresh desktop, and the files and settings they change are gone when they log off. Yours stay as they are.'), row(btn('Turn On the Guest Account', () => { settings.set('guestAccount', true); leave(); }), btn('Cancel', leave))]),
      picture: (a) => { pick = a.picture; return [h('header', null, now, h('div', null, h2(`Pick a new picture for ${a.mine ? 'your' : `${a.name}'s`} account`), p('It appears on the Welcome screen and the Start menu.'))), grid, a.mine && h('button', { type: 'button', class: 'inline-link', onclick: browse }, 'Browse for more pictures'), row(ok, btn('Close', () => win.close()))]; },
    };
    const tiles = () => h('div', { class: 'user-tiles' }, tileOf(find(me), () => go('account')), isAdmin && rest().map((a) => tileOf(a, () => go('account', String(a.id)))), isAdmin && isOwner ? tile('Guest', `Guest account is ${settings.get('guestAccount') ? 'on' : 'off'}`, face('palm'), () => go('guest')) : null);
    const OWN = ['picture', 'account', 'home'], may = ({ page: to, id }) => { const a = find(id); return !!a && (OWN.includes(to) && (id === me || to !== 'picture' || (isAdmin && a.id !== null)) || (['password', 'unlock'].includes(to) && a.id !== null && (a.mine || isAdmin)) || (isAdmin && (['create', 'choose'].includes(to) || (to === 'guest' && isOwner) || (['name', 'type', 'delete'].includes(to) && a.id !== null)))); };
    function show(focus) { if (!may(at)) { back.length = 0; at = { page: 'home', id: me }; } page.dataset.page = at.page; page.replaceChildren(...[PAGES[at.page](find(at.id))].flat().filter(Boolean)); if (at.page === 'picture') draw(); page.scrollTop = 0; bBack.disabled = !back.length; if (focus) (page.querySelector('.ua-field input') || page).focus({ preventScroll: true }); }
    win.scope.on(settings, 'userPicture', () => ['home', 'account', 'choose'].includes(at.page) && show()); win.scope.on(window, 'storage', (e) => { if (e.key === 'xpu.accounts' && ['home', 'account', 'choose'].includes(at.page)) show(); }); win.scope.on(window, 'xp-accounts', () => ['home', 'account', 'choose'].includes(at.page) && show());
    win.on('args', (a) => { if (Object.hasOwn(PAGES, a.page || '') && may({ page: a.page, id: a.id || me })) go(a.page, a.id || me); });
    win.keys({ 'Alt+ArrowLeft': () => bBack.click() }); win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': TITLE }, bBack, tool('Home', 'home', home)), h('div', { class: 'users-main' }, learn, page));
    if (Object.hasOwn(PAGES, args.page || '') && may({ page: args.page, id: args.id || me })) at = { page: args.page, id: args.id || me }; show();
  },
};
