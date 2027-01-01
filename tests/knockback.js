'use strict';

const assert = require('node:assert/strict');
const rom = require('node:fs').readFileSync(require('node:path').join(__dirname,'../build',require('../version').filename));
const scale = 65536;

// Simulate impulse selection from the build using Chk_Hit registers.
function impact(heightPx,mode=0x14,weapon=0,target=0xfffff100,attacker=0xffffef00) {
  const m=Buffer.alloc(256);
  m.writeInt32BE(-heightPx*scale,0x5e);
  m.writeUInt32BE(weapon,0x86);
  let pc=rom.readUInt32BE(0x54ca),cmp=0,d0=0,a0=0;
  const w=()=>{const v=rom.readUInt16BE(pc);pc+=2;return v;};
  const l=()=>w()*65536+w();
  for(let i=0;i<60;i++) {
    const op=w();
    const jumps={0x60:true,0x62:cmp>0,0x63:cmp<=0,0x65:cmp<0,0x66:cmp!==0,0x67:cmp===0,0x6e:cmp>0};
    if((op>>8) in jumps) {
      if(jumps[op>>8]) pc+=op&255;
      continue;
    }
    switch(op) {
      case 0x357c:{const n=w();m.writeUInt16BE(n,w());break;}
      case 0x257c:{const n=l();m.writeUInt32BE(n,w());break;}
      case 0x426a:m.writeUInt16BE(0,w());break;
      case 0xb5fc:cmp=target-l();break;
      case 0xb7fc:cmp=attacker-l();break;
      case 0x4aaa:cmp=m.readInt32BE(w());break;
      case 0x0c53:cmp=mode-w();break;
      case 0x2f00:case 0x2f08:case 0x205f:case 0x201f:break;
      case 0x7000:d0=0;break;
      case 0x302a:d0=m.readInt16BE(w());break;
      case 0x4440:cmp=d0=-d0;break;
      case 0x0c40:cmp=d0-w();break;
      case 0x303c:d0=w();break;
      case 0xd040:d0*=2;break;
      case 0x41f9:a0=l();break;
      case 0x2570:assert.equal(w(),0);m.writeUInt32BE(rom.readUInt32BE(a0+d0),w());break;
      case 0x4e75:return [m.readInt32BE(0x92),m.readInt32BE(0x2e)];
      default:assert.fail(op.toString(16));
    }
  }
  assert.fail('Chk_Hit did not return');
}
const original=[2*scale,-0x53c00];
for(const h of [0,1,12,34,57,128]) {
  for(const mode of [0x2a,0x2e,0x30]) assert.deepEqual(impact(h,mode),original);
  assert.deepEqual(impact(h,2,0xfffff700),original);
  assert.deepEqual(impact(h,0x14,0,0xfffff000),original);
  assert.deepEqual(impact(h,0x14,0,0xfffff100,0xfffff200),original);
}
for(const p of [0xe988,0x17c6a,0x1a0f2,0x1dddc,0x1ff5c]) {
  assert.equal(rom.toString('hex',p,p+8),'4eb900290800600e');
}
for(const attacker of [0xffffef00,0xfffff000]) for(let h=0;h<128;h++) {
  const [dx,dy]=impact(h,0x14,0,0xfffff100,attacker);
  let y=-h*scale, peak=y, x=0;
  for(let v=dy; ;v+=rom.readUInt16BE(0xe9aa)) {
    x+=dx;
    y+=v;
    peak=Math.min(peak,y);
    if(y>=0) break;
  }
  assert.ok(Math.abs(-peak/scale-h-57.421875*(h?0.3:1.4))<0.001);
  assert.ok(Math.abs(x/scale-86*0.3)<0.001);
}
console.log('Ground and airborne knockback and exceptions OK');
