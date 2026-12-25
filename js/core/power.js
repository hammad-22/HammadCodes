// Power schemes, and what an idle computer should do next. No DOM.
export const WAITS = [0, 1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60, 120, 180];
export const waitName = (m) => (m === 0 ? 'Never' : m < 60 ? `After ${m} min${m === 1 ? '' : 's'}` : `After ${m / 60} hour${m === 60 ? '' : 's'}`);
export const POWER_SCHEMES = [{ id: 'home', name: 'Home/Office Desk', monitor: 20, standby: 0 }, { id: 'laptop', name: 'Portable/Laptop', monitor: 15, standby: 30 }, { id: 'show', name: 'Presentation', monitor: 0, standby: 0 }, { id: 'always', name: 'Always On', monitor: 20, standby: 0 }, { id: 'battery', name: 'Max Battery', monitor: 2, standby: 5 }];
/** The scheme two times belong to, keeping the one already named when it fits. */
export const schemeFor = (monitor, standby, named) => { const fits = POWER_SCHEMES.filter((s) => s.monitor === monitor && s.standby === standby); return (fits.find((s) => s.id === named) || fits[0])?.id || 'custom'; };
/** 'standby', 'monitor' or null for this many idle minutes. */
export const idleStep = (minutes, monitor, standby) => (standby && minutes >= standby ? 'standby' : monitor && minutes >= monitor ? 'monitor' : null);
export function batteryText({ charging, level, chargingTime, dischargingTime }) {
  const p = `${Math.round(level * 100)}%`, t = charging ? chargingTime : dischargingTime, left = Number.isFinite(t) && t > 0 ? `${Math.floor(t / 3600) ? `${Math.floor(t / 3600)} hr ` : ''}${Math.round((t % 3600) / 60)} min` : '';
  return charging ? (level >= 1 ? `On AC power, fully charged` : `${p} charged, charging${left ? `, full in ${left}` : ''}`) : `${left ? `${left} (${p}) remaining` : `${p} remaining`}`;
}
