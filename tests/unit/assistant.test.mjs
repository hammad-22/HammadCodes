import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, SUGGESTIONS } from '../../js/core/assistant.js';

const says = (q, ...res) => { const a = answer(q); for (const re of res) assert.match(a.text, re, `${q} -> ${a.text}`); return a; };
test('common questions get the facts of the site', () => {
  says('Where does Hammad work now?', /Platform Engineer at ResortPass \(May 2026 - Present\)/, /only the title and dates/); says('what does he do at resortpass', /only the title and dates/);
  says('Tell me about Capital One', /three roles/, /2022 - 2026/); says('what about android?', /Eno AI Assistant/); says('Where did Hammad go to college?', /University of Maryland/); says('What was the GPA?', /does not list a GPA/);
  says('any AWS certifications?', /AWS Solutions Architect \(2023\)/); says('what is emulsion', /film lab/); says('How do I email Hammad?', /@/); says('where is hammad based?', /New York City/); says('What projects has Hammad built?', /RentBack/, /Foreman/);
  says('hello', /Hello/); says('are you a bot?', /automatic helper, not Hammad/); says('thanks', /welcome/);
});
test('technologies are looked up, and nothing is made up', () => {
  says('does he know React?', /React is on the resume, under Frontend/, /RentBack and Foreman/); says('Java?', /^Java is on the resume, under Languages/); says('Does Hammad use postgres', /PostgreSQL/); says('kubernetes', /K8s/); says('Experience with C++?', /C\+\+ is on/);
  says('Does Hammad know Rust?', /Rust is not on the resume/); says('experience with Haskell', /Haskell is not on the resume/); says('Metal', /Metal is part of Emulsion/);
  says('Is Hammad open to work? What salary?', /does not say/); says("What is Hammad's phone number?", /no phone number/); says('how old is hammad', /not on this site/); says('does hammad know how to cook', /not on this site/); says('who made this website?', /portfolio/); says('Any AI experience?', /RAG/, /Capital One/); says('What is the capital of France', /could not find/);
});
test('no answer holds a phone number, and every one can be opened', () => {
  for (const q of [...SUGGESTIONS, 'phone', 'call', 'skills', 'about', 'games', 'site', 'contact', 'zzz', '']) {
    const a = answer(q); assert.ok(a.text.length > 5, q); assert.doesNotMatch(a.text, /\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/); for (const m of a.more || []) assert.ok(m.label && (m.app || /^(https|mailto):/.test(m.url)));
  }
  for (const q of SUGGESTIONS) assert.ok(!answer(q).lost, q);
});
