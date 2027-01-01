'use strict';

const assert = require('node:assert/strict');

// IPS clássico para a ROM expandida. Todo byte além da base é explícito,
// inclusive o preenchimento, para não depender do emulador ou aplicador.
function criar(base, final) {
  assert.ok(final.length >= base.length && final.length <= 0x454f46);
  const partes = [Buffer.from('PATCH')];
  let i = 0;
  while (i < final.length) {
    if (base[i] === final[i]) { i++; continue; }
    const inicio = i;
    const limite = Math.min(i + 0xffff, final.length);
    let repeticao = false;
    while (i < limite && base[i] !== final[i]) {
      let fim = i + 1;
      while (fim < limite && final[fim] === final[i] && base[fim] !== final[fim]) fim++;
      if (fim - i >= 12) {
        if (i !== inicio) break;
        repeticao = true;
        i = fim;
        break;
      }
      i = fim;
    }
    const cabecalho = Buffer.alloc(repeticao ? 8 : 5);
    cabecalho.writeUIntBE(inicio, 0, 3);
    cabecalho.writeUInt16BE(i - inicio, repeticao ? 5 : 3);
    partes.push(cabecalho);
    if (repeticao) cabecalho[7] = final[inicio];
    else partes.push(final.subarray(inicio, i));
  }
  partes.push(Buffer.from('EOF'));
  return Buffer.concat(partes);
}

function aplicar(base, ips) {
  assert.equal(ips.subarray(0, 5).toString(), 'PATCH');
  const saida = Buffer.alloc(0x1000000);
  let tamanho = base.copy(saida);
  let p = 5;
  while (true) {
    const pos = ips.readUIntBE(p, 3);
    p += 3;
    if (pos === 0x454f46) break;
    let n = ips.readUInt16BE(p);
    p += 2;
    if (n) {
      assert.equal(ips.copy(saida, pos, p, p + n), n);
      p += n;
    } else {
      n = ips.readUInt16BE(p);
      saida.fill(ips.readUInt8(p + 2), pos, pos + n);
      p += 3;
    }
    tamanho = Math.max(tamanho, pos + n);
  }
  assert.equal(p, ips.length);
  return saida.subarray(0, tamanho);
}

module.exports = { criar, aplicar };
