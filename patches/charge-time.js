'use strict';

// Originally 60 frames. Release B to attack.
const frames = 36;

module.exports = function chargeTime(rom) {
  if (!Number.isInteger(frames) || frames < 1 || frames > 255) {
    throw new Error('B charge must be between 1 and 255 frames.');
  }
  // Chk_BbuttonHeld checks the same counter while holding B and on release.
  for (const offset of [0x856, 0x88c]) {
    if (rom.toString('hex', offset, offset + 6) !== '0c2a003c0058') {
      throw new Error('Unexpected charge comparison at $' + offset.toString(16));
    }
    rom[offset + 3] = frames;
  }
};
