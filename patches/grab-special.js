'use strict';

const assert = require('node:assert/strict');

module.exports = function grabSpecial(rom) {
  // Obj_BackGrab has checked the grab, HP and A button. A3 is the target.
  assert.equal(rom.toString('hex',0xcc5a,0xcc68),'0c6a00080080633408070006672e');
  assert.equal(rom.toString('hex',0xcbd6,0xcbde),'0807000a6706426a');
  assert.equal(rom.toString('hex',0xcc68,0xcc74),'026a0001000e006a0046000e');
  // Both defensive specials release the target the same way.
  assert.ok(rom.subarray(0xcc1a,0xcc48).equals(rom.subarray(0xcc68,0xcc96)));
  Buffer.from([
    'b7fcfffff000', // cmpa.l #P2,a3
    '63aa',         // bls.s $CC1A allows only defense against another player
    '6000ff64',     // bra.w $CBD6 checks direction as in a front grab
  ].join(''),'hex').copy(rom,0xcc68);
};
