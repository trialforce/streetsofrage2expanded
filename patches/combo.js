'use strict';

module.exports = function comboOnMiss(rom) {
  // Obj_Combo has already reset NextAnimation to the idle stance.
  // CurrentAnimation ($10) still identifies the attack that just ended.
  const startOffset = 0xc496;
  const original = '4a2a009f671a302a000ee2480c400026670e';
  if (rom.toString('hex', startOffset, 0xc4a8) !== original) {
    throw new Error('Unexpected combo routine at $C496.');
  }

  // On hit, use the original counter. On a miss, use an unsigned comparison
  // to accept only ani_Attack_1 through ani_Attack_4 ($3A..$40).
  Buffer.from([
    '4a2a009f', // tst.b $9F(a2)
    '660c',     // bne.s $C4A8
    '7040',     // moveq #$40,d0
    '906a0010', // sub.w $10(a2),d0
    '0c400006', // cmpi.w #6,d0
    '620e',     // bhi.s $C4B6 (reset)
  ].join(''), 'hex').copy(rom, startOffset);
};
