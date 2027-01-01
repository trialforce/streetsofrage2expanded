'use strict';
const assert = require('node:assert/strict');
const rom = require('node:fs').readFileSync(require('node:path').join(
  __dirname,'..','build',require('../version').filename));
const w = p => rom.readUInt16BE(p);
const l = p => rom.readUInt32BE(p);
assert.equal(rom.length,0x300000);
// The blue strip replaces only rows 4 and 5 of the five health tiles.
for(let i=0;i<5;i++) {
  const original=0x32a00+32*i, blue=0x2c8200+32*i;
  for(let y=0;y<8;y++) {
    assert.equal(l(blue+y*4),l((y===4 || y===5?0x32aa0:original)+y*4));
  }
}

// Execute the comparisons and branches in the ROM cost routine.
const cost = l(l(0xadb8)+6);
function costFor(frames,mode=0x14) {
  let pc=cost, d0, cmp;
  for(let n=0;n<32;n++) {
    const op=w(pc);
    pc+=2;
    switch(op) {
      case 0x7008: d0=8; break;
      case 0x0c38: assert.equal(w(pc+2),0xfc03); cmp=mode-w(pc); pc+=4; break;
      case 0x0c6a: assert.equal(w(pc+2),0xf4); cmp=frames-w(pc); pc+=4; break;
      case 0x6600: pc+=cmp!==0 ? w(pc) : 2; break;
      case 0x6500: pc+=cmp<0 ? w(pc) : 2; break;
      case 0x5540: d0-=2; break;
      case 0x4e75: return d0;
      default: assert.fail(op.toString(16));
    }
  }
  assert.fail('Cost routine did not return');
}
for(let f=0;f<=300;f++) {
  assert.equal(costFor(f),8-2*Math.min(4,Math.floor(f*4/294)));
  assert.equal(costFor(f,8),8);
}
for(const p of [0xadb6,0xcbc8,0xcc5a]) assert.equal(l(p+2),l(0xadb8));
for(const p of [0xadf2,0xcc26,0xae2e,0xcbf4]) assert.equal(l(l(p+2)+4),cost);
for(const p of [0xaed6,0xafaa,0xb03e,0xb17e,0xb1ca,0xb28c,0xb2f4]) {
  assert.equal(w(p),0x4ef9);
  assert.equal(l(p+2),l(0xb3da)+4);
}
assert.equal(w(0xb3e0),0x4e75);

// Check every four-pixel combination and the DMA addresses in RAM.
for(let i=0;i<65536;i++) {
  const expected=parseInt(i.toString(16).replace(/[1-f]/g,'1'),16);
  assert.equal(w(0x2a0000+i*2),expected);
}
const source = p => 2*(rom[p+1]+256*rom[p+3]+65536*rom[p+5]);
for(const [p,ram] of [[0x4ba,0xffd000],[0x55c,0xffdc00]]) {
  const lea=l(p+2)+14;
  assert.equal(w(lea),0x4dfa);
  assert.equal(source(lea+2+w(lea+2)),ram);
}
function poses(table) {
  for(let i=0;i<w(table);i++) {
    const reg=table+2+i*12;
    const mapping=l(reg+2);
    const bytes=2*(256*rom[mapping+3]+rom[mapping+5]);
    assert.ok(bytes>0 && bytes<=0xa00);
    assert.ok(source(reg+6)+bytes<=rom.length);
  }
}
for(let id=0;id<4;id++) {
  const t=l(0x20eac+4*id);
  for(let p=t;p<t+100;p+=2) poses(p+rom.readInt16BE(p));
}
for(let i=0;i<6;i++) poses(l(0x280080+4*i));
console.log('Special recharge, costs, poses and DMA OK');
