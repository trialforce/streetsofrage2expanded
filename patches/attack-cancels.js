'use strict';

const assert = require('node:assert/strict');

module.exports = function attackCancels(rom) {
  const destination = 0x291400;
  assert.equal(rom.toString('hex',0xc468,0xc470),'082a0000001e674c');
  assert.equal(rom.toString('hex',0xbe16,0xbe1c),'156a0052004b');
  assert.equal(rom.toString('hex',0xadc0,0xadc6),'080700066746');
  assert.equal(rom.toString('hex',0xbdb0,0xbdb6),'08070005674e');
  // Reuse the HP comparison installed by the special meter.
  assert.equal(rom.readUInt16BE(0xadb6),0x4eb9);
  const checkHealth = rom.toString('hex',0xadb6,0xadbc);
  const bytes = [], labels = {}, jumps = [];
  function emit(hex) { bytes.push(...Buffer.from(hex,'hex')); }
  function label(name) { labels[name]=bytes.length; }
  function branch(op,name) {
    emit(op+'000000');
    jumps.push([bytes.length-2,name]);
  }

  // Obj_Combo also handles charged attacks. Accept only $3A..$41,
  // covering both directions of the four basic attacks.
  emit('302a000e0440003a0c400007'); branch('62','normal');
  emit('082a00020049'); branch('66','normal'); // pending damage
  emit('4aaa005e'); branch('66','normal'); // airborne
  emit('08070005'); branch('66','jump');
  emit('08070004'); branch('67','special');
  emit('082a00040048'); branch('67','special');
  branch('61','setDirection');
  emit('4ef90000be16'); // original Blitz initialization
  label('special');
  emit('08070006'); branch('67','normal');
  emit(checkHealth); branch('63','normal');
  branch('61','setDirection');
  // Init_Supermove discards the JSR return address when the move starts.
  emit('4eb90000adc04e75');
  label('jump');
  branch('61','clear');
  emit('4ef90000bdb6'); // Init_Jump keeps facing direction and reads input from D7
  label('normal');
  emit('082a0000001e4ef90000c46e');

  label('setDirection');
  emit('0807000b'); branch('67','left');
  emit('08ea0000000f'); branch('60','clear');
  label('left');
  emit('0807000a'); branch('67','clear');
  emit('08aa0000000f');
  label('clear');
  // Use the Obj_Combo exit that handles Blaze's movement. Clear the
  // counter, combo window and flags from the previous attack.
  emit('356a005a0040426a005a08aa0002004842aa009c08aa00010049');
  emit('4e75');

  const code=Buffer.from(bytes);
  for(const [p,name] of jumps) {
    assert.ok(labels[name]);
    code.writeInt16BE(labels[name]-p,p);
  }
  assert.ok(rom.subarray(destination,destination+code.length).every(x=>x===255));
  code.copy(rom,destination);
  rom.writeUInt16BE(0x4ef9,0xc468);
  rom.writeUInt32BE(destination,0xc46a);
};
