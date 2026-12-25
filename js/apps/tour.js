// Take a tour of Windows XP: five short pages, each with things to try.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { person } from '../content.js';

const PAGES = [
  { id: 'welcome', name: 'Welcome', icon: 'logo', wall: 'meadow', title: 'Take a tour of Windows XP', text: [`This desktop is ${person.name}'s portfolio. Everything on it works: open windows, move them, save files and play games.`, 'The tour takes about a minute. You can leave at any time.'], tries: [] },
  { id: 'work', name: 'The work', icon: 'projects', wall: 'golden', title: 'See the work', text: ['The resume lists experience, skills and education, and it prints on paper.', 'My Projects shows Emulsion, RentBack and Foreman.'], tries: [['Open the resume', 'resume'], ['Open My Projects', 'projects'], ['Get in touch', 'contact']] },
  { id: 'desktop', name: 'Get around', icon: 'desktop', wall: 'meadow', title: 'Find your way around', text: ['The Start menu opens every program. Right-click a program there to pin it or put it on Quick Launch.', 'Right-click the desktop, a file or a window title to see what else you can do.'], tries: [['Open the Start menu', '#start'], ['Look in My Computer', 'explorer', { folder: 'computer' }], ['Search for something', 'search']] },
  { id: 'play', name: 'Play', icon: 'orbit', wall: 'night', title: 'Take a break', text: ['There are two pinball tables, Minesweeper and four card games. Media Player has music that plays right here.', 'High scores stay in this browser.'], tries: [['Play Deep Orbit Pinball', 'orbit'], ['Play Spider Solitaire', 'spider'], ['Listen to music', 'media']] },
  { id: 'yours', name: 'Make it yours', icon: 'display', wall: 'golden', title: 'Make it yours', text: ['Pick a background, a color scheme or the Windows Classic style. Try the 3D Pipes screen saver.', 'Your choices are saved in this browser only. You can put everything back in Display Properties.'], tries: [['Change the background', 'display', { tab: 'desktop' }], ['Choose a screen saver', 'display', { tab: 'saver' }], ['Open Control Panel', 'control']] },
];

register({
  id: 'tour', name: 'Windows XP Tour', icon: 'logo', category: 'Accessories', width: 640, height: 430, minWidth: 300, minHeight: 340, single: true, keywords: 'welcome guide introduction learn',
  open(win, args, os) {
    let at = 0; const page = h('div', { class: 'tour-page scroll', role: 'tabpanel', 'aria-live': 'polite' });
    const nav = h('div', { class: 'tour-nav', role: 'tablist', 'aria-label': 'Tour', 'aria-orientation': 'vertical' }, PAGES.map((p, i) => h('button', { type: 'button', role: 'tab', onclick: () => show(i) }, icon(p.icon, 24), h('span', null, p.name))));
    win.scope.on(nav, 'keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); show((at + d + PAGES.length) % PAGES.length); nav.children[at].focus(); });
    const back = h('button', { type: 'button', class: 'btn', onclick: () => step(-1) }, 'Back'), next = h('button', { type: 'button', class: 'btn default', 'data-autofocus': '', onclick: () => step(1) });
    const step = (d) => { if (at + d >= PAGES.length) win.close(); else show(at + d); };
    const run = ([, id, a]) => (id === '#start' ? os.startMenu.open() : launch(id, a));
    function show(i) {
      at = i; const p = PAGES[i];
      [...nav.children].forEach((b, n) => { b.setAttribute('aria-selected', String(n === i)); b.tabIndex = n === i ? 0 : -1; });
      page.replaceChildren(h('div', { class: 'tour-pic', 'aria-hidden': 'true', style: { backgroundImage: os.wallpaper.source(p.wall)?.thumb || 'none' } }, icon(p.icon, 96)), h('h2', null, p.title), ...p.text.map((t) => h('p', null, t)), p.tries.length ? h('div', { class: 'tour-try' }, p.tries.map((t) => h('button', { type: 'button', class: 'btn', onclick: () => run(t) }, t[0]))) : ''); page.scrollTop = 0;
      back.disabled = i === 0; next.textContent = i === PAGES.length - 1 ? 'Finish' : i ? 'Next' : 'Start the tour';
    }
    win.body.append(h('div', { class: 'tour' }, nav, page), h('div', { class: 'button-row' }, back, next)); show(0);
  },
});
