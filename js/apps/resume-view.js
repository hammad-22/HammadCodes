// Builds the resume from the content file. Used on screen and on paper.
import { h } from '../core/util.js';
import { person, links, experience, projects, skills, education, certifications } from '../content.js';

const link = (l) => h('a', { href: l.url, target: l.url.startsWith('mailto') ? null : '_blank', rel: 'noopener' }, l.text);

export function resumeDocument() {
  return h('article', { class: 'resume' },
    h('header', null, h('h1', null, person.name),
      h('p', null, h('a', { href: `mailto:${person.email}` }, person.email), links.filter((l) => l.id !== 'email').map((l) => [h('span', { class: 'sep' }, ' | '), l.id === 'x' ? link({ ...l, text: `x.com/${l.text.slice(1)}` }) : link(l)]))),
    h('section', null, h('h2', null, 'Experience'), experience.map((j) => h('div', { class: 'job' },
      h('div', { class: 'job-head' }, h('h3', null, h('strong', null, j.company), ` — ${j.role}`), h('span', null, [j.place, j.dates].filter(Boolean).join(' | '))),
      j.bullets.length ? h('ul', null, j.bullets.map((b) => h('li', null, b))) : null))),
    h('section', null, h('h2', null, 'Side Projects'), h('ul', null, projects.map((p) => h('li', null, h('strong', null, p.name), ' (', h('a', { href: p.url, target: '_blank', rel: 'noopener' }, p.site), '): ', p.resume)))),
    h('section', null, h('h2', null, 'Skills'), skills.map(([k, v]) => h('p', null, h('strong', null, `${k}: `), v))),
    h('section', null, h('h2', null, 'Education & Certifications'), education.map((e) => h('p', null, h('strong', null, e.school), ` — ${e.degree} (${e.dates})`)), h('p', null, h('strong', null, 'Certs: '), certifications.join(', '))));
}
