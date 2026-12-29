// The low and critical battery alarms of Power Options.
import { settings } from '../core/settings.js';
import { alarmDue } from '../core/power.js';
import { launch } from '../core/registry.js';
import { play } from '../core/sound.js';

const TEXT = { low: ['Low Battery', 'Plug your computer in soon, or save your work and turn it off.'], critical: ['Critical Battery', 'Plug your computer in now to keep from losing your work.'] };

export function installBatteryAlarms(os) {
  const rang = new Set();
  function look() {
    const b = os.battery?.now, kind = alarmDue(b, settings.get('powerAlarms'), rang); if (!kind || os.shell.state !== 'desktop') return;
    rang.add(kind); if (kind === 'critical') rang.add('low'); // one alarm at a time
    const a = settings.get('powerAlarms')[kind], [title, say] = TEXT[kind], text = `You have ${Math.round(b.level * 100)}% of battery power left. ${say}`;
    if (a.sound) play(kind === 'low' ? 'batteryLow' : 'batteryCritical');
    if (a.act === 'standby') os.shell.standBy(); else if (a.act === 'hibernate' && settings.get('hibernation')) os.shell.hibernate(); else if (a.text) os.notify({ title, icon: 'battery', text, sound: a.sound ? null : 'notify', action: () => launch('power', { tab: 'meter' }) });
  }
  os.battery?.on('change', look); settings.on('powerAlarms', look); setInterval(look, 30_000); setTimeout(look, 3000);
}
