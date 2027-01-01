'use strict';

const assert = require('node:assert/strict');

const heightPercent = 50; // percentage of normal jump height

module.exports = function shortHop(rom) {
  assert.ok(Number.isInteger(heightPercent) && heightPercent>0 && heightPercent<=100);
  assert.equal(rom.toString('hex',0xc11c,0xc128),'536a003a6b164ef900290680');
  assert.equal(rom.toString('hex',0xc138,0xc148),'202a002ed1aa005e06aa00004000002e');
  const gravity=rom.readInt32BE(0xc142);
  // Movement precedes gravity. Compute the impulse that reaches the
  // target percentage frame by frame in 16.16 fixed point.
  function height(v) {
    let y=0;
    for(;v>0;v-=gravity) y+=v;
    return y;
  }
  const table=Buffer.alloc(16);
  for(let i=0;i<4;i++) {
    let min=0, max=-rom.readInt32BE(0xbdf4+4*i);
    const target=height(max)*heightPercent/100;
    while(min<max) {
      const half=(min+max)>>>1;
      if(height(half)<target) min=half+1;
      else max=half;
    }
    table.writeInt32BE(-min,4*i);
  }

  // Obj_Jump checks C only during the four startup frames. Releasing
  // once selects the short impulse even if the player presses C again.
  const destination=0x291700;
  const code=Buffer.from([
    '536a003a','6b18', // subq.w #1,$3A(a2) / bmi physics
    '0807000d','660c', // btst #13,d7 / bne keep
    '302a000c','d040', // ObjID * 2
    '257b0010002e',    // move.l table(pc,d0.w),$2E(a2)
    '4ef90000c122',    // original direction selection
    '4ef90000c138',    // original physics
  ].join(''),'hex');
  const data=Buffer.concat([code,table]);
  assert.ok(rom.subarray(destination,destination+data.length).every(x=>x===255));
  data.copy(rom,destination);
  rom.writeUInt16BE(0x4ef9,0xc11c);
  rom.writeUInt32BE(destination,0xc11e);
};
module.exports.heightPercent=heightPercent;
