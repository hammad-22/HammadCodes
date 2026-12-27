// Web pages kept on this computer. A page may use the pictures, styles and
// scripts beside it, and nothing else: it cannot reach the network or this site.
import { bytesOf, asData } from './zip-files.js';
import { extOf } from './vfs.js';

export const isPageName = (name) => ['htm', 'html'].includes(extOf(name));
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml', wav: 'audio/wav' };
const RULES = "default-src 'none'; img-src data:; media-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'";
/** The file an address in a page points at, or null: other sites and anything outside the disk. */
export function besides(vfs, node, href) {
  if (!href || /^[a-z][a-z0-9+.-]+:/i.test(href) || href.startsWith('//') || href.startsWith('#')) return null;
  let path = href.split(/[?#]/)[0]; try { path = decodeURIComponent(path); } catch { /* a stray % stays as it is */ }
  return vfs.resolve(path, node.parent);
}
/** One self-contained document. `links` adds what tells the browser that a link was followed. */
export async function openPage(vfs, node, { links = true, look = '' } = {}) {
  const doc = new DOMParser().parseFromString(node.content, 'text/html');
  for (const m of doc.querySelectorAll('meta[http-equiv], base')) m.remove();
  const text = async (n) => new TextDecoder().decode(await bytesOf(n.content)), data = async (n) => (n.content.startsWith('data:') ? n.content : asData(TYPES[extOf(n.name)] || 'application/octet-stream', await bytesOf(n.content)));
  for (const el of doc.querySelectorAll('[src]')) {
    const n = besides(vfs, node, el.getAttribute('src')); if (n?.type !== 'file') continue;
    if (el.localName === 'script') { el.removeAttribute('src'); el.textContent = (await text(n)).replace(/<\/script/gi, '<\\/script'); } else if (TYPES[extOf(n.name)]) el.setAttribute('src', await data(n));
  }
  for (const el of doc.querySelectorAll('link[rel~="stylesheet"][href]')) { const n = besides(vfs, node, el.getAttribute('href')); if (n?.type !== 'file') continue; const s = doc.createElement('style'); s.textContent = await text(n); el.replaceWith(s); }
  if (links) {
    const rule = doc.createElement('meta'); rule.setAttribute('http-equiv', 'Content-Security-Policy'); rule.setAttribute('content', RULES);
    const tell = doc.createElement('script'); tell.textContent = "addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');if(h[0]==='#')return;e.preventDefault();parent.postMessage({xpLink:h},'*')});addEventListener('submit',function(e){e.preventDefault()},true);(function(f){addEventListener('message',function(e){var d=e.data;if(e.source===parent&&d&&typeof d.xpFind==='string')parent.postMessage({xpFound:!!f.call(window,d.xpFind,!!d.same,!!d.back,true)},'*')})})(window.find)";
    const first = doc.createElement('style'); first.textContent = look; doc.head.prepend(rule, tell, first);
  }
  return { title: doc.title.trim() || node.name, html: `<!DOCTYPE html>\n${doc.documentElement.outerHTML}` };
}
