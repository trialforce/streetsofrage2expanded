'use strict';
// Run Chk_Hit and Enemy_Knockout on the BlastEm 68000. The address
// trace shows whether each frame reached the expected coordinates.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const build=path.join(root,'build');
const rom=fs.readFileSync(path.join(build,require('../version').filename));
const base=0x2c0000, success=base+0x7000, failure=success+16;
const hex=n=>(n>>>0).toString(16).padStart(8,'0');
let pc=base;
function emit(s) { pc+=rom.write(s,pc,'hex'); }
function check(offset,n) {
  emit('0caa'+hex(n)+offset+'6600');
  rom.writeInt16BE(failure-pc,pc);
  pc+=2;
}
const scale=65536;
function scenario(h,attacker,mode,heightPx,range,fatal=false) {
  // Give the first enemy enough HP and apply a knockdown hit.
  emit('45f8f100204a703f429851c8fffc');
  emit('357c00680080357c0008000c357c0004008e157c00c40049');
  emit('257cffff'+attacker+'008a31fc'+mode+attacker+'257c'+hex(-h*scale)+'005e');
  if(fatal) emit('357c00040080');
  if(mode==='0014') {
    // Axel, final combo kick ($40 facing right), frame 2.
    // Galsia starts 50 px ahead. Collision determines damage and attacker.
    emit('45f8ef00204a703f429851c8fffc');
    emit('357c00140000357c0002000c357c0041000e357c00020018');
    emit('357c00640002357c00900006357c00900024357c0004006a');
    emit('31fc0096f10231fc0090f10631fc0090f12431fc000ef16631fc0058f168');
    emit('31fc0004f16a31fc0080f14842b8f18a4278f18e31fc0002f100');
    emit('4eb900004cbe45f8f100');
    check('008a',0xffffef00);
  }
  emit('4eb90000e964426a004a'); // skip only hitstop
  check('0000',(fatal?6:10)*scale+(mode==='0014'?150:0));
  check('005e',-h*scale);
  const dx=rom.readUInt32BE(0x290900+h*4);
  let y=-h*scale, x=0, peak=y;
  // Read the impulse from the assembled code. Check height and range
  // independently against the reference arc, including weapon attacks.
  const weapon=mode==='0030';
  const p=rom.indexOf(Buffer.from('6e0c7000257c','hex'),0x290700);
  assert.ok(p>=0x290700 && p<0x290800);
  let v=weapon?-0x53c00:rom.readInt32BE(p+(h?16:6));
  do {
    emit(fatal?'4eb90000e81c':'4eb90000e964');
    y+=v; v+=0x4000; peak=Math.min(peak,y);
    x+=weapon?(fatal?3:2)*scale:dx;
    check('005e',y);
    check('0040',x);
    assert.ok(pc<success);
  } while(y<0);
  assert.ok(Math.abs(-peak/scale-h-heightPx)<0.001);
  assert.ok(Math.abs(x/scale-range)<0.001);
  console.log(attacker,mode,fatal?'fatal':'normal','starting height',h,'rise',(-peak/scale-h).toFixed(2),'range',(x/scale).toFixed(2));
}
rom.writeUInt32BE(0xfffffe00,0);
rom.writeUInt32BE(base,4);
rom.writeUInt16BE(0x4e75,0xe9c2); // stop on first contact before sound
rom.writeUInt16BE(0x4e75,0xe864);
rom.writeUInt16BE(0x6018,0x4e58); // skip sound and scoring in the probe
scenario(0,'ef00','0014',80.390625,25.8);
scenario(0,'ef00','0014',80.390625,25.8,true);
scenario(0,'f000','0018',80.390625,25.8);
scenario(34,'f000','0018',17.2265625,25.8);
scenario(0,'ef00','0030',57.421875,86);
scenario(0,'ef00','0030',57.421875,129,true);
scenario(34,'f000','0018',17.2265625,25.8,true);
// BlastEm also logs direct branches that never execute. Use indirect
// jumps so only the visited destination appears in the log.
emit('207c'+hex(success)+'4ed0');
rom.write('207c'+hex(failure+16)+'4ed0',failure,'hex');
for(const p of [success,failure+16]) rom.writeUInt16BE(0x60fe,p);
const dir=fs.mkdtempSync(path.join(build,'probe-'));
try {
  fs.writeFileSync(path.join(dir,'test.bin'),rom);
  const r=spawnSync(path.join(root,'blastem/blastem.exe'),['-l','-b','30','test.bin'],
    {cwd:dir,windowsHide:true,encoding:'utf8',timeout:10000});
  assert.equal(r.status,0,r.stderr||String(r.error));
  const log=fs.readFileSync(path.join(dir,'address.log'),'utf8').trim().split(/\s+/).map(s=>parseInt(s,16));
  assert.ok(log.includes(success)&&!log.includes(failure+16),log.filter(x=>x>=base).slice(-12).map(hex).join(' '));
  console.log('Trajectories verified in BlastEm');
} finally {
  for(const name of ['test.bin','address.log']) fs.rmSync(path.join(dir,name),{force:true});
  fs.rmdirSync(dir);
}
