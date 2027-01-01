'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const rom = fs.readFileSync(path.join(__dirname,'../build',require('../version').filename));
const ram = Buffer.alloc(65536);

// Run the new 68000 instructions and the original Obj_Jump movement step.
function execute(pc,a2,d7=0,d6=0) {
  const stack=[];
  const w=()=>{const n=rom.readUInt16BE(pc);pc+=2;return n;};
  const l=()=>w()*65536+w();
  const sign=v=>v<<16>>16;
  let d0=0,a0=0,cmp=0;
  for(let i=0;i<100;i++) {
    if(pc===0xc138) return 'takeoff';
    const op=w(), b=op>>8;
    if (b>=0x60 && b<=0x6f) {
      const cond={96:true,101:cmp<0,102:cmp!==0,103:cmp===0,106:cmp>=0,107:cmp<0,108:cmp>=0,111:cmp<=0};
      assert.ok(b in cond);
      if(cond[b]) pc+=op<<24>>24;
      continue;
    }
    switch(op) {
      case 0x4eb9: {const target=l();stack.push(pc);pc=target;break;}
      case 0x4ef9: pc=l();break;
      case 0x4e75: if(!stack.length)return;pc=stack.pop();break;
      case 0x4e71:break;
      case 0x2f08:stack.push(a0);break;
      case 0x205f:a0=stack.pop();break;
      case 0x41f8:a0=w();break;
      case 0xb5fc:cmp=0xffff0000+a2-l();break;
      case 0x5488:a0+=2;break;
      case 0x30aa:ram.writeUInt16BE(ram.readUInt16BE(a2+w()),a0);break;
      case 0x357c:{const v=w();ram.writeUInt16BE(v,a2+w());break;}
      case 0x42aa:ram.writeInt32BE(0,a2+w());break;
      case 0x0c6a:{const v=w();cmp=ram.readUInt16BE(a2+w())-v;break;}
      case 0x082a:{const bit=w();cmp=ram[a2+w()]&(1<<bit);break;}
      case 0x3007:d0=d7;break;
      case 0x102a:d0=ram[a2+w()];break;
      case 0x0200:cmp=d0&=w();break;
      case 0x0c00:cmp=(d0&255)-w();break;
      case 0xe048:d0=(d0&65535)>>>8;break;
      case 0x1540:ram[a2+w()]=d0;break;
      case 0x04aa:case 0x06aa:{
        const v=l(),p=a2+w();
        ram.writeInt32BE(ram.readInt32BE(p)+(op===0x04aa?-v:v),p);
        break;
      }
      case 0x0240:cmp=d0&=w();break;
      case 0x302a:d0=ram.readUInt16BE(a2+w());break;
      case 0x536a:{
        const p=a2+w();
        cmp=ram.readInt16BE(p)-1;
        ram.writeInt16BE(cmp,p);
        break;
      }
      case 0xd040:d0*=2;break;
      case 0x257b:{
        const base=pc,ext=w();
        assert.equal(ext>>8,0);
        ram.writeInt32BE(rom.readInt32BE(base+(ext<<24>>24)+d0),a2+w());
        break;
      }
      case 0x9050:d0=sign(d0-ram.readUInt16BE(a0));break;
      case 0x4a40:cmp=sign(d0);break;
      case 0x4440:case 0x4480:d0=-d0;break;
      case 0x0c40:cmp=(d0&65535)-w();break;
      case 0x257c:{const v=l();ram.writeUInt32BE(v,a2+w());break;}
      case 0x203c:d0=l();break;
      case 0x202a:d0=ram.readInt32BE(a2+w());break;
      case 0x0c80:cmp=d0-(l()|0);break;
      case 0x0806:cmp=d6&(1<<w());break;
      case 0x0807:cmp=d7&(1<<w());break;
      case 0x0680:d0+=l();break;
      case 0x0480:d0-=l();break;
      case 0x2540:ram.writeInt32BE(d0,a2+w());break;
      case 0xd1aa:{const p=a2+w();ram.writeInt32BE(ram.readInt32BE(p)+d0,p);break;}
      case 0x91aa:{const p=a2+w();ram.writeInt32BE(ram.readInt32BE(p)-d0,p);break;}
      default:assert.fail((pc-2).toString(16)+' / '+op.toString(16));
    }
  }
  assert.fail('Routine did not return');
}

const players=[0xef00,0xf000];
const { heightPercent }=require('../patches/short-hop');
function peak(v) {
  let y=0,heightPx=0;
  do {
    y+=v;
    heightPx=Math.max(heightPx,-y);
    v+=0x4000;
  } while(y<0);
  return heightPx/65536;
}
for(const p of players) for(const id of [0,2,4,6]) for(const release of [1,2,3,4,5]) {
  ram.fill(0,p,p+256);
  const v=rom.readInt32BE(0xbdf4+2*id);
  ram.writeUInt16BE(id,p+12);
  ram.writeUInt16BE(4,p+0x3a);
  ram.writeInt32BE(v,p+0x2e);
  ram.writeInt32BE(0x20000,p+0x2a);
  for(let i=1;i<=5;i++) {
    const result=execute(0xc11c,p,0x800|(i===release?0:0x2000));
    assert.equal(result,i===5?'takeoff':undefined);
  }
  const expected=peak(v)*(release<=4?heightPercent/100:1);
  assert.ok(Math.abs(peak(ram.readInt32BE(p+0x2e))-expected)<0.001);
  assert.equal(ram.readInt32BE(p+0x2a),0x20000);
}
console.log('Short hop height and C release window OK');
for (const side of [-1,1]) for (const distance of [0,15,16,32]) {
  for(const p of players) {
    ram.writeUInt16BE(0x816,p+0xae);
    ram.writeUInt16BE(p===0xef00?100:500,p+0x20);
    execute(rom.readUInt32BE(0x290202),p);
  }
  for(const p of players) for(const type of ['running','walking','neutral']) {
    const dir=type==='neutral'?0:side===1?8:4;
    ram[p+0x4b]=dir;
    ram.writeUInt16BE((p===0xef00?100:500)+side*distance,p+0x20);
    ram.writeUInt16BE(1,p+0xae);
    ram[p+0x48]=type==='walking'?0:16;
    ram.writeInt32BE(0,p+0x40);
    execute(rom.readUInt32BE(0xbde4),p,dir<<8);
    const longBranch=type==='running' && distance>=16;
    assert.equal(ram.readInt32BE(p+0x2a),longBranch?0x20000:0);
    let x=0;
    for(let i=1;i<=40;i++) {
      execute(0xc1b0,p,0,dir);
      if(type!=='neutral') x+=side*Math.min(longBranch?3:2,(longBranch?2:0)+i/4);
      assert.equal(ram.readInt32BE(p+0x40)/65536,x);
    }
  }
}
console.log('Normal, neutral and running jumps OK');

// Compare against the previous routine. Only X displacement may change.
for (const p of players) for (const [direction,speed] of [[0,0],[4,-1.75],[8,1.75],[4,2],[8,2.75]]) {
  for (const face of [0,1]) for (const attack of [0,2,0x22]) for (const key of [0,1,2,4,5,8,10,12]) {
    ram.fill(0,p,p+256);
    ram.writeUInt16BE((attack ? 0x34 : 4)+face,p+14);
    ram[p+0x48]=attack;
    ram[p+0x4b]=direction;
    ram.writeInt32BE(speed*65536,p+0x2a);
    ram.writeInt32BE(-0x48000,p+0x2e);
    ram.writeInt32BE(-0x150000,p+0x5e);
    const player=ram.subarray(p,p+256);
    const start=Buffer.from(player);
    execute(0x2903c0,p,key<<8,direction);
    const expected=Buffer.from(player);
    const sign=(key&12)===4 ? -1 : (key&12)===8 ? 1 : 0;
    const adjustment=attack ? 0 : sign*Math.round((speed>=2 ? 0.6 : 0.4)*65536);
    expected.writeInt32BE(expected.readInt32BE(0x40)+adjustment,0x40);
    start.copy(player);
    execute(0xc1b0,p,key<<8,direction);
    assert.deepEqual(player,expected);
  }
}
console.log('Air control, facing and steering lock after attack OK');

for(const p of players) for(const dir of [1,2]) for(const side of [0,1]) {
  for(const attack of [0,2,0x22]) for(const key of [0,1,2,4,8,5,10]) {
    ram.fill(0,p,p+256);
    ram[p+15]=4+side;
    ram[p+0x48]=attack;
    execute(0xc122,p,dir<<8);
    execute(0xc122,p,8<<8);
    assert.equal(ram[p+0x4b],dir);
    const player=ram.subarray(p,p+256);
    const expected=Buffer.from(player);
    const fineControl=attack ? 0 : ((key>>1&1)-(key&1))*Math.round(65536*0.2);
    const sideways=attack ? 0 : ((key>>3&1)-(key>>2&1))*Math.round(65536*0.4);
    expected.writeInt32BE(sideways,0x40);
    expected.writeInt32BE((dir===1?-65536:65536)+fineControl,0x44);
    execute(0xc1b0,p,key<<8,0);
    assert.deepEqual(player,expected);
  }
}
for(const dir of [4,8,5,10]) {
  ram[0xef4b]=dir;
  execute(0xc122,0xef00,0x200);
  assert.equal(ram[0xef4b],dir);
  ram.writeInt32BE(0,0xef44);
  execute(0xc1b0,0xef00,0x100,dir&12);
  assert.equal(ram.readInt32BE(0xef44),0);
}
console.log('Lateral steering on vertical jumps and depth lock on horizontal jumps OK');
