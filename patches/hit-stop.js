'use strict';

module.exports = function reduceHitStop(rom) {
  // Chk_EnemyCollision computes hitstop in D4. Damage stays in $28(a2).
  const code = Buffer.from([
    '6304',         // bls.s +4 (preserve the comparison with 8 before JSR)
    '383c0008',     // move.w #8,d4
    'b7fcfffff000', // cmpa.l #$FFFFF000,a3 (last player)
    '6302',         // bls.s +2 (preserve hitstop against another player)
    'e24c',         // lsr.w #1,d4 (halve and round down)
    '4e75',         // rts
  ].join(''), 'hex');
  const destination = 0x200040;
  if (rom.toString('hex', 0x4de8, 0x4dfa) !== '0244007fe44c58440c4400086304383c0008') {
    throw new Error('Unexpected hitstop calculation at $4DE8.');
  }
  // Free space after same-character.js allows standalone use.
  if (rom.length === 0x200000) {
    rom = Buffer.concat([rom, Buffer.alloc(0x80000, 0xff)]);
    rom.writeUInt32BE(rom.length - 1, 0x1a4);
  }
  if (!rom.subarray(destination, destination + code.length).equals(Buffer.alloc(code.length, 0xff))) {
    throw new Error('No free space for hitstop at $200040.');
  }
  code.copy(rom, destination);
  rom.writeUInt16BE(0x4eb9, 0x4df4); // absolute JSR preserves flags
  rom.writeUInt32BE(destination, 0x4df6);
  return rom;
};
