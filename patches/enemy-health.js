'use strict';

const assert = require('node:assert/strict');

module.exports = function enemyHealth(rom) {
  // Init_Enemy already applied difficulty. D1 counts reserve bars of
  // 104 HP and D0 holds the last 8 HP block index (0 through 12).
  const base = 0x291f00;
  const code = Buffer.from(
    'd241d0405240' +             // D1 *= 2, D0 = 2*(D0+1)-1
    '0c40000d6506' +             // if D0 >= 13, move one bar into reserve
    '0440000d5241' +
    '31410082314000904e75', 'hex');
  const hud = base + code.length;
  const table = hud + 14;
  // Keep the four original markers. Show the count for larger reserves.
  const markers = Buffer.from('       :  :: :::::::   5   6   7   8   9','ascii');
  assert.ok(rom.subarray(base,table+markers.length).every(b=>b===255));
  assert.equal(rom.toString('hex',0xe112,0xe11a),'3141008231400090');
  assert.equal(rom.toString('hex',0x1e6e,0x1e78),'302a0082e54041fb0030');
  assert.deepEqual(rom.subarray(0x1ea6,0x1eba),markers.subarray(0,20));
  code.copy(rom,base);
  Buffer.from('302a0082e54041f9000000004e75','hex').copy(rom,hud);
  rom.writeUInt32BE(table,hud+8);
  markers.copy(rom,table);
  Buffer.from('4eb9000000004e71','hex').copy(rom,0xe112);
  rom.writeUInt32BE(base,0xe114);
  Buffer.from('4eb900000000d0c04e71','hex').copy(rom,0x1e6e); // adda.w d0,a0
  rom.writeUInt32BE(hud,0x1e70);
};
