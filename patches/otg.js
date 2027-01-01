'use strict';

const assert = require('node:assert/strict');

// ObjID, ObjMode and animation without the facing bit.
const moves = [
  [0,0x26,0x48], // Max, Blitz
  [2,0x26,0x48], // Axel, Blitz
  [4,0x14,0x4c], // Blaze, back sweep
  [6,0x24,0x46], // Skate, defensive special
];
const maxHeight = 24;

module.exports = function otg(rom) {
  const startOffset=0x291a00;
  const bytes=[], markers={}, jumps=[];
  const w=n=>n.toString(16).padStart(4,'0');
  function emit(hex) { bytes.push(...Buffer.from(hex,'hex')); }
  function label(name) { markers[name]=bytes.length; }
  function jumpTo(op,name) {
    emit(op+'000000');
    jumps.push([bytes.length-2,name]);
  }
  function install(p,before) {
    assert.equal(rom.toString('hex',p,p+before.length/2),before);
    rom.writeUInt16BE(0x4ef9,p);
    rom.writeUInt32BE(startOffset+bytes.length,p+2);
  }

  // Chk_EnemyCollision already excluded the attacker and invulnerable targets.
  // Open the window only between ground contact (bit 2) and getting up.
  install(0x4ce0,'082b00070049670001a6');
  emit('b7fcfffff000'); jumpTo('63','original');
  emit('0c53000a'); jumpTo('66','original');
  emit('082b00020048'); jumpTo('67','original');
  emit('b5fcfffff000'); jumpTo('62','ignore');
  emit('082b00050048'); jumpTo('66','ignore'); // OTG already used
  emit('082b00020049'); jumpTo('66','ignore'); // damage already pending
  emit('0c6a'+w(maxHeight)+'0064'); jumpTo('62','ignore');
  emit('302a000e0240fffe');
  for(const [id,mode,anim] of moves) {
    emit('0c6a'+w(id)+'000c'); jumpTo('66','next'+id);
    emit('0c52'+w(mode)); jumpTo('66','ignore');
    emit('0c40'+w(anim)); jumpTo('67','check');
    jumpTo('60','ignore');
    label('next'+id);
  }
  label('ignore');
  emit('4ef900004e8e');
  label('original');
  emit('082b00070049'); jumpTo('67','ignore');
  label('check');
  emit('4ef900004cea'); // preserve depth and horizontal range

  // The original vertical box shrinks during the small landing bounce.
  // The filter above already checked attack height against the prone target.
  install(0x4d7a,'322a0006926a0064');
  emit('b7fcfffff000'); jumpTo('63','vertical');
  emit('0c53000a'); jumpTo('66','vertical');
  emit('082b00020048'); jumpTo('66','low');
  label('vertical');
  emit('322a0006926a00644ef900004d82');
  label('low');
  emit('4ef900004daa');

  // Apply damage after sound, score and hitstop without restarting the fall.
  // Chk_Hit handles defeat if the last health bar runs out.
  install(0x4e82,'4a6b005e670608eb00060049');
  emit('b7fcfffff000'); jumpTo('63','common');
  emit('0c53000a'); jumpTo('66','common');
  emit('082b00020048'); jumpTo('67','common');
  emit('08eb00050048'); // block the other player too
  emit('302b0080'); // HP
  emit('906b008e'); jumpTo('62','survives');
  emit('4a6b0082'); jumpTo('67','common');
  emit('536b008206400068377c000c0090');
  label('survives');
  emit('37400080022b00bb0049'); // store HP and clear damage and knockdown flags
  jumpTo('60','ignore');
  label('common');
  emit('4a6b005e'); jumpTo('67','ignore');
  emit('08eb00060049'); jumpTo('60','ignore');

  // Players use bit 5 of $48 for knees. For enemies, clear the lock
  // along with the falling bit in each recovery routine.
  for(const p of [0xea8c,0x17d72,0x1a22c,0x1dee8,0x200ae]) {
    assert.equal(rom.toString('hex',p,p+6),'08aa00020048');
    rom.write('022a00db0048',p,'hex');
  }
  const code=Buffer.from(bytes);
  for(const [p,name] of jumps) {
    assert.ok(markers[name]);
    code.writeInt16BE(markers[name]-p,p);
  }
  assert.ok(rom.subarray(startOffset,startOffset+code.length).every(x=>x===255));
  code.copy(rom,startOffset);
};
