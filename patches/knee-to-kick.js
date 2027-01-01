'use strict';

const assert = require('node:assert/strict');
const hangFrames = 8; // extra frames after hitstop on enemy contact only

module.exports = function kneeToKick(rom) {
  assert.ok(Number.isInteger(hangFrames) && hangFrames>0 && hangFrames<=127);
  assert.equal(rom.toString('hex',0xc106,0xc112),'082a00010048670461008bae');
  assert.equal(rom.toString('hex',0xc1aa,0xc1b0),'08ea00050048');
  const startOffset=0x291e00;
  const bytes=[], destinations={}, jumps=[];
  function emit(hex) { bytes.push(...Buffer.from(hex,'hex')); }
  function label(name) { destinations[name]=bytes.length; }
  function jumpTo(op,name) {
    emit(op+'000000');
    jumps.push([bytes.length-2,name]);
  }

  // Per-player $E6 is zero while waiting for impact, positive during suspension and -1 when done.
  // Knee initialization runs once per jump.
  emit('08ea00050048422a00e64e75');
  const update=startOffset+bytes.length;
  // Obj_Jump already handled damage, grabs and hitstop.
  emit('082a00010048'); jumpTo('67','physics');
  emit('082a00050048'); jumpTo('67','normal');
  emit('4a2a00e6'); jumpTo('6b','normal'); jumpTo('66','window');
  emit('4eb900004cbe'); // Chk_EnemyCollision
  emit('4a2a004a'); jumpTo('67','physics');
  emit('082a00010049'); jumpTo('67','physics'); // breaking an object does not count
  emit('0caafffff0000086'); jumpTo('63','physics'); // exclude Duel
  emit('157c'+hangFrames.toString(16).padStart(4,'0')+'00e64e75');

  label('window');
  // The input buffer also accepts a press during hitstop.
  emit('08070004'); jumpTo('66','flyingKick');
  emit('4a2a00e0'); jumpTo('67','count');
  emit('0c2a001000e1'); jumpTo('67','flyingKick');
  label('count');
  emit('532a00e6'); jumpTo('67','expire');
  emit('4e75');
  label('expire');
  emit('50ea00e6'); jumpTo('60','physics');

  label('flyingKick');
  // Consume B and start the directional kick without turning, even with
  // Down held. Bit 1 stays set to prevent further attacks and steering.
  emit('42aa00e008aa00050048026a0001000e006a0036000e');
  emit('7000302a000c41f90000c2563030000072004ef900040008');
  label('normal');
  emit('4ef90000c10e');
  label('physics');
  emit('4ef90000c112');

  const code=Buffer.from(bytes);
  for(const [p,name] of jumps) {
    assert.ok(destinations[name]);
    code.writeInt16BE(destinations[name]-p,p);
  }
  assert.ok(rom.subarray(startOffset,startOffset+code.length).every(x=>x===255));
  code.copy(rom,startOffset);
  rom.writeUInt16BE(0x4eb9,0xc1aa);
  rom.writeUInt32BE(startOffset,0xc1ac);
  rom.writeUInt16BE(0x4ef9,0xc106);
  rom.writeUInt32BE(update,0xc108);
};
module.exports.hangFrames=hangFrames;
