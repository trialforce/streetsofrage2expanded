'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const build=path.join(root,'build');
const rom=fs.readFileSync(path.join(build,require('../version').filename));
const base=0x2c0000, success=base+0x7000;
let pc=base;
const w=n=>(n&65535).toString(16).padStart(4,'0');
const l=n=>n.toString(16).padStart(8,'0');
function emit(hex) { pc+=rom.write(hex,pc,'hex'); }
const cases=[];
function check(address,value,name) {
  const failureAddress=base+0x5000+cases.length*16;
  cases.push(name);
  emit('0c78'+w(value)+w(address)+'6600');
  emit(w(failureAddress-pc));
  rom.write('207c'+l(failureAddress+8)+'4ed060fe',failureAddress,'hex');
}
function target(x,hp=100) {
  emit('45f8f100204a703f429851c8fffc');
  emit('357c000a0000357c0008000c357c0016000e357c04000048');
  emit('357c'+w(hp)+'0080357c'+w(x)+'0002357c00900006357c00900024');
  emit('357c000e0066357c00580068357c0004006a257cfffffc00005e');
}
function attack([id,mode,anim,frame],p=0xef00) {
  emit('45f8'+w(p)+'204a703f429851c8fffc');
  emit('357c'+w(id)+'000c357c'+w(mode)+'0000357c'+w(anim)+'000e357c'+w(frame)+'0018');
  emit('357c00640002357c00900006357c00900024357c0004006a4eb900004cbe');
}
rom.writeUInt32BE(0xfffffe00,0);
rom.writeUInt32BE(base,4);
rom.writeUInt16BE(0x6018,0x4e58); // skip only sound and scoring
const max=[0,0x26,0x49,3], axel=[2,0x26,0x49,9];
const blaze=[4,0x14,0x4d,3], skate=[6,0x24,0x47,1];
for(const [move,x,damage] of [[max,135,16],[axel,135,24],[blaze,65,8],[skate,135,16]]) {
  target(x);
  attack(move);
  check(0xf180,100-damage,'damage '+move);
  check(0xf100,10,'stays down');
  attack(move,0xf000);
  check(0xf180,100-damage,'second player blocked');
  emit('45f8f100357c0100001e4eb90000ea74');
  emit('1038f148024000ff31c0fd1a');
  check(0xfd1a,8,'clear lock on wake-up');
  attack(move);
  check(0xf180,100-damage,'getting up');
}
for(const [move,x] of [[[2,0x14,0x41,2],135],[[2,0x26,0x49,4],135],
  [[4,0x26,0x49,3],135],[max,210],[blaze,135],[skate,65]]) {
  target(x); attack(move); check(0xf180,100,'block '+move+' at '+x);
}
// Finish each recovery animation with protection enabled in the enemy
// profile. Axel should land a kick on the first available frame.
const kick=[2,0x14,0x41,2];
for(const p of [0xea9a,0x17d84,0x1a23a,0x1def6,0x200c0]) {
  target(150);
  emit('42aa005e357c08000048157c000800de157c0001001e4eb9'+l(p));
  check(0xf100,2,'standing '+l(p));
  check(0xf150,0,'no invulnerability '+l(p));
  attack(kick);
  check(0xf18e,14,'hit after wake-up '+l(p));
}
// A kick at 56 px reaches the feet of enemies up to 56 px above ground.
for(const h of [12,13,34,56,57]) {
  target(150);
  emit('357c00800048257c'+l((-h*65536)>>>0)+'005e');
  attack(kick);
  check(0xf18e,h<=56?14:0,'airborne reach '+h);
}
// In Duel the same 88 px hurtbox still shrinks to 44 px in the air.
emit('31fc0002fc18');
for(const p of [0xef00,0xf000]) for(const h of [12,13,34]) {
  emit('45f8'+w(p)+'204a703f429851c8fffc');
  emit('357c00180000357c00800048357c00960002357c00900024');
  emit('357c000e0066357c00580068357c0004006a257c'+l((-h*65536)>>>0)+'005e');
  attack(kick,p===0xef00?0xf000:0xef00);
  emit('1038'+w(p+0x49)+'0240000431c0fd1a');
  check(0xfd1a,h===12?4:0,'airborne protection '+w(p)+' height '+h);
}
emit('4278fc18');
// Throw a weapon at the same height against each target in turn.
rom.writeUInt16BE(0x4e75,0x40008);
for(const p of [0xef00,0xf000,0xf100]) {
  emit('41f8ef00303c023f429851c8fffc'); // clear objects through $F7FF
  emit('45f8'+w(p)+'357c00800048357c00960002357c006e0006357c00900024');
  emit('357c000e0066357c00580068357c0004006a257cffde0000005e');
  emit('45f8f700357c00960002357c005a0006357c00900024357c00100028');
  emit('257cfffff2000034357c00040066357c00040068357c0004006a');
  emit('4eb900004b921038'+w(p+0x49)+'0240000431c0fd1a');
  check(0xfd1a,p===0xf100?4:0,'weapon thrown at '+w(p));
}
target(135,4); attack(max);
emit('45f8f1004eb90000e964');
check(0xf100,6,'fatal blow');

// Exercise both grab directions, including the back sweep after release.
for(const p of [0xef00,0xf000]) for(const rear of [false,true]) {
  for(const key of [1,2,3]) {
    emit('45f8'+w(p)+'204a703f429851c8fffc');
    emit('357c0004000c157c00200049257cfffff1000086');
    emit('357c'+w(rear?0x1c:0x1a)+'0000357c0001000e');
    emit('31fc0010f1484238fd1042b8fd2a11fc'+w(key)+w(p===0xef00?0xfd2b:0xfd2d));
    emit(rear?'4eb90000cc48':'4eb90000ca26');
    check(p,0x14,'attack mode after grab');
    check(p+14,key&1?0x4d:0x63,'Y/Z animation');
    check(p+0x48,0,'player released');
    check(0xf148,0,'enemy released');
  }
}
// Test knee and flying kick using in-game animations, collisions and damage.
// The probe advances animations without transferring graphics to the VDP.
function startKnee(id,p,x) {
  target(x);
  emit('357c00020000357c0080004842aa005e');
  emit('45f8'+w(p)+'204a703f429851c8fffc');
  emit('357c00180000357c'+w(id)+'000c357c0005000e357c00900024');
  emit('357c00640002357c00800006357c0004006a257cfff00000005e');
  emit('357cffff003a157c0090001e157c0008004b3e3c02104eb90000c152');
  check(p+14,0x39,'knee startup '+id);
}
function tick(p,b=false) {
  emit('4bf8'+w(p)+'08ad0005001e4eb900020df4');
  emit('45f8'+w(p)+'3e3c'+w(b?0x0210:0x200)+'4eb90000c0f2');
}
for(const [id,start,activation,kneeDamage,kickDamage] of [[0,4,6,16,12],[2,0,6,12,8],[4,0,4,12,8],[6,0,4,24,16]]) {
  const p=id&2?0xf000:0xef00;
  startKnee(id,p,110);
  for(let i=0;i<=start;i++) tick(p);
  emit('45f8f1004eb90000e964');
  check(0xf180,100-kneeDamage,'knee damage '+id);
  emit('45f8'+w(p)+'422a004a'); // end hitstop
  if(id===2) emit('357c041000e0'); // early B press in the buffer
  tick(p,id!==2);
  check(p+14,0x37,'flying kick while holding Down '+id);
  check(p+0xe0,0,'buffered input consumed '+id);
  for(let i=0;i<=activation;i++) tick(p);
  emit('45f8f1004eb90000e964');
  check(0xf180,100-kneeDamage-kickDamage,'flying kick damage '+id);
  if(id===4) repeatKick(p);
}
function repeatKick(p) {
  // Keep the target in range and advance to the next pose after impact.
  emit('45f8'+w(p)+'357c00010016422a004a31fc0080f148');
  emit('41f8f10043f8f200703f22d851c8fffc42b8f28a');
  tick(p);
  emit('1038f1490240000431c0fd1a');
  check(0xfd1a,0,'Blaze deals no repeat damage when changing poses');
  emit('1038f2490240000431c0fd1a4278f248');
  check(0xfd1a,4,'Blaze can hit another enemy with the same flying kick');
}
startKnee(4,0xf000,110);
emit('422a0048422a00493e3c00104eb90000c152');
check(0xf00e,0x37,'direct flying kick by Blaze');
for(let i=0;i<=4;i++) tick(0xf000);
emit('45f8f1004eb90000e964');
check(0xf180,92,'first hit of the direct flying kick');
repeatKick(0xf000);
startKnee(2,0xef00,220);
tick(0xef00,true);
check(0xef0e,0x39,'no follow-up kick on a miss');
check(0xefe6,0,'no suspension on a miss');
const {hangFrames}=require('../patches/knee-to-kick');
startKnee(2,0xef00,110);
tick(0xef00);
emit('45f8ef00422a004a257c00010000002e');
for(let i=1;i<hangFrames;i++) tick(0xef00);
check(0xef5e,0xfff0,'height during the follow-up window');
tick(0xef00);
check(0xef5e,0xfff1,'falling resumes');
tick(0xef00,true);
check(0xef0e,0x39,'no flying kick after the window expires');

// Redirect indicator commands to RAM in the test copy.
const hud=rom.readUInt32BE(0x77d6);
const output=rom.indexOf(Buffer.from('23c000c0000433c100c00000','hex'),hud);
assert.ok(output>=hud && output<hud+256);
rom.write('23c000fffd0433c100fffd00',output,'hex');
// Simulate the video port auto-increment of two bytes in RAM.
const bar=rom.readUInt32BE(0x77e0);
const port=rom.indexOf(Buffer.from('43f900c00000','hex'),bar);
const block=rom.indexOf(Buffer.from('3282514051c9','hex'),bar);
assert.ok(port>=bar && block>port && block<bar+200);
rom.writeUInt32BE(0xfffd20,port+2);
rom.writeUInt16BE(0x32c2,block);
emit('11fc0014fc03');
for(const [p,source,column] of [[0xef00,0x50880003,0x51a2],[0xf000,0x50b20003,0x51cc]]) {
  emit('45f8'+w(p)+'4252257c'+l(source)+'0074357c00680080');
  emit('357c000c0090');
  for(const [before,hp] of [[0,104],[146,42],[292,60],[293,104],[294,2],[65535,6]]) {
    const charge=Math.min(294,before+1);
    emit('357c'+w(hp)+'0080357c'+w(hp)+'00a8357c'+w(before)+'00f4426a00f84eb9000077d4');
    check(p+0xf4,Math.min(294,before+1),'charge limit '+before);
    check(p+0xf8,before===293?5:0,'single flash '+before);
    check(0xfd04,column,'star below lives '+p);
    check(0xfd00,charge===294?0x879a:0x8780,'star '+before);
    check(0xfd20+26,0x87d9,'lives multiplier');
    for(let i=0;i<13;i++) {
      const health=Math.max(0,Math.min(8,hp-i*8));
      const color=i<Math.floor(charge*13/294)?0x8698:0x87d0;
      check(0xfd20+i*2,color+[0,2,3,4,1][health/2],'bar '+before+' block '+i);
    }
  }
}
// Exercise both patched routines for every starting health combination.
rom.writeUInt16BE(0x4e75,0xe11a);
rom.writeUInt16BE(0x4e75,0x1e78);
for(let blocks=1;blocks<=65;blocks++) {
  const reserve=Math.floor((2*blocks-1)/13);
  emit('45f8f100204a303c'+w((blocks-1)%13)+'323c'+w(Math.floor((blocks-1)/13)));
  emit('4eb90000e1124eb900001e6e31e80002fd00');
  check(0xf182,reserve,'reserve bars '+blocks);
  check(0xf190,(2*blocks-1)%13,'current bar '+blocks);
  check(0xfd00,reserve>4?0x2030+reserve:rom.readUInt16BE(0x1ea8+4*reserve),'HUD '+blocks);
}
// Init_Obj_Shadow writes a 32 x 8 sprite at the feet.
for(const [p,id,mode,anim,heightPx,expected] of [
  [0xef00,0,2,0x50,0,1],[0xf000,2,2,0x50,0,1],[0xef00,4,2,0x50,0,1],
  [0xf000,6,2,0x50,0,0],[0xef00,0,0x16,0x50,0,0],[0xef00,2,2,2,0,0],
  [0xf100,8,2,0x50,0,0],[0xf100,8,10,0x20,-12,1],
]) {
  emit('4bf8'+w(p)+'204d703f429851c8fffc4278fc144278fc5e');
  emit('3abc'+w(mode)+'3b7c'+w(id)+'000c3b7c'+w(anim)+'0010');
  emit('1b7c0010001e3b7c006400023b7c009000243b7c'+w(heightPx)+'005e4eb900021dd8');
  check(0xfc14,expected,'shadow '+id+' mode '+mode+' animation '+anim);
  if(expected) {
    check(0xec80,0x10a,'shadow height');
    check(0xec84,0x6b4,'original shadow art');
    check(0xec86,0xd4,'centered shadow');
  }
}
assert.ok(pc<base+0x5000);
emit('207c'+l(success)+'4ed0');
rom.writeUInt16BE(0x60fe,success);
const dir=fs.mkdtempSync(path.join(build,'otg-'));
try {
  fs.writeFileSync(path.join(dir,'test.bin'),rom);
  const r=spawnSync(path.join(root,'blastem/blastem.exe'),['-l','-b','30','test.bin'],
    {cwd:dir,windowsHide:true,encoding:'utf8',timeout:10000});
  assert.equal(r.status,0,r.stderr||String(r.error));
  const log=fs.readFileSync(path.join(dir,'address.log'),'utf8').trim().split(/\s+/).map(s=>parseInt(s,16));
  cases.forEach((name,i)=>assert.ok(!log.includes(base+0x5008+i*16),name));
  assert.ok(log.includes(success),'Incomplete OTG probe');
  console.log('BlastEm airborne collisions, weapons, OTG, grabs and knee follow-up OK');
} finally {
  for(const name of ['test.bin','address.log']) fs.rmSync(path.join(dir,name),{force:true});
  fs.rmdirSync(dir);
}
