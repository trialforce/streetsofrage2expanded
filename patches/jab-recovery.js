'use strict';

const assert = require('node:assert/strict');

module.exports = function restoreMovement(rom) {
  // Obj_Standing decrements the timer from 16 before Chk_Walk.
  // Range 0 to 15 frames. The original value is 15.
  const lockout = 4;
  assert.ok(Number.isInteger(lockout) && lockout >= 0 && lockout <= 15);
  const limit = 15 - lockout;
  const checks = [
    [0xc06c, '4a2a009e66000076'], // right
    [0xc09a, '4a2a009e6648'],     // left
    [0xc0ae, '4a2a009e6634'],     // up and down
  ];
  // All three checks share this routine. BHI tests whether the timer
  // exceeds the limit or the original TST.B returned a nonzero result.
  const routine = 0x2801c8;
  const code = Buffer.from([
    '302a009c',     // move.w ComboCount(a2),d0
    '5540',         // subq.w #2,d0
    '0c400002',     // cmpi.w #2,d0 (original counter 2 or 4)
    '6208',         // bhi.s normal
    '0c2a000'+limit.toString(16)+'009e', // cmpi.b #limit,ComboCountTimer(a2)
    '4e75',
    '4a2a009e',     // normal: tst.b ComboCountTimer(a2)
    '4e75',
  ].join(''),'hex');
  // running.js skips eight bytes in Init_Run. Use six for the long jump.
  assert.equal(rom.toString('hex',0xbea8,0xbeb2),'60080006000c66000096');
  assert.ok(rom.subarray(routine,routine+code.length).equals(Buffer.alloc(code.length,0xff)));
  rom.writeUInt16BE(0x4ef9,0xbeaa);
  rom.writeUInt32BE(routine,0xbeac);
  code.copy(rom,routine);
  for (const [offset,original] of checks) {
    assert.equal(rom.toString('hex',offset,offset+original.length/2),original);
    rom.writeUInt16BE(0x6100,offset); // bsr.w $BEAA
    rom.writeInt16BE(0xbeaa-(offset+2),offset+2);
    rom[offset+4] = 0x62; // replace BNE with BHI and keep the original destination
  }
};
