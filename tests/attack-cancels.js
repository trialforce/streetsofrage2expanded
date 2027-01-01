'use strict';
const assert=require('node:assert/strict');
const rom=require('node:fs').readFileSync(require('node:path').join(
  __dirname,'..','build',require('../version').filename));

// Follow the Obj_Combo branch to the selected action.
function action(anim,d7,{run=false,damage=false,health=true,air=false}={}) {
  const obj=Buffer.alloc(256);
  obj.writeUInt16BE(anim,14);
  obj[0x48]=run?16:0;
  obj[0x49]=damage?4:0;
  obj[0x5e]=air?255:0;
  obj.writeUInt32BE(0x000410ff,0x9c);
  let pc=0xc468,d0,cmp;
  const stack=[];
  function w() { pc+=2; return rom.readUInt16BE(pc-2); }
  function l() { pc+=4; return rom.readUInt32BE(pc-4); }
  for(let i=0;i<80;i++) {
    if([0xbe16,0xbdb6,0xadc0,0xc46e].includes(pc)) {
      assert.equal(stack.length,0);
      assert.equal(obj.readUInt32BE(0x9c),pc===0xc46e?0x410ff:0);
      return [pc,obj[15]&1];
    }
    const op=w();
    switch(op) {
      case 0x4ef9: pc=l(); break;
      case 0x4eb9: {
        const destination=l();
        if(destination===0xadc0) pc=destination;
        else {assert.equal(destination,rom.readUInt32BE(0xadb8));cmp=health?1:0;}
        break;
      }
      case 0x302a: d0=obj.readUInt16BE(w()); break;
      case 0x0440: d0=(d0-w())&65535; break;
      case 0x0c40: cmp=d0-w(); break;
      case 0x082a: {const bit=w();cmp=obj[w()]&(1<<bit);break;}
      case 0x0807: cmp=d7&(1<<w());break;
      case 0x4aaa: cmp=obj.readUInt32BE(w());break;
      case 0x08aa: {const bit=w();obj[w()]&=~(1<<bit);break;}
      case 0x08ea: {const bit=w();obj[w()]|=1<<bit;break;}
      case 0x356a: obj.writeUInt16BE(obj.readUInt16BE(w()),w());break;
      case 0x426a: obj.writeUInt16BE(0,w());break;
      case 0x42aa: obj.writeUInt32BE(0,w());break;
      case 0x4e75: pc=stack.pop();break;
      default: {
        const pos=pc,delta=rom.readInt16BE(pos);
        const branch={0x6000:true,0x6100:true,0x6200:cmp>0,0x6300:cmp<=0,
          0x6600:cmp!==0,0x6700:cmp===0}[op];
        assert.notEqual(branch,undefined,op.toString(16));
        if(op===0x6100) stack.push(pos+2);
        pc=pos+(branch?delta:2);
      }
    }
  }
  assert.fail('Action did not reach an exit');
}
for(let anim=0x3a;anim<=0x41;anim++) {
  const face=anim&1;
  for(const dir of [0,0x100,0x200,0x400,0x800,0x900]) {
    const side=dir&0x800?1:dir&0x400?0:face;
    assert.deepEqual(action(anim,dir|32),[0xbdb6,face]);
    assert.deepEqual(action(anim,dir|64),[0xadc0,side]);
    assert.deepEqual(action(anim,dir|16,{run:true}),[0xbe16,side]);
  }
  for(const [key,state] of [[16,{}],[64,{health:false}],[32,{air:true}],[112,{damage:true,run:true}]]) {
    assert.deepEqual(action(anim,key,state),[0xc46e,face]);
  }
}
for(const anim of [0x38,0x42,0x4c,0x62]) assert.equal(action(anim,112,{run:true})[0],0xc46e);
console.log('Combo cancels into jumps, Blitz attacks and specials OK');
