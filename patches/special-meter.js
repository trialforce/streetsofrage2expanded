'use strict';

const assert = require('node:assert/strict');
const frames = 294; // six intervals of 49 frames in SOR3
const flash = 4;

module.exports = function specialMeter(rom) {
  // Convert four pixels per lookup. Zero is transparent and one is white.
  assert.ok(rom.subarray(0x2a0000,0x2c0000).every(x=>x===255));
  for(let i=0;i<65536;i++) {
    let value=0;
    for(let b=0;b<16;b+=4) if(i & (15<<b)) value |= 1<<b;
    rom.writeUInt16BE(value,0x2a0000+i*2);
  }
  const w = n => n.toString(16).padStart(4,'0');
  const addr = n => n.toString(16).padStart(8,'0');
  function hook(p,original,destination,op='4eb9') {
    assert.equal(rom.toString('hex',p,p+original.length/2),original);
    Buffer.from(op+addr(destination)+'4e71'.repeat((original.length-12)/4),'hex').copy(rom,p);
  }
  let pc=0;
  const labels = {}, jumps = [];
  function emit(hex) {
    const b = Buffer.from(hex,'hex');
    assert.equal(b.length*2,hex.length);
    assert.ok(rom.subarray(pc,pc+b.length).every(x=>x===255));
    pc+=b.copy(rom,pc);
  }
  function label(name) { labels[name]=pc; }
  function branch(op,name) { jumps.push([pc+2,name]); emit(op+'000000'); }

  // Per-player SST fields store charge at F4, reserved cost at F6 and flash duration at F8.
  pc=0x291000;
  hook(0x7ec2,'357c000c0090',pc);
  emit('42aa00f442aa00f8357c000c00904e75');

  const cost=pc;
  emit('70080c380014fc03'); // moveq #8,d0 / cmpi.b #InGame,mode
  branch('66','costEnd');
  for(let stage=1;stage<=4;stage++) {
    emit('0c6a'+w(Math.ceil(frames*stage/4))+'00f4');
    branch('65','costEnd');
    emit('5540'); // subq.w #2,d0
  }
  label('costEnd');
  emit('4e75');
  for (const p of [0xadb6,0xcbc8,0xcc5a]) hook(p,'0c6a00080080',pc);
  // HP > cost. MOVEM restores registers without changing the CMP result.
  emit('48e7c0004eb9'+addr(cost)+'322a0080b2404cdf00034e75');
  for (const [mode,sites] of [['0024',[0xadf2,0xcc26]],['0028',[0xae2e,0xcbf4]]]) {
    for(const p of sites) hook(p,'357c'+mode+'0000',pc);
    emit('2f004eb9'+addr(cost)+'354000f6426a00f4201f357c'+mode+'00004e75');
  }
  // Keep the original charge points, including missed defensive specials.
  // Skate also uses the RTS at B3E0 during the move.
  hook(0xb3d8,'51ea009e516a0080',pc);
  emit('51ea009e');
  for (const p of [0xaed6,0xafaa,0xb03e,0xb17e,0xb1ca,0xb28c,0xb2f4]) {
    hook(p,'516a00804e75',pc,'4ef9');
  }
  emit('2f00302a00f6916a0080201f4e75');

  hook(0x77d4,'0c6a00360000',pc);
  emit('0c380014fc03'); branch('66','end');
  emit('0c520034'); branch('64','end');
  emit('48e7c000'); // save D0 and D1
  emit('323c87804a6a0080'); branch('6f','draw');
  emit('0c6a'+w(frames)+'00f4'); branch('64','ready');
  emit('526a00f40c6a'+w(frames)+'00f4'); branch('65','draw');
  emit('357c'+w(flash+1)+'00f8');
  label('ready');
  emit('357c'+w(frames)+'00f4'); // clamp excess charge
  emit('323c879a');
  label('draw');
  emit('202a00740680011a000023c000c0000433c100c000004cdf0003');
  label('end');
  emit('0c6a003600004e75');

  // Run after pose updates and before releasing VBlank. Setting the DMA
  // bit before animation would freeze frame advancement.
  hook(0x1a1a,'4eb900020bdc',pc);
  emit('4eb900020bdc0c380014fc03'); branch('66','returnPoint');
  emit('48e7e0e045f8ef0043f8d000'); // save D0-D2/A0-A2 for P1
  branch('61','prepare');
  emit('45f8f00043f8dc00'); // P2
  branch('61','prepare');
  emit('4cdf07074e75');
  label('prepare');
  emit('426a00fa4a6a00f8'); branch('67','returnPoint');
  emit('536a00f8'); branch('67','restore');
  emit('0c6a'+w(flash)+'00f8'); branch('67','convert');
  emit('082a0005001e'); branch('67','returnPoint'); // same pose
  label('convert');
  emit('08380000fc54'); branch('66','returnPoint'); // pending decompression
  emit('7200122a00b5e149122a00b7'); // D1 = DMA word count
  branch('67','returnPoint');
  emit('0c410500'); branch('62','returnPoint');
  emit('206a003c700010280005e18810280003e18810280001d0802040');
  // A0 is the source and A1 the destination. A2 temporarily points to the table.
  emit('2f0a45f9002a000053417400');
  label('loop');
  emit('3418d48232f22800'); // move.w (a0)+,d2 / add.l d2,d2 / move.w (a2,d2.l),(a1)+
  // Clear the upper half of the index before the next word.
  emit('7400');
  const db=pc;
  emit('51c9'+w((labels.loop-db-2)&65535));
  emit('245f50ea00fa');
  label('restore');
  emit('08ea0005001e');
  label('returnPoint');
  emit('4e75');
  for (const [p,original,normal,dma] of [
    [0x4ba,'2c6d003c2c2d00b4','2c6d003c2c2d00b44e75','950096e8977f'],
    [0x55c,'4eb9002000004e71','4ef900200000','950096ee977f'],
  ]) {
    hook(p,original,pc);
    emit('4a2d00fa670e51ed00fa2c2d00b44dfa'+w(4+normal.length/2)+'4e75');
    emit(normal+dma);
  }
  // Five health bar variants (empty, full and three partial fills).
  // Use the HUD blue only on the bottom two interior rows.
  const art=0x2c8200;
  pc=art;
  for(let i=0;i<5;i++) {
    const tile=Buffer.from(rom.subarray(0x32a00+i*32,0x32a20+i*32));
    rom.copy(tile,16,0x32ab0,0x32ab8);
    emit(tile.toString('hex'));
  }
  // After clearing the five window rows, use VRAM D300-D39F,
  // outside the visible area and before the sprite table at D400.
  pc=0x2c8000;
  hook(0x7dde,'4df90000a59e',pc);
  emit('23fc5300000300c000044df9'+addr(art)+'7427');
  emit('2a9e51cafffc4df90000a59e4e75');

  // Replace the player Update_HealthBar routine only in campaign mode.
  hook(0x77de,'263c87d187d9',pc,'4ef9');
  emit('263c87d187d90c380014fc03'); branch('66','original');
  emit('0c6a000c0090'); branch('66','original');
  emit('342a0080b46a00a8'); branch('67','bar'); branch('6d','loss');
  emit('546a00a8'); branch('60','bar');
  label('loss');
  emit('536a00a8');
  label('bar');
  emit('43f900c00000202a00740680007e000023400004');
  emit('302a00a8720c362a00f4c6fc000d'); // D3 = charge * 13
  label('block');
  emit('74004a40'); branch('6f','color');
  emit('74010c400008'); branch('64','color');
  emit('3400e24a'); branch('67','color');
  emit('5242');
  label('color');
  emit('0443'+w(frames)); branch('6b','yellow');
  emit('06428698'); branch('60','store');
  label('yellow');
  emit('064287d0');
  label('store');
  emit('3282514051c9'+w((labels.block-pc-6)&65535)); // DBF D1, block
  emit('32bc87d94e75'); // place × in the next cell without touching the number
  label('original');
  emit('4ef9000077e4');
  assert.ok(pc<=art);
  for (const [p,name] of jumps) {
    assert.ok(labels[name]);
    rom.writeInt16BE(labels[name]-p,p);
  }
  return rom;
};
