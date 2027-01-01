'use strict';

const assert = require('node:assert/strict');

// Based on SOR3 US at $89F0, $8C74 and $90D8. Distance in pixels.
const distance = 16;
const impulse = 2;
const limit = 3;
const fixed = value => (value * 65536).toString(16).padStart(8,'0');

module.exports = function runningJump(rom) {
  function write(p, parts, before) {
    const bytes = Buffer.from(parts.join(''),'hex');
    assert.equal(rom.toString('hex',p,p+bytes.length),before ?? 'ff'.repeat(bytes.length));
    bytes.copy(rom,p);
  }
  // A0 points to each player's starting X position in RAM.
  write(0x290300,[
    '41f8fd16','b5fcffffef00','6702','5488','4e75', // P1 $FD16, P2 $FD18
  ]);
  // During a continuous run the timer reads 1 before the command refresh.
  write(0x290320,[
    '0c6a000100ae','670e',
    '2f08','4eb900290300','30aa0020','205f', // save world X independently of the camera
    '357c000200ae','4e75',
  ]);
  write(0x290200,['4eb900290320'],'357c000200ae');

  // Init_Jump grants the boost only while running with a horizontal
  // direction held and enough distance from the starting position.
  write(0x290360,[
    '42aa002a', // clr.l Air_X_Inertia(a2)
    '0c6a000100ae','6634',
    '082a00040048','672c',
    '300702400c00','6724',
    '2f08','4eb900290300','302a0020','9050','205f',
    '4a406a024440', // abs(current X - starting X)
    '0c40'+distance.toString(16).padStart(4,'0'),'6508',
    '257c'+fixed(impulse)+'002a',
    '203c00000421','4e75', // original sound
  ]);
  write(0xbde2,['4eb9002903604e714e71'],'42aa002a203c00000421');

  // A normal jump stores up to 1.75 before the 0.25 increment.
  // A boosted jump stores the magnitude and applies the sign from D6.
  write(0x2903c0,[
    '202a002a','0c8000020000','6c0a',
    '08060003','4ef90000c1b8', // normal path with the original BTST
    '068000004000','0c80'+fixed(limit),'6f06','203c'+fixed(limit),
    '2540002a','08060003','6602','4480','4ef90000c1e6',
  ]);
  write(0xc1b0,['4ef9002903c04e71'],'202a002a08060003');
};
