'use strict';

const assert = require('node:assert/strict');

// sub_19DC already read the first controller cycle. TH is port bit 6.
// Keep the two original waits after each transition.
const low = '1cbc00004e714e71';
const high  = '1cbc00404e714e71';
const poll = [
  '1a068e064607', // finish reading ABC, Start and directions
  '2f00',         // move.l d0,-(sp)
  low, high,    // second cycle
  low, '1c16',  // third low phase identifies 0000
  high, '1016',   // third high phase reads active-low Mode X Y Z
  low,          // fourth low phase confirms 1111
  '0206000f','660c', // andi.b #15,d6 / bne ignore
  '1c16','0206000f','0c06000f','6702',
  '70ff',         // ignore: moveq #-1,d0
  high,           // restore idle state
  '4600','02000003', // not.b d0 / andi.b #3,d0 (Y and Z only)
  // A5 = $FC08 or $FC0A. FD2A/B and FD2C/D lie between demo and ranking data.
  '1c2d0122',     // move.b $122(a5),d6 (previous state)
  'b106','cc00',  // eor.b d0,d6 / and.b d0,d6 (new presses only)
  '1b400122','1b460123',
  '201f','4e75',  // move.l (sp)+,d0 / rts
];

// In Obj_Standing, after damage and grab checks.
// Preserve D7, the B charge counter and menu controls.
const attacks = [
  '4a38fd10','662a', // 00: demo -> original
  'b5fcffffef00','6606', // 06: cmpa.l #P1,a2 / bne second
  '1038fd2b','6004', // 14: move.b P1Press,d0 / bra check
  '1038fd2d',        // 20: second: move.b P2Press,d0
  '08000000','6706', // 24: check Z
  '4ef90000bd36',    // 30: B+C selects a back attack or weapon throw
  '08000001','6706', // 36: Y?
  '4ef90000bd90',    // 42: immediate strong attack
  '300702403030',    // 48: original: move.w d7,d0 / andi.w #$3030,d0
  '4ef90000bd30',    // 54: resume the original B+C check
];

module.exports = function sixButtonControls(rom) {
  function install(source, expected, destination, instructions, opcode) {
    assert.equal(rom.toString('hex',source,source+6),expected);
    const data = Buffer.from(instructions.join(''),'hex');
    assert.ok(rom.subarray(destination,destination+data.length).equals(Buffer.alloc(data.length,0xff)));
    data.copy(rom,destination);
    rom.writeUInt16BE(opcode,source);
    rom.writeUInt32BE(destination,source+2);
  }
  install(0x19f8,'1a068e064607',0x290100,poll,0x4eb9);
  install(0xbd2a,'300702403030',0x290180,attacks,0x4ef9);
};
