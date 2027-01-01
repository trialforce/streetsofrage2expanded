'use strict';

// Air Combo Guide by Dha Lau Hoo (Da Lao Hu) for US SOR2.
const assert = require('node:assert/strict');

module.exports = function juggle(rom) {
  let freeOffset = 0x1f4bc0;
  function replace(p, before, after) {
    assert.equal(before.length, after.length);
    assert.equal(rom.toString('hex',p,p+before.length/2),before,
      'Unexpected code at $'+p.toString(16));
    rom.write(after,p,'hex');
  }
  const address = p => p.toString(16).padStart(8,'0');
  const jmp = p => '4ef9'+address(p);
  function insert(hex) {
    const p = freeOffset;
    replace(p,'ff'.repeat(hex.length/2),hex);
    freeOffset += hex.length/2;
    return p;
  }

  // I. Preserve player protection (IDs 0, 2, 4 and 6).
  const fall = insert('0c6a0006000c620608aa000700494e75');
  replace(0x54b8,'08aa00070049','4eb9'+address(fall));

  // II. Disable vulnerability on landing before recovery.
  function landing(test, airborne, grounded) {
    return jmp(insert(test+'6a06'+jmp(airborne)+'08aa00070049'+jmp(grounded)));
  }
  // III. Check Chk_Hit before hitstop. The four-byte shift moves gravity
  // to $E9AA. Branches still reach their original targets.
  const pause = '4a2a004a6706532a004a4e75';
  const movement = '302a0092082a0000000f6706916a00406004d16a0040'+
    '202a002ed1aa005e06aa00004000002e6b06';
  replace(0xe964,
    pause+'082a00020048660000c8082a0003004866000118'+movement+
    '4a6a005e6a10082a0007004867064ef90000513a4e75',
    '4eb8541a'+pause+'082a00020048660000c4082a0003004866000114'+movement+
    landing('4a6a005e',0xe9b6,0xe9c2)+'082a0007004867b44ef8513a');

  // IV and V. Skip the current object and falling targets (mode $0A)
  // when checking thrown body impacts and grabs.
  for (const [p,original,next] of [
    [0x5142,'b7ca670000ca',0x5210],
    [0x52bc,'b7ca67000088',0x5348],
  ]) {
    replace(p,original,jmp(insert('b7ca670e0c6b000a00006706'+jmp(p+6)+jmp(next))));
  }

  // Custom fall routines. Rocketman already handles landing separately.
  for (const [p,ground,test] of [
    [0x1a0c6], // Rocketman
    [0x17c4a,0x17c92,'4aaa005e'], // Zamza
    [0x1ddbc,0x1de04,'4a6a005e'], // Robot
    [0x1ff3c,0x1ff84,'4aaa005e'], // Shiva
  ]) {
    replace(p,'4a2a004a6706',jmp(insert('4eb8541a4a2a004a6706'+jmp(p+6)+jmp(p+12))));
    if (ground) replace(ground,test+'6a10',landing(test,ground+6,ground+0x16));
  }
};
