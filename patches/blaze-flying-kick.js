'use strict';

const assert=require('node:assert/strict');

module.exports=function blazeFlyingKick(rom) {
  let pc=0x2c8300;
  function install(p,original,op,hex) {
    assert.equal(rom.toString('hex',p,p+original.length/2),original);
    const code=Buffer.from(hex,'hex');
    assert.ok(rom.subarray(pc,pc+code.length).every(b=>b===255));
    rom.write(op+pc.toString(16).padStart(8,'0')+'4e71'.repeat((original.length-12)/4),p,'hex');
    pc+=code.copy(rom,pc);
  }
  // Each player's $E7 holds one bit per target. D0 equals 2 on the first
  // pose of a new animation, including the transition from a knee.
  install(0x20e60,'08ad00010049','4eb9',
    'bbfcfffff000620a0c4000026604422d00e7'+'08ad000100494e75');

  // D6 counts down targets in Chk_EnemyCollision. Record only
  // confirmed hits from Blaze's directional flying kick.
  const original='08eb00020049382a0028';
  install(0x4dc4,original,'4ef9',
    'b5fcfffff000621c'+                 // players only
    '0c6a0004000c6614'+                 // Blaze
    '0c6a00360010660c'+                 // CurrentAnimation without facing
    '0dea00e767064ef900004e8e'+         // bset d6,$e7(a2), skip targets already hit
    original+'4ef900004dce');
};
