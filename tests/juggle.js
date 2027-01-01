'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const gravity = require('../patches/gravity');
const read = name => fs.readFileSync(path.join(__dirname,'..',name));
const base = read('roms/sor2.bin');
const rom = read(path.join('build',require('../version').filename));

// Check branch destinations and return instructions.
let freeOffset = 0x1f4bc0;
for (const [p,size] of [
  [0x54b8,16],[0xe9b0,24],[0x5142,24],[0x52bc,24],[0x1a0c6,22],
  [0x17c4a,22],[0x17c92,24],[0x1ddbc,22],[0x1de04,24],[0x1ff3c,22],[0x1ff84,24],
]) {
  assert.equal(rom.readUInt16BE(p),p===0x54b8 ? 0x4eb9 : 0x4ef9);
  assert.equal(rom.readUInt32BE(p+2),freeOffset);
  assert.ok(base.subarray(freeOffset,freeOffset+size).every(v => v===255));
  if (size===22) {
    assert.equal(rom.readUInt32BE(freeOffset+12),p+6);
    assert.equal(rom.readUInt32BE(freeOffset+18),p+12);
  }
  freeOffset += size;
}
for (const [image,p] of [[base,0xe9a6],[rom,0xe9aa]]) {
  const clone = Buffer.from(image);
  gravity(clone,{shared:0x3800, rocketman:0x3800, zamza:0x3800, robot:0x3800, shiva:0x3800},1);
  const expected = Buffer.from(image);
  for (const offset of [p,0x1a114,0x17c8c,0x1ddfe,0x1ff7e]) expected.writeUInt16BE(0x3800,offset);
  expected[image===base ? 0x54cb : 0x290703] = 1;
  assert.ok(clone.equals(expected));
}
console.log('Juggling and gravity adjustments OK');
