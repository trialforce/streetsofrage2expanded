'use strict';

const assert = require('node:assert/strict');
const { percent } = require('./air-control');

module.exports = function verticalJump(rom) {
  function install(p, original, destination, parts) {
    const bytes = Buffer.from(parts.join(''), 'hex');
    assert.equal(rom.toString('hex',p,p+6),original);
    assert.ok(rom.subarray(destination,destination+bytes.length).equals(Buffer.alloc(bytes.length,0xff)));
    bytes.copy(rom,destination);
    rom.writeUInt16BE(0x4ef9,p);
    rom.writeUInt32BE(destination,p+2);
  }

  // During startup a neutral jump can select either axis.
  // Once selected, keep the axis but allow left/right reversal.
  install(0xc122,'080700026606',0x290680,[
    '102a004b','0200000f','670e', // accept any direction from neutral
    '0200000c','6710',            // vertical jump locks out switching to horizontal
    '300702400c00','6708',        // horizontal jump ignores isolated up/down input
    '3007e0481540004b','4e75',    // accept: save direction in $4B
  ]);

  // $44 controls ground movement. Preserve height ($5E), gravity and
  // facing direction. $4B holds the initial direction until landing.
  const adjustment = Math.round(0x10000*percent/100).toString(16).padStart(8,'0');
  install(0xc1b0,'4ef900290500',0x290600,[
    '102a004b','0200000f',        // 00: initial direction
    '0c000001','670c',            // 08: up
    '0c000002','6710',            // 14: down
    '4ef900290500',               // 20: horizontal control including diagonals
    '04aa000100000044','6008',    // 26: up (-1)
    '06aa000100000044',           // 36: down (+1)
    '082a00010048','661c',        // 44: disable steering after an attack starts
    '08070008','6708','04aa'+adjustment+'0044',
    '08070009','6708','06aa'+adjustment+'0044',
    // Without X momentum, reuse only lateral steering from air-control.js.
    // That routine also checks the attack flag before applying steering.
    '4ef900290500',
  ]);
};
