'use strict';
const assert = require('node:assert/strict');
const rom = require('node:fs').readFileSync(require('node:path').join(
  __dirname,'..','build',require('../version').filename));
const p1=0xffffef00, p2=0xfffff000, enemy=0xfffff100;

// Execute the actual branches of all three filters in the built ROM.
function filter(input,mode,owner,target) {
  let pc=rom.readUInt32BE(input+2), cmp, start, n;
  function word() { pc+=2; return rom.readUInt16BE(pc-2); }
  function long() { pc+=4; return rom.readUInt32BE(pc-4); }
  for(let i=0;i<20;i++) {
    const op=word();
    switch(op) {
      case 0x0c78: cmp=mode-word(); assert.equal(word(),0xfc18); break;
      case 0x0caa: cmp=owner-long(); assert.equal(word(),input===0x513a?0x8a:0x34); break;
      case 0xb5fc: cmp=owner-long(); break;
      case 0xb7fc: cmp=target-long(); break;
      case 0xb7ea: cmp=target-owner; assert.equal(word(),0x34); break;
      case 0x3c3c: n=word()+1; break;
      case 0x47f8: start=0xffff0000+word(); break;
      case 0x4e75: assert.equal(start+n*256,0xfffff700); return target>=start;
      case 0x4ef9: {
        const dest=long();
        assert.ok([0x4bae,0x4cb4].includes(dest));
        return dest===0x4bae;
      }
      default: {
        const branches={0x67:cmp===0,0x66:cmp!==0,0x62:cmp>0}[op>>8];
        assert.notEqual(branches,undefined);
        if(branches) pc+=op&255;
      }
    }
  }
  assert.fail('Filter did not return');
}
for(const mode of [0,1,2]) for(const [a,b] of [[p1,p2],[p2,p1]]) {
  for(const input of [0x4cca,0x513a,0x4ba6]) {
    assert.equal(filter(input,mode,a,b),mode===2);
    assert.equal(filter(input,mode,a,enemy),true);
    assert.equal(filter(input,mode,enemy,b),true);
  }
  assert.equal(filter(0x4ba6,mode,a,a),false);
  assert.equal(filter(0x4ba6,mode,0,b),true);
}
assert.equal(rom.toString('hex',0xc364,0xc37e),'0c780002fc18670e206a008ab1fcfffff00062027000916a0080');
console.log('Friendly fire, weapons, throws and Duel OK');
