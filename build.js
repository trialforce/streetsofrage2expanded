'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const patches = require('./patches');
const { criar, aplicar } = require('./ips');

const base = path.join(__dirname, 'roms', 'sor2.bin');
const output = path.join(__dirname, 'build', require('./version').filename);
const original = fs.readFileSync(base);
let rom = Buffer.from(original);
const hash = createHash('sha256').update(rom).digest('hex');
if (hash !== '4a314edbfee92282850fe95c4c764921916efd9d3c2277fdec2581279b1369b1') {
  throw new Error('A ROM base difere da versão americana esperada.');
}

for (const apply of patches) rom = apply(rom) ?? rom;

// Mega Drive soma palavras de 16 bits após o cabeçalho.
let checksum = 0;
for (let i = 0x200; i < rom.length; i += 2) {
  checksum = (checksum + rom.readUInt16BE(i)) & 0xffff;
}
rom.writeUInt16BE(checksum, 0x18e);
const patch = criar(original, rom);
if (!aplicar(original, patch).equals(rom)) throw new Error('Falha ao verificar o IPS.');
const destino = path.join(__dirname, 'releases', path.basename(output, '.bin') + '.ips');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(output, rom);
fs.writeFileSync(destino, patch);
console.log(output, '| patches aplicados', patches.length);
console.log(destino, '| IPS verificado', patch.length, 'bytes');

if (process.argv.includes('--play')) {
  const cwd = path.join(__dirname, 'blastem');
  const result = spawnSync(path.join(cwd, 'blastem.exe'), [output], { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
