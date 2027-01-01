'use strict';

const assert = require('node:assert/strict');

module.exports = function grabShortcuts(rom) {
  const destination=0x291c00;
  const test='082b00040049';
  assert.equal(rom.toString('hex',0xbd2a,0xbd30),'4ef900290180');
  // A3 points to the target. Without input, pass the original BTST flags
  // to the BEQ in Obj_FrontGrab or Obj_BackGrab.
  const code=Buffer.from([
    test,'673e',                   // target already released
    'b7fcfffff000','6336',         // partner
    '082a00020049','662e',         // pending damage
    '4a38fd10','6628',             // demo
    'b5fcffffef00','6606',
    '4a38fd2b','6004',             // new P1 Y/Z press
    '4a38fd2d',                    // P2
    '6714',
    '08aa00050049','08ab00040049', // release both sides of the grab
    '584f','4ef900290180',         // reuse Y/Z priority and attacks
    test,'4e75',
  ].join(''),'hex');
  assert.ok(rom.subarray(destination,destination+code.length).every(x=>x===255));
  code.copy(rom,destination);
  for(const p of [0xca2a,0xcc4c]) {
    assert.equal(rom.toString('hex',p,p+6),test);
    rom.writeUInt16BE(0x4eb9,p);
    rom.writeUInt32BE(destination,p+2);
  }
};
