'use strict';
const assert=require('node:assert/strict');
const rom=require('node:fs').readFileSync(require('node:path').join(
  __dirname,'..','build',require('../version').filename));
const { bufferFrames }=require('../patches/input-buffer');
const ram=Buffer.alloc(65536);
ram[0xfc03]=0x14;
const p1=0xef00,p2=0xf000;

// Run the injected Update_ObjMode routine and return D7.
function read(p,mode,pressed=0,held=0) {
  const m=ram.subarray(p,p+256);
  m.writeUInt16BE(mode);
  ram[p===p1?0xfc09:0xfc0b]=pressed;
  let pc=rom.readUInt32BE(0xb4fa),d7=held*256+pressed,d=0,cmp=0;
  function w(){pc+=2;return rom.readUInt16BE(pc-2);}
  for(let i=0;i<100;i++) {
    const op=w();
    switch(op) {
      case 0x0c38: {const v=w();cmp=ram[w()]-v;break;}
      case 0x4a38: cmp=ram[w()];break;
      case 0xb5fc: cmp=p+0xffff0000-(w()*65536+w());break;
      case 0x1038: d=ram[w()];break;
      case 0x082a: {const b=w();cmp=m[w()]&(1<<b);break;}
      case 0x0200: case 0x0240: cmp=d&=w();break;
      case 0x42aa: m.writeUInt32BE(0,w());break;
      case 0x0c52: cmp=mode-w();break;
      case 0x0c00: cmp=d-w();break;
      case 0x50ea: m[w()]=255;break;
      case 0x1540: m[w()]=d;break;
      case 0x3007: d=d7;break;
      case 0xe048: d>>>=8;break;
      case 0x3552: m.writeUInt16BE(mode,w());break;
      case 0x157c: {const v=w();m[w()]=v;break;}
      case 0x4a2a: cmp=m[w()];break;
      case 0x4a6a: cmp=m.readInt16BE(w());break;
      case 0x532a: m[w()]--;break;
      case 0x0c2a: {const v=w();cmp=m[w()]-v;break;}
      case 0x3012: d=mode;break;
      case 0xb06a: cmp=d-m.readUInt16BE(w());break;
      case 0x0247: d7&=w();break;
      case 0x7000: d=0;break;
      case 0x102a: d=m[w()];break;
      case 0xe148: d<<=8;break;
      case 0x8e40: d7|=d;break;
      case 0x8e2a: d7|=m[w()];break;
      case 0x08ea: {const b=w();m[w()]|=1<<b;break;}
      case 0x08aa: {const b=w();m[w()]&=~(1<<b);break;}
      case 0x156a: {const v=m[w()];m[w()]=v;break;}
      case 0x0807: cmp=d7&(1<<w());break;
      case 0x08c7: d7|=1<<w();break;
      case 0x302a: d=m.readUInt16BE(w());break;
      case 0x4e75: return d7;
      default: {
        const takeBranch={0x6000:true,0x6600:cmp!==0,0x6700:cmp===0,0x6e00:cmp>0,0x6f00:cmp<=0}[op];
        assert.notEqual(takeBranch,undefined,op.toString(16));
        pc+=takeBranch?rom.readInt16BE(pc):2;
      }
    }
  }
  assert.fail('Input buffer routine did not return');
}
if(!bufferFrames) {
  assert.equal(rom.readUInt16BE(0xb4f8),0x302a);
  process.exit(0);
}
for(const p of [p1,p2]) for(const delay of [1,bufferFrames,bufferFrames+1]) {
  for(const [mode,button,dir,flags] of [[0x14,16,0,0],[0x18,32,1,4],[0x26,64,8,0],[0x18,16,4,18]]) {
    ram.fill(0,p,p+256);
    ram[p+0x48]=flags;
    read(p,mode,button,dir);
    ram[p+0x48]=0;
    for(let f=1;f<delay;f++) assert.equal(read(p,mode),0);
    const valid=delay<=bufferFrames;
    assert.equal(read(p,2),valid?dir*256+button:0);
    assert.equal(ram[p+0x48]&16,valid?flags&16:0);
    assert.equal(read(p,2),0);
  }
}
read(p1,0x24,16); read(p2,0x28,64); read(p1,0x24,32);
assert.equal(read(p1,2),32);
assert.equal(read(p2,2),64);
read(p1,0x14,32); read(p1,0x18); assert.equal(read(p1,2),0);
read(p1,0x18,16); assert.equal(read(p1,2),0);
ram[p1+0x3b]=1; read(p1,0x18,16); ram[p1+0x3b]=0;
assert.equal(read(p1,0x18),16);
assert.equal(read(p1,2),0);
console.log('Input buffering, expiration, priority and P1/P2 OK');
