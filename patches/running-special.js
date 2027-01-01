'use strict';

const assert = require('node:assert/strict');

module.exports = function runningSpecial(rom) {
  // After the jump and running flag checks in Obj_Standing.
  assert.equal(rom.toString('hex',0xbe0e,0xbe16),'0807000467000094');
  assert.equal(rom.toString('hex',0xadb0,0xadc6),'4a6a005e66080c6a0008008062024e75080700066746');
  const code = Buffer.from([
    '08070004','6706', // btst #BtnB,d7 / beq checkSpecial
    '4ef90000be16',    // B still triggers Blitz
    '4eb90000adb0',    // jsr sub_ADB0 checks HP, A and direction
    '4ef90000bea8',    // keep running if no special starts
  ].join(''),'hex');
  const destination = 0x290400;
  assert.ok(rom.subarray(destination,destination+code.length).equals(Buffer.alloc(code.length,0xff)));
  code.copy(rom,destination);
  // When a special starts, sub_ADB0 discards the JSR return address above
  // and returns directly to the caller of Obj_Standing.
  Buffer.from('4ef9002904004e71','hex').copy(rom,0xbe0e);
};
