'use strict';

const assert = require('node:assert/strict');
const bufferFrames = 6; // Frames after a B, C, Blitz or A input.

module.exports = function inputBuffer(rom) {
  assert.ok(Number.isInteger(bufferFrames) && bufferFrames>=0 && bufferFrames<=255);
  if (!bufferFrames) return;
  const destination=0x291800;
  const original='302a000c024000fe';
  assert.equal(rom.toString('hex',0xb4f8,0xb500),original);
  const bytes=[], markers={}, jumps=[];
  function emit(hex) { bytes.push(...Buffer.from(hex,'hex')); }
  function label(name) { markers[name]=bytes.length; }
  function jumpTo(op,name) {
    emit(op+'000000');
    jumps.push([bytes.length-2,name]);
  }

  // Update_ObjMode stores each player's frame count in E0, button in E1,
  // direction in E2, type in E3 (0 normal, 1 airborne, FF Blitz) and state in E4.
  emit('0c380014fc03'); jumpTo('66','clear');
  emit('4a38fcc9'); jumpTo('66','clear');
  emit('082a00020049'); jumpTo('66','clear'); // pending damage
  emit('b5fcffffef00'); jumpTo('66','p2');
  emit('4a38fd2b'); jumpTo('66','clear'); // Y/Z take priority
  emit('1038fc09'); jumpTo('60','read');
  label('p2');
  emit('4a38fd2d'); jumpTo('66','clear');
  emit('1038fc0b');
  label('read');
  // Read physical presses only. The game already extends A.
  emit('02000070'); jumpTo('67','wait');
  emit('42aa00e0');
  for (const mode of [0x14,0x18,0x24,0x26,0x28,0x2a,0x2c,0x2e,0x30]) {
    emit('0c52'+mode.toString(16).padStart(4,'0')); jumpTo('67','saveInput');
  }
  jumpTo('60','end');

  label('saveInput');
  emit('0c000020'); jumpTo('67','save');
  emit('0c000040'); jumpTo('67','save');
  emit('0c000010'); jumpTo('66','end'); // keep B+C together
  // A flying kick input must not trigger another attack after landing.
  emit('0c520018'); jumpTo('66','attack');
  emit('082a00020048'); jumpTo('66','attack'); // landing
  emit('082a00010048'); jumpTo('66','attack');
  emit('4a6a003a'); jumpTo('6f','end'); // flying kick already available
  emit('157c000100e3'); jumpTo('60','save');
  label('attack');
  emit('082a00040048'); jumpTo('67','save');
  emit('50ea00e3');
  label('save');
  emit('154000e13007e0480200000f154000e2'); // button and direction
  emit('355200e4'); // move.w (a2),$E4(a2)
  emit('157c'+bufferFrames.toString(16).padStart(4,'0')+'00e0');
  jumpTo('60','end');

  label('wait');
  emit('4a2a00e0'); jumpTo('67','end');
  emit('532a00e0'); // include the last frame
  emit('0c2a000100e3'); jumpTo('66','ground');
  emit('0c520018'); jumpTo('66','clear');
  emit('4a6a003a'); jumpTo('6e','end');
  emit('4a2a004a'); jumpTo('66','end');
  emit('08c70004'); jumpTo('60','clear'); // B on the first airborne frame
  label('ground');
  emit('0c520002'); jumpTo('67','execute');
  emit('3012b06a00e4'); jumpTo('66','clear'); // canceled or interrupted
  jumpTo('60','end');

  label('execute');
  // Inject one press into D7 without holding the button.
  // Releasing C before landing still produces a short hop.
  emit('0247f08f7000102a00e2e1488e408e2a00e1');
  emit('4a2a00e3'); jumpTo('67','clear');
  emit('08ea00040048156a00e20052'); // restore Blitz after the run timer expires
  emit('0807000b'); jumpTo('67','left');
  emit('08ea0000000f'); jumpTo('60','clear');
  label('left');
  emit('0807000a'); jumpTo('67','clear');
  emit('08aa0000000f');
  label('clear');
  emit('42aa00e0');
  label('end');
  emit(original+'4e75');
  const code=Buffer.from(bytes);
  for (const [p,name] of jumps) {
    assert.ok(markers[name]);
    code.writeInt16BE(markers[name]-p,p);
  }
  assert.ok(rom.subarray(destination,destination+code.length).every(x=>x===255));
  code.copy(rom,destination);
  rom.write('4eb9002918004e71',0xb4f8,'hex');
};
module.exports.bufferFrames=bufferFrames;
