// What the browser says about the battery, if it says anything. `now` is null
// when it does not. Nothing here leaves the page.
import { Emitter } from '../core/util.js';

export function watchBattery() {
  const out = new Emitter(); out.now = null;
  navigator.getBattery?.().then((b) => {
    // A desktop computer reports a full battery that never runs down.
    const read = () => { out.now = b.charging && b.level === 1 && b.chargingTime === 0 && !out.now ? null : { charging: b.charging, level: b.level, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime }; out.emit('change'); };
    for (const t of ['chargingchange', 'levelchange', 'chargingtimechange', 'dischargingtimechange']) b.addEventListener(t, read);
    read();
  }).catch(() => {});
  return out;
}
