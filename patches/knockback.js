'use strict';

const assert = require('node:assert/strict');

// Percentages of the original arc measured from impact.
const ground = { height: 140, range: 30 };
const air = { height: 30, range: 30 };
const unit = 65536;

// Velocity changes after each movement step. Compute ground contact
// using the same order of operations as the 68000.
function arc(impulse, height = 0) {
  let y = -height, peak = y, frames = 0;
  for (let v = -impulse; ; v += 0x4000) {
    y += v;
    peak = Math.min(peak,y);
    frames++;
    if (y >= 0 && v + 0x4000 >= 0) return { frames, height: -peak-height };
  }
}

module.exports = function knockback(rom) {
  const original = '357c00020092257cfffac400002e';
  assert.equal(rom.toString('hex',0x54c8,0x54d6),original);
  const impulse = -rom.readInt32BE(0x54d0);
  const base = arc(impulse);
  const range = base.frames * rom.readUInt16BE(0x54ca) * unit;
  function calibrate(config) {
    assert.ok(config.height>0 && config.height<=400);
    const target=base.height*config.height/100;
    let min = 0, max = impulse;
    while (arc(max).height < target) max*=2;
    while (min < max) {
      const half = (min+max) >> 1;
      if (arc(half).height < target) min = half+1;
      else max = half;
    }
    return min;
  }
  const initial = calibrate(ground), extra = calibrate(air);
  const longJump = n => (n>>>0).toString(16).padStart(8,'0');
  function insert(p, data) {
    const bytes = typeof data === 'string' ? Buffer.from(data,'hex') : data;
    assert.ok(rom.subarray(p,p+bytes.length).equals(Buffer.alloc(bytes.length,255)));
    bytes.copy(rom,p);
  }

  // $92 holds whole pixels and $94 the fraction (16.16). For each
  // impact height, compensate for extra time before the first landing.
  const table = Buffer.alloc(256*4);
  for (let h=0; h<256; h++) {
    const frames = arc(h ? extra : initial,h*unit).frames;
    const distance = h ? air.range : ground.range;
    table.writeUInt32BE(Math.round(range*distance/100/frames),4*h);
  }
  insert(0x290900,table);

  // Chk_Hit receives the target in A2 and the attacker in A3.
  // Short branches preserve original values for excluded cases.
  const parts = [];
  const branches = [];
  const emit = hex => parts.push(...Buffer.from(hex,'hex'));
  function ignore(op) {
    emit(op+'00');
    branches.push(parts.length-1);
  }
  emit(original);
  emit('b5fcfffff000'); ignore('63'); // P1 or P2 target
  emit('426a0094');                    // clear any fraction left from a previous fall
  emit('b7fcffffef00'); ignore('65'); // attacker address below P1
  emit('b7fcfffff000'); ignore('62'); // attacker address above P2
  emit('4aaa0086'); ignore('66');     // thrown weapon ($4C82 writes $86)
  emit('0c53002a'); ignore('67');     // Obj_WeaponAttack variant
  emit('0c530030'); ignore('67');     // held weapon strike
  emit('0c53002e'); ignore('67');     // weapon throw
  emit('2f002f08');                    // preserve D0 and A0
  emit('7000302a005e4440');            // d0 = negated integer part of $5E
  emit('6e0c');                        // positive height indicates a follow-up hit
  emit('7000257c'+longJump(-initial)+'002e6008');
  emit('257c'+longJump(-extra)+'002e');
  emit('0c4000ff6304303c00ff');        // cap index at 255
  emit('d040d04041f900290900');        // four bytes per entry
  emit('257000000092');                // move.l (a0,d0.w),$92(a2)
  emit('205f201f');
  for (const p of branches) {
    const distance = parts.length-p-1;
    assert.ok(distance>0 && distance<128);
    parts[p] = distance;
  }
  emit('4e75');
  insert(0x290700,Buffer.from(parts));
  Buffer.from('4eb9002907006006','hex').copy(rom,0x54c8);

  // Chk_Hit branches to $5502 when the last HP bar runs out. Keep the
  // original 3 px/frame for exceptions and reuse the filters at $54C8.
  const fatal='357c00030092257cfffac400002e';
  assert.equal(rom.toString('hex',0x5506,0x5514),fatal);
  insert(0x290790,fatal+'4ef90029070e');
  rom.write('4eb9002907906006',0x5506,'hex');

  // Throws and stage hazards use integer velocities.
  // These paths bypass fraction initialization in Chk_Hit.
  for(const [p,destination] of [[0xe7b6,0x2907b0],[0x7a7e,0x2907c0]]) {
    const before=rom.toString('hex',p,p+6);
    assert.ok(['357c00020092','357c00030092'].includes(before));
    insert(destination,before+'426a00944e75');
    rom.write('4eb9'+longJump(destination),p,'hex');
  }
  insert(0x290800,[
    '202a0092','082a00070048','6706','0280ffff0000',
    '082a0000000f','6706','91aa0040','4e75','d1aa0040','4e75',
  ].join(''));
  for (const p of [0xe834,0xe988,0x17c6a,0x1a0f2,0x1dddc,0x1ff5c]) {
    assert.equal(rom.toString('hex',p,p+22),'302a0092082a0000000f6706916a00406004d16a0040');
    Buffer.from('4eb900290800600e','hex').copy(rom,p);
  }
};
