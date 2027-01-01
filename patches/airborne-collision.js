'use strict';

const assert = require('node:assert/strict');

module.exports = function airborneCollision(rom) {
  // A3 points to the target. P1 and P2 occupy $FFFFEF00 and $FFFFF000.
  // Keep the actual airborne position and reduce height only for players.
  function install(p,before,destination,routine) {
    assert.equal(rom.toString('hex',p,p+before.length/2),before);
    const code=Buffer.from(routine,'hex');
    assert.ok(rom.subarray(destination,destination+code.length).every(x=>x===255));
    code.copy(rom,destination);
    rom.writeUInt16BE(0x4eb9,p);
    rom.writeUInt32BE(destination,p+2);
    rom.writeUInt16BE(0x6000+(before.length/2-8),p+6);
  }

  // Chk_EnemyCollision already has the foot position in D3. Leave the
  // enemy attack check against players at $504A unchanged.
  install(0x4d8c,'4a6b005e6708302b0068e2489640',0x291d00,
    'b7fcfffff000620e'+'4a6b005e6708302b0068e2489640'+'4e75');

  // Thrown weapons. Add the second half of the target's height to D1.
  install(0x4c12,'4a6b005e6604d26b0068',0x291d20,
    'b7fcfffff0006206'+'4a6b005e6604d26b0068'+'4e75');
};
