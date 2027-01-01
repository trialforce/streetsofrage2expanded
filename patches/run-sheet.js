'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { inflateSync } = require('node:zlib');
const assert = require('node:assert/strict');

function paeth(a, b, c) {
  const p = a + b - c;
  const x = Math.abs(p-a), y = Math.abs(p-b), z = Math.abs(p-c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}

// Non-interlaced indexed PNG with one byte per pixel.
module.exports = function readSheet(name) {
  const png = fs.readFileSync(path.join(__dirname, '..', 'Sprites', name + '_run.png'));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  assert.equal(png.toString('hex', 24, 29), '0803000000');
  const parts = [];
  const palette = '98ade453671bc2f0';
  for (let i = 8; i < png.length; ) {
    const type = png.toString('ascii', i+4, i+8);
    const data = png.subarray(i+8, i+8+png.readUInt32BE(i));
    if (type === 'IDAT') parts.push(data);
    if (type === 'PLTE') assert.equal(data.toString('hex'),
      '7777ceaeaeff315792ffff00ff9200ae7731773100ffae77ff3100920000ffffffaeaeae777777313131000000ffffff');
    if (type === 'tRNS') assert.equal(data.toString('hex'), 'ff'.repeat(15)+'00');
    i += 12 + data.length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  assert.equal(raw.length, (w+1)*h);
  const pixels = Buffer.alloc(w*h);
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[pos++];
    assert.ok(filter <= 4);
    for (let x = 0; x < w; x++) {
      const i = y*w+x;
      const a = x ? pixels[i-1] : 0, b = y ? pixels[i-w] : 0;
      const c = x && y ? pixels[i-w-1] : 0;
      pixels[i] = raw[pos++] + [0, a, b, (a+b)>>1, paeth(a,b,c)][filter];
      assert.ok(pixels[i] < 16);
    }
  }
  assert.equal((w%4)+(h%4), 0);
  return [1,3,5,7,9,11].map(n => {
    const width = w/4, height = h/4;
    const startOffset = Math.floor((n-1)/4)*height*w + (n-1)%4*width;
    const pixel = (x,y) => x<0 || x>=width || y<0 || y>=height ? 0 :
      parseInt(palette[pixels[startOffset+y*w+x]],16);
    return { n, width, height, pixel };
  });
};
