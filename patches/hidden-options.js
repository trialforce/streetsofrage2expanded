'use strict';

module.exports = function unlockOptions(rom) {
  // In Mode_Option at $FC58, BRA.S $FC70 skips the three P2 checks
  // and takes the original path enabling the extended menu at $FFFFA902.
  const offset = 0xfc58;
  const original = Buffer.from('08380006fc0a671808380004fc0a671008380005fc0a66085278a902', 'hex');
  if (!rom.subarray(offset, offset + original.length).equals(original)) {
    throw new Error('Unexpected options routine at $FC58.');
  }
  rom.writeUInt16BE(0x6016, offset);
};
