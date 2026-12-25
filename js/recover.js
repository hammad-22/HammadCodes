// If Windows did not start, the browser has probably mixed old and new files
// after an update. Fetch every file again once, then say what to do.
addEventListener('load', () => { if (!window.XP) window.xpRecover(); });
window.xpRecover = async () => {
  let tried = true;
  try { tried = sessionStorage.getItem('xp.recover') === '1'; sessionStorage.setItem('xp.recover', '1'); } catch { /* storage blocked: go straight to the message */ }
  if (!tried) {
    const files = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin) && /\.(js|css)$/.test(u));
    await Promise.allSettled(files.map((u) => fetch(u, { cache: 'reload' })));
    location.reload();
    return;
  }
  const s = document.getElementById('screen');
  s.className = 'screen'; s.hidden = false;
  s.textContent = 'Windows could not start. Please refresh this page.';
  s.style.cssText = 'display:grid;place-items:center;color:#fff;background:#0a246a;font:16px Tahoma,sans-serif;padding:20px;text-align:center';
};
