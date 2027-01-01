'use strict';

const assert = require('node:assert/strict');

// Steering percentage on both axes. Momentum does not accumulate.
const percent = 20;

module.exports = function airControl(rom) {
  assert.equal(rom.toString('hex',0xc1b0,0xc1b6),'4ef9002903c0');
  assert.equal(rom.toString('hex',0x2903c0,0x2903ca),'202a002a0c8000020000');
  assert.ok(Number.isInteger(percent) && percent >= 0 && percent <= 100);
  const adjustment = limit => Math.round(limit*percent/100).toString(16).padStart(8,'0');
  const common = rom.readUInt32BE(0xc1c2);
  const runningSpeed = rom.readUInt32BE(0x2903de);
  assert.equal(common,0x20000);
  assert.equal(runningSpeed,0x30000);

  // Obj_Jump already marked the attack in bit 1 of $48, including the knee.
  // Adjust only this frame's X displacement. The next routine reloads D0
  // and applies the original trajectory without changing facing direction.
  const code = Buffer.from([
    '082a00010048','662e', // btst #1,$48(a2) / bne resume
    '202a002a','0c8000020000','6c08', // same condition as running-jump.js
    '203c'+adjustment(common),'6006',
    '203c'+adjustment(runningSpeed),
    '0807000b','6704','d1aa0040', // right: add.l d0,$40(a2)
    '0807000a','6704','91aa0040', // left: sub.l d0,$40(a2)
    '4ef9002903c0', // resume: normal or boosted jump
  ].join(''),'hex');
  const destination = 0x290500;
  assert.ok(rom.subarray(destination,destination+code.length).equals(Buffer.alloc(code.length,0xff)));
  code.copy(rom,destination);
  rom.writeUInt32BE(destination,0xc1b2);
};

module.exports.percent = percent;
