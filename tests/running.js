'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const rom = require('node:fs').readFileSync(path.join(__dirname,'../build',require('../version').filename));
const read = require('../patches/run-sheet');
const { colors } = require('../patches/same-character');

assert.equal(rom.length,rom.readUInt32BE(0x1a4)+1);
let sum = 0;
for (let i=512; i<rom.length; i+=2) sum += rom.readUInt16BE(i);
assert.equal(sum & 0xffff,rom.readUInt16BE(398));
assert.equal(0xbeaa+rom[0xbea9],0xbeb2);
for (const [sound,op] of [[0xbebe,0x06aa],[0xbf02,0x04aa]]) {
  assert.equal(rom.toString('hex',sound,sound+14),'0c6a0006000c66064eb9002800a0');
  const step = rom.readUInt32BE(sound+16);
  assert.equal(rom.readUInt16BE(step+6),op);
  assert.equal(rom.readUInt16BE(step+16),op);
  assert.equal(rom.readUInt32BE(step+8),2.5*65536);
  assert.equal(rom.readUInt32BE(step+18),3.25*65536);
}
const weapon = rom.readUInt32BE(0x1107a);
for (const pc of [8,14,24]) assert.equal(pc+2+rom.readInt8(weapon+pc+1),42);
assert.equal(rom.readUInt32BE(weapon+42),0x34310000);
const routine = rom.readUInt32BE(0x20e96);
for (const [pc,end] of [[4,60],[10,60],[16,60],[30,54],[38,54],[48,54]]) {
  assert.equal(pc+2+rom.readInt8(routine+pc+1),end);
}

// Run the diagonal movement instructions facing both directions.
function verticalStep(input,id,d7) {
  assert.equal(rom.readUInt16BE(input),0x4eb9);
  let pc=rom.readUInt32BE(input+2), d0=0, y=0, zero=false;
  const word=()=>{ const value=rom.readUInt16BE(pc); pc+=2; return value; };
  for (let i=0; i<20; i++) {
    const op=word();
    switch (op) {
      case 0x4eb9: assert.equal(rom.readUInt32BE(pc),0x290320); pc+=4; break;
      case 0x357c: assert.equal(word(),2); assert.equal(word(),0xae); break;
      case 0x203c: d0=word()*65536+word(); break;
      case 0x4a6a: assert.equal(word(),12); zero=id===0; break;
      case 0x6606: if (!zero) pc+=6; break;
      case 0x0807: zero=(d7 & (1<<word()))===0; break;
      case 0x6704: if (zero) pc+=4; break;
      case 0x91aa: assert.equal(word(),0x44); y-=d0; break;
      case 0xd1aa: assert.equal(word(),0x44); y+=d0; break;
      case 0x4e75: return y/65536;
      default: assert.fail(op.toString(16));
    }
  }
  assert.fail('Diagonal run routine did not return');
}
for (const [input,x] of [[0xbeec,0x800],[0xbf30,0x400]]) {
  for (const id of [0,2,4,6]) {
    const v=id===0 ? 1.25 : 1.625;
    for (const [keys,y] of [[0,0],[0x100,-v],[0x200,v],[0x300,0],[0,0]]) {
      assert.equal(verticalStep(input,id,x|keys),y);
    }
  }
}
console.log('Diagonal running OK');

// Simulate directional input and the path without horizontal movement.
function execute(pc,m,newPresses,heldButtons) {
  const word=()=>{const v=rom.readUInt16BE(pc); pc+=2; return v;};
  let d=0,z=false,d0=newPresses;
  for(let i=0;i<60;i++) {
    const op=word();
    if ([0x60,0x66,0x67].includes(op>>8)) {
      if (op>>8===0x60 || (op>>8===0x67)===z) pc+=op&255;
      continue;
    }
    switch(op) {
      case 0x1200: d=newPresses; break;
      case 0x4601: d=~d; break;
      case 0xc211: d&=heldButtons; break;
      case 0x0201: case 0x0240: d&=word(); z=d===0; break;
      case 0xb22a: z=d===m[word()]; break;
      case 0x4a2a: z=m[word()]===0; break;
      case 0x08ea: {const bit=word();m[word()]|=1<<bit;break;}
      case 0x08aa: {const bit=word();m[word()]&=~(1<<bit);break;}
      case 0x082a: {const bit=word();z=!(m[word()]&(1<<bit));break;}
      case 0x1540: m[word()]=d0; break;
      case 0x422a: m[word()]=0;break;
      case 0x50ea: m[word()]=255;break;
      case 0x357c: {const v=word();m.writeUInt16BE(v,word());break;}
      case 0xe048: d0=d>>>8;break;
      case 0x0200: d0&=word();z=d0===0;break;
      case 0x1541: m[word()]=d; break;
      case 0x157c: {const v=word();m[word()]=v;break;}
      case 0x0c52: z=m.readUInt16BE(0)===word();break;
      case 0x1211: d=heldButtons; break;
      case 0xc22a: d&=m[word()]; z=d===0; break;
      case 0x532a: m[word()]--; break;
      case 0x3007: d=heldButtons<<8|newPresses; break;
      case 0x0c40: z=d===word();break;
      case 0x426a: m.writeUInt16BE(0,word());break;
      case 0x0c6a: {const v=word();z=v===m.readUInt16BE(word());break;}
      case 0x026a: case 0x006a: {
        const v=word(),p=word(),a=m.readUInt16BE(p);
        m.writeUInt16BE(op===0x026a ? a&v : a|v,p);break;
      }
      case 0x4eb9:
        if (rom.readUInt32BE(pc)===0x290320) m.writeUInt16BE(2,0xae);
        else if (rom.readUInt32BE(pc)===0x2800a0) m.sounds++;
        else {
          m.y+=verticalStep(pc-2,m.readUInt16BE(12),heldButtons<<8);
          m.writeUInt16BE(2,0xae);
        }
        pc+=4;break;
      case 0x4ef9:
        if(rom.readUInt32BE(pc)===0x290000) {pc=0x290000;break;}
        assert.equal(rom.readUInt32BE(pc),0x52b4);return;
      case 0x4e75: return;
      default: assert.fail(op.toString(16));
    }
  }
  assert.fail('Input routine did not return');
}
for (const id of [0,2,4,6]) for (const side of [0,1]) for (const dir of [1,2]) {
  const m=Buffer.alloc(256);
  m.writeUInt16BE(2,0);
  m.writeUInt16BE(id,12); m.writeUInt16BE(side,14);
  m.y=0; m.sounds=0;
  const read=(newPress,held)=>execute(rom.readUInt32BE(0x822),m,newPress,held);
  const movePlayer=held=>execute(rom.readUInt32BE(0xbf3c),m,0,held);
  read(dir,dir); read(0,0);
  assert.equal(m[0x48]&16,0);
  read(dir,dir);
  for(let i=0;i<30;i++) {
    if(i) read(0,dir);
    assert.equal(m[0x48]&16,16);
    movePlayer(dir);
    assert.equal(m.readUInt16BE(14),0x50+side);
  }
  assert.equal(m.y,30*(id===0?1.25:1.625)*(dir===1?-1:1));
  assert.equal(m.sounds,id===6?1:0);
  read(8,8|dir);
  assert.equal(m[0x48]&16,16);
  movePlayer(0);
  assert.equal(m[0x48]&16,0);
}
console.log('Vertical running OK');

const keyboard=rom.readUInt32BE(0x822);
for(const [before,after] of [[8,4],[4,8],[1,2],[2,1],[9,6],[6,9]]) {
  for(let pause=0;pause<=5;pause++) {
    const m=Buffer.alloc(256);
    m.writeUInt16BE(2,0);
    execute(keyboard,m,before,before);
    execute(keyboard,m,0,0);
    execute(keyboard,m,before,before);
    assert.ok(m[0x48]&16);
    m.writeUInt16BE(2,0xae);
    for(let i=0;i<pause;i++) {
      execute(keyboard,m,0,0);
      if(!i) execute(rom.readUInt32BE(0xbf3c),m,0,0);
    }
    execute(keyboard,m,after,after);
    assert.equal(!!(m[0x48]&16),pause<=4);
    if(pause<=4) assert.equal(m[0x52],after);
  }
  for(const running of [false,true]) for(const final of [0,before,after]) {
    const m=Buffer.alloc(256);
    m.writeUInt16BE(2,0);
    if(running) {m[0x48]=16;m.writeUInt16BE(2,0xae);}
    execute(keyboard,m,32,before|32);
    execute(rom.readUInt32BE(0xbdb8),m,32,before|32);
    assert.equal(m[0x4b],before|32);
    m.writeUInt16BE(0x18,0);
    for(let i=0;i<40;i++) execute(keyboard,m,i===12?16:0,before);
    m[0x48]|=4;
    m.writeUInt16BE(2,0);
    execute(rom.readUInt32BE(0xc250),m,0,final);
    assert.equal(!!(m[0x48]&16),running && !!final);
    assert.equal(m[0x48]&4,0);
    assert.equal(m[0xfd],0);
    if(running && final) {
      execute(keyboard,m,0,final);
      assert.equal(m.readUInt16BE(0xae),1);
      assert.equal(m[0x52],final);
    }
  }
}
console.log('Run reversal and resuming a run after landing OK');

// Reconstruct each right-facing pose from DMA commands,
// coordinates and the 8x8 tiles received by the VDP.
for (const [id,name] of ['max','axel','blaze'].entries()) {
  const poses = read(name);
  assert.deepEqual(poses.map(p => p.n),[1,3,5,7,9,11]);
  for (const alt of [0,1]) {
    const script = rom.readUInt32BE(0x280080+id*4+alt*12);
    assert.equal(rom.readUInt16BE(script),6);
    for (const [i,{width,height,pixel}] of poses.entries()) {
      const p = script+2+i*12;
      assert.equal(rom.readUInt16BE(p),id===0 ? 5 : 4);
      const mapping = rom.readUInt32BE(p+2);
      const art = 2*(rom[p+7]+rom[p+9]*256+rom[p+11]*65536);
      const bytes = 2*(rom[mapping+3]*256+rom[mapping+5]);
      assert.ok(bytes<=80*32 && (art&0x1ffff)+bytes<=0x20000);
      const screen = Buffer.alloc(width*height);
      let blocks = 0;
      for (let j=0; j<=rom.readUInt16BE(mapping); j++) {
        const m = mapping+6+j*6;
        const w = 1+(rom[m+3]>>2), h = 1+(rom[m+3]&3);
        assert.equal(rom.readInt8(m)+rom.readInt8(m+1),-8*w);
        assert.equal(rom.readUInt16BE(m+4),blocks);
        for (let x=0; x<w*8; x++) for (let y=0; y<h*8; y++) {
          const u = w*8-1-x;
          const tile = blocks+(u>>3)*h+(y>>3);
          const byte = rom[art+32*tile+4*(y%8)+((u%8)>>1)];
          const color = u%2 ? byte&15 : byte>>4;
          if (!color) continue;
          const tx = (width>>1)+rom.readInt8(m)+x;
          const ty = [87,78,70][id]+rom.readInt8(m+2)+y;
          assert.ok(tx>=0 && tx<width && ty>=0 && ty<height);
          screen[ty*width+tx] = color;
        }
        blocks += w*h;
      }
      assert.equal(blocks*32,bytes);
      const hand = rom.readUInt32BE(weapon+32)+id*24+(5-i)*4;
      const mx = (width>>1)-rom.readInt8(hand);
      const my = [87,78,70][id]+rom.readInt8(hand+1);
      assert.ok(rom[hand+2]<8 && screen[my*width+mx],name+' missing weapon support in pose '+poses[i].n);
      for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
        const color = pixel(x,y);
        assert.equal(screen[y*width+x],alt ? parseInt(colors[id][color],16) : color);
      }
    }
  }
  console.log(name, 'OK');
}
