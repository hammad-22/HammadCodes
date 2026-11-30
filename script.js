// --- WINDOW STATE MANAGEMENT ---
let zIndexCounter = 20;

// All primary windows start open. Store them in state.
// We keep track of which windows exist, and which are in the taskbar.
const windowRegistry = ['window-about', 'window-capone', 'window-projects', 'window-net', 'window-paint', 'window-minesweeper', 'window-snake', 'window-recycle', 'window-display', 'window-notepad', 'window-resume', 'window-cmd'];

const isMobile = window.innerWidth <= 768;

// State object mapped ID -> { isOpen: Boolean, isMinimized: Boolean }
const winState = {
  'window-about': { isOpen: true, isMinimized: false },
  'window-capone': { isOpen: !isMobile, isMinimized: false },
  'window-projects': { isOpen: !isMobile, isMinimized: false },
  'window-net': { isOpen: true, isMinimized: false },
  'window-paint': { isOpen: false, isMinimized: false },
  'window-minesweeper': { isOpen: false, isMinimized: false },
  'window-snake': { isOpen: false, isMinimized: false },
  'window-recycle': { isOpen: false, isMinimized: false },
  'window-display': { isOpen: false, isMinimized: false },
  'window-notepad': { isOpen: false, isMinimized: false },
  'window-resume': { isOpen: false, isMinimized: false },
  'window-cmd': { isOpen: false, isMinimized: false }
};

if (isMobile) {
  const caponeWin = document.getElementById('window-capone');
  const projectsWin = document.getElementById('window-projects');
  if (caponeWin) caponeWin.style.display = 'none';
  if (projectsWin) projectsWin.style.display = 'none';

  // Update Clippy to point to projects instead of connect on mobile
  document.addEventListener('DOMContentLoaded', () => {
    const clippyP = document.querySelector('.clippy-speech-bubble p');
    if (clippyP) clippyP.innerText = "Interested in what I'm building?";

    const clippyBtn = document.querySelector('.clippy-speech-bubble button');
    if (clippyBtn) {
      clippyBtn.innerText = "View Projects";
      clippyBtn.onclick = function () {
        dismissClippy();
        restoreWindow('window-projects');
        setTimeout(() => {
          const win = document.getElementById('window-projects');
          const rect = win.getBoundingClientRect();
          win.style.left = `calc(50vw - ${rect.width / 2}px)`;
          win.style.top = `calc(50vh - ${rect.height / 2}px)`;
          zIndexCounter++;
          win.style.zIndex = zIndexCounter;
        }, 10);
      };
    }
  });

  // Position windows dynamically for mobile
  document.querySelectorAll('.window').forEach((win, idx) => {
    if (win.id === 'window-about') {
      win.style.top = '25vh';
      win.style.bottom = 'auto';
      win.style.left = '7.5vw';
    } else if (win.id === 'window-net') {
      win.style.top = '5vh';
      win.style.left = '7.5vw';
    } else {
      win.style.left = `${5 + (idx % 3) * 3}vw`;
      win.style.top = `${5 + (idx % 3) * 3}vh`;
    }
  });
}

// Ensure dragging works on mobile by firing on touchstart
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.title-bar').forEach(bar => {
    const win = bar.closest('.window');
    if (win) {
      bar.addEventListener('touchstart', (e) => dragStart(e, win.id), { passive: false });
    }
  });

  // Explicitly handle touch on window controls to ensure they fire
  document.querySelectorAll('.title-bar-controls button').forEach(btn => {
    btn.addEventListener('touchend', function (e) {
      e.preventDefault(); // Prevent default ghost clicks
      this.click(); // Trigger the onclick perfectly
    });
  });
});

const TASKBAR_H = 32;
const WINDOWS = document.querySelectorAll('.window');

// Clamp a window position so it stays on the desktop. `margin` is how much of the
// window must remain visible (a full window on restore, just the title bar while dragging).
function clampWindowPos(left, top, width, height, margin) {
  const minLeft = margin === undefined ? 0 : margin - width;
  const maxLeft = window.innerWidth - (margin === undefined ? width : margin);
  const maxTop = window.innerHeight - TASKBAR_H - (margin === undefined ? height : 20);
  return {
    left: Math.max(minLeft, Math.min(left, Math.max(minLeft, maxLeft))),
    top: Math.max(0, Math.min(top, Math.max(0, maxTop)))
  };
}

function focusWindow(win) {
  zIndexCounter++;
  win.style.zIndex = zIndexCounter;
  WINDOWS.forEach(w => w.classList.toggle('inactive', w !== win));
  updateTaskbar();
}

function dragStart(e, windowId) {
  if (e.target.closest('button')) return;

  const win = document.getElementById(windowId);
  focusWindow(win);
  if (win.classList.contains('maximized')) return;

  const rect = win.getBoundingClientRect();
  const startX = e.clientX || (e.touches && e.touches.length > 0 ? e.touches[0].clientX : 0);
  const startY = e.clientY || (e.touches && e.touches.length > 0 ? e.touches[0].clientY : 0);

  // Pin to the current absolute position and clear bottom/right so dragging only moves top/left
  win.style.top = `${rect.top}px`;
  win.style.left = `${rect.left}px`;
  win.style.bottom = 'auto';
  win.style.right = 'auto';

  function dragMove(ev) {
    if (ev.type === 'touchmove') ev.preventDefault();
    const clientX = ev.clientX || (ev.touches ? ev.touches[0].clientX : 0);
    const clientY = ev.clientY || (ev.touches ? ev.touches[0].clientY : 0);
    const pos = clampWindowPos(rect.left + clientX - startX, rect.top + clientY - startY, rect.width, rect.height, 60);
    win.style.left = `${pos.left}px`;
    win.style.top = `${pos.top}px`;
  }

  function dragEnd() {
    document.removeEventListener('mousemove', dragMove);
    document.removeEventListener('mouseup', dragEnd);
    document.removeEventListener('touchmove', dragMove);
    document.removeEventListener('touchend', dragEnd);
  }

  document.addEventListener('mousemove', dragMove);
  document.addEventListener('mouseup', dragEnd);
  document.addEventListener('touchmove', dragMove, { passive: false });
  document.addEventListener('touchend', dragEnd);
}

// Per-window lifecycle hooks (games pause while hidden). Filled in next to each game below.
const windowHooks = {};

// Bring to front on any click inside window, and wire maximize (button + title-bar double-click)
WINDOWS.forEach(win => {
  win.addEventListener('mousedown', () => focusWindow(win));
  win.querySelector('.title-bar-controls button[aria-label="Maximize"]')
    .addEventListener('click', () => toggleMaximize(win.id));
  win.querySelector('.title-bar').addEventListener('dblclick', (e) => {
    if (!e.target.closest('button')) toggleMaximize(win.id);
  });
});

// Windows open/restore via icons or taskbar
function restoreWindow(id) {
  const win = document.getElementById(id);
  winState[id].isOpen = true;
  winState[id].isMinimized = false;
  win.style.display = 'block';
  keepInViewport(win);
  focusWindow(win);
  windowHooks[id]?.show?.();
}

function hideWindow(id, keepInTaskbar) {
  winState[id].isOpen = keepInTaskbar;
  winState[id].isMinimized = keepInTaskbar;
  document.getElementById(id).style.display = 'none';
  windowHooks[id]?.hide?.();
  updateTaskbar();
}

function minimizeWindow(id) {
  hideWindow(id, true);
}

function closeWindow(id) {
  hideWindow(id, false);
}

// The .maximized class overrides geometry, so removing it restores the old position
function toggleMaximize(id) {
  document.getElementById(id).classList.toggle('maximized');
  restoreWindow(id);
}

// Pull a window fully back inside the visible desktop (above the taskbar)
function keepInViewport(win) {
  if (win.classList.contains('maximized') || win.style.display === 'none') return;
  const rect = win.getBoundingClientRect();
  const pos = clampWindowPos(rect.left, rect.top, rect.width, rect.height);
  if (pos.left !== rect.left || pos.top !== rect.top) {
    win.style.left = `${pos.left}px`;
    win.style.top = `${pos.top}px`;
    win.style.bottom = 'auto';
    win.style.right = 'auto';
  }
}

let resizeQueued = false;
function onViewportChange() {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    WINDOWS.forEach(keepInViewport);
    layoutIcons();
  });
}
window.addEventListener('load', onViewportChange);
window.addEventListener('resize', onViewportChange);

// ==================================
//   DESKTOP ICONS: select, marquee, move
// ==================================
const desktopEl = document.querySelector('.desktop');
const desktopIcons = [...desktopEl.querySelectorAll('.icon')];
const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
const ICON_POS_KEY = 'desktop-icon-positions';
let savedIconPos = {};
try { savedIconPos = JSON.parse(localStorage.getItem(ICON_POS_KEY)) || {}; } catch (e) { /* ignore */ }

const iconKey = icon => icon.querySelector('span').textContent.trim();

// Icons start in the CSS flex flow; snapshot that into absolute positions so they can be moved.
function layoutIcons() {
  desktopEl.classList.remove('free-layout');
  const origin = desktopEl.getBoundingClientRect();
  const flow = desktopIcons.map(icon => {
    const r = icon.getBoundingClientRect();
    return { left: r.left - origin.left, top: r.top - origin.top };
  });
  desktopEl.classList.add('free-layout');
  desktopIcons.forEach((icon, i) => {
    const pos = clampIconPos(savedIconPos[iconKey(icon)] || flow[i], icon);
    icon.style.left = `${pos.left}px`;
    icon.style.top = `${pos.top}px`;
  });
}

function clampIconPos(pos, icon) {
  return {
    left: Math.max(0, Math.min(pos.left, desktopEl.clientWidth - icon.offsetWidth)),
    top: Math.max(0, Math.min(pos.top, desktopEl.clientHeight - icon.offsetHeight))
  };
}

function setSelected(icons) {
  desktopIcons.forEach(icon => icon.classList.toggle('selected', icons.includes(icon)));
}

// Touch screens: open icons with a single tap (double-tap zooms on phones)
function openIcon(icon) {
  if (icon.ondblclick) icon.ondblclick();
}

desktopEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const icon = e.target.closest('.icon');
  if (icon) startIconDrag(e, icon);
  else startMarquee(e);
});

function startIconDrag(e, icon) {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) {
    icon.classList.toggle('selected');
    return;
  }
  if (!icon.classList.contains('selected')) setSelected([icon]);

  const moving = desktopIcons.filter(i => i.classList.contains('selected'));
  const starts = moving.map(i => ({ left: i.offsetLeft, top: i.offsetTop }));
  let dragged = false;

  function move(ev) {
    const dx = ev.clientX - e.clientX;
    const dy = ev.clientY - e.clientY;
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    dragged = true;
    moving.forEach((i, n) => {
      const pos = clampIconPos({ left: starts[n].left + dx, top: starts[n].top + dy }, i);
      i.style.left = `${pos.left}px`;
      i.style.top = `${pos.top}px`;
      i.classList.add('dragging');
    });
  }

  function up() {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    if (!dragged) {
      if (isCoarsePointer) openIcon(icon);
      return;
    }
    moving.forEach(i => {
      i.classList.remove('dragging');
      savedIconPos[iconKey(i)] = { left: i.offsetLeft, top: i.offsetTop };
    });
    try { localStorage.setItem(ICON_POS_KEY, JSON.stringify(savedIconPos)); } catch (err) { /* ignore */ }
  }

  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

function startMarquee(e) {
  e.preventDefault();
  const additive = e.ctrlKey || e.metaKey;
  const before = additive ? desktopIcons.filter(i => i.classList.contains('selected')) : [];
  setSelected(before);

  const box = document.createElement('div');
  box.className = 'marquee';
  document.body.appendChild(box);
  const iconRects = desktopIcons.map(i => i.getBoundingClientRect());

  function move(ev) {
    const x1 = Math.min(e.clientX, ev.clientX);
    const y1 = Math.min(e.clientY, ev.clientY);
    const x2 = Math.max(e.clientX, ev.clientX);
    const y2 = Math.max(e.clientY, ev.clientY);
    Object.assign(box.style, { left: `${x1}px`, top: `${y1}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
    const hit = desktopIcons.filter((_, n) => {
      const r = iconRects[n];
      return r.left < x2 && r.right > x1 && r.top < y2 && r.bottom > y1;
    });
    setSelected([...new Set([...before, ...hit])]);
  }

  function up() {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', up);
    box.remove();
  }

  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up);
}

// Clicking a window or the taskbar deselects desktop icons, like Windows
document.addEventListener('pointerdown', (e) => {
  if (!desktopEl.contains(e.target)) setSelected([]);
});

// Recycle Bin items: single tap opens on touch screens
if (isCoarsePointer) {
  document.querySelectorAll('#window-recycle .icon').forEach(icon => {
    icon.addEventListener('click', () => openIcon(icon));
  });
}

layoutIcons();

// --- TASKBAR ---
function updateTaskbar() {
  const taskbarTabs = document.getElementById('taskbar-tabs');
  taskbarTabs.innerHTML = '';

  windowRegistry.forEach(id => {
    if (!winState[id].isOpen) return; // Skip closed windows

    const win = document.getElementById(id);
    const titleText = win.querySelector('.title-bar-text').innerText.trim();

    const tab = document.createElement('div');
    tab.className = 'taskbar-tab';

    // Active logic: Window is active if it's NOT minimized AND it's NOT inactive
    const isActive = !winState[id].isMinimized && !win.classList.contains('inactive');
    if (isActive) tab.classList.add('active');

    // Tab Text
    const textSpan = document.createElement('span');
    textSpan.innerText = titleText;
    tab.appendChild(textSpan);

    // Tab Click logic
    tab.onclick = () => {
      if (winState[id].isMinimized) {
        restoreWindow(id);
      } else if (isActive) {
        // If it's already active, clicking the taskbar minimizes it
        minimizeWindow(id);
      } else {
        restoreWindow(id);
      }
    };

    taskbarTabs.appendChild(tab);
  });
}

// Initial draw
updateTaskbar();


// --- START MENU LOGIC ---
function toggleStartMenu() {
  const menu = document.getElementById('start-menu');
  const startBtn = document.querySelector('.start-btn');
  if (menu.style.display === 'flex') {
    menu.style.display = 'none';
    startBtn.classList.remove('active');
  } else {
    menu.style.display = 'flex';
    startBtn.classList.add('active');
  }
}

document.addEventListener('mousedown', function (event) {
  const menu = document.getElementById('start-menu');
  const startBtn = document.querySelector('.start-btn');
  if (menu.style.display === 'flex' && !menu.contains(event.target) && !startBtn.contains(event.target)) {
    menu.style.display = 'none';
    startBtn.classList.remove('active');
  }
});


// --- SYSTEM CLOCK ---
function updateClock() {
  const now = new Date();
  let hours = now.getHours();
  let minutes = now.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  minutes = minutes < 10 ? '0' + minutes : minutes;
  document.getElementById('clock').innerText = `${hours}:${minutes} ${ampm}`;
}

setInterval(updateClock, 1000);
updateClock();


// --- EASTER EGGS ---

// 1. Fake BSOD (Blue Screen of Death)
function triggerBSOD() {
  document.getElementById('bsod').style.display = 'flex';
  // Hide native cursor to make it authentic
  document.body.style.cursor = 'none';
}

function hideBSOD() {
  document.getElementById('bsod').style.display = 'none';
  document.body.style.cursor = '';
}

document.addEventListener('keydown', () => {
  if (document.getElementById('bsod').style.display === 'flex') hideBSOD();
});

// 2. Functional MS Paint
const paintCanvas = document.getElementById('paintCanvas');
const ctx = paintCanvas.getContext('2d');
let painting = false;

function getCoords(e) {
  const rect = paintCanvas.getBoundingClientRect();
  const scaleX = paintCanvas.width / rect.width;
  const scaleY = paintCanvas.height / rect.height;
  let clientX = e.clientX;
  let clientY = e.clientY;
  if (e.touches && e.touches.length > 0) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  }
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function startPosition(e) {
  if (e.type === 'touchstart') e.preventDefault();
  painting = true;
  draw(e);
}
function endPosition(e) {
  painting = false;
  ctx.beginPath();
}
function draw(e) {
  if (!painting) return;
  if (e.type === 'touchmove') e.preventDefault();

  const coords = getCoords(e);

  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineTo(coords.x, coords.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(coords.x, coords.y);
}

// Basic white background for canvas
ctx.fillStyle = "white";
ctx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);

paintCanvas.addEventListener('mousedown', startPosition);
paintCanvas.addEventListener('mouseup', endPosition);
paintCanvas.addEventListener('mousemove', draw);
paintCanvas.addEventListener('mouseout', endPosition);

paintCanvas.addEventListener('touchstart', startPosition, { passive: false });
paintCanvas.addEventListener('touchend', endPosition, { passive: false });
paintCanvas.addEventListener('touchmove', draw, { passive: false });
paintCanvas.addEventListener('touchcancel', endPosition, { passive: false });

function clearPaint() {
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);
}

// 3. Functional Minesweeper Clone
const COLS = 10;
const ROWS = 10;
const MINES = 10;
let grid = [];
let gameOver = false;
let revealedCount = 0;
let msFirstClick = true;
let msFlags = 0;
let msSeconds = 0;
let msTimerId = null;

// 3-digit LCD counter used by Minesweeper and Snake
function pad3(n) {
  return String(Math.max(0, n)).padStart(3, '0');
}

function stopMsTimer() {
  if (msTimerId) clearInterval(msTimerId);
  msTimerId = null;
}

windowHooks['window-minesweeper'] = {
  show: () => { if (!msFirstClick && !gameOver && !msTimerId) startMsTimer(); },
  hide: stopMsTimer
};

function startMsTimer() {
  stopMsTimer();
  msTimerId = setInterval(() => {
    msSeconds = Math.min(999, msSeconds + 1);
    document.getElementById('mineTimer').innerText = pad3(msSeconds);
  }, 1000);
}

function placeMines(safeR, safeC) {
  let placed = 0;
  while (placed < MINES) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    // Keep the first clicked cell and its neighbours clear, like real Minesweeper
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    if (!grid[r][c].mine) {
      grid[r][c].mine = true;
      placed++;
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c].mine) continue;
      let count = 0;
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          if (r + i >= 0 && r + i < ROWS && c + j >= 0 && c + j < COLS && grid[r + i][c + j].mine) count++;
        }
      }
      grid[r][c].count = count;
    }
  }
}

function initMinesweeper() {
  const container = document.getElementById('minesweeperGrid');
  document.getElementById('minesweeperFace').innerText = '🙂';
  container.innerHTML = '';
  grid = [];
  gameOver = false;
  revealedCount = 0;

  // Initialize empty grid
  for (let r = 0; r < ROWS; r++) {
    grid[r] = [];
    for (let c = 0; c < COLS; c++) {
      grid[r][c] = { mine: false, revealed: false, flagged: false, count: 0 };
      const cell = document.createElement('div');
      cell.className = 'ms-cell';
      cell.id = `ms_${r}_${c}`;
      cell.onmousedown = (e) => handleMsClick(r, c, e);
      cell.oncontextmenu = (e) => { e.preventDefault(); }; // prevent default right click
      container.appendChild(cell);
    }
  }

  msFirstClick = true;
  msFlags = 0;
  msSeconds = 0;
  stopMsTimer();
  document.getElementById('mineCount').innerText = pad3(MINES);
  document.getElementById('mineTimer').innerText = pad3(0);
}

function handleMsClick(r, c, e) {
  if (gameOver || grid[r][c].revealed) return;

  if (e.button === 2) { // Right click
    grid[r][c].flagged = !grid[r][c].flagged;
    msFlags += grid[r][c].flagged ? 1 : -1;
    document.getElementById(`ms_${r}_${c}`).innerText = grid[r][c].flagged ? '🚩' : '';
    document.getElementById('mineCount').innerText = pad3(MINES - msFlags);
    return;
  }

  if (grid[r][c].flagged) return; // Cant left click flagged

  if (msFirstClick) {
    msFirstClick = false;
    placeMines(r, c);
    startMsTimer();
  }

  revealCell(r, c);

  if (grid[r][c].mine) {
    gameOver = true;
    stopMsTimer();
    document.getElementById('minesweeperFace').innerText = '😵';
    // Reveal all mines
    for (let i = 0; i < ROWS; i++) {
      for (let j = 0; j < COLS; j++) {
        if (grid[i][j].mine) {
          const el = document.getElementById(`ms_${i}_${j}`);
          el.classList.add('revealed');
          el.innerText = '💣';
          if (i === r && j === c) el.classList.add('bomb');
        }
      }
    }
  } else if (revealedCount === (ROWS * COLS) - MINES) {
    gameOver = true;
    stopMsTimer();
    document.getElementById('minesweeperFace').innerText = '😎';
    document.getElementById('mineCount').innerText = pad3(0);
  }
}

function revealCell(r, c) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS || grid[r][c].revealed || grid[r][c].flagged) return;

  grid[r][c].revealed = true;
  revealedCount++;
  const el = document.getElementById(`ms_${r}_${c}`);
  el.classList.add('revealed');

  if (grid[r][c].count > 0) {
    el.innerText = grid[r][c].count;
    el.classList.add(`c${grid[r][c].count}`);
  } else if (!grid[r][c].mine) {
    // Flood fill zeros
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        revealCell(r + i, c + j);
      }
    }
  }
}

// Ensure init happens on load
setTimeout(initMinesweeper, 500);

// 4. Clippy
function dismissClippy() {
  const el = document.getElementById('clippy');
  el.style.display = 'none';
}

function centerAndOpenConnect() {
  dismissClippy();
  restoreWindow('window-net');

  setTimeout(() => {
    const win = document.getElementById('window-net');
    const rect = win.getBoundingClientRect();
    win.style.left = `calc(50vw - ${rect.width / 2}px)`;
    win.style.top = `calc(50vh - ${rect.height / 2}px)`;

    zIndexCounter++;
    win.style.zIndex = zIndexCounter;
  }, 10);
}

let chimeCtx = null;

function playWin98Sound() {
  // The old hosted MP3 is gone (404), so synthesize a short startup chime instead
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    alert('*BEEP*');
    return;
  }
  chimeCtx = chimeCtx || new AudioCtx();
  chimeCtx.resume();
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  const start = chimeCtx.currentTime + 0.05;
  notes.forEach((freq, i) => {
    const osc = chimeCtx.createOscillator();
    const gain = chimeCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const t = start + i * 0.18;
    const len = i === notes.length - 1 ? 1.2 : 0.4;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain).connect(chimeCtx.destination);
    osc.start(t);
    osc.stop(t + len + 0.05);
  });
}

// 5. Display Properties
function applyDisplaySettings() {
  const bgSelect = document.getElementById('desktop-bg');
  document.body.style.backgroundColor = bgSelect.value;
}

// 6. About Me Tabs
function switchAboutTab(tabName) {
  const tabs = ['summary', 'experience', 'education', 'skills'];
  tabs.forEach(t => {
    document.getElementById(`tab-about-${t}`).classList.remove('active');
    document.getElementById(`content-about-${t}`).style.display = 'none';
  });

  document.getElementById(`tab-about-${tabName}`).classList.add('active');
  document.getElementById(`content-about-${tabName}`).style.display = 'block';
}

// ==================================
//         SNAKE GAME LOGIC
// ==================================
let snakeBoardWidth = 15;
let snakeBoardHeight = 15;
let snakeArr = [];
let snakeDirection = 'right';
let snakeNextDirection = 'right';
let snakeFoodPos = null;
let snakeIntervalId = null;
let snakeGameScore = 0;
let snakeGameHighScore = 0;
let snakeIsOver = false;
const SNAKE_TICK_MS = 150;

windowHooks['window-snake'] = {
  // New game on first open or after a crash; otherwise stay paused until the next key press
  show: () => (!snakeArr.length || snakeIsOver ? initSnake() : document.getElementById('snakeGrid').focus()),
  hide: () => pauseSnake()
};

function pauseSnake() {
  if (snakeIntervalId) clearInterval(snakeIntervalId);
  snakeIntervalId = null;
}

function resumeSnake() {
  if (snakeIsOver || snakeIntervalId) return;
  snakeIntervalId = setInterval(snakeLoop, SNAKE_TICK_MS);
  const grid = document.getElementById('snakeGrid');
  if (grid) grid.focus();
}

function initSnake() {
  const grid = document.getElementById('snakeGrid');
  if (!grid) return;
  grid.innerHTML = '';

  // Create DOM cells
  for (let i = 0; i < snakeBoardWidth * snakeBoardHeight; i++) {
    const cell = document.createElement('div');
    cell.className = 'snake-cell bg-silver';
    grid.appendChild(cell);
  }

  snakeArr = [
    { x: 5, y: 7 },
    { x: 4, y: 7 },
    { x: 3, y: 7 }
  ];
  snakeDirection = 'right';
  snakeNextDirection = 'right';
  snakeGameScore = 0;
  snakeIsOver = false;

  const scoreEl = document.getElementById('snakeScore');
  if (scoreEl) scoreEl.innerText = pad3(0);

  spawnSnakeFood();
  renderSnake();

  // Wait for the first arrow key / swipe before moving
  pauseSnake();
  grid.focus();
}

function spawnSnakeFood() {
  while (true) {
    const x = Math.floor(Math.random() * snakeBoardWidth);
    const y = Math.floor(Math.random() * snakeBoardHeight);
    const onSnake = snakeArr.some(segment => segment.x === x && segment.y === y);
    if (!onSnake) {
      snakeFoodPos = { x, y };
      break;
    }
  }
}

function renderSnake() {
  const grid = document.getElementById('snakeGrid');
  const cells = grid.children;
  if (cells.length === 0) return;

  // clear all
  for (let i = 0; i < cells.length; i++) {
    cells[i].className = 'snake-cell bg-silver';
  }

  // draw food
  if (snakeFoodPos) {
    const fIdx = snakeFoodPos.y * snakeBoardWidth + snakeFoodPos.x;
    if (cells[fIdx]) cells[fIdx].classList.add('snake-food');
  }

  // draw snake
  for (let i = 0; i < snakeArr.length; i++) {
    const seg = snakeArr[i];
    const idx = seg.y * snakeBoardWidth + seg.x;
    if (cells[idx]) {
      if (i === 0) cells[idx].classList.add('snake-head');
      else cells[idx].classList.add('snake-body');
    }
  }
}

function snakeLoop() {
  snakeDirection = snakeNextDirection;
  const head = Object.assign({}, snakeArr[0]);

  if (snakeDirection === 'right') head.x++;
  else if (snakeDirection === 'left') head.x--;
  else if (snakeDirection === 'up') head.y--;
  else if (snakeDirection === 'down') head.y++;

  // Check collisions wall
  if (head.x < 0 || head.x >= snakeBoardWidth || head.y < 0 || head.y >= snakeBoardHeight) {
    return gameOverSnake();
  }
  // Check collision self
  for (let i = 0; i < snakeArr.length; i++) {
    if (head.x === snakeArr[i].x && head.y === snakeArr[i].y) {
      return gameOverSnake();
    }
  }

  snakeArr.unshift(head);

  // Check food
  if (snakeFoodPos && head.x === snakeFoodPos.x && head.y === snakeFoodPos.y) {
    snakeGameScore += 10;
    const scoreEl = document.getElementById('snakeScore');
    if (scoreEl) scoreEl.innerText = pad3(snakeGameScore);
    if (snakeGameScore > snakeGameHighScore) {
      snakeGameHighScore = snakeGameScore;
      const highEl = document.getElementById('snakeHigh');
      if (highEl) highEl.innerText = pad3(snakeGameHighScore);
    }
    spawnSnakeFood();
  } else {
    snakeArr.pop();
  }

  renderSnake();
}

function gameOverSnake() {
  pauseSnake();
  snakeIsOver = true;
  alert('Snake.exe CRASH! Final Score: ' + snakeGameScore);
}

function handleSnakeKey(e) {
  if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && snakeDirection !== 'down') snakeNextDirection = 'up';
  if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && snakeDirection !== 'up') snakeNextDirection = 'down';
  if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && snakeDirection !== 'right') snakeNextDirection = 'left';
  if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && snakeDirection !== 'left') snakeNextDirection = 'right';
  e.preventDefault();
  resumeSnake();
}

// Mobile swipe support for Snake
let touchStartX = null;
let touchStartY = null;

const snakeGridEl = document.getElementById('snakeGrid');
if (snakeGridEl) {
  snakeGridEl.addEventListener('touchstart', function (e) {
    if (e.touches.length > 0) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      e.preventDefault();
    }
  }, { passive: false });

  snakeGridEl.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

  snakeGridEl.addEventListener('touchend', function (e) {
    if (touchStartX === null || touchStartY === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;

    const dx = touchEndX - touchStartX;
    const dy = touchEndY - touchStartY;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 30 && snakeDirection !== 'left') snakeNextDirection = 'right';
      else if (dx < -30 && snakeDirection !== 'right') snakeNextDirection = 'left';
    } else {
      if (dy > 30 && snakeDirection !== 'up') snakeNextDirection = 'down';
      else if (dy < -30 && snakeDirection !== 'down') snakeNextDirection = 'up';
    }
    resumeSnake();
    touchStartX = null;
    touchStartY = null;
  }, { passive: false });
}

// ==================================
//         COMMAND PROMPT LOGIC
// ==================================
const cmdInput = document.getElementById('cmd-input');
const cmdOutput = document.getElementById('cmd-output');
const cmdContainer = document.getElementById('cmd-container');
let currentPath = "C:\\WINDOWS>";

if (cmdInput) {
  cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      const val = this.value.trim();
      this.value = '';

      // Print command
      const cmdLine = document.createElement('div');
      cmdLine.innerText = currentPath + val;
      cmdOutput.appendChild(cmdLine);

      processCommand(val);

      // Scroll to bottom
      if (cmdContainer) {
        cmdContainer.scrollTop = cmdContainer.scrollHeight;
      }
    }
  });
}

function processCommand(cmd) {
  if (!cmd) return;

  let args = cmd.split(' ');
  let command = args[0].toLowerCase();

  let output = '';

  switch (command) {
    case 'help':
      output = `Supported commands:
HELP    - Provides Help information for Windows commands.
DIR     - Displays a list of files and subdirectories in a directory.
ECHO    - Displays messages.
CLS     - Clears the screen.
DATE    - Displays the date.
TIME    - Displays the system time.
EXIT    - Quits the CMD.EXE program (command interpreter).`;
      break;
    case 'dir':
      output = ` Volume in drive C is WINDOWS98
 Volume Serial Number is 1F5Q-0418
 Directory of C:\\WINDOWS
 
03/03/2026  01:29 PM    <DIR>          .
03/03/2026  01:29 PM    <DIR>          ..
03/03/2026  10:14 AM    <DIR>          SYSTEM
03/03/2026  10:14 AM    <DIR>          SYSTEM32
03/03/2026  11:22 AM             1,452 NOTEPAD.EXE
03/03/2026  11:22 AM             2,185 CALC.EXE
03/03/2026  01:25 PM               402 CONFIG.SYS
               3 File(s)          4,039 bytes
               4 Dir(s)   2,147,483,648 bytes free`;
      break;
    case 'echo':
      output = args.slice(1).join(' ');
      break;
    case 'cls':
    case 'clear':
      cmdOutput.innerHTML = '';
      return;
    case 'date':
      let today = new Date();
      output = `The current date is: ${today.toLocaleDateString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/,/g, '')}`;
      break;
    case 'time':
      let now = new Date();
      output = `The current time is: ${now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 2 })}`;
      break;
    case 'exit':
      closeWindow('window-cmd');
      return;
    default:
      output = `'${command}' is not recognized as an internal or external command,
operable program or batch file.`;
  }

  if (output) {
    const outDiv = document.createElement('div');
    outDiv.style.whiteSpace = 'pre-wrap';
    outDiv.innerText = output;
    cmdOutput.appendChild(outDiv);
  }

  const br = document.createElement('br');
  cmdOutput.appendChild(br);
}
