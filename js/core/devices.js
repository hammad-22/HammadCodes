// Which speakers and which microphone this page uses. The browser keeps the
// names of the devices to itself until a visitor allows the microphone.
import { settings } from './settings.js';

const media = () => navigator.mediaDevices;
export const canChooseSpeaker = () => 'setSinkId' in (globalThis.AudioContext || class {}).prototype;
/** Every device as { kind, id, name }. Without permission the ids and names are empty. */
export async function listDevices() { try { return (await media().enumerateDevices()).map((d) => ({ kind: d.kind, id: d.deviceId, name: d.label })); } catch { return []; } }
/** Opens the chosen microphone, or the computer's own when that one is gone. Throws an Error to show as it is. */
export async function microphone(more = {}, id = settings.get('micId')) {
  if (!media()?.getUserMedia) throw new Error('This browser does not let pages use a microphone here.');
  const audio = id ? { ...more, deviceId: { ideal: id } } : Object.keys(more).length ? more : true;
  try { return await media().getUserMedia({ audio }); } catch (e) { throw new Error(e.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone is not available, or permission was not given.', { cause: e }); }
}
/** Asks for the microphone only to learn the names. Resolves to what went wrong, or ''. */
export async function findDevices() { try { (await microphone()).getTracks().forEach((t) => t.stop()); return ''; } catch (e) { return e.message; } }
