// What FrontPage Express needs to know about HTML as text. No page needed, so it can be tested alone.
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Puts each block on a line of its own, and leaves what stands in PRE, TEXTAREA, SCRIPT and STYLE alone. */
export function layOut(html) {
  return html.split(/(<(pre|textarea|script|style)\b[\s\S]*?<\/\2>)/i).filter((_, i) => i % 3 !== 2).map((part, i) => (i % 2 ? part : part.replace(/\s*(<\/?(?:table|tbody|tr|ul|ol|dl|center|blockquote|div)\b[^>]*>)\s*/gi, '\n$1\n').replace(/\s*(<(?:p|h[1-6]|li|td|th|dt|dd|address)\b[^>]*>)/gi, '\n$1').replace(/(<\/(?:p|h[1-6]|li|td|th|dt|dd|address)>)\s*/gi, '$1\n').replace(/\s*(<hr\b[^>]*>)\s*/gi, '\n$1\n').replace(/(<br\s*\/?>)[ \t]*(?!\n)/gi, '$1\n').replace(/\n{2,}/g, '\n'))).join('').trim();
}
/** An address as people type it: example.com means the web, a@b.c is mail. Null when it could run something. */
export function address(text) {
  const t = text.trim(); if (!t || /^(javascript|data|vbscript):/i.test(t.replace(/[\s\0-\x1f]/g, ''))) return null;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(t)) return `mailto:${t}`; if (/^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|edu|gov|codes|dev|io|build|nyc|uk|de)(\/|$))/i.test(t)) return `http://${t}`; return t;
}
export const tableOf = ({ rows, cols, border, pad, width }) => `<table border="${border}" cellpadding="${pad}" cellspacing="2" width="${width}%">${`<tr>${'<td>&nbsp;</td>'.repeat(cols)}</tr>`.repeat(rows)}</table><p><br></p>`;
export const marqueeOf = ({ text, way, how }) => `<marquee direction="${way}" behavior="${how}">${esc(text)}</marquee>`;
const page = (title, attrs, body) => `<html>\n\n<head>\n<title>${esc(title)}</title>\n</head>\n\n<body${attrs}>\n\n${body}\n\n</body>\n\n</html>\n`;
/** What New offers. */
export const TEMPLATES = [
  { id: 'normal', name: 'Normal Page', text: 'An empty page.', make: () => page('Untitled Normal Page', '', '<p><br></p>') },
  { id: 'home', name: 'Personal Home Page', text: 'A page about you, the way pages looked in 2001. Replace the words with your own.', make: (date) => page('My Home Page', ' bgcolor="#000033" text="#FFFFFF" link="#FFFF66" vlink="#CCCC99"', `<center>\n<h1><font color="#66CCFF" face="Comic Sans MS">Welcome to My Home Page!</font></h1>\n<marquee direction="left" behavior="scroll">Thank you for stopping by. Please come back soon!</marquee>\n</center>\n<hr width="80%">\n<table border="1" cellpadding="8" cellspacing="2" width="100%">\n<tr>\n<td width="50%" valign="top"><h3>About Me</h3><p>Write something about yourself here.</p></td>\n<td width="50%" valign="top"><h3>My Favorite Links</h3><ul><li>The first link</li><li>The second link</li></ul></td>\n</tr>\n</table>\n<p align="center"><font color="#FF9933"><b>This page is under construction.</b></font></p>\n<p align="center"><font size="2">Last updated: ${esc(date)}</font></p>`) },
  { id: 'album', name: 'Photo Page', text: 'Room for four pictures with a line under each.', make: () => page('My Photo Page', ' bgcolor="#FFFFFF" text="#333333"', `<h1 align="center"><font face="Georgia">My Photo Page</font></h1>\n<table border="0" cellpadding="12" cellspacing="0" width="100%">\n${`<tr>\n${'<td width="50%" align="center" bgcolor="#EEEEEE"><p>Put a picture here</p><p><i>What it shows</i></p></td>\n'.repeat(2)}</tr>\n`.repeat(2)}</table>`) },
];
