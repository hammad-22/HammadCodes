// Help and Support Center: topics, tasks and search.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { SHORTCUTS } from '../shell/shortcuts.js';

// A paragraph is text, ['list', ...items] or ['do', label, app, args].
const TOPICS = [
  { group: 'What this is', items: [
    { id: 'welcome', title: 'Welcome to Windows XP', words: 'portfolio hammad resume projects contact', body: ["This is Hammad Shahid's portfolio, built as a working desktop.", ['list', 'Resume has work experience, skills and education, and prints cleanly.', 'My Projects covers Emulsion, RentBack and Foreman.', 'Contact Me has LinkedIn, GitHub, X and email.'], ['do', 'Open the resume', 'resume'], ['do', 'Open My Projects', 'projects'], ['do', 'Contact Hammad', 'contact'], ['do', 'Take a tour of Windows XP', 'tour']] },
    { id: 'credits', title: 'About this Windows', words: 'credits microsoft trademark original license', body: ['Written in plain HTML, CSS and JavaScript. The icons, landscapes, sounds, music and games are original to this site.', 'This is a fan tribute to Windows XP. It is not made by, endorsed by or connected to Microsoft. Windows and the Windows logo are trademarks of Microsoft.'] },
  ] },
  { group: 'Windows basics', items: [
    { id: 'desktop', title: 'Using the desktop', words: 'mouse touch phone double click right menu link open', body: [['list', 'With a mouse, double-click an icon to open it. Right-click almost anything for more.', 'On a phone or tablet, tap to open, and press and hold for the shortcut menu.', 'Drag across the desktop to select several icons at once.', 'You can link straight to a program by adding ?open=resume to the address.'], 'If you would rather open things with one click, change it in Folder Options.', ['do', 'Open Folder Options', 'folderopts']] },
    { id: 'start', title: 'The Start menu and taskbar', words: 'classic recent documents pin quick launch lock height group clock unlock', body: [['list', 'Right-click a program in the Start menu to pin it there, or to add it to Quick Launch.', 'Right-click an empty part of the taskbar to arrange windows, open Task Manager or unlock the taskbar.', 'An unlocked taskbar can be dragged up to three rows tall.', 'My Recent Documents lists the last files you opened.', 'Prefer one column? Choose Classic Start menu in Taskbar and Start Menu Properties.'], ['do', 'Open Taskbar and Start Menu Properties', 'taskbar']] },
    { id: 'keys', title: 'Keyboard shortcuts', words: 'keys keyboard ctrl alt windows shortcut', body: ['Browsers and operating systems keep some classic shortcuts for themselves. Those have a second shortcut that always works. The classic key also works wherever your browser allows it.', ['keys']] },
  ] },
  { group: 'Files and folders', items: [
    { id: 'files', title: 'Working with files', words: 'save storage browser documents delete recycle bin private', body: ['Files you create stay in this browser on this device. Nobody else can see them, and they are not sent anywhere.', ['list', 'Deleted items wait in the Recycle Bin until you empty it.', 'To rename an item, select it and press F2.', 'To bring in files of your own, drag them from your computer onto the desktop or into an open folder.', 'Ctrl+Z takes back the last delete, move, copy or rename.', 'To pack files into a .zip, right-click them and choose Send To. Open the .zip to look inside, or choose Extract All.', 'To hide an item, or give a folder its own icon, open its Properties.'], ['do', 'Open My Documents', 'explorer', { folder: 'documents' }], ['do', 'Search for a file', 'search']] },
    { id: 'pictures', title: 'Pictures and Paint', words: 'photo image slide show wallpaper background draw', body: [['list', 'Picture folders open as a filmstrip and can play as a slide show.', 'Paint opens pictures from this desktop or from your own computer.', 'In Paint, use Select to move, copy, flip or crop part of a picture.'], ['do', 'Make a movie from your pictures', 'moviemaker'], ['do', 'Open My Pictures', 'explorer', { folder: 'pictures' }], ['do', 'Open Paint', 'paint']] },
  ] },
  { group: 'Mail, printing and the network', items: [
    { id: 'mail', title: 'Write to Hammad', words: 'email outlook express address book contact send draft vcard', body: ['Outlook Express writes a message and hands it to your own email app as a draft. You send it from there. Nothing is sent from this page.', ['list', 'Save keeps a message in Drafts, in this browser.', 'Address Book has every public link, and can save a contact card.'], ['do', 'Open Outlook Express', 'mail'], ['do', 'Open Address Book', 'addresses']] },
    { id: 'batch', title: 'Batch files and the Command Prompt', words: 'bat cmd script dos echo goto loop set variable pipe', body: ['A batch file is a text file with a command on each line. Write one in Notepad, save it with a name that ends in .bat, and double-click it to run it.', ['list', 'SET /P NAME=Who are you? asks a question.', 'ECHO Hello, %NAME%! shows the answer.', 'IF, FOR, GOTO and CALL decide what runs next.', 'DIR /B | SORT > list.txt sends the names of your files, in order, to a new file.'], 'Type HELP to see every command, and press Ctrl+C to stop one that does not end.', ['do', 'Open the Command Prompt', 'cmd']] },
    { id: 'print', title: 'Printing', words: 'printer paper pdf text file fax', body: ['Programs print through the print window of your browser, which can also make a PDF. You can add a second printer that saves plain text in My Documents instead.', ['do', 'Open Printers and Faxes', 'printers']] },
    { id: 'network', title: 'Network places and your connection', words: 'internet web shortcut offline status', body: ['My Network Places holds web shortcuts. The connection icon beside the clock shows how long you have been connected.', ['do', 'Open My Network Places', 'explorer', { folder: 'network' }], ['do', 'Look at your connection', 'netstatus']] },
    { id: 'startup', title: 'Open programs when you log on', words: 'startup folder start automatically login', body: ['Whatever is in the Startup folder opens each time you log on. Put shortcuts to programs or documents there, and delete them to stop it.', ['do', 'Open the Startup folder', 'explorer', { folder: 'startup' }]] },
    { id: 'calculator', title: 'Calculator', words: 'math scientific hex binary octal sine statistics average', body: [['list', 'Standard view works like a pocket calculator, one step after another.', 'Scientific view follows the order of operations, so 2 + 3 * 4 is 14. Use parentheses to change the order.', 'Inv turns the next function around: Inv and sin gives the angle for a sine.', 'Hex, Dec, Oct and Bin show the same number in another number system.', 'Sta opens a box for a list of numbers. Dat adds the number on the display, and Ave, Sum and s work on the list.'], ['do', 'Open Calculator', 'calculator']] },
    { id: 'tasks', title: 'Open a program at a set time', words: 'schedule scheduled tasks daily weekly log on', body: ['Scheduled Tasks opens a program every day, every week or when you log on. Tasks run while this page is open.', ['do', 'Open Scheduled Tasks', 'tasks']] },
  ] },
  { group: 'Make it yours', items: [
    { id: 'look', title: 'Change how Windows looks', words: 'theme color wallpaper background screen saver classic pointer cursor', body: ['A theme changes the background, colors, screen saver and pointers together. You can save your own.', 'Pick a background, a color scheme or the Windows Classic style in Display Properties. Pointers are in Mouse Properties.', ['do', 'Change the background', 'display', { tab: 'desktop' }], ['do', 'Choose a screen saver', 'display', { tab: 'saver' }], ['do', 'Change the color scheme', 'display', { tab: 'look' }], ['do', 'Change the pointer', 'mouse']] },
    { id: 'sound', title: 'Sound and music', words: 'volume mute audio own files mp3 equalizer', body: ['Windows sounds can be turned off or replaced with files of your own. Media Player plays its own music and yours.', ['do', 'Open Sounds', 'sounds', { tab: 'sounds' }], ['do', 'Open Volume Control', 'volume'], ['do', 'Open Media Player', 'media']] },
  ] },
  { group: 'Accessibility', items: [
    { id: 'access', title: 'Make Windows easier to use', words: 'accessibility larger text font size motion animations flash caps lock pointer on-screen keyboard magnifier zoom narrator read aloud voice speech', body: [['list', 'Make the text larger, or turn off animations.', 'See a flash when Windows plays a sound.', 'Hear a tone when you press Caps Lock.', 'Use a larger pointer, or type with the On-Screen Keyboard.', 'Magnifier shows the part of the screen you are using, enlarged, in a strip along the top.', 'Narrator reads what you are using aloud, with a voice on your own computer.', 'Utility Manager can start any of these when a visit begins.'], ['do', 'Open Accessibility Options', 'access'], ['do', 'Open the On-Screen Keyboard', 'osk'], ['do', 'Open Magnifier', 'magnifier'], ['do', 'Open Utility Manager', 'utilman']] },
  ] },
  { group: 'Fixing a problem', items: [
    { id: 'move', title: 'Move your files and settings', words: 'transfer wizard backup export import another computer browser', body: ['This Windows lives in one browser. To take your documents, pictures and settings to another one, open the Files and Settings Transfer Wizard from All Programs, Accessories, System Tools.', 'On the old computer the wizard saves one file. On the new computer, open the wizard again and choose that file. Windows makes a restore point before it replaces anything.'] },
    { id: 'undo', title: 'Undo changes with System Restore', words: 'restore point backup earlier checkpoint', body: ['Windows makes a restore point the first time you sign in each day. Going back to one puts your files, icons and settings back as they were.', ['do', 'Open System Restore', 'restore']] },
    { id: 'reset', title: 'Start over', words: 'reset erase default clear', body: ['Reset Windows puts back the original files, icons and settings. Files you made are lost.', ['do', 'Go to Reset Windows', 'display', { tab: 'settings' }]] },
    { id: 'stuck', title: 'A program will not close', words: 'frozen task manager end process stuck', body: ['Open Task Manager, select the program and choose End Task.', ['do', 'Open Task Manager', 'taskmgr']] },
    { id: 'sites', title: 'A web page will not open here', words: 'browser internet site blocked tab', body: ['Many sites tell browsers not to show them inside another page, as a safety measure. Internet Explorer respects that and gives you a link that opens them in a real tab instead.', ['do', 'Open the Internet Explorer', 'browser']] },
  ] },
];
const ALL = TOPICS.flatMap((g) => g.items);
const TIPS = ['Double-click the title bar to make a window fill the screen.', 'Drag a file onto the Recycle Bin to delete it.', 'The Command Prompt knows more than twenty commands. Type HELP to see them.', 'Hold Shift in Paint to draw perfect squares and circles.', 'The calendar opens when you click the clock.', 'Sound Recorder can play your recording backwards.'];
const plain = (t) => `${t.title} ${t.words} ${t.body.flat().filter((x) => typeof x === 'string').join(' ')}`.toLowerCase();

register({
  id: 'help', name: 'Help and Support', icon: 'help', category: 'System', width: 700, height: 500, minWidth: 300, minHeight: 260, single: true, keywords: 'keyboard shortcuts tips assistance questions',
  open(win, args) {
    win.setTitle('Help and Support Center'); const back = [], ahead = []; let at = 'home'; const tip = TIPS[new Date().getDate() % TIPS.length];
    const page = h('div', { class: 'help-page scroll', tabIndex: -1 }), find = h('input', { type: 'search', class: 'field', id: `hs-${win.id}`, autocomplete: 'off' });
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), h('span', null, label));
    const bBack = tool('Back', 'back', () => step(back, ahead)), bNext = tool('Forward', 'forward', () => step(ahead, back)); bNext.lastChild.remove();
    const link = (t) => h('button', { type: 'button', class: 'help-link', onclick: () => go(t.id) }, t.title);
    const task = (label, ic, fn) => h('button', { type: 'button', class: 'help-task', onclick: fn }, icon(ic, 24), h('span', null, label));
    const part = (p) => (typeof p === 'string' ? h('p', null, p) : p[0] === 'list' ? h('ul', null, p.slice(1).map((x) => h('li', null, x))) : p[0] === 'keys' ? SHORTCUTS.map(([title, rows]) => [h('h3', null, title), h('table', { class: 'keys' }, h('thead', null, h('tr', null, ['Action', 'Shortcut here', 'Classic'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, rows.map(([a, b, c]) => h('tr', null, h('td', null, a), h('td', null, h('kbd', null, b)), h('td', null, c ? h('kbd', null, c) : '')))))])
      : h('p', { class: 'help-do' }, h('button', { type: 'button', class: 'help-link', onclick: () => launch(p[2], p[3]) }, p[1])));
    function home() {
      return h('div', { class: 'help-home' }, h('section', null, h('h2', null, 'Pick a Help topic'), TOPICS.map((g) => h('div', { class: 'help-group' }, h('h3', null, g.group), g.items.map(link)))),
        h('section', null, h('h2', null, 'Pick a task'), task('Get in touch with Hammad', 'mail', () => launch('contact')), task('Take a tour of Windows XP', 'logo', () => launch('tour')), task('Undo changes with System Restore', 'restore', () => launch('restore')), task('Look at your computer information', 'info', () => launch('msinfo')), h('div', { class: 'help-tip' }, h('strong', null, 'Did you know?'), h('p', null, tip))));
    }
    function results(q) {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean), hits = ALL.map((t) => [t, words.filter((w) => plain(t).includes(w)).length + (words.some((w) => t.title.toLowerCase().includes(w)) ? 0.5 : 0)]).filter(([, n]) => n >= words.length).sort((a, b) => b[1] - a[1]);
      return h('div', { class: 'help-text' }, h('h2', null, 'Search results'), h('p', { role: 'status' }, hits.length ? `${hits.length} topic${hits.length === 1 ? '' : 's'} for "${q}"` : `Nothing in Help matches "${q}". Try another word.`), hits.map(([t]) => h('p', { class: 'help-do' }, link(t))));
    }
    function draw(focus) {
      const t = ALL.find((x) => x.id === at); page.replaceChildren(at === 'home' ? home() : at.startsWith('?') ? results(at.slice(1)) : h('article', { class: 'help-text' }, h('h2', null, t.title), t.body.map(part))); page.scrollTop = 0; bBack.disabled = !back.length; bNext.disabled = !ahead.length; if (focus) page.focus({ preventScroll: true });
    }
    function go(id) { if (id !== 'home' && !id.startsWith('?') && !ALL.some((t) => t.id === id)) return; if (id === at) return; back.push(at); ahead.length = 0; at = id; draw(true); }
    function step(from, to) { if (!from.length) return; to.push(at); at = from.pop(); draw(true); }
    const search = (e) => { e.preventDefault(); const q = find.value.trim(); if (q) go(`?${q.slice(0, 80)}`); };
    win.keys({ 'Alt+ArrowLeft': () => step(back, ahead), 'Alt+ArrowRight': () => step(ahead, back) }); win.on('args', (a) => a.topic && go(a.topic));
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Help' }, bBack, bNext, tool('Home', 'home', () => go('home')), h('span', { class: 'tool-sep' }), tool('Shortcuts', 'osk', () => go('keys'))),
      h('header', { class: 'help-head' }, h('form', { role: 'search', onsubmit: search }, h('label', { for: find.id }, 'Search'), find, h('button', { type: 'submit', class: 'btn', 'aria-label': 'Search Help' }, 'Go')), h('div', { class: 'help-brand' }, icon('help', 32), h('strong', null, 'Help and Support Center'))), page);
    if (args.topic) at = ALL.some((t) => t.id === args.topic) ? args.topic : 'home'; draw();
  },
});
