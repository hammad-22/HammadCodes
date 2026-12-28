// Windows Messenger: a contact list, and a conversation with Resume Helper,
// which answers from the site's own facts. Nothing typed here leaves the browser.
import { launch, getApp, kindOf } from '../core/registry.js';
import { h, svg, reducedMotion, formatBytes, loadImage } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { play } from '../core/sound.js';
import { timeText, dateText } from '../core/region.js';
import { avatar } from '../core/avatars.js';
import { answer, HELLO, SUGGESTIONS } from '../core/assistant.js';
import { isText, pictureSrc } from '../core/pictures.js';
import { chatGame } from './chat-game.js';

const BOT = 'Resume Helper', MAX = 200;
const STATUS = { online: 'Online', busy: 'Busy', away: 'Away', offline: 'Appear Offline' };
const isLog = (l) => Array.isArray(l) && l.length <= MAX && l.every((m) => m && typeof m.text === 'string' && m.text.length <= 4000 && ['me', 'bot', 'note'].includes(m.who) && Number.isFinite(m.at) && (m.more === undefined || (Array.isArray(m.more) && m.more.every((x) => x && typeof x.label === 'string' && (typeof x.app === 'string' || /^(https|mailto):/.test(x.url))))));

// ---- Emoticons: original small faces, typed with the usual signs ----
const face = (inner, fill = '#ffd93a') => `<circle cx="10" cy="10" r="8.500" fill="${fill}" stroke="#a86c00"/>${inner}`, eyes = '<circle cx="7" cy="8" r="1.200"/><circle cx="13" cy="8" r="1.200"/>', line = (d) => `<path d="${d}" fill="none" stroke="#3a2600" stroke-width="1.400" stroke-linecap="round"/>`;
export const EMOTICONS = [
  [':)', 'Smile', face(eyes + line('M6 12c2 3 6 3 8 0'))], [':D', 'Big smile', face(`${eyes}<path d="M5.500 11.500h9c-.5 5-8.500 5-9 0z" fill="#fff" stroke="#3a2600"/>`)], [';)', 'Wink', face(`<circle cx="7" cy="8" r="1.200"/>${line('M11.500 8.300h3')}${line('M6 12c2 3 6 3 8 0')}`)], [':(', 'Sad', face(eyes + line('M6 14c2-3 6-3 8 0'))],
  [':P', 'Tongue out', face(`${eyes}${line('M6 12h8')}<path d="M9 12v2.500a1.800 1.800 0 0 0 3.600 0V12z" fill="#e8607a" stroke="#8a2038"/>`)], [':O', 'Surprised', face(`${eyes}<ellipse cx="10" cy="13.200" rx="2" ry="2.600"/>`)], ['8)', 'Sunglasses', face(`<path d="M4 7h12l-1 3.500h-3.500L10 8l-1.500 2.500H5z"/>${line('M7 13.500c2 1.500 4 1.500 6 0')}`)],
  ['(y)', 'Thumbs up', '<path d="M2.500 9h4v8.500h-4z" fill="#3b82e6" stroke="#143a7a"/><path d="M6.500 10l3.500-7.500c2.500 0 2 3 1.500 5h5c1.500 0 2 1.500 1.200 2.500 1 1 .6 2.300-.4 2.700.6 1.200 0 2.200-.9 2.500.3 1.300-.6 2.300-1.900 2.300h-8z" fill="#ffd93a" stroke="#a86c00"/>'], ['<3', 'Heart', '<path d="M10 17.500C3 12.500 1.500 9 2.500 6 4 2.500 8.500 2.500 10 6c1.500-3.500 6-3.500 7.500 0 1 3-.5 6.500-7.500 11.500z" fill="#e8302a" stroke="#8a140a"/>'],
];
const EMO = new RegExp(`(${EMOTICONS.map(([k]) => k.replace(/[()|<]/g, '\\$&')).join('|')})`, 'gi');
const drawn = (k) => { const e = EMOTICONS.find(([x]) => x.toLowerCase() === k.toLowerCase()); return e && svg(`<svg class="emo" viewBox="0 0 20 20" width="19" height="19" role="img" aria-label="${e[1]}">${e[2]}</svg>`); };
/** A message with its signs turned into faces. A sign inside a word or address stays text. */
const rich = (text) => text.split(EMO).map((part, i, all) => (i % 2 && (/^$|\s$/.test(all[i - 1]) || i === 1 && !all[0]) && /^$|^[\s.,!?]/.test(all[i + 1]) ? drawn(part) : part));

const dot = (s) => h('i', { class: `msn-dot ${s}`, 'aria-hidden': 'true' });
const name = () => settings.get('msgName') || 'You';
const mail = () => launch('contact');

export const app = {
  open(win, args, os) {
    const head = h('div', { class: 'msn-head' }), list = h('div', { class: 'msn-list' });
    const setStatus = (s) => { settings.set('msgStatus', s); }, chat = () => launch('chat'), game = () => launch('chat', { game: true }), sendFile = () => launch('chat', { send: true });
    const rename = async () => { const v = await os.dialogs.prompt({ title: 'Options', owner: win, text: 'Type your name as you want other users to see it:', value: settings.get('msgName') }); if (v !== null && v !== undefined) settings.set('msgName', v.trim().slice(0, 40)); };
    const statuses = () => Object.entries(STATUS).map(([v, label]) => ({ label, radio: v === settings.get('msgStatus'), action: () => setStatus(v) }));
    function draw() {
      const s = settings.get('msgStatus'), had = document.activeElement?.dataset?.k, b = h('button', { type: 'button', class: 'msn-me', dataset: { k: 'me' }, 'aria-haspopup': 'menu', onclick: () => { const r = b.getBoundingClientRect(); os.menu(statuses(), { x: r.left, y: r.bottom }, { label: 'My status' }); } }, h('strong', null, name()), h('span', null, `(${STATUS[s]})`));
      head.replaceChildren(avatar(48), b);
      const person = h('button', { type: 'button', class: 'pane-link msn-person', dataset: { k: 'bot' }, 'data-autofocus': '', onclick: chat }, dot('online'), h('span', null, BOT, h('small', null, 'Automatic replies from the resume')));
      const task = (k, label, ic, fn) => h('button', { type: 'button', class: 'pane-link', dataset: { k }, onclick: fn }, icon(ic, 16), h('span', null, label));
      list.replaceChildren(h('h2', null, 'Online (1)'), person, h('div', { class: 'msn-tasks' }, h('h2', null, 'I want to...'), task('im', 'Send an Instant Message', 'messenger', chat), task('file', 'Send a File or Photo', 'image', sendFile), task('mail', 'Send an email to Hammad', 'mail', mail), task('game', 'Start Tic Tac Toe', 'reversi', game), task('name', 'Change my display name', 'users', rename)));
      if (had) win.el.querySelector(`[data-k="${had}"]`)?.focus();
    }
    win.setMenu(() => [
      { label: '&File', items: [{ label: 'My &Status', items: statuses }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Actions', items: [{ label: 'Send an &Instant Message...', bold: true, action: chat }, { label: 'Send a &File or Photo...', action: sendFile }, { label: 'Send &E-mail...', action: mail }, { sep: true }, { label: 'Start &Tic Tac Toe...', action: game }, { label: 'Start &Whiteboard...', action: () => launch('whiteboard') }] },
      { label: '&Tools', items: [{ label: 'Change &Display Picture...', action: () => launch('users', { page: 'picture' }) }, { label: 'Change Display &Name...', action: rename }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'messenger' }) }] },
    ]);
    for (const k of ['msgName', 'msgStatus', 'userPicture']) win.scope.on(settings, k, draw);
    win.body.classList.add('msn'); win.body.append(head, list); draw();
  },
};

export const chat = {
  open(win, args, os) {
    let log = storage.read('chat', [], isLog), typing = null;
    const out = h('div', { class: 'chat-log selectable scroll', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation', tabIndex: 0 }), status = h('div', { class: 'statusbar', role: 'status' }, h('span')), quick = h('div', { class: 'chat-quick', role: 'group', 'aria-label': 'Questions to ask' });
    const main = h('div', { class: 'chat-main' }, out);
    const input = h('textarea', { class: 'field', rows: 2, maxLength: 500, 'aria-label': 'Type your message', 'data-autofocus': '' }), send = h('button', { type: 'button', class: 'btn', onclick: () => say() }, 'Send');
    win.setTitle(`${BOT} - Conversation`);
    const line = (m) => (m.who === 'note' ? h('p', { class: 'chat-note' }, m.text) : h('div', { class: `chat-msg ${m.who}` }, h('div', { class: 'chat-who' }, m.who === 'bot' ? `${BOT} says:` : settings.get('msgName') ? `${name()} says:` : 'You say:'), h('div', { class: 'chat-text' }, m.text.split('\n').map((t) => h('p', null, rich(t)))), m.more?.length ? h('div', { class: 'chat-more' }, m.more.filter((x) => x.url || getApp(x.app)).map((x) => (x.url ? h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.label) : h('button', { type: 'button', class: 'inline-link', onclick: () => launch(x.app, x.args || {}) }, x.label)))) : null));
    const last = () => { const m = log.filter((x) => x.who === 'bot').at(-1); status.firstChild.textContent = typing ? `${BOT} is typing a message.` : m ? `Last message received on ${dateText(m.at)} at ${timeText(m.at)}.` : ''; };
    const down = () => { out.scrollTop = out.scrollHeight; };
    function add(who, text, more) { const m = { who, text, at: Date.now(), ...(more?.length ? { more } : {}) }; log = [...log, m].slice(-MAX); storage.write('chat', log); out.append(line(m)); while (out.childElementCount > MAX) out.firstChild.remove(); down(); }
    /** The helper answers after a moment, sooner for short answers. */
    function reply(a) {
      typing?.(); last();
      typing = win.scope.timeout(() => {
        typing = null; add('bot', a.text, a.more); last(); const away = os.wm.active !== win || win.minimized;
        if (settings.get('msgStatus') !== 'busy') { if (away) os.notify({ title: `${BOT} says:`, icon: 'messenger', sound: 'message', text: a.text.replace(/\s+/g, ' ').slice(0, 90), action: () => win.focus() }); else play('message'); }
      }, reducedMotion() ? 200 : 500 + Math.min(1300, a.text.length * 4)); last();
    }
    const offline = () => { if (settings.get('msgStatus') !== 'offline') return false; os.dialogs.alert({ title: 'Windows Messenger', owner: win, icon: 'info', text: 'You cannot send messages while you appear offline. Choose another status first.' }).then(() => input.focus()); return true; };
    function say(text = input.value) { const t = text.trim(); if (!t || offline()) return; if (text === input.value) input.value = ''; ready(); add('me', t); reply(answer(t)); input.focus(); }
    function shake() { if (!reducedMotion()) win.el.animate([0, -9, 8, -7, 7, -5, 4, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 4 : -3}px)` })), { duration: 520 }); play('nudge'); }
    let nudged = -1e9;
    function nudge() { if (offline()) return; const now = performance.now(); if (now - nudged < 5000) { add('note', 'You may not send a nudge that often.'); return; } nudged = now; add('note', 'You have just sent a nudge!'); shake(); reply({ text: 'I am awake! Ask me anything about the resume. :)' }); input.focus(); }
    // ---- Tic Tac Toe beside the talk ----
    let game = null;
    function stopGame(quiet) { if (!game) return; game.stop(); game.el.remove(); game = null; win.body.classList.remove('playing'); if (!quiet) { add('note', 'You have left the game of Tic Tac Toe.'); input.focus(); } }
    function startGame() {
      if (game) { game.focus(); return; } if (offline()) return;
      add('note', `You have invited ${BOT} to play Tic Tac Toe. ${BOT} has accepted.`); reply({ text: 'You are X, so you start. Good luck! :)' });
      game = chatGame(win.scope, { other: BOT, note: (t) => add('note', t), says: (t) => reply({ text: t }), close: () => stopGame() }); main.append(game.el); win.body.classList.add('playing'); down(); game.focus();
    }
    // ---- Send a file: the helper says what it is. It is read here and goes nowhere. ----
    async function facts(n) {
      const size = formatBytes(os.vfs.size(n.id)), src = pictureSrc(n.content);
      if (n.app) return { text: `"${n.name}" is a shortcut. I cannot open those.` };
      if (src) { try { const p = await loadImage(src); return { text: `Nice picture! "${n.name}" is ${p.naturalWidth} by ${p.naturalHeight} pixels, ${size}. I looked at it here and did not keep it.`, more: [{ label: 'Open the picture', app: 'viewer', args: { file: n.id } }] }; } catch { return { text: `I could not open the picture "${n.name}". It may be damaged.` }; } }
      if (isText(n.content) && /\.(txt|md|log|csv|html?|js|css|bat|cmd)$/i.test(n.name)) { const words = n.content.trim() ? n.content.trim().split(/\s+/).length : 0, lines = n.content ? n.content.replace(/\n$/, '').split('\n').length : 0; return { text: `Thanks! "${n.name}" has ${words} word${words === 1 ? '' : 's'} on ${lines} line${lines === 1 ? '' : 's'}, ${size}. I read it here and did not keep it.` }; }
      return { text: `Thanks! "${n.name}" is a ${kindOf(n)} of ${size}. I can only read text and pictures.` };
    }
    async function sendFile() {
      if (offline()) return; const r = await os.dialogs.file({ mode: 'open', title: 'Send a File to Resume Helper', folder: 'documents', owner: win }); if (!r?.node || win.closed) return;
      add('note', `You have sent "${r.node.name}" to ${BOT}.`); const a = await facts(r.node); if (!win.closed) reply(a); input.focus();
    }
    const ready = () => { send.disabled = !input.value.trim(); };
    const put = (k) => { const at = input.selectionStart, before = input.value.slice(0, at), text = `${before && !/\s$/.test(before) ? ' ' : ''}${k} `; input.setRangeText(text, at, input.selectionEnd, 'end'); ready(); input.focus(); };
    const faces = h('button', { type: 'button', class: 'tool-btn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => pick(tray.hidden) }, drawn(':)'), h('span', null, 'Emoticons'));
    const tray = h('div', { class: 'emo-tray', role: 'group', 'aria-label': 'Emoticons', hidden: true }, EMOTICONS.map(([k, label]) => h('button', { type: 'button', class: 'tool-btn', title: `${label}  ${k}`, 'aria-label': label, onclick: () => { pick(false); put(k); } }, drawn(k)))), pick = (open) => { tray.hidden = !open; faces.setAttribute('aria-expanded', String(open)); if (open) tray.querySelector('button').focus(); };
    tray.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); pick(false); faces.focus(); } });
    const text = () => log.map((m) => (m.who === 'note' ? m.text : `[${dateText(m.at)} ${timeText(m.at)}] ${m.who === 'me' ? name() : BOT}: ${m.text}`)).join('\n');
    const save = async () => { const r = await os.dialogs.file({ mode: 'save', title: 'Save As', name: 'Conversation', folder: 'documents', owner: win, filters: [{ label: 'Text Documents (*.txt)', exts: ['txt'] }], defaultExt: 'txt' }); if (r && !win.closed) { try { os.vfs.write(r.parent, r.name, `${text()}\n`); } catch (err) { os.dialogs.error(err.message, 'Windows Messenger', win); } } };
    const fresh = () => { log = []; out.replaceChildren(); add('bot', HELLO); last(); }, clear = async () => { if (await os.dialogs.confirm({ title: 'Windows Messenger', owner: win, text: 'Do you want to clear this conversation?' })) { typing?.(); typing = null; fresh(); } };
    input.addEventListener('input', ready); input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); say(); } });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Save As...', icon: 'save', action: save }, { label: '&Print...', icon: 'print', action: () => os.printText('Conversation', text()) }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy Conversation', icon: 'copy', action: () => navigator.clipboard?.writeText(text()).catch(() => os.dialogs.error('This browser did not allow copying.', 'Windows Messenger', win)) }, { sep: true }, { label: 'C&lear Conversation', action: clear }] },
      { label: '&Actions', items: [{ label: 'Send a &Nudge', action: nudge }, { label: 'Send a &File or Photo...', action: sendFile }, { label: 'Send &E-mail to Hammad...', action: mail }, { sep: true }, { label: game ? '&Quit Tic Tac Toe' : 'Start &Tic Tac Toe', action: () => (game ? stopGame() : startGame()) }, { label: 'Start &Whiteboard', action: () => { add('note', 'You have started Whiteboard. Share it there to draw with a second tab of this browser.'); launch('whiteboard'); } }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'messenger' }) }] },
    ]);
    quick.append(...SUGGESTIONS.map((q) => h('button', { type: 'button', onclick: () => say(q) }, q)));
    win.scope.on(settings, 'msgName', () => { out.replaceChildren(...log.map(line)); down(); });
    win.body.classList.add('chat'); win.body.append(h('div', { class: 'chat-to' }, dot('online'), h('span', null, 'To: ', h('strong', null, BOT), ' (automatic replies)')), main, quick, h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Message' }, faces, h('button', { type: 'button', class: 'tool-btn', onclick: nudge }, icon('nudge', 16), h('span', null, 'Nudge')), h('button', { type: 'button', class: 'tool-btn', onclick: sendFile }, icon('image', 16), h('span', null, 'Send File')), h('button', { type: 'button', class: 'tool-btn', onclick: startGame }, icon('reversi', 16), h('span', null, 'Game'))), tray, h('div', { class: 'chat-in' }, input, send), status);
    if (log.length) out.append(...log.map(line)); else fresh(); ready(); last(); win.scope.timeout(down, 0);
    const asked = (a) => { if (a.game) startGame(); else if (a.send) sendFile(); }; win.on('args', asked); win.scope.timeout(() => asked(args), 0);
  },
};
