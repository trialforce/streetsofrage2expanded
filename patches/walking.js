'use strict';

const factor = 1.30;
// Chk_Walk uses ObjID order. Each duration corresponds to one of six ani_Walk poses.
const fighters = [
  { name: 'Max',   speed: 256, animation: 0xf9d7e, durations: [10, 10, 10, 10, 10, 10] },
  { name: 'Axel',  speed: 320, animation: 0xfa54a, durations: [8, 8, 8, 8, 8, 8] },
  { name: 'Blaze', speed: 384, animation: 0xfaf00, durations: [8, 8, 8, 8, 8, 8] },
  { name: 'Skate', speed: 416, animation: 0xfb764, durations: [4, 5, 13, 4, 5, 12] },
];

module.exports = function speedUpWalking(rom) {
  fighters.forEach(({ name, speed, animation, durations }, i) => {
    const offset = 0xc0ea + 2 * i;
    if (rom.readUInt16BE(offset) !== speed ||
        rom.readUInt16BE(animation) !== durations.length ||
        durations.some((t, j) => rom.readUInt16BE(animation + 2 + 12 * j) !== t)) {
      throw new Error('Unexpected walking data for ' + name);
    }
    rom.writeUInt16BE(Math.round(speed * factor), offset);

    // Rounding cumulative transitions keeps cycle error within half a frame.
    let original = 0;
    let previous = 0;
    durations.forEach((duration, j) => {
      original += duration;
      const end = Math.round(original / factor);
      rom.writeUInt16BE(end - previous, animation + 2 + 12 * j);
      previous = end;
    });
  });
};
