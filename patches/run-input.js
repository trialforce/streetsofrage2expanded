'use strict';

const assert = require('node:assert/strict');

// Maximum interval between taps in frames.
const interval = 22;

module.exports = function runInput(rom) {
  assert.ok(Number.isInteger(interval) && interval >= 2 && interval <= 255);
  assert.equal(rom.toString('hex',0x820,0x850),
    '4a6a00ae6f06536a00ae600608aa0004004812000201000c67164a6a00ae670a08ea0004004815400052357c001000ae');

  // Each player's DpadTimer stores direction in $AE and time in $AF.
  // The original word resets still clear both bytes.
  // D0 holds new presses, (A1) holds current buttons and A2 points to the player.
  const code = Buffer.from([
    // Adding a second axis while running does not count as a first tap.
    // Branch to noTap without clearing the running state.
    '082a00040048','670c', // btst #4,$48(a2) / beq normal
    '12004601c2110201000f','6632', // (~pressed & held & $f) != 0
    // Offsets below are relative to the start of normal input polling.
    '12000201000f',     // 00: move.b d0,d1 / andi.b #$0f,d1
    '672a',             // 06: beq noTap
    'b22a00ae','6612',  // 08: cmp.b $ae(a2),d1 / bne first
    '4a2a00af','670c',  // 14: tst.b $af(a2) / beq first
    '08ea00040048',     // 20: bset #4,$48(a2) (run and Blitz)
    '15400052','6006',  // 26: move.b d0,$52(a2) / bra save
    '08aa00040048',     // 32: first: bclr #4,$48(a2)
    '154100ae',         // 38: save: move.b d1,$ae(a2)
    '157c' + interval.toString(16).padStart(4,'0') + '00af',
    '4e75',
    '4a2a00af','671c',  // 50: noTap: tst.b $af(a2) / beq expired
    '0c520014','6610',  // 56: cmpi.w #$14,(a2) / bne count
    '082a00040048','6708', // 62: btst #4,$48(a2) / beq count
    '1211','c22a00ae',  // 70: move.b (a1),d1 / and.b $ae(a2),d1
    '6604',             // 76: freeze the timer while holding a direction during a combo
    '532a00af','4e75',  // 78: count: subq.b #1,$af(a2) / rts
    '08aa00040048','4e75', // 84: expired: bclr #4,$48(a2) / rts
  ].join(''),'hex');
  const destination = 0x290000;
  assert.ok(rom.subarray(destination,destination+code.length).equals(Buffer.alloc(code.length,0xff)));
  code.copy(rom,destination);
  Buffer.from('4eb9002900006028','hex').copy(rom,0x820); // jsr / bra.s $850

  // Validate direction on each tap. Turning while walking or leaving an
  // attack must preserve the first tap and any active run.
  for (const p of [0xc062,0xc090]) {
    assert.equal(rom.readUInt32BE(p),0x426a00ae);
    rom.writeUInt32BE(0x4e714e71,p);
  }
  for (const p of [0xbed4,0xbf18]) {
    assert.equal(rom.toString('hex',p,p+6),'082a0000000f');
    rom.writeUInt16BE(0x6010,p);
  }
};
