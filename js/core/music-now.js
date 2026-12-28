// What Windows Media Player is playing right now, for anything that moves to music.
let source = null;
/** `beat()` is where the song is, in beats. `level()` is how loud it is, 0 to 1. */
export const musicNow = () => source;
export function setMusic(scope, s) { source = s; scope.add(() => { if (source === s) source = null; }); }
