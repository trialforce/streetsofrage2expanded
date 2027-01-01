'use strict';

const assert = require('node:assert/strict');

module.exports = function disableFriendlyFire(rom) {
  let freeOffset = 0x291300;
  function install(p,before,routine,op='4eb9') {
    assert.equal(rom.toString('hex',p,p+8),before);
    const bytes=Buffer.from(routine,'hex');
    assert.ok(rom.subarray(freeOffset,freeOffset+bytes.length).every(x=>x===255));
    rom.write(op+freeOffset.toString(16).padStart(8,'0')+'4e71',p,'hex');
    freeOffset+=bytes.copy(rom,freeOffset);
  }

  // In co-op a player attack starts scanning at the first enemy.
  // DBF visits six targets instead of eight. The loop still handles juggling.
  const original='3c3c000747f8ef00';
  const all=original+'4e75';
  const enemies='3c3c000547f8f1004e75';
  const duel='0c780002fc18';
  install(0x4cca,original,duel+'6712'+'b5fcfffff000620a'+enemies+all);
  // During a throw, $8A identifies who threw the body.
  install(0x513a,original,duel+'671e'+'0caaffffef00008a670a'+
    '0caafffff000008a660a'+enemies+all);

  // Thrown weapons skip the owner in all modes and the partner in co-op.
  install(0x4ba6,'b7ea003467000108',[
    'b7ea0034672a',          // cmpa.l $34(a2),a3 / beq next
    duel,'671c',
    'b7fcfffff0006214',      // enemy target
    '0caaffffef0000346710',  // P1 owns weapon
    '0caafffff00000346706',  // P2 owns weapon
    '4ef900004bae',          // continue collision check
    '4ef900004cb4',          // next target
  ].join(''),'4ef9');

  // Allow partner throws. The original path already excludes Duel and
  // enemies before calculating landing damage.
  assert.equal(rom.toString('hex',0xc364,0xc37c),'0c780002fc18670e206a008ab1fcfffff0006202e448916a');
  rom.write('7000',0xc378,'hex');
};
