'use strict';

const assert = require('node:assert/strict');

// Original guide values. Use 0x3800 for a slower fall.
// Horizontal knockback is independent of gravity.
const gravity = {
  shared: 0x4000,
  rocketman: 0x4000,
  zamza: 0x4000,
  robot: 0x4000,
  shiva: 0x4000,
};
const horizontalRecoil = 2;

module.exports = function adjustGravity(rom, values = gravity, recoil = horizontalRecoil) {
  const juggle = rom.readUInt32BE(0xe964) === 0x4eb8541a;
  const locations = {
    shared: juggle ? 0xe9aa : 0xe9a6,
    rocketman: 0x1a114, zamza: 0x17c8c, robot: 0x1ddfe, shiva: 0x1ff7e,
  };
  for (const [name,p] of Object.entries(locations)) {
    assert.equal(rom.toString('hex',p-4,p+4),'06aa00004000002e',name);
    const value = values[name] ?? gravity[name];
    assert.ok(Number.isInteger(value) && value > 0 && value <= 0xffff,name);
    rom.writeUInt16BE(value,p);
  }
  const startOffset = rom.toString('hex',0x54c8,0x54ce)==='4eb900290700' ? 0x290700 : 0x54c8;
  assert.equal(rom.toString('hex',startOffset,startOffset+6),'357c00020092');
  assert.ok(Number.isInteger(recoil) && recoil >= 0 && recoil <= 255);
  rom[startOffset+3] = recoil;
};
