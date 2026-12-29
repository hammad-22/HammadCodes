// What the buttons and sticks of a game controller stand for. js/shell/gamepad.js
// presses the keys; the Game Controllers window in js/apps/hardware.js sets them.
export const PAD_KEYS = {
  '': ['(Nothing)'], up: ['Up arrow', 'ArrowUp', 'ArrowUp'], down: ['Down arrow', 'ArrowDown', 'ArrowDown'], left: ['Left arrow', 'ArrowLeft', 'ArrowLeft'], right: ['Right arrow', 'ArrowRight', 'ArrowRight'],
  space: ['Space', ' ', 'Space'], enter: ['Enter', 'Enter', 'Enter'], escape: ['Escape', 'Escape', 'Escape'], tab: ['Next control (Tab)', 'Tab', 'Tab'], z: ['Z', 'z', 'KeyZ'], x: ['X', 'x', 'KeyX'], t: ['T', 't', 'KeyT'], f: ['F', 'f', 'KeyF'], m: ['M', 'm', 'KeyM'], slash: ['/', '/', 'Slash'], period: ['. (period)', '.', 'Period'], f2: ['F2, a new game', 'F2', 'F2'], f3: ['F3, pause', 'F3', 'F3'],
};
/** The buttons in the order browsers number them, and what each does at first. */
export const PAD_BUTTONS = [['A, the lower one', 'space'], ['B, the right one', 'escape'], ['X, the left one', 'x'], ['Y, the upper one', 'enter'], ['Left bumper', 'z'], ['Right bumper', 'slash'], ['Left trigger', 'down'], ['Right trigger', 'up'], ['Back', 'f2'], ['Start', 'f3'], ['Left stick, pressed', 't'], ['Right stick, pressed', 'm'], ['Up on the pad', 'up'], ['Down on the pad', 'down'], ['Left on the pad', 'left'], ['Right on the pad', 'right']];
export const buttonName = (i) => PAD_BUTTONS[i]?.[0] || `Button ${i + 1}`;
/** The keys a map gives, with what is not in it as it was at first. */
export const keyFor = (map, i) => { const k = map[i] ?? PAD_BUTTONS[i]?.[1] ?? ''; return Object.hasOwn(PAD_KEYS, k) ? k : ''; };
/** The keys that are down now, for one controller. `dead` is how far a stick has to lean, from 0 to 1. */
export function keysDown(pad, map, dead) {
  const out = new Set(); pad.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) { const k = keyFor(map, i); if (k) out.add(k); } });
  for (const [a, low, high] of [[0, 'left', 'right'], [1, 'up', 'down']]) { const v = pad.axes[a] || 0; if (v < -dead) out.add(low); else if (v > dead) out.add(high); } return out;
}
/** A name without the numbers that browsers put around it. */
export const padName = (id) => id.replace(/\s*\((?:STANDARD GAMEPAD\s*)?(?:Vendor|vendor)[^)]*\)/g, '').replace(/^[\da-f]{1,4}-[\da-f]{1,4}-/i, '').trim().slice(0, 60) || 'Game controller';
