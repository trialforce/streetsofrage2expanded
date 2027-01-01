'use strict';

const assert = require('node:assert/strict');

module.exports = function diagonalRun(rom) {
  const destination = 0x290200;
  // Both directions pass here after X movement and before the grab check.
  // Repeat the original DpadTimer write to keep running.
  const code = Buffer.from([
    '357c000200ae', // move.w #2,$ae(a2)
    '203c00000000', // move.l #verticalSpeed,d0
    '4a6a000c','6606', // tst.w ObjID(a2) / bne check
    '203c00000000', // move.l #maxVerticalSpeed,d0
    '08070008','6704','91aa0044', // up: sub.l d0,Y_Inertia(a2)
    '08070009','6704','d1aa0044', // down: add.l d0,Y_Inertia(a2)
    '4e75',
  ].join(''),'hex');
  assert.ok(rom.subarray(destination,destination+code.length).equals(Buffer.alloc(code.length,0xff)));
  // Reuse the 16.16 fixed-point speeds from running.js.
  assert.equal(rom.readUInt32BE(0xbece),0x2800b0);
  code.writeUInt32BE(rom.readUInt32BE(0x2800b0+18) >>> 1,8);
  code.writeUInt32BE(rom.readUInt32BE(0x2800b0+8) >>> 1,20);
  code.copy(rom,destination);
  for (const p of [0xbeec,0xbf30]) {
    assert.equal(rom.toString('hex',p,p+6),'357c000200ae');
    rom.writeUInt16BE(0x4eb9,p);
    rom.writeUInt32BE(destination,p+2);
  }

  // Init_Run reaches $BF3A when neither left nor right is held.
  // Keep the animation facing direction if up or down is still held.
  const vertical = Buffer.from([
    '300702400300','6706', // move.w d7,d0 / andi.w #$300,d0 / beq stop
    '0c400300','660c',     // pressing up and down together also stops the run
    '426a00ae08aa000400484e75', // stop: clear timer and flag, rts
    '0c6a0006000c','660c', // only Skate makes a sound
    '4a2a00ae','6706',     // only on entry, before refreshing the timer
    '4eb9002800a0',
    '026a0001000e',        // preserve the facing bit
    '006a0050000e',        // ani_Run ($50 or $51)
    '4eb900290200',        // same Y movement as diagonal running, leaving X unchanged
    '4ef9000052b4',        // Chk_Grab_WhileMoving
  ].join(''),'hex');
  assert.equal(rom.toString('hex',0xbf3a,0xbf46),'426a00ae08aa000400484e75');
  assert.ok(rom.subarray(0x290240,0x290240+vertical.length).equals(Buffer.alloc(vertical.length,0xff)));
  vertical.copy(rom,0x290240);
  Buffer.from('4ef900290240','hex').copy(rom,0xbf3a);
};
