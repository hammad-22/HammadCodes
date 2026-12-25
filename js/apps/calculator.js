import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { Calculator } from '../core/calc-engine.js';

const ROWS = [['MC', '7', '8', '9', '/', 'sqrt'], ['MR', '4', '5', '6', '*', '%'], ['MS', '1', '2', '3', '-', '1/x'], ['M+', '0', '+/-', '.', '+', '=']];
const NAMES = { MC: 'Memory clear', MR: 'Memory recall', MS: 'Memory store', 'M+': 'Memory add', '/': 'Divide', '*': 'Multiply', '-': 'Subtract', '+': 'Add', '=': 'Equals', sqrt: 'Square root', '%': 'Percent', '1/x': 'Reciprocal', '+/-': 'Change sign', '.': 'Decimal point', Back: 'Backspace', CE: 'Clear entry', C: 'Clear' };
const FACE = { '/': '÷', '*': '×', '-': '−', sqrt: '√', Back: 'Backspace' };
const KEYS = { Enter: '=', '=': '=', Backspace: 'Back', Delete: 'CE', Escape: 'C', ',': '.', x: '*', X: '*', '@': 'sqrt', r: '1/x', R: '1/x', F9: '+/-' };

register({
  id: 'calculator', name: 'Calculator', icon: 'calculator', category: 'Accessories', width: 292, height: 282, resizable: false, keywords: 'math add',
  open(win, args, os) {
    const c = new Calculator();
    let group = false;
    const screen = h('output', { class: 'calc-screen selectable', 'aria-live': 'polite', 'aria-label': 'Display' });
    const mem = h('span', { class: 'calc-mem', 'aria-hidden': 'true' });
    const shown = () => (c.error ? c.error : group && !c.display.includes('e') ? c.display.replace(/^(-?\d+)/, (d) => d.replace(/\B(?=(\d{3})+(?!\d))/g, ',')) : c.display);
    const paint = () => { screen.textContent = shown(); screen.classList.toggle('long', shown().length > 15); mem.textContent = c.memory ? 'M' : ''; mem.title = c.memory ? `Memory: ${c.memory}` : 'Memory is empty'; };
    const press = (k) => { c.press(k); paint(); };
    const key = (k) => h('button', { type: 'button', class: `calc-key${/^[0-9.]$|^\+\/-$/.test(k) ? '' : k.startsWith('M') && k.length === 2 ? ' mem' : ' op'}`, 'aria-label': NAMES[k] || k, dataset: { k }, onclick: () => press(k) }, FACE[k] || k);
    const paste = async () => { try { const t = (await navigator.clipboard.readText()).replace(/[,\s]/g, ''); if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) throw new Error(); press('CE'); for (const ch of t.replace('-', '').slice(0, 17)) c.press(ch); if (t.startsWith('-')) c.press('+/-'); paint(); } catch { os.dialogs.alert({ title: 'Calculator', text: 'There is no number on the clipboard that Calculator can read.', owner: win }); } };
    const copy = () => navigator.clipboard?.writeText(c.display).catch(() => os.dialogs.error('This browser did not allow copying.', 'Calculator', win));
    win.setMenu(() => [
      { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', action: copy }, { label: '&Paste', shortcut: 'Ctrl+V', action: paste }] },
      { label: '&View', items: [{ label: '&Digit Grouping', checked: group, action: () => { group = !group; paint(); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.keys({ 'Mod+C': copy, 'Mod+V': paste });
    win.scope.on(win.el, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('.menubar,.titlebar')) return;
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.calc-key') && e.target.matches(':focus-visible') && e.key === ' ') return;
      const k = KEYS[e.key] || (/^[0-9.+\-*/%]$/.test(e.key) ? e.key : null);
      if (!k) return;
      e.preventDefault();
      press(k);
      const b = win.body.querySelector(`[data-k="${CSS.escape(k)}"]`);
      b?.classList.add('down');
      win.scope.timeout(() => b?.classList.remove('down'), 110);
    });
    win.body.append(h('div', { class: 'calc', tabIndex: -1, 'data-autofocus': '' }, screen, h('div', { class: 'calc-top' }, mem, key('Back'), key('CE'), key('C')), h('div', { class: 'calc-grid' }, ROWS.flat().map(key))));
    paint();
  },
});
