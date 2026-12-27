// A small map of the world, the time zones Windows lists, and where the sun is.
// The coastlines were drawn by hand for this site: longitude, latitude, longitude, latitude...
export const LAND = [
  // North and Central America
  [-168, 66, -162, 70, -156, 71, -141, 70, -128, 70, -115, 68, -108, 68, -96, 68, -94, 72, -88, 69, -82, 69, -82, 66, -87, 64, -94, 61, -94, 58, -88, 56, -82, 55, -80, 51, -79, 55, -77, 58, -78, 62, -73, 62, -70, 60, -65, 59, -61, 56, -56, 52, -60, 50, -66, 50, -70, 47, -65, 49, -64, 46, -60, 46, -66, 43, -70, 43, -70, 42, -74, 40, -76, 37, -76, 35, -81, 31, -80, 27, -81, 25, -83, 29, -85, 30, -90, 29, -97, 28, -97, 22, -94, 18, -91, 19, -90, 21, -87, 21, -88, 16, -83, 15, -83, 10, -80, 9, -77, 8, -80, 7, -85, 10, -88, 13, -95, 16, -105, 20, -109, 25, -114, 31, -114, 30, -110, 23, -115, 28, -117, 33, -121, 35, -124, 40, -124, 47, -123, 49, -128, 51, -134, 57, -140, 60, -147, 61, -152, 59, -158, 56, -164, 54, -158, 58, -162, 59, -166, 62, -161, 64],
  [-73, 78, -60, 82, -35, 83, -20, 80, -20, 74, -23, 70, -32, 68, -40, 65, -43, 60, -48, 61, -53, 67, -55, 71, -62, 76], // Greenland
  [-62, 66, -65, 63, -72, 63, -73, 65, -78, 65, -79, 70, -88, 71, -90, 74, -80, 74, -74, 72, -68, 70], // Baffin
  [-105, 73, -117, 73, -117, 70, -112, 68, -102, 69], [-90, 77, -80, 76, -78, 79, -65, 82, -78, 83, -92, 81], [-125, 72, -122, 74, -117, 75, -116, 73, -123, 71],
  [-85, 22, -78, 22.5, -74, 20, -77.500, 20, -82, 22], [-74, 20, -69, 19.5, -69, 18.3, -74, 18.3], [-59, 47.500, -56, 51.500, -53, 47, -56, 47], [-24, 65.500, -16, 66.500, -14, 65, -19, 63.500, -23, 64], // Cuba, Hispaniola, Newfoundland, Iceland
  // South America
  [-77, 8, -72, 12, -62, 10.500, -57, 6, -51, 4, -50, 0, -44, -2, -35, -6, -35, -9, -39, -13, -39, -18, -42, -23, -48, -26, -53, -33, -58, -35, -57, -38, -62, -39, -65, -42, -67, -46, -69, -51, -66, -55, -72, -54, -75, -50, -73, -42, -73, -37, -70, -28, -70, -18, -76, -14, -81, -6, -80, -2, -77, 3],
  // Europe and Asia
  [-9, 43, -9, 37, -5, 36, 0, 39, 3, 42, 7, 43.500, 11, 42, 16, 38, 18, 40, 13, 44, 14, 45.500, 19, 42, 22, 37, 24, 40, 29, 41, 26, 39, 28, 36.500, 36, 36.500, 35, 32, 34, 28, 35, 28, 39, 21, 43, 13, 52, 16, 59, 22, 56, 26, 50, 27, 48, 30, 51, 28, 57, 25, 62, 25, 67, 24, 70, 21, 73, 20, 73, 16, 77, 8, 80, 13, 80, 16, 87, 21, 91, 23, 94, 16, 97, 17, 98, 9, 103, 1.500, 104, 4, 100, 13, 105, 9, 109, 12, 106, 19, 110, 21, 117, 23.500, 122, 30, 119, 35, 122, 37, 118, 39, 121, 41, 125, 39, 127, 34.500, 129, 36, 127, 39, 135, 44, 140, 49, 140, 53, 136, 54.500, 143, 59, 155, 59, 156, 51, 162, 56, 164, 60, 178, 62.500, 180, 65, 190, 66, 180, 69, 160, 70, 140, 73, 128, 72, 113, 74, 104, 77.500, 88, 75, 80, 73, 72, 73, 68, 69, 60, 69, 54, 68.500, 44, 68, 44, 66, 40, 64.500, 34, 67, 41, 67, 26, 71, 15, 68.500, 10, 63.500, 5, 62, 5, 58.500, 8, 58, 11, 59, 13, 55.500, 16, 56.500, 19, 60, 18, 63, 24, 66, 21, 62, 23, 60, 30, 60, 23, 59, 21, 55, 14, 54, 11, 54, 10.500, 57.500, 8, 57, 8.500, 54, 4, 52, -2, 49, -5, 48.500, -1, 46, -2, 43.500],
  [-5, 50, 1, 51, 1.500, 53, -2, 56, -3, 58.500, -6, 57, -3, 54, -5, 52], [-10, 52, -6, 52, -6, 55, -10, 54], // Britain, Ireland
  [130, 31, 131, 34, 136, 35, 140, 40, 141, 41, 142, 39, 140, 35, 135, 33.500], [140, 42, 142, 45.500, 145, 43.500, 143, 42], [142, 46, 142, 54, 144, 50], // Japan, Sakhalin
  [80, 9.500, 82, 7, 80, 6], [120, 22, 121.500, 25, 121, 22], [109, 19, 110.500, 20, 110, 18.300],
  [95, 5.500, 98, 4, 106, -3, 105, -6, 100, -2], [105, -6, 114, -7, 114, -8.500, 106, -7.500], [109, 1.500, 113, 3, 117, 7, 119, 5, 116, -4, 110, -2.500], [119, 1, 125, 1.500, 121, -1, 123, -5, 120, -5.500], [120, 18, 122, 18, 124, 13, 120, 14], [122, 9, 126, 9.500, 126, 6, 122, 7], [131, -1, 138, -2, 147, -6, 150, -10.500, 143, -8.500, 138, -8, 133, -4], // Indonesia, the Philippines, New Guinea
  // Africa
  [-6, 36, 10, 37, 11, 34, 20, 31, 32, 31.500, 34, 28, 37, 20, 43, 12, 51, 12, 47, 4, 40, -3, 40, -14, 35, -20, 35, -24, 32, -28, 27, -34, 18, -34, 14, -23, 12, -15, 13, -7, 9, -1, 9, 4, 4, 6, -8, 4.500, -13, 9, -17, 14, -17, 21, -10, 30],
  [44, -16, 50, -13, 50, -16, 47, -25, 44, -24],
  // Australia, New Zealand, Antarctica
  [114, -22, 122, -18, 129, -15, 131, -12, 136, -12, 136, -15, 140, -17.500, 142, -11, 146, -19, 153, -26, 153, -31, 150, -37, 146, -39, 140, -38, 136, -34, 131, -31.500, 124, -33, 118, -35, 115, -34], [145, -41, 148, -41, 147, -43.500], [173, -35, 178, -38, 175, -41.500], [172, -41, 174, -42, 169, -47, 167, -46],
  [-180, -78, -150, -77, -120, -74, -100, -73, -75, -73, -58, -63, -62, -74, -40, -78, -10, -71, 40, -69, 90, -66, 140, -67, 170, -72, 180, -78, 180, -90, -180, -90],
];
const SEAS = [[47, 45, 53, 47, 52, 42, 54, 37, 50, 37.500, 49, 41], [28, 44, 32, 46.500, 39, 47, 38, 44.500, 41, 41.500, 34, 42, 29, 41.300], [-92, 47, -85, 48, -82, 45, -79, 43, -83, 42, -87, 42, -87, 45.500]]; // the Caspian, the Black Sea, the Great Lakes

/** The zones Windows lists: name, the browser's name for it, longitude and latitude of the first city. */
export const CITIES = [
  ['Midway Island, Samoa', 'Pacific/Pago_Pago', -171, -14], ['Hawaii', 'Pacific/Honolulu', -158, 21], ['Alaska', 'America/Anchorage', -150, 61], ['Pacific Time (US & Canada); Tijuana', 'America/Los_Angeles', -118, 34],
  ['Arizona', 'America/Phoenix', -112, 33], ['Chihuahua', 'America/Chihuahua', -106, 29], ['Mountain Time (US & Canada)', 'America/Denver', -105, 40],
  ['Central America', 'America/Guatemala', -90, 15], ['Central Time (US & Canada)', 'America/Chicago', -88, 42], ['Mexico City, Monterrey', 'America/Mexico_City', -99, 19], ['Saskatchewan', 'America/Regina', -105, 50],
  ['Bogota, Lima, Quito', 'America/Bogota', -74, 5], ['Eastern Time (US & Canada)', 'America/New_York', -74, 41], ['Indiana (East)', 'America/Indiana/Indianapolis', -86, 40],
  ['Atlantic Time (Canada)', 'America/Halifax', -64, 45], ['Caracas', 'America/Caracas', -67, 10], ['La Paz', 'America/La_Paz', -68, -16], ['Santiago', 'America/Santiago', -71, -33], ['Newfoundland', 'America/St_Johns', -53, 47.500],
  ['Brasilia', 'America/Sao_Paulo', -48, -16], ['Buenos Aires', 'America/Argentina/Buenos_Aires', -58, -35], ['Greenland', 'America/Nuuk', -52, 64], ['Mid-Atlantic', 'Atlantic/South_Georgia', -37, -54], ['Azores', 'Atlantic/Azores', -26, 38], ['Cape Verde Is.', 'Atlantic/Cape_Verde', -24, 15],
  ['Casablanca', 'Africa/Casablanca', -8, 33], ['Monrovia, Reykjavik', 'Atlantic/Reykjavik', -22, 64], ['Dublin', 'Europe/Dublin', -6, 53], ['Edinburgh, Lisbon, London', 'Europe/London', 0, 51.500],
  ['Amsterdam, Berlin, Bern, Rome, Stockholm, Vienna', 'Europe/Berlin', 13, 52], ['Belgrade, Bratislava, Budapest, Ljubljana, Prague', 'Europe/Budapest', 19, 47], ['Brussels, Copenhagen, Madrid, Paris', 'Europe/Paris', 2, 49], ['Sarajevo, Skopje, Warsaw, Zagreb', 'Europe/Warsaw', 21, 52], ['West Central Africa', 'Africa/Lagos', 3, 6.500],
  ['Athens', 'Europe/Athens', 24, 38], ['Bucharest', 'Europe/Bucharest', 26, 44], ['Cairo', 'Africa/Cairo', 31, 30], ['Harare, Pretoria', 'Africa/Harare', 31, -18], ['Helsinki, Kyiv, Riga, Sofia, Tallinn, Vilnius', 'Europe/Helsinki', 25, 60], ['Jerusalem', 'Asia/Jerusalem', 35, 32],
  ['Istanbul', 'Europe/Istanbul', 29, 41], ['Baghdad', 'Asia/Baghdad', 44, 33], ['Kuwait, Riyadh', 'Asia/Riyadh', 47, 25], ['Moscow, St. Petersburg', 'Europe/Moscow', 38, 56], ['Nairobi', 'Africa/Nairobi', 37, -1], ['Tehran', 'Asia/Tehran', 51, 36],
  ['Abu Dhabi, Muscat', 'Asia/Dubai', 55, 25], ['Baku', 'Asia/Baku', 50, 40], ['Tbilisi', 'Asia/Tbilisi', 45, 42], ['Yerevan', 'Asia/Yerevan', 44.500, 40], ['Kabul', 'Asia/Kabul', 69, 34.500], ['Ekaterinburg', 'Asia/Yekaterinburg', 61, 57], ['Islamabad, Karachi', 'Asia/Karachi', 67, 25], ['Tashkent', 'Asia/Tashkent', 69, 41],
  ['Chennai, Kolkata, Mumbai, New Delhi', 'Asia/Kolkata', 77, 29], ['Sri Jayawardenepura', 'Asia/Colombo', 80, 7], ['Kathmandu', 'Asia/Kathmandu', 85, 28], ['Astana, Almaty', 'Asia/Almaty', 77, 43], ['Astana, Dhaka', 'Asia/Dhaka', 90, 24], ['Yangon (Rangoon)', 'Asia/Yangon', 96, 17],
  ['Bangkok, Hanoi, Jakarta', 'Asia/Bangkok', 100.500, 14], ['Novosibirsk', 'Asia/Novosibirsk', 83, 55], ['Krasnoyarsk', 'Asia/Krasnoyarsk', 93, 56], ['Beijing, Chongqing, Hong Kong, Urumqi', 'Asia/Shanghai', 116, 40], ['Irkutsk', 'Asia/Irkutsk', 104, 52], ['Ulaan Bataar', 'Asia/Ulaanbaatar', 107, 48], ['Kuala Lumpur, Singapore', 'Asia/Singapore', 104, 1], ['Perth', 'Australia/Perth', 116, -32], ['Taipei', 'Asia/Taipei', 121.500, 25],
  ['Osaka, Sapporo, Tokyo', 'Asia/Tokyo', 140, 36], ['Seoul', 'Asia/Seoul', 127, 37.500], ['Yakutsk', 'Asia/Yakutsk', 130, 62], ['Adelaide', 'Australia/Adelaide', 139, -35], ['Darwin', 'Australia/Darwin', 131, -12.500], ['Brisbane', 'Australia/Brisbane', 153, -27], ['Canberra, Melbourne, Sydney', 'Australia/Sydney', 151, -34], ['Guam, Port Moresby', 'Pacific/Port_Moresby', 147, -9.500], ['Hobart', 'Australia/Hobart', 147, -43], ['Vladivostok', 'Asia/Vladivostok', 132, 43],
  ['Magadan', 'Asia/Magadan', 151, 60], ['Solomon Is., New Caledonia', 'Pacific/Noumea', 166, -22], ['Auckland, Wellington', 'Pacific/Auckland', 175, -37], ['Fiji, Marshall Is.', 'Pacific/Fiji', 178, -18], ['Kamchatka', 'Asia/Kamchatka', 159, 53], ["Nuku'alofa", 'Pacific/Tongatapu', -175, -21],
];
export const cityOf = (zone) => CITIES.find((c) => c[1] === zone) || null;

/** Minutes ahead of Greenwich at a moment. */
export function offsetAt(zone, when = Date.now()) {
  const at = Math.floor(when / 1000) * 1000, p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at).map((x) => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at) / 60000);
}
const pair = (zone, when) => { const y = new Date(when).getUTCFullYear(); return [offsetAt(zone, Date.UTC(y, 0, 1)), offsetAt(zone, Date.UTC(y, 6, 1))]; };
/** The offset outside daylight saving time. */
export const standardOffset = (zone, when = Date.now()) => Math.min(...pair(zone, when));
export const hasDaylight = (zone, when = Date.now()) => { const [a, b] = pair(zone, when); return a !== b; };
export const offsetText = (m) => `${m < 0 ? '-' : '+'}${String(Math.floor(Math.abs(m) / 60)).padStart(2, '0')}:${String(Math.abs(m) % 60).padStart(2, '0')}`;
/** What to hand to Intl: the zone, or its standard time all year when daylight saving is turned off. */
export function clockZone(zone, daylight) {
  if (daylight || !hasDaylight(zone)) return zone || undefined;
  const fixed = offsetText(standardOffset(zone)); try { new Intl.DateTimeFormat('en', { timeZone: fixed }); return fixed; } catch { return zone || undefined; } // older browsers know zones by name only
}

/** The place where the sun is overhead, near enough for a map this small. */
export function sunAt(when = Date.now()) {
  const d = new Date(when), day = (when - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5, a = 2 * Math.PI * (day - 81) / 365, late = 9.87 * Math.sin(2 * a) - 7.53 * Math.cos(a) - 1.5 * Math.sin(a);
  const lon = 180 - (d.getUTCHours() * 60 + d.getUTCMinutes() + late) / 4;
  return { lat: 23.44 * Math.sin(a), lon: ((lon + 540) % 360) - 180 };
}
export function isDay(lon, lat, sun) { const r = Math.PI / 180; return Math.sin(lat * r) * Math.sin(sun.lat * r) + Math.cos(lat * r) * Math.cos(sun.lat * r) * Math.cos((lon - sun.lon) * r) > 0; }
export const wrap = (lon) => ((lon % 360) + 540) % 360 - 180;
/** The listed place nearest to a point on the map. */
export const nearest = (lon, lat) => CITIES.reduce((best, c) => { const d = Math.hypot(wrap(c[2] - lon) * Math.cos(lat * Math.PI / 180), c[3] - lat); return d < best.d ? { c, d } : best; }, { d: Infinity }).c;

/** Draws the map with `middle`, a longitude, in its center. */
export function drawWorld(g, w, h, { middle = 0, band = null, spot = null, when = Date.now() }) {
  const x = (lon) => (lon - middle + 180) * w / 360, y = (lat) => (90 - lat) * h / 180, sun = sunAt(when);
  const shape = (p, by) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(x(p[i] + by), y(p[i + 1])); g.closePath(); g.fill(); };
  const paint = (sea, land) => { g.fillStyle = sea; g.fillRect(0, 0, w, h); for (const by of [-360, 0, 360]) { g.fillStyle = land; for (const p of LAND) shape(p, by); g.fillStyle = sea; for (const p of SEAS) shape(p, by); } };
  paint('#2a5fb4', '#5fa04a');
  if (band !== null) { g.save(); g.beginPath(); for (const by of [-360, 0, 360]) g.rect(x(band - 7.5 + by), 0, w / 24, h); g.clip(); paint('#4f8be0', '#a5d56a'); g.restore(); }
  g.fillStyle = 'rgba(4, 10, 40, .42)'; const step = Math.max(1, w / 180); // night
  for (let px = 0; px < w; px += step) { const lon = wrap((px + step / 2) * 360 / w - 180 + middle); let from = null; for (let py = 0; py <= h; py += step) { const dark = py < h && !isDay(lon, 90 - (py + step / 2) * 180 / h, sun); if (dark && from === null) from = py; if (!dark && from !== null) { g.fillRect(px, from, step, py - from); from = null; } } }
  if (spot) { const px = x(middle + wrap(spot[0] - middle)), py = y(spot[1]), r = w / 90; g.beginPath(); g.arc(px, py, r, 0, 7); g.fillStyle = '#e33b1f'; g.fill(); g.lineWidth = r / 2.5; g.strokeStyle = '#fff'; g.stroke(); }
}
