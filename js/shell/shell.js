// Power states: boot -> welcome -> desktop -> (log off | shut down | restart).
import { REFUSED, barred, wording } from '../core/policy.js';
import { h, reducedMotion } from '../core/util.js';
import { Scope } from '../core/scope.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { avatar, pictureOf } from '../core/avatars.js';
import { play } from '../core/sound.js';
import { launch, getApp } from '../core/registry.js';
import { closeMenus } from '../core/menu.js';
import { person } from '../content.js';
import { ownerRead, storage } from '../core/storage.js';
import { services } from '../core/services.js';
import { events } from '../core/eventlog.js';
import { dateText, timeText } from '../core/region.js';
import { advancedMenu } from './bootmenu.js';
import { noteSession, openSession, readSession } from '../core/session.js';
import { become, fullName, guestIsOn, howToStart, isGuest, ownerName, ownerPicture } from '../core/account.js';

export function createShell(os) {
  const screen = document.getElementById('screen');
  const desk = document.getElementById('desk');
  let state = 'off';
  let scope = new Scope('power');
  let crashed = false;
  let mode = 'normal'; // or 'safe', or 'cmd' for Safe Mode with Command Prompt

  /** Safe Mode: the plain look, no services, nothing that opens by itself, and the words in the corners. */
  function setMode(next) {
    mode = next; const safe = next !== 'normal'; services.boot(safe); document.documentElement.classList.toggle('safe-mode', safe); desk.querySelector('.safe-words')?.remove();
    if (safe) document.getElementById('wallpaper').after(h('div', { class: 'safe-words', 'aria-hidden': 'true' }, ['Safe Mode', 'Microsoft (R) Windows XP (R)', 'Safe Mode', 'Safe Mode', 'Safe Mode'].map((t) => h('span', null, t))));
  }
  const wait = (ms) => new Promise((r) => scope.timeout(r, reducedMotion() ? Math.min(ms, 400) : ms));

  function enter(next, ...content) {
    scope.dispose();
    scope = new Scope(`power ${next}`);
    state = next;
    document.documentElement.dataset.state = next;
    screen.className = `screen ${next}`;
    if (next !== 'boot' || content.length) screen.replaceChildren(...content.flat()); // the first boot keeps what index.html shows
    const onDesktop = next === 'desktop';
    screen.hidden = onDesktop;
    desk.inert = !onDesktop;
    desk.hidden = !['desktop', 'saving'].includes(next);
    os.bus.emit('state', next);
  }

  const brand = (size) => h('div', { class: 'brand', role: 'img', 'aria-label': 'Microsoft Windows XP' }, h('div', { class: 'brand-words' }, h('small', null, 'Microsoft', h('sup', null, '®')), h('strong', null, 'Windows', h('em', null, 'xp'))), icon('logo', size));

  const bootView = [...screen.children];
  function boot() {
    if (isGuest && !bootView[0].isConnected && become(false, '')) return; // a restart ends the Guest session
    setMode(settings.get('safeBoot') ? 'safe' : 'normal');
    const first = settings.get('visits') === 0, plain = settings.get('noGuiBoot');
    const go = () => { if (state === 'boot') { welcome(); play('startup'); } };
    const loading = bootView[0].isConnected;
    const waited = loading ? performance.now() : 0; // time already spent looking at it
    if (loading) enter('boot'); else enter('boot', ...bootView.map((el) => el.cloneNode(true)));
    screen.append(h('p', { class: 'boot-skip' }, storage.has('hibernated') ? 'Resuming Windows... Press any key or tap to skip' : 'Press any key or tap to skip'), h('button', { type: 'button', class: 'boot-f8', onpointerdown: (e) => { e.stopPropagation(); }, onclick: () => advanced() }, 'Startup options (F8)'));
    if (plain) screen.classList.add('plain');
    scope.on(window, 'keydown', (e) => { if (['Shift', 'Control', 'Alt', 'Meta', 'F5', 'F12'].includes(e.key) || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.key === 'F8') advanced(); else go(); });
    scope.on(screen, 'pointerdown', (e) => { e.preventDefault(); go(); });
    scope.timeout(go, Math.max(400, (plain ? 500 : reducedMotion() ? 700 : first ? 3000 : 1300) - waited));
  }

  function advanced() {
    if (state !== 'boot') return;
    enter('advanced');
    const menu = advancedMenu(scope, async (id) => {
      if (state !== 'advanced') return;
      if (id === 'reboot') { boot(); return; }
      if (id === 'console') { const [{ recoveryScreen }] = await Promise.all([import('./recovery.js'), os.ready]); if (state !== 'advanced') return; enter('console'); const c = recoveryScreen(scope, os, () => { if (state === 'console') boot(); }); screen.replaceChildren(c.box); c.start(); return; }
      if (id === 'good') { const old = storage.read('lastgood', null), { mailItems } = storage.read('settings', {}); if (storage.write('settings', { ...old, ...(mailItems ? { mailItems } : {}) })) os.reload('Last Known Good Configuration'); return; }
      setMode(id); if (id !== 'normal') events.add('system', 'info', 'EventLog', 6009, 'Windows was started in Safe Mode.');
      welcome(); play('startup');
    }, { good: !!storage.read('lastgood', null, (v) => !!v && typeof v === 'object') });
    screen.replaceChildren(menu.content); menu.box.focus();
  }

  /** Programs stay open behind the sign-in screen after Switch User and Stand By. */
  const running = () => os.wm.topLevel().filter((w) => !w.closed).length;
  /** The other user's name on the Welcome screen. Their programs and ours cannot be open at once, so ours close first. */
  function otherUser() {
    if (!guestIsOn(settings)) return null;
    const own = isGuest && ownerPicture() === 'own' && ownerRead('picture'), id = isGuest ? ownerPicture() : 'palm', say = h('small', null, isGuest ? 'Ends the Guest session' : 'Nothing is kept after you log off');
    const art = own ? h('img', { src: own, alt: '', width: 48, height: 48 }) : pictureOf(id, 48);
    return h('button', { type: 'button', class: 'login-user login-other', onclick: () => {
      if (os.wm.topLevel().some((w) => !w.closed && w.unsaved())) { say.textContent = `${fullName} has work that is not saved. Sign in and save it first.`; return; }
      say.textContent = 'Loading your personal settings...'; become(!isGuest, 'in');
    } }, h('span', { class: `avatar${id === 'person' ? '' : ' photo'}` }, art), h('span', null, h('strong', null, isGuest ? ownerName : 'Guest'), say));
  }
  function welcome() {
    const n = running();
    const user = h('button', { type: 'button', class: 'login-user', onclick: () => login() }, avatar(48), h('span', null, h('strong', null, fullName), h('small', null, n ? `${n} program${n === 1 ? '' : 's'} running` : 'Click to sign in')));
    os.wallpaper.preload();
    if (settings.get('classicLogon')) { classicLogon(n); return; }
    enter('welcome',
      h('div', { class: 'welcome-top' }),
      h('main', { class: 'welcome-mid' }, h('div', { class: 'welcome-left' }, brand(72), h('p', null, 'To begin, click your user name')), h('div', { class: 'welcome-rule', 'aria-hidden': 'true' }), h('div', { class: 'welcome-right' }, user, otherUser())),
      h('div', { class: 'welcome-bottom' }, h('button', { type: 'button', class: 'welcome-power', onclick: () => shutDown() }, icon('shutdown', 32), h('span', null, 'Turn off computer')), h('p', null, 'Everything here runs in your browser. Nothing to install, no password needed.')));
    user.focus({ preventScroll: true });
  }

  /** The Log On window of Windows 2000, for those who turned the Welcome screen off. */
  function classicLogon(n) {
    const say = h('p', { class: 'logon-say', role: 'status' }, n ? `${n} program${n === 1 ? ' is' : 's are'} running.` : 'No password is needed. Press OK to sign in.'), user = guestIsOn(settings) ? h('select', { class: 'field', id: 'logon-user' }, [fullName, isGuest ? ownerName : 'Guest'].map((t) => h('option', null, t))) : h('input', { class: 'field', type: 'text', id: 'logon-user', value: fullName, readOnly: true });
    const ok = h('button', { type: 'submit', class: 'btn login-ok' }, 'OK');
    enter('welcome', h('form', { class: 'logon', role: 'dialog', 'aria-label': 'Log On to Windows', onsubmit: (e) => { e.preventDefault(); if (user.value === fullName) login(); else if (os.wm.topLevel().some((w) => !w.closed && w.unsaved())) say.textContent = `${fullName} has work that is not saved. Sign in and save it first.`; else become(!isGuest, 'in'); } }, h('div', { class: 'logon-title' }, 'Log On to Windows'), h('div', { class: 'logon-brand' }, brand(56)),
      h('div', { class: 'logon-body' }, h('div', { class: 'logon-row' }, h('label', { for: user.id }, 'User name:'), user), say, h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => shutDown() }, 'Shut Down...')))));
    screen.classList.add('classic'); ok.focus({ preventScroll: true });
  }

  let since = Date.now();
  /** Ctrl+Alt+Delete. With the Welcome screen it opens Task Manager; with the Log On window it opens Windows Security, as in XP. */
  function attention() {
    if (state !== 'desktop') return;
    if (!settings.get('classicLogon')) { launch('taskmgr'); return; }
    if (os.wm.windows.some((w) => w.el.classList.contains('security'))) return;
    os.startMenu.close(false);
    os.dialogs.modal({ title: 'Windows Security', width: 430, className: 'security', build(win, done) {
      const act = (label, fn, extra = {}) => h('button', { type: 'button', class: 'btn', onclick: () => { done(null); fn?.(); }, ...extra }, label);
      win.body.append(h('div', { class: 'logon-brand' }, brand(56)), h('div', { class: 'tool-pad' }, h('fieldset', null, h('legend', null, 'Logon Information'), h('p', null, `You are logged on as ${fullName}.`), h('p', null, `Logon Date: ${dateText(since)} ${timeText(since)}`)),
        h('p', null, 'Use the Task Manager to close an application that is not responding.'), h('div', { class: 'security-keys' }, act('Lock Computer', switchUser, { 'data-autofocus': '' }), act('Log Off...', () => logOffDialog()), act('Shut Down...', () => powerDialog()), act('Change Password...', null, { disabled: true, title: 'This account has no password.' }), act('Task Manager', () => launch('taskmgr')), act('Cancel'))));
    } });
  }

  /** Puts the keyboard back in the window that had it. */
  const refocus = () => (os.wm.windows.find((w) => w === last && !w.closed && !w.minimized && os.wm.here(w)) || os.wm.topLevel().filter((w) => !w.minimized && os.wm.here(w)).at(-1) || os.desktop).focus();
  let reading = false;
  /** The message Group Policy can put before the desktop. It waits for OK. */
  const notice = (title, text) => new Promise((done) => {
    reading = true; const id = 'logon-notice', ok = h('button', { type: 'button', class: 'btn', onclick: () => { reading = false; box.remove(); done(); } }, 'OK');
    const box = h('div', { class: 'logon-notice', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': id, 'aria-describedby': `${id}-text` }, h('div', { class: 'logon' }, h('div', { class: 'logon-title', id }, title || 'Windows'), h('div', { class: 'logon-body' }, h('p', { id: `${id}-text` }, text), h('div', { class: 'button-row' }, ok))));
    box.addEventListener('keydown', (e) => { if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape') ok.click(); }); screen.append(box); ok.focus();
  });
  async function login({ quiet = false } = {}) {
    if (state !== 'welcome' && !quiet) return;
    const back = !quiet && running() > 0; if (!back) since = Date.now();
    if (!quiet) {
      if (!back && (wording('logonTitle') || wording('logonText'))) { if (reading) return; await notice(wording('logonTitle'), wording('logonText')); if (state !== 'welcome') return; }
      play('logon');
      const u = screen.querySelector('.login-user, .login-ok');
      u.disabled = true;
      u.classList.add('busy');
      (u.querySelector('small') || screen.querySelector('.logon-say')).textContent = 'Loading your personal settings...';
      await Promise.all([wait(850), os.ready]);
      if (state !== 'welcome') return;
    }
    enter('desktop');
    os.desktop.layout();
    os.taskbar.render();
    if (back) refocus(); else os.desktop.focus();
    os.saver.poke();
    if (back) return;
    const visits = settings.get('visits');
    if (!quiet && mode === 'normal') storage.write('lastgood', storage.read('settings', {})); // for F8, before this visit changes anything
    settings.set('visits', visits + 1);
    if (mode !== 'normal' && !quiet) { safeStart(); return; }
    if (os.restored) { const point = os.restored; os.restored = null; scope.timeout(() => os.notify(point === 'Files and Settings Transfer' ? { title: 'Transfer complete', icon: 'transfer', text: 'Your files and settings are on this computer now. System Restore can undo it.' } : { title: 'Restoration complete', icon: 'success', text: `Your computer is back to: ${point}.` }), 1400); return; }
    const slept = readSession(storage.read('hibernated', null)); storage.remove('hibernated');
    if (slept.length) {
      const n = openSession(slept, os);
      if (n) { scope.timeout(() => os.notify({ title: 'Windows has resumed', icon: 'standby', text: n === 1 ? 'The program you had open is open again.' : `The ${n} programs you had open are open again.` }), 900); return; }
    }
    if (settings.get('restoreFolders')) openSession(readSession(storage.read('folders', null)), os);
    const load = (id) => settings.get('loadStartup') && !settings.get('startupOff').includes(id); // chosen in System Configuration Utility
    for (const id of settings.get('autoTools')) if (load(`tool:${id}`)) launch(id); // chosen in Utility Manager
    for (const n of os.vfs.children('startup').filter((x) => x.type === 'file' && load(x.id)).slice(0, 10)) os.files.open(n); // the Startup folder
    if (quiet) return;
    if (visits === 0) launch('about');
    // On a phone About Me fills the screen and says the same, so nothing covers it.
    if (visits === 0 && os.wm.compact) return;
    if (isGuest) { scope.timeout(() => os.notify({ title: 'You are using the Guest account', icon: 'users', text: 'Files and settings you change here are gone when you log off.' }), 1400); return; }
    scope.timeout(() => os.notify(visits === 0
      ? { title: 'Welcome to Windows XP', icon: 'logo', text: `Open Resume or My Projects to see ${person.name.split(' ')[0]}'s work. Click here to take a tour of Windows XP.`, action: () => launch('tour') }
      : { title: 'Welcome back', icon: 'logo', text: 'Your files, icons and settings are where you left them.' }), 1400);
  }

  async function safeStart() {
    if (mode === 'cmd') { // Command Prompt stands in for the desktop until it closes, or EXPLORER is typed
      const root = document.documentElement, back = () => { root.classList.remove('shell-ended'); off(); }, w = launch('cmd'), off = os.wm.on('change', () => { if (w.closed || os.wm.windows.some((x) => x.appId === 'explorer')) back(); });
      root.classList.add('shell-ended'); return;
    }
    const stay = await os.dialogs.confirm({ title: 'Desktop', icon: 'info', text: 'Windows is running in safe mode.\n\nThis special diagnostic mode of Windows lets you fix a problem which may be caused by your settings. Sound, themes and the programs that open by themselves are off.\n\nTo work in safe mode, click Yes. To put your computer back to an earlier time with System Restore, click No.' });
    if (stay === false && state === 'desktop') launch('restore');
  }

  /** Close everything, giving apps a chance to save. Resolves false if someone cancels. */
  async function closeAll(except) {
    for (const w of [...os.wm.topLevel()].reverse()) {
      if (w.closed || w === except) continue;
      if (w.unsaved()) w.focus();
      if (!(await w.close())) return false;
    }
    return true;
  }
  function clean() { closeMenus({ refocus: false }); os.startMenu.close(false); os.taskbar.closePopup(); os.balloons.clear(); os.saver.stop(); }

  async function leave(message, sound, ms, sleep = false) {
    clean();
    const noted = noteSession(os.wm, sleep ? undefined : (w) => w.appId === 'explorer');
    if (!(await closeAll())) return false;
    if (sleep) storage.write('hibernated', noted()); else if (settings.get('restoreFolders')) storage.write('folders', noted());
    clean();
    enter('saving', brand(72), h('p', { class: 'saving-text', role: 'status' }, message));
    play(sound);
    await wait(ms);
    return state === 'saving';
  }
  let last = null;
  function switchUser() { if (state !== 'desktop') return; clean(); last = os.wm.active; dispatchEvent(new Event('blur')); play('logoff'); welcome(); }
  function standBy() {
    if (state !== 'desktop') return;
    clean(); last = os.wm.active; dispatchEvent(new Event('blur')); // games pause, as they do when the browser is left
    enter('standby', h('p', { class: 'visually-hidden', role: 'status' }, 'Windows is standing by. Press any key to wake it.'));
    const wake = (e) => { e.preventDefault(); if (settings.get('standbyWelcome')) { welcome(); return; } enter('desktop'); os.desktop.layout(); os.taskbar.render(); refocus(); os.saver.poke(); };
    scope.timeout(() => { scope.on(window, 'keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) wake(e); }); scope.on(screen, 'pointerdown', wake); }, 300);
  }
  async function logOff() { if (state === 'desktop' && (await leave('Saving your settings...', 'logoff', 900)) && !(isGuest && become(false, 'welcome'))) welcome(); }
  async function hibernate() { if (state === 'desktop' && (await leave('Windows is hibernating...', 'shutdown', 1200, true))) halted(); }
  function halted() {
    const on = h('button', { type: 'button', class: 'power-on', onclick: () => boot() }, icon('shutdown', 48), h('span', null, 'Turn on'));
    enter('halted', h('p', null, 'It is now safe to close this tab.'), on);
    on.focus();
  }
  async function shutDown() {
    if (state === 'desktop') { if (!(await leave('Windows is shutting down...', 'shutdown', 1700))) return; }
    else if (state === 'welcome') { enter('saving', brand(72), h('p', { class: 'saving-text', role: 'status' }, 'Windows is shutting down...')); play('shutdown'); await wait(1500); if (state !== 'saving') return; } else return;
    halted();
  }
  async function restart() { if (state === 'desktop' && (await leave('Windows is restarting...', 'shutdown', 1500))) boot(); }

  /** Holding Shift turns a button into another one, as Stand By does with Hibernate. */
  function whileShift(win, b, was, held, pick) {
    const turn = (on) => { const [label, value] = on ? held : was; b.lastChild.textContent = label; pick(value); };
    for (const t of ['keydown', 'keyup', 'pointermove', 'pointerdown']) win.scope.on(window, t, (e) => turn(e.key === 'Shift' ? t === 'keydown' : e.shiftKey), true);
    win.scope.on(window, 'blur', () => turn(false));
  }
  function choice(title, options) {
    clean();
    return os.dialogs.modal({
      title, owner: null, width: 340, className: 'power-dialog',
      build(win, done) {
        win.toolWindow = true; os.wm.emit('change'); // no taskbar button
        win.body.append(h('div', { class: 'power-head' }, h('span', null, title), icon('logo', 32)),
          h('div', { class: 'power-options' }, options.map(([label, ic, value, held], i) => { const b = h('button', { type: 'button', class: 'power-option', 'data-autofocus': label === title.replace(/ computer| Windows/, '').replace('Turn off', 'Turn Off') ? '' : null, onclick: () => done(value) }, icon(ic, 48), h('span', null, label)); if (held) whileShift(win, b, [label, value], held, (v) => { value = v; }); return b; })),
          h('div', { class: 'power-foot' }, h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')));
      },
    });
  }
  let asking = false;
  const once = (fn) => async () => { if (asking || state !== 'desktop') return; asking = true; desk.classList.add('dimmed'); try { await fn(); } finally { asking = false; desk.classList.remove('dimmed'); } };
  const powerDialog = once(async () => { if (barred('noClose')) { desk.classList.remove('dimmed'); os.dialogs.error(REFUSED, 'Restrictions'); return; } const v = await choice('Turn off computer', [['Stand By', 'standby', 'standby', settings.get('hibernation') ? ['Hibernate', 'hibernate'] : null], ['Turn Off', 'shutdown', 'off'], ['Restart', 'restart', 'restart']]); desk.classList.remove('dimmed'); if (v === 'standby') standBy(); else if (v === 'hibernate') await hibernate(); else if (v === 'off') await shutDown(); else if (v === 'restart') await restart(); });
  const logOffDialog = once(async () => { const v = await choice('Log Off Windows', [['Switch User', 'users', 'switch'], ['Log Off', 'logoff', 'go']]); desk.classList.remove('dimmed'); if (v === 'go') await logOff(); else if (v === 'switch') switchUser(); });

  /** Easter egg. Always recovers: by key, by tap, or on its own after a few seconds. */
  function crash() {
    if (crashed || state !== 'desktop') return;
    crashed = true;
    clean();
    const back = document.activeElement;
    const s = new Scope('crash');
    const count = h('span', null, '12');
    const el = h('div', { id: 'crash', role: 'alertdialog', 'aria-label': 'Windows has stopped. Press any key to recover.', tabIndex: -1 },
      h('div', { class: 'crash-body' }, h('p', null, 'A problem has been detected and Windows has been shut down to protect the undeveloped film.'), h('h1', null, 'Someone opened the darkroom door.'),
        h('p', null, 'Your windows and files are safe.'),
        h('pre', null, '*** STOP: 0x00000F64 (LIGHT_LEAK_IN_CORE_SYS)\n\n  *** core.sys    exposed at ISO 400\n  *** developer   still warm\n  *** fixer       holding\n  *** your work   saved'),
        h('p', null, 'Do not open core.sys. It said so on the label.'),
        h('p', { class: 'crash-hint' }, 'Press any key or tap to recover. Recovering by itself in ', count, ' seconds.')));
    document.body.append(el);
    desk.inert = true;
    el.focus();
    play('crash');
    const recover = () => {
      s.dispose();
      el.remove();
      crashed = false;
      desk.inert = false;
      if (back?.isConnected) back.focus?.({ preventScroll: true });
      os.notify({ title: 'Windows has recovered', icon: 'success', text: 'The system recovered from a serious light leak. Nothing was lost.' });
    };
    let n = 12;
    s.interval(() => { count.textContent = --n; if (n <= 0) recover(); }, 1000);
    s.timeout(() => { s.on(window, 'keydown', (e) => { if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); recover(); }, true); s.on(el, 'pointerdown', (e) => { e.preventDefault(); recover(); }); }, 350);
  }

  // The crash keys: hold the right Ctrl key and press Scroll Lock twice. Off until crashKeys is 1 in the registry, as in XP.
  let presses = 0, held = false;
  addEventListener('keydown', (e) => { if (e.code === 'ControlRight') { held = true; if (!e.repeat) presses = 0; } else if (e.code === 'ScrollLock' && held && !e.repeat && settings.get('crashKeys')) { e.preventDefault(); if (++presses === 2) { presses = 0; crash(); } } }, true);
  addEventListener('keyup', (e) => { if (e.code === 'ControlRight') held = false; }, true); addEventListener('blur', () => { held = false; });

  /** ?open=resume jumps straight to an app, so a link can point at one thing. */
  async function begin() {
    const how = howToStart(); if (how) { await os.ready; setMode('normal'); welcome(); if (how === 'in') login(); return; }
    const q = new URLSearchParams(location.search);
    const id = q.get('open');
    if (id || q.get('boot') === 'skip') {
      await os.ready;
      if (id && getApp(id)) { login({ quiet: true }); launch(id); return; }
      if (!id) { login({ quiet: true }); return; }
    }
    boot();
  }
  return { attention, closeAll, begin, boot, welcome, login, logOff, shutDown, restart, standBy, hibernate, switchUser, powerDialog, logOffDialog, crash, get mode() { return mode; }, get state() { return state; } };
}
