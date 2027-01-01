'use strict';

const assert = require('node:assert/strict');
const rom = require('node:fs').readFileSync(require('node:path').join(__dirname,'../build',require('../version').filename));
const ram = Buffer.alloc(65536);

// Simulate only the two new instruction sequences using bytes from the build.
function execute(port, source, inputs = [], d7 = 0) {
  const a5 = 0xfc08+2*port;
  const a2 = 0xffffef00+256*port;
  let pc = rom.readUInt32BE(source+2), d0 = 0, d6 = 0, zero = false;
  const pulses = [];
  const word = () => { const n = rom.readUInt16BE(pc); pc+=2; return n; };
  for (let step=0; step<80; step++) {
    const op = word();
    if ([0x60,0x66,0x67].includes(op>>8)) {
      if (op>>8===0x60 || zero===(op>>8===0x67)) pc+=op&255;
      continue;
    }
    switch (op) {
      case 0x1a06: case 0x8e06: case 0x4607: // end of the original ABC read
      case 0x2f00: case 0x201f: case 0x4e71: break;
      case 0x1cbc: pulses.push(word()); break;
      case 0x1c16: d6=inputs[pulses.length-3]; break;
      case 0x1016: d0=inputs[pulses.length-3]; break;
      case 0x0206: d6&=word(); zero=d6===0; break;
      case 0x0c06: zero=d6===word(); break;
      case 0x70ff: d0=255; break;
      case 0x4600: d0^=255; break;
      case 0x0200: case 0x0240: d0&=word(); break;
      case 0x1c2d: d6=ram[a5+word()]; break;
      case 0xb106: d6^=d0; break;
      case 0xcc00: d6&=d0; break;
      case 0x1b40: ram[a5+word()]=d0; break;
      case 0x1b46: ram[a5+word()]=d6; break;
      case 0x4e75: return assert.deepEqual(pulses,[0,64,0,64,0,64]);
      case 0x4a38: zero=ram[word()]===0; break;
      case 0xb5fc: zero=a2===word()*65536+word(); break;
      case 0x1038: d0=ram[word()]; break;
      case 0x0800: zero=(d0 & (1<<word()))===0; break;
      case 0x3007: d0=d7; break;
      case 0x4ef9: return [word()*65536+word(),d0];
      default: throw Error(op.toString(16));
    }
  }
  assert.fail('Routine did not return');
}

const read = (p,buttons) => execute(p,0x19f8,[0x30,0x7f^buttons,0x3f]);
const action = p => execute(p,0xbd2a)[0];
for (const p of [0,1]) {
  for (const buttons of [0,1,2,3,4,8,12]) {
    read(p,0);
    read(p,buttons);
    assert.equal(action(p),buttons&1 ? 0xbd36 : buttons&2 ? 0xbd90 : 0xbd30);
    ram[0xfd10]=255;
    assert.equal(action(p),0xbd30);
    ram[0xfd10]=0;
    read(p,buttons);
    assert.equal(action(p),0xbd30);
  }
  for (let direction=0;direction<16;direction++) {
    const down=0x30 | (direction&3);
    execute(p,0x19f8,[down,0x70|direction,down]);
    assert.deepEqual(execute(p,0xbd2a,[],0x3030),[0xbd30,0x3030]);
  }
}
read(0,2); read(1,1);
assert.deepEqual([action(0),action(1)],[0xbd90,0xbd36]);
console.log('Three-button and six-button controllers OK');
