'use strict';

const assert = require('node:assert/strict');
const gracePeriod = 4; // neutral frames allowed during a reversal

module.exports = function resumeRun(rom) {
  assert.ok(Number.isInteger(gracePeriod) && gracePeriod>=0 && gracePeriod<256);
  function install(p,before,destination,parts) {
    assert.equal(rom.toString('hex',p,p+before.length/2),before);
    const markers={}, jumps=[], bytes=[];
    for (const part of parts) {
      if (part.endsWith(':')) { markers[part.slice(0,-1)]=bytes.length; continue; }
      const [hex,target]=part.split(' ');
      bytes.push(...Buffer.from(hex,'hex'));
      if(target) { jumps.push([bytes.length,target]); bytes.push(0); }
    }
    const data=Buffer.from(bytes);
    for(const [i,target] of jumps) {
      const jumpTo=markers[target]-i-1;
      assert.ok(jumpTo>0 && jumpTo<=126 && jumpTo%2===0);
      data[i]=jumpTo;
    }
    assert.ok(rom.subarray(destination,destination+data.length).every(x=>x===255));
    data.copy(rom,destination);
    rom.writeUInt16BE(0x4eb9,p);
    rom.writeUInt32BE(destination,p+2);
    if(before.length===16) rom.writeUInt16BE(0x4e71,p+6);
  }

  // $FC stores each player's grace period. A continuous run wrote 2
  // to $AE on the previous step. A new direction needs no double tap.
  install(0x820,'4eb900290000',0x291500,[
    '0c520002','66 clear',           // Obj_Standing only
    '082a00040048','67 gracePeriod',
    '0c6a000200ae','66 gracePeriod',
    '12110201000f','66 keep',
    '157c'+gracePeriod.toString(16).padStart(4,'0')+'00fc',
    '60 normal',
    'gracePeriod:','4a2a00fc','67 normal',
    '532a00fc','12110201000f','67 normal',
    '08ea00040048','426a00ae','60 saveInput',
    'keep:','357c000100ae',          // value expected by running-jump.js
    'saveInput:','15410052','422a00fc','4e75',
    'clear:','422a00fc',
    'normal:','4ef900290000',
  ]);

  // Save the jump origin in $FD before Init_Jump computes momentum.
  // Vertical and short runs count even without a 16 px run-up.
  install(0xbdb6,'3007e0481540004b',0x291600,[
    '426a00fc','0c6a000100ae','66 start',
    '082a00040048','67 start','50ea00fd',
    'start:','3007e0481540004b','4e75',
  ]);

  // On the last landing frame after an attack or a normal jump, reset
  // distance tracking for the next jump and preserve airborne facing.
  install(0xc24e,'08aa00020048',0x291680,[
    '08aa00020048','4a2a00fd','67 end','422a00fd',
    '3007e0480200000f','67 end',
    '15400052','08ea00040048','426a00ae','4eb900290320',
    'end:','4e75',
  ]);
};
