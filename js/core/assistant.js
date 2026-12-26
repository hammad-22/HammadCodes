// Resume Helper: answers questions from content.js and nothing else. It matches
// words; it does not guess. When the site does not say, it says so. No DOM.
import { person, links, experience, education, certifications, skills, projects } from '../content.js';

const first = person.name.split(' ')[0], EMAIL = { label: 'Contact Me', app: 'contact' }, RESUME = { label: 'Open the resume', app: 'resume' };
const link = (id) => { const l = links.find((x) => x.id === id); return { label: l.label, url: l.url }; };
const job = (j) => `${j.role} at ${j.company}, ${j.dates}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

// ---- Technologies ----
const ALSO = { node: 'Node.js', nodejs: 'Node.js', js: 'JavaScript', ts: 'TypeScript', postgres: 'PostgreSQL', kubernetes: 'K8s', next: 'Next.js', nextjs: 'Next.js', 'next.js': 'Next.js', vue: 'Vue.js', react: 'React', reactjs: 'React', mongo: 'MongoDB', tailwind: 'Tailwind CSS', compose: 'Jetpack Compose', spring: 'Spring Boot', spark: 'Java Spark', llm: 'LLM Agents', llms: 'LLM Agents', agents: 'LLM Agents', cpp: 'C++', bedrock: 'Bedrock', 'claude code': 'Claude Code' };
const listed = skills.flatMap(([group, text]) => text.replace(/AWS \(([^)]*)\)/, 'AWS, $1').split(/[,/]\s*/).map((t) => ({ term: t.trim(), group })));
const EXTRA = ['Metal', 'Core Image', 'Twilio', 'OpenAI Whisper', 'OpenAI', 'Groq', 'Mistral', 'Ollama', 'Splunk', 'CloudWatch', 'New Relic', 'PagerDuty', 'CloudFormation', 'Java Spark', 'SQS', 'Neptune', 'Claude Code', 'Copilot', 'Google Cloud Run', 'XML'];
const TERMS = [...new Set([...listed.map((s) => s.term), ...EXTRA])].sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = (text, term, flags = 'i') => new RegExp(`(^|[^A-Za-z0-9+#])${esc(term)}(?![A-Za-z0-9+#])`, flags).test(text);
/** The technologies a sentence names, longest first, so "Java Spark" is not also Java. */
function named(text) {
  let rest = text; const found = [];
  for (const [k, v] of Object.entries(ALSO).sort((a, b) => b[0].length - a[0].length)) if (has(rest, k)) { found.push(v); rest = rest.replace(new RegExp(esc(k), 'i'), ' '); }
  for (const t of TERMS) if (has(rest, t, t.length === 1 ? '' : 'i')) { found.push(t); rest = rest.replace(new RegExp(esc(t), 'i'), ' '); }
  return [...new Set(found)];
}
const spellings = (t) => (t === 'Node.js' ? ['Node.js', 'NodeJS', 'Node'] : t === 'Next.js' ? ['Next.js'] : [t]);
function evidence(term) {
  const all = spellings(term), hit = (text) => all.some((t) => has(text, t, t.length === 1 ? '' : 'i'));
  return { groups: [...new Set(listed.filter((s) => all.some((t) => t.toLowerCase() === s.term.toLowerCase())).map((s) => s.group))], jobs: experience.filter((j) => j.bullets.some(hit)), projects: projects.filter((p) => hit(`${p.resume} ${p.tags.join(', ')}`)) };
}
function about(term) {
  const { groups, jobs, projects: used } = evidence(term), parts = [];
  if (groups.length) parts.push(`${term} is on the resume, under ${list(groups)}.`);
  if (jobs.length) parts.push(`${groups.length ? 'It' : term} comes up in the work as ${list(jobs.map((j) => `${j.role} (${j.dates})`))}.`);
  if (used.length) parts.push(`${groups.length || jobs.length ? 'It' : term} is part of ${list(used.map((p) => p.name))}.`);
  return parts.join(' ');
}

// ---- Topics, in the order they are tried ----
const now = experience[0], capital = experience.filter((j) => j.company === 'Capital One');
const project = (p) => ({ text: `${p.name}: ${p.blurb}\n\n${p.detail}`, more: [{ label: p.action, url: p.url }, { label: 'My Projects', app: 'projects' }] });
const role = (j) => ({ text: `${job(j)}.\n\n${j.bullets.slice(0, 3).map((b) => `• ${b}`).join('\n')}${j.bullets.length > 3 ? `\n\nThe resume has ${j.bullets.length - 3} more.` : ''}`, more: [RESUME] });
const TOPICS = [
  [/\b(are|r) (you|u) (hammad|real|human|a (person|bot|robot)|an? ai)|who are you|what are you|\byour name\b/i, () => ({ text: `I am an automatic helper, not ${first}. I look up answers in the resume and projects on this site. To reach ${first}, use Contact Me.`, more: [EMAIL] })],
  [/\b(phone|call|text|cell|mobile) ?(number)?\b(?=.*(number|hammad|him|her|them|\?|$))(?<!mobile)/i, (t) => (/number|phone|call|cell/i.test(t) && !/calls suppliers|app\b/i.test(t) ? { text: `There is no phone number here. The best way to reach ${first} is by email.`, more: [EMAIL] } : null)],
  [/\bemulsion\b|film lab/i, () => project(projects[0])], [/\brent ?back\b|tenant/i, () => project(projects[1])], [/\bforeman\b|construction/i, () => project(projects[2])],
  [/resort ?pass|current(ly)?\b.*\b(work|job|role|do|employ)|\b(work|job|role|employ)\w*\b.*\b(now|current\w*|today)\b|where does \w+ work/i, () => ({ text: `${first} is a ${now.role} at ${now.company} (${now.dates}). The site lists only the title and dates for this job.`, more: [RESUME] })],
  [/\beno\b|\bandroid\b/i, () => role(capital[1])], [/\bfraud\b/i, () => role(capital[2])], [/observability|discover\b|\bsenior\b/i, () => role(capital[0])],
  [/capital ?one/i, () => ({ text: `${first} had three roles at Capital One:\n\n${capital.map((j) => `• ${j.role}, ${j.dates}`).join('\n')}\n\nAsk about observability, Android or fraud for more on each.`, more: [RESUME] })],
  [/\b(cert|certs|certified|certifications?|certificates?)\b/i, () => ({ text: `Certifications: ${list(certifications)}.`, more: [RESUME] })],
  [/\b(school|university|college|degree|educat\w*|stud(y|ied|ying)|mba|gpa|major|graduat\w*)\b/i, (t) => ({ text: `${education.map((e) => `• ${e.degree}, ${e.school}, ${e.dates}`).join('\n')}${/gpa/i.test(t) ? '\n\nThe site does not list a GPA.' : ''}`, more: [RESUME] })],
  [/\b(available|availability|hire|hiring|recruit\w*|interview|open to|salary|rate|visa|sponsor\w*|relocat\w*|notice period)\b/i, () => ({ text: `The site does not say anything about that, so please ask ${first} directly. Email or LinkedIn both work.`, more: [EMAIL, link('linkedin')] })],
  [/\b(contact|e-?mail|reach|touch|message|linked ?in|git ?hub|twitter|social)\b|\bon x\b/i, () => ({ text: `You can write to ${person.email}, or find ${first} here:`, more: [EMAIL, ...links.filter((l) => l.id !== 'email').map((l) => link(l.id))] })],
  [/\b(how old|age|birthday|single|married|girlfriend|boyfriend|wife|husband|partner|kids|family|religion|politic\w*|pronouns?|height|address|know how to)\b/i, () => ({ text: 'That is not on this site. I only know what the resume and projects say.', more: [RESUME] })],
  [/\b(source code|(this|the|your) (web ?)?(site|page|desktop|computer)|made this|built this)\b/i, () => ({ text: `This is ${first}'s portfolio, made to look and work like Windows XP. It runs entirely in your browser.`, more: [{ label: 'Take the tour', app: 'tour' }, link('github')] })],
  [/\b(ai|a\.i\.|artificial intelligence|machine learning|ml)\b/i, () => { const [group, text] = skills.find(([k]) => /AI/.test(k)); return { text: `${group} on the resume: ${text}.\n\nFrom the work at Capital One:\n${experience.flatMap((j) => j.bullets).filter((b) => /AI (agent|engineer)/.test(b)).slice(0, 2).map((b) => `• ${b}`).join('\n')}`, more: [RESUME] }; }],
  [/\b(where|location|located|live|based|city|new york|nyc)\b/i, () => ({ text: `${first} is based in New York City.` })],
];
const LATER = [
  [/\b(skills?|stack|tech\w*|languages?|tools?|know|good at)\b/i, () => ({ text: skills.map(([k, v]) => `• ${k}: ${v}`).join('\n'), more: [RESUME] })],
  [/\b(projects?|built|build|portfolio|side|apps?|made)\b/i, () => ({ text: `${first}'s side projects:\n\n${projects.map((p) => `• ${p.name}: ${p.blurb}`).join('\n')}`, more: [{ label: 'My Projects', app: 'projects' }] })],
  [/\b(experience|work\w*|jobs?|career|history|resume|cv|years?|background|employ\w*|compan(y|ies))\b/i, () => ({ text: experience.map((j) => `• ${job(j)}`).join('\n'), more: [RESUME] })],
  [/\b(about|who is|who's|hammad|summary|introduc\w*)\b/i, () => ({ text: `${person.name}, ${person.title} at ${person.company}.\n\n"${person.summary}"`, more: [{ label: 'About Me', app: 'about' }, RESUME] })],
  [/\b(games?|play|bored|fun|pinball)\b/i, () => ({ text: 'There are plenty of games here. Deep Orbit Pinball is a good start.', more: [{ label: 'Deep Orbit Pinball', app: 'orbit' }, { label: 'Minesweeper', app: 'mines' }, { label: 'Solitaire', app: 'solitaire' }] })],
  [/\b(thanks?|thank you|thx|ty|great|cool|nice|awesome)\b/i, () => ({ text: 'You are welcome. (y)' })], [/\b(bye|goodbye|see you|later|cya)\b/i, () => ({ text: 'Goodbye! :)' })],
  [/\b(hi|hey|hello|yo|sup|howdy|good (morning|afternoon|evening))\b/i, () => ({ text: `Hello! :) Ask me about ${first}'s work, skills or projects.` })], [/\bhow are you\b|\bhow's it going\b/i, () => ({ text: 'Running well, thank you. What would you like to know?' })],
];
export const SUGGESTIONS = [`What does ${first} do now?`, 'What are the main skills?', 'Tell me about the projects', 'What happened at Capital One?', 'How do I get in touch?'];
export const HELLO = `Hello! I am an automatic helper, not ${first}. I answer from the resume and projects on this site. What would you like to know?`;

/** An answer to a message: its text, and things to open. */
export function answer(message) {
  const text = message.trim(); if (!text) return { text: 'I am here. Ask me anything about the resume.' };
  for (const [re, fn] of TOPICS) { const m = re.test(text) && fn(text); if (m) return m; }
  const terms = named(text); if (terms.length) return { text: terms.slice(0, 3).map(about).join('\n\n'), more: [RESUME] };
  const asked = /\b(?:know|knows|use|uses|used|with|in|familiar with|experience (?:with|in))\s+([A-Z][\w.+#-]{1,20}|[a-z][\w+#]{2,20})\s*\??$/.exec(text)?.[1];
  if (asked && !LATER.some(([re]) => re.test(asked)) && /\b(know|use|used|uses|experience|familiar|worked|skilled)\b/i.test(text)) return { text: `${asked} is not on the resume. I can only tell you what is listed.`, more: [RESUME] };
  for (const [re, fn] of LATER) if (re.test(text)) return fn(text);
  return { text: `I could not find that on this site. I can tell you about ${first}'s jobs, skills, projects, education and how to get in touch.`, more: [EMAIL], lost: true };
}
