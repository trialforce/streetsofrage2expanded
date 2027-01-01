'use strict';

const assert = require('node:assert/strict');
const readSheet = require('./run-sheet');
const { colors } = require('./same-character');

// Weapon angle and X/Y offsets from the feet when facing right.
// Update_WeaponAnimation mirrors X and reads FrameID in descending order.
const hands = [
  [[-16,-45,1],[-23,-44,1],[-24,-47,1],[-17,-43,1],[-2,-45,0],[7,-48,7]],
  [[-11,-45,1],[-7,-42,1],[6,-44,0],[16,-52,7],[14,-54,7],[9,-48,0]],
  [[27,-52,7],[22,-52,7],[20,-39,7],[4,-36,0],[-9,-41,1],[-1,-34,0]],
];

function adjustRunning(rom) {
  // Init_Obj_Shadow handles ground position and the sprite limit.
  // On the ground, enable shadows only for the three new runs.
  // Max also uses animation $50 for a throw outside Obj_Standing.
  const shadow = Buffer.from([
    '4a6d005e661e',         // airborne objects use the original path
    'bbfcfffff000621c',     // P1 and P2 only
    '0c6d0004000c6214',     // Max, Axel and Blaze
    '0c550002660e',         // Obj_Standing
    '0c6d005000106606',     // CurrentAnimation without the facing bit
    '4ef900021dea',
    '4e75',
  ].join(''),'hex');
  assert.equal(rom.toString('hex',0x21de2,0x21de8),'4a6d005e6602');
  assert.ok(rom.subarray(0x2c8400,0x2c8400+shadow.length).every(x=>x===255));
  shadow.copy(rom,0x2c8400);
  rom.write('4ef9002c8400',0x21de2,'hex');

  // The original button check still controls when the sound plays.
  Buffer.from('203c0000043572004ef900040008','hex').copy(rom,0x2800a0);
  for (const [sound,routine,op] of [[0xbebe,0x2800b0,'06aa'],[0xbf02,0x2800d0,'04aa']]) {
    assert.equal(rom.toString('hex',sound,sound+14),'203c0000043572004eb900040008');
    assert.equal(rom.toString('hex',sound+14,sound+22),op+'000340000040');
    Buffer.from('0c6a0006000c66064eb9002800a0','hex').copy(rom,sound); // Skate only
    rom.writeUInt16BE(0x4eb9,sound+14);
    rom.writeUInt32BE(routine,sound+16);
    rom.writeUInt16BE(0x4e71,sound+20);
    Buffer.from([
      '4a6a000c','660a', // tst.w ObjID(a2) / bne.s others
      op+'000280000040','4e75', // Max +/- 2.50
      op+'000340000040','4e75', // others +/- 3.25
    ].join(''),'hex').copy(rom,routine);
  }

  assert.equal(rom.toString('hex',0x11078,0x11080),'0240fffe34310000');
  Buffer.from('4eb9002801004e71','hex').copy(rom,0x11078);
  Buffer.from([
    '0240fffe',         // andi.w #$fffe,d0
    '0c400050','6620',  // running animation
    '0c550002','661a',  // Obj_Standing excludes Max's throw
    '342d000c','0c420004','6210', // ObjID through Blaze
    'c4fc000c',         // mulu.w #12,d2 (IDs 0, 2, 4)
    '43f900280180','d2c2', // lea hands,a1 / adda.w d2,a1
    '74b0','4e75',      // d2 = -$50 offsets the original ADD.W D0,D2
    '34310000','4e75',  // others: move.w (a1,d0.w),d2
  ].join(''),'hex').copy(rom,0x280100);
  hands.forEach((poses,id) => poses.forEach(([x,y,angle],i) => {
    Buffer.from([-x,y,angle,0]).copy(rom,0x280180+id*24+(5-i)*4);
  }));
}

// Group occupied tiles into sprites up to 4 x 4 tiles. The VDP reads
// columns and the game mirrors left-facing art to face right.
function convert({ width, height, pixel }, ground, palette) {
  const parts = [], bytes = [];
  const color = (x,y) => parseInt(palette[pixel(x,y)],16);
  const tiles = new Map();
  for (let y = -Math.ceil(ground/8); y*8+ground < height; y++) {
    for (let x = -5; x < 5; x++) {
      const tile = [];
      for (let j = 0; j < 8; j++) {
        for (let i = 0; i < 8; i += 2) {
          const px = Math.floor(width/2) + x*8 + 7-i, py = ground + y*8 + j;
          tile.push(color(px,py)*16 + color(px-1,py));
        }
      }
      if (tile.some(Boolean)) tiles.set(y*32+x, tile);
    }
  }
  for (const key of tiles.keys()) {
    const y = Math.round(key/32), x = key-y*32;
    let w = 1, h = 1;
    while (w < 4 && tiles.has(key+w)) w++;
    while (h < 4 && Array.from({length:w}, (_,i) => tiles.has(key+h*32+i)).every(Boolean)) h++;
    parts.push(x*8, -(x+w)*8, y*8, (w-1)*4+h-1, 0, bytes.length/32);
    // VDP mirroring also reverses the column order.
    for (let i = w-1; i >= 0; i--) {
      for (let j = 0; j < h; j++) {
        const id = key+i+j*32;
        bytes.push(...tiles.get(id));
        tiles.delete(id);
      }
    }
  }
  assert.ok(bytes.length > 0 && bytes.length <= 80*32, 'Player VRAM limit exceeded');
  const words = bytes.length/2;
  // Update_Mappings uses DBF, so the count starts at N-1.
  const mapping = Buffer.from([0, parts.length/6-1, 0x94, words>>8, 0x93, words&255, ...parts]);
  return { mapping, art: Buffer.from(bytes) };
}

module.exports = function running(base) {
  assert.equal(base.toString('hex',0xbea8,0xbeb2), '0c6a0006000c66000096');
  assert.equal(base.toString('hex',0x20e94,0x20e9a), '43f10000d2d1');
  assert.ok(base.length <= 0x280000);
  const rom = Buffer.alloc(0x300000, 0xff);
  base.copy(rom);
  rom.writeUInt32BE(rom.length-1, 0x1a4);
  // Init_Run jumps straight to direction checks after the Skate check.
  rom.writeUInt16BE(0x6008, 0xbea8);
  // Update_Animation receives the animation without facing in D0 and ObjID x 2 in D1.
  Buffer.from('4eb900280000','hex').copy(rom,0x20e94);
  Buffer.from([
    '0c400050','6636', // BNE original for animations other than $50
    '0c410008','6230', // BHI original preserves Skate and other objects
    '0c550002','662a', // BNE original outside Obj_Standing preserves Max's throw
    '43f900280080',    // lea table,a1
    'bbfcfffff000','6616', // use the normal table for everyone except P2
    '0c780002fc18','670e', // Duel uses its own palette
    '3038ef0c','b06d000c','6604', // compare fighters
    '43e9000c',        // lea 12(a1),a1 selects the P2 variants
    '22711000','4e75', // movea.l (a1,d1.w),a1 / rts
    '43f10000d2d1','4e75', // original: lea (a1,d0.w),a1 / adda.w (a1),a1
  ].join(''),'hex').copy(rom,0x280000);

  adjustRunning(rom);
  let ptr = 0x280200;
  for (const [id,name] of ['max','axel','blaze'].entries()) {
    const frames = readSheet(name);
    for (const variant of [0,1]) {
      const palette = variant ? colors[id] : '0123456789abcdef';
      rom.writeUInt32BE(ptr,0x280080 + variant*12 + id*4);
      rom.writeUInt16BE(frames.length,ptr);
      const script = ptr+2;
      ptr = script + frames.length*12;
      for (const [i,frame] of frames.entries()) {
        const { mapping, art } = convert(frame,[87,78,70][id],palette);
        const reg = script+i*12;
        rom.writeUInt16BE(id === 0 ? 5 : 4,reg);
        rom.writeUInt32BE(ptr,reg+2);
        ptr += mapping.copy(rom,ptr);
        // A DMA transfer cannot cross a 128 KiB bank boundary.
        if ((ptr & 0x1ffff) + art.length > 0x20000) ptr = (ptr+0x1ffff)&~0x1ffff;
        const src = ptr/2;
        Buffer.from([0x95,src,0x96,src>>8,0x97,src>>16]).copy(rom,reg+6);
        assert.ok(ptr+art.length <= rom.length);
        ptr += art.copy(rom,ptr);
      }
    }
  }
  return rom;
};
