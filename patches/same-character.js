'use strict';

const assert = require('node:assert/strict');

// Enemies use the Duel palette row in co-op.
// Approximate Pal_Alt ($1090A) with colors from the player row ($A5E0).
// Each digit remaps one index from 0 through F. Zero is transparent.
const colors = [
  '0123459a672bc89f', // Max
  '0123459fbc2dedef', // Axel
  '0123459a89accdef', // Blaze
  '0123459a89a67bcf', // Skate
];

module.exports = function allowSameCharacter(base) {
  assert.equal(base.length, 0x200000);
  assert.equal(base.toString('hex', 0x434, 0x438), '51f8fd11');
  assert.equal(base.toString('hex', 0x55c, 0x564), '2c6d003c2c2d00b4');
  const rom = Buffer.alloc(0x280000, 0xff);
  base.copy(rom);
  rom.writeUInt32BE(rom.length - 1, 0x1a4);
  rom[0x434] = 0x50; // Use ST instead of SF in Cheat_SelectSameCharacter.

  // Mirror DMA commands and art while preserving 128 KiB boundaries.
  const delta = 0x180000;
  const processed = new Set();
  colors.forEach((mapping, id) => {
    assert.equal(mapping.length, 16);
    const pal = Array.from(mapping, c => parseInt(c, 16));
    const table = base.readUInt32BE(0x20eac + id * 4);
    for (let i = table; i < table + 100; i += 2) {
      const script = i + base.readInt16BE(i);
      const n = base.readUInt16BE(script);
      for (let j = script + 2; j < script + 2 + n * 12; j += 12) {
        const dma = j + 6;
        if (processed.has(dma)) continue;
        processed.add(dma);
        assert.ok(dma >= 0xf9d4c && dma + 6 <= 0xfbf92);
        assert.deepEqual([base[dma], base[dma+2], base[dma+4]], [0x95, 0x96, 0x97]);
        const art = 2 * (base[dma+1] | (base[dma+3] << 8) | (base[dma+5] << 16));
        const p = base.readUInt32BE(j + 2);
        assert.equal(base[p+2], 0x94);
        assert.equal(base[p+4], 0x93);
        const end = art + 2 * (256 * base[p+3] + base[p+5]);
        assert.ok(art >= 0x81770 && end <= 0xf9d4c);
        for (let x = art; x < end; x++) {
          rom[x + delta] = (pal[base[x] >> 4] << 4) | pal[base[x] & 15];
        }
        base.copy(rom, dma + delta, dma, dma + 6);
        rom[dma + delta + 5] += delta / 0x20000;
      }
    }
  });

  // Intercept only P2 graphics loads. Duel applies its own alternate
  // palette. Restore D6 before returning.
  Buffer.from('4eb9002000004e71', 'hex').copy(rom, 0x55c);
  Buffer.from([
    '2c6d003c',     // movea.l $3c(a5),a6
    '0c780002fc18', // cmpi.w #2,TwoPlayerGame
    '6720',         // beq.s done
    '3c2d000c',     // move.w ObjID(a5),d6
    'bc78ef0c',     // cmp.w P1.ObjID,d6
    '6616',         // bne.s done
    'bdfc000f9d4c', // cmpa.l #$f9d4c,a6
    '650e',         // blo.s done
    'bdfc000fbf92', // cmpa.l #$fbf92,a6
    '6406',         // bhs.s done
    'ddfc00180000', // adda.l #$180000,a6
    '2c2d00b4',     // done: move.l SpriteSize(a5),d6
    '4e75',         // rts
  ].join(''), 'hex').copy(rom, 0x200000);
  return rom;
};

module.exports.colors = colors;
