// About Me, Resume, Projects and Contact. All facts come from content.js.
import { printPreview } from '../shell/paper.js';
import { RESUME_PAGE } from '../core/paper.js';
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { person, links, experience, education, certifications, skills, projects } from '../content.js';
import { resumeDocument } from './resume-view.js';

async function copyText(os, text, what) {
  try { await navigator.clipboard.writeText(text); os.notify({ title: 'Copied', icon: 'success', text: `${what} is on the clipboard.`, ms: 4000 }); } catch { os.dialogs.prompt({ title: `Copy ${what}`, text: 'Press Ctrl+C or Command+C to copy:', value: text }); }
}

register({
  id: 'about', name: 'About Me', icon: 'about', category: 'Portfolio', width: 560, height: 470, minWidth: 300, minHeight: 300, single: true, keywords: 'hammad bio experience education skills',
  open(win) {
    const t = tabs([
      { id: 'summary', label: 'Summary', build: () => h('div', { class: 'about-summary' },
        h('div', { class: 'about-hero' }, h('span', { class: 'avatar big' }, icon('about', 96)), h('div', null, h('h2', null, person.name), h('p', { class: 'about-role' }, `${person.title} | ${person.company}`), h('p', null, person.summary))),
        h('h3', null, 'Start here'),
        h('div', { class: 'about-links' }, [['resume', 'Read my resume'], ['projects', 'See my projects'], ['contact', 'Get in touch'], ['orbit', 'Play Deep Orbit Pinball']].map(([id, text]) => h('button', { type: 'button', class: 'big-link', onclick: () => launch(id) }, icon({ resume: 'resume', projects: 'projects', contact: 'contact', orbit: 'orbit' }[id], 32), h('span', null, text))))) },
      { id: 'experience', label: 'Experience', build: () => h('div', { class: 'selectable' }, experience.map((j) => h('section', { class: 'about-job' }, h('h3', null, j.company, h('span', null, ` ${j.role}`)), h('p', { class: 'dates' }, [j.dates, j.place].filter(Boolean).join(' | ')), j.bullets.length ? h('ul', null, j.bullets.map((b) => h('li', null, b))) : null))) },
      { id: 'education', label: 'Education', build: () => h('div', { class: 'selectable' }, education.map((e) => h('section', { class: 'about-job' }, h('h3', null, e.school), h('p', null, e.degree), h('p', { class: 'dates' }, e.dates))), h('h3', null, 'Certifications'), h('ul', null, certifications.map((c) => h('li', null, c)))) },
      { id: 'skills', label: 'Skills', build: () => h('dl', { class: 'skills selectable' }, skills.map(([k, v]) => [h('dt', null, k), h('dd', null, v.split(/, (?![^(]*\))/).map((x) => h('span', { class: 'chip' }, x)))])) },
    ], { label: 'About Hammad' });
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => launch('resume') }, 'View Resume'), h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'OK')));
    win.keys({ Escape: () => { win.close(); } });
  },
});

register({
  id: 'resume', name: 'Resume', icon: 'resume', category: 'Portfolio', width: 800, height: 600, minWidth: 300, minHeight: 260, single: true, keywords: 'cv experience print pdf',
  open(win, args, os) {
    const ZOOMS = [75, 90, 100, 115, 130, 150];
    let zoom = 100;
    const doc = resumeDocument();
    doc.classList.add('selectable');
    const scroller = h('div', { class: 'resume-scroll scroll', tabIndex: 0, role: 'document', 'aria-label': 'Resume', 'data-autofocus': '' }, doc);
    const label = h('span', null);
    const setZoom = (z) => { zoom = z; doc.style.zoom = z / 100; label.textContent = `Zoom: ${z}%`; };
    const step = (d) => setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + d))]);
    const print = () => os.print(resumeDocument());
    const text = () => doc.innerText;
    win.setTitle('Resume.doc - Resume Viewer');
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Print or save as PDF...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { label: 'Print Pre&view', action: () => printPreview(os, win, { title: 'Resume', node: resumeDocument(), page: RESUME_PAGE, print }) }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy all text', icon: 'copy', action: () => copyText(os, text(), 'The resume text') }, { label: 'Select &All', shortcut: 'Ctrl+A', action: selectAll }] },
      { label: '&View', items: [{ label: 'Zoom &In', disabled: zoom === ZOOMS.at(-1), action: () => step(1) }, { label: 'Zoom &Out', disabled: zoom === ZOOMS[0], action: () => step(-1) }, { sep: true }, ...ZOOMS.map((z) => ({ label: `${z}%`, radio: z === zoom, action: () => setZoom(z) }))] },
      { label: '&Help', items: [{ label: '&About Hammad', icon: 'about', action: () => launch('about') }, { label: '&Contact Hammad', icon: 'contact', action: () => launch('contact') }] },
    ]);
    function selectAll() { scroller.focus(); getSelection().selectAllChildren(doc); }
    const tool = (name, ic, fn) => h('button', { type: 'button', class: 'tool-btn', onclick: fn, title: name }, icon(ic, 24), h('span', null, name));
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Resume' }, tool('Print or save PDF', 'print', print), h('span', { class: 'tool-sep' }),
      h('button', { type: 'button', class: 'tool-btn zoom', 'aria-label': 'Zoom out', title: 'Zoom out', onclick: () => step(-1) }, '−'), h('button', { type: 'button', class: 'tool-btn zoom', 'aria-label': 'Zoom in', title: 'Zoom in', onclick: () => step(1) }, '+'), h('span', { class: 'tool-sep' }), tool('Contact', 'contact', () => launch('contact'))),
    scroller, h('div', { class: 'statusbar' }, h('span', null, `${person.title}, ${person.company}`), label));
    win.keys({ 'Mod+P': print, 'Mod+A': selectAll });
    setZoom(100);
  },
});

register({
  id: 'projects', name: 'My Projects', icon: 'projects', category: 'Portfolio', width: 680, height: 520, minWidth: 300, minHeight: 280, single: true, keywords: 'emulsion rentback foreman portfolio work github',
  open(win) {
    const openIn = (p) => launch('browser', { url: p.url });
    const cards = projects.map((p) => h('article', { class: 'project', id: `project-${p.id}` },
      h('div', { class: `project-art art-${p.id}`, 'aria-hidden': 'true' }, icon(p.icon, 96)),
      h('div', { class: 'project-text' }, h('h3', null, p.name), h('p', { class: 'project-site' }, p.site), h('p', { class: 'selectable' }, p.blurb), h('p', { class: 'project-detail selectable' }, p.detail),
        h('ul', { class: 'tags', 'aria-label': 'Built with' }, p.tags.map((t) => h('li', { class: 'chip' }, t))),
        h('div', { class: 'project-actions' }, h('button', { type: 'button', class: 'btn primary', onclick: () => openIn(p) }, 'Open in Internet Explorer'), h('a', { class: 'btn', href: p.url, target: '_blank', rel: 'noopener' }, `${p.action} in new tab`)))));
    const jump = (p) => { const el = cards[projects.indexOf(p)]; el.scrollIntoView({ block: 'start', behavior: 'instant' }); el.querySelector('button').focus({ preventScroll: true }); };
    win.setMenu(() => [
      { label: '&File', items: [...projects.map((p) => ({ label: `Open ${p.name}`, icon: p.icon, action: () => openIn(p) })), { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&View', items: [...projects.map((p) => ({ label: `Go to ${p.name}`, action: () => jump(p) })), { sep: true }, { label: '&Folder with project links', icon: 'projects', action: () => launch('explorer', { folder: 'projects' }) }] },
      { label: '&Help', items: [{ label: '&Contact Hammad', icon: 'contact', action: () => launch('contact') }] },
    ]);
    win.body.append(h('div', { class: 'explorer-main projects-main' },
      h('nav', { class: 'task-pane', 'aria-label': 'Projects' }, h('details', { class: 'pane-box', open: true }, h('summary', null, 'Projects'), h('div', null, projects.map((p) => h('button', { type: 'button', class: 'pane-link', onclick: () => jump(p) }, icon(p.icon, 16), h('span', null, p.name))))),
        h('details', { class: 'pane-box', open: true }, h('summary', null, 'See Also'), h('div', null, h('button', { type: 'button', class: 'pane-link', onclick: () => launch('resume') }, icon('resume', 16), h('span', null, 'Resume')), h('button', { type: 'button', class: 'pane-link', onclick: () => launch('contact') }, icon('contact', 16), h('span', null, 'Contact Me'))))),
      h('div', { class: 'project-list scroll', tabIndex: 0, role: 'region', 'aria-label': 'Projects', 'data-autofocus': '' }, cards)));
  },
});

register({
  id: 'contact', name: 'Contact Me', icon: 'contact', category: 'Portfolio', width: 560, height: undefined, minWidth: 300, minHeight: 300, single: true, keywords: 'email linkedin github x twitter message',
  open(win, args, os) {
    const subject = h('input', { class: 'field', id: `c-sub-${win.id}`, type: 'text', maxLength: 150, autocomplete: 'off' });
    const message = h('textarea', { class: 'field', id: `c-msg-${win.id}`, rows: 5, maxLength: 1500 });
    const send = (e) => {
      e.preventDefault();
      const q = [subject.value.trim() && `subject=${encodeURIComponent(subject.value.trim())}`, message.value.trim() && `body=${encodeURIComponent(message.value)}`].filter(Boolean).join('&');
      const a = h('a', { href: `mailto:${person.email}${q ? `?${q}` : ''}` });
      a.click();
      os.notify({ title: 'Opening your email app', icon: 'mail', text: `If nothing happens, write to ${person.email}.` });
    };
    win.unsaved = () => message.value.trim().length > 0;
    win.body.append(h('div', { class: 'contact scroll' },
      h('div', { class: 'contact-links' }, links.map((l) => h('a', { class: 'big-link', href: l.url, target: l.id === 'email' ? null : '_blank', rel: 'noopener' }, icon(l.icon, 32), h('span', null, h('b', null, l.label), h('small', null, l.text))))),
      h('form', { onsubmit: send }, h('fieldset', null, h('legend', null, 'Write an email'), h('label', { for: subject.id }, 'Subject:'), subject, h('label', { for: message.id }, 'Message:'), message,
        h('p', { class: 'hint' }, 'This opens a draft in your own email app. Nothing is sent from this page.'),
        h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => copyText(os, person.email, 'The email address') }, 'Copy address'), h('button', { type: 'submit', class: 'btn' }, 'Create draft'))))));
  },
});
