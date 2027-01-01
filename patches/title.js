'use strict';

const { nome: name, edicao: edition } = require('../versao');

module.exports = function setTitle(rom) {
  // The international Mega Drive title field holds 48 ASCII bytes.
  if (rom.toString('ascii', 0x150, 0x180).trim() !== 'STREETS OF RAGE 2') {
    throw new Error('Unexpected international title.');
  }
  if (name.length > 48 || edition.length > 40 || rom.toString('ascii',0x1c8,0x1f0).trim()) {
    throw new Error('Check title and version fields in the ROM header.');
  }
  rom.write(name.padEnd(48), 0x150, 'ascii');
  rom.write(edition.padEnd(40), 0x1c8, 'ascii');

  // The US map starts at column 3, row 2 and spans 34 × 17 tiles.
  // Center the text on row 18, two rows above PRESS START.
  const text = 'EXPANDED';
  const column = (40 - text.length) / 2;
  const startOffset = 0x38b94 + 2 * (16 * 34 + column - 3);
  for (let i = 0; i < text.length; i++) {
    const offset = startOffset + 2 * i;
    if (rom.readUInt16BE(offset) !== 0x2000) {
      throw new Error('No space below the title screen logo.');
    }
    // Same character base as Update_HUDArt and sub_1AFC.
    rom.writeUInt16BE(0x8760 + text.charCodeAt(i), offset);
  }

  // Draw the original credit and add the edition on row 22 of plane A.
  const routine = Buffer.from('4eb900001af241f9001f4d124ef900001af2','hex');
  const line = Buffer.from(edition.toUpperCase()+'\0','ascii');
  const base = 0x1f4d00;
  const end = base + routine.length + 4 + line.length;
  if (rom.toString('hex',0x5c84,0x5c8a) !== '4eb900001af2' ||
      !rom.subarray(base,end).every(byte => byte === 0xff)) {
    throw new Error('No space for the title screen version.');
  }
  Buffer.from('4eb9001f4d00','hex').copy(rom,0x5c84);
  routine.copy(rom,base);
  const x = Math.floor((40-edition.length)/2);
  rom.writeUInt32BE(0x4b000003 + x*0x20000,base+routine.length);
  line.copy(rom,base+routine.length+4);
};
