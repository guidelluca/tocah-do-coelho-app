/**
 * Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central) com valor.
 * Sem dependências: monta os campos TLV e o CRC16-CCITT.
 */

function campo(id, valor) {
  const v = String(valor);
  return id + String(v.length).padStart(2, '0') + v;
}

function semAcento(t, max) {
  return String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .,-]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, max);
}

function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** { chave, nome, cidade, valor, txid, descricao } → string do Pix copia e cola. */
function pixCopiaECola({ chave, nome, cidade, valor, txid, descricao }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', String(chave).trim()) + (descricao ? campo('02', semAcento(descricao, 40)) : '');
  let p = campo('00', '01') + campo('26', conta) + campo('52', '0000') + campo('53', '986');
  if (valor > 0) p += campo('54', Number(valor).toFixed(2));
  p += campo('58', 'BR') + campo('59', semAcento(nome || 'TOCAH DO COELHO', 25)) + campo('60', semAcento(cidade || 'CAMPINAS', 15));
  p += campo('62', campo('05', String(txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  p += '6304';
  return p + crc16(p);
}

module.exports = { pixCopiaECola, crc16 };
