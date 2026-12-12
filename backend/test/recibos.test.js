const test = require('node:test');
const assert = require('node:assert');
const { createRecibos } = require('../src/recibos');
const feedLib = require('../src/lib/feed');
const fin = require('../src/lib/finance');

function montar() {
  const sheets = { Caixinha: [['1.425,16']] };
  const avisos = [];
  const pagos = new Set();
  const getCell = (r, i) => String((r || [])[i] ?? '').trim();
  const rec = createRecibos({
    readRangeOrEmpty: async (r) => sheets[r.split('!')[0]] || [],
    appendRow: async (r, row) => { (sheets[r.split('!')[0]] ||= []).push(row); },
    writeCells: async (name, ups) => ups.forEach((u) => { sheets[name][u.row - 1][u.col] = u.value; }),
    ensureSheetExists: async (n, h) => { sheets[n] ||= [h]; },
    readActiveFinanceSheetRows: async () => ({ activeSheet: 'DEZ_2026', rows: [] }),
    readConfig: async () => ({}),
    fin: { ...fin, parseFinanceSnapshot: () => ({
      residents: [{ nome: 'ALLAN', aluguel: '1200', luz: '130,37', caixinha: '60', dividas: '-25', total: '1365,37' }, { nome: 'RAMON', aluguel: '1300', total: '1400' }],
      contas: [{ conta: 'água', valor: '664,27' }, { conta: 'luz', valor: '651,84' }, { conta: 'total', valor: '1316,11' }, { conta: 'moradores', valor: '5' }],
      gastosColetivos: [{ quanto: '100' }, { quanto: '50,5' }],
    }) },
    feedLib, getCell, toNumberLike: (v) => Number(String(v).replace(/\./g, '').replace(',', '.')), brl: (v) => `R$ ${Number(v).toFixed(2).replace('.', ',')}`,
    push: {
      statusAluguel: async () => ({ pagos: Array.from(pagos) }),
      marcarAluguelPago: async ({ usuario, pago }) => (pago ? pagos.add(usuario) : pagos.delete(usuario)),
      notificar: async (n) => avisos.push(n),
      depois: (fn) => fn(),
    },
    log: { info() {} },
  });
  return { rec, sheets, avisos, pagos };
}

test('emite recibo numerado com o total do quadro, avisa e para os lembretes', async () => {
  const { rec, sheets, avisos, pagos } = montar();
  const r = await rec.emitir({ morador: 'allan', pagoEm: '2026-12-10', forma: 'Pix', admin: 'GUILHERME' });
  assert.equal(r.recibo.numero, '2026-0001');
  assert.equal(r.recibo.valor, 1365.37);
  assert.ok(pagos.has('ALLAN'));
  assert.equal(avisos.length, 1);
  assert.match(avisos[0].titulo, /aluguel de dezembro foi confirmado/);
  const linha = sheets.Recibos[1];
  assert.equal(linha[10], 'PENDENTE');
  const itens = JSON.parse(linha[4]);
  assert.deepEqual(itens.casa.itens, [['Aluguel do imóvel', 2500], ['Água', 664.27], ['Luz', 651.84]]);
  assert.equal(itens.casa.totalFixo, 3816.11);
  assert.equal(itens.casa.coletivos, 150.5);
  assert.equal(itens.casa.moradores, 2);
  assert.equal(itens.cota, 1365.37);
  await assert.rejects(() => rec.emitir({ morador: 'ALLAN', admin: 'GUILHERME' }), /já tem o recibo/);
  await rec.cancelar({ numero: '2026-0001' });
  assert.ok(!pagos.has('ALLAN'));
  const r2 = await rec.emitir({ morador: 'ALLAN', valor: 1000, admin: 'GUILHERME' });
  assert.equal(r2.recibo.numero, '2026-0002');
  const p = await rec.painel();
  assert.equal(p.moradores.find((m) => m.nome === 'ALLAN').recibo.numero, '2026-0002');
});

test('comprovante da casa: pagamento à imobiliária, aporte na caixinha e aluguéis de todos', async () => {
  const { rec, sheets, avisos } = montar();
  await rec.emitir({ morador: 'ALLAN', admin: 'GUILHERME' });
  const r = await rec.emitirComprovante({ valor: 2500, pagoEm: '2026-12-12', forma: 'Pix', caixinha: 300, admin: 'GUILHERME' });
  assert.equal(r.comprovante.numero, '2026-12');
  assert.equal(r.comprovante.caixinhaAnterior, 1425.16);
  assert.equal(r.comprovante.caixinhaNovo, 1725.16);
  const cx = sheets.Caixinha[sheets.Caixinha.length - 1];
  assert.deepEqual(cx.slice(1, 4), ['entrada dezembro', 300, 'comprovante nº 2026-12']);
  const linha = sheets.Comprovantes[1];
  const dados = JSON.parse(linha[9]);
  assert.equal(dados.moradores.find((m) => m.nome === 'ALLAN').situacao, 'CONFIRMADO');
  assert.equal(dados.moradores.find((m) => m.nome === 'RAMON').situacao, 'PENDENTE');
  assert.equal(dados.moradores.find((m) => m.nome === 'ALLAN').partes.aluguel, 1200);
  assert.match(avisos[avisos.length - 1].titulo, /pago à Lanza Imóveis/);
  await assert.rejects(() => rec.emitirComprovante({ valor: 2500, admin: 'GUILHERME' }), /já foi emitido/);
  await rec.cancelarComprovante({ numero: '2026-12' });
  assert.equal(sheets.Caixinha[sheets.Caixinha.length - 1][2], -300);
  const p = await rec.painel();
  assert.equal(p.comprovante, null);
  assert.equal(p.sugestao.valor, 2500);
});

test('comprovante automático no dia 15 (uma vez só, sem duplicar a entrada da caixinha)', async () => {
  const { rec, sheets } = montar();
  sheets.Caixinha.push(['15/12', 'entrada dezembro', 300, '']);
  assert.equal((await rec.automatico(new Date('2026-12-14T15:00:00Z'))).pulado, 'fora do dia');
  assert.equal((await rec.automatico(new Date('2026-12-15T10:00:00Z'))).pulado, 'fora do dia'); // 7h em SP
  const r = await rec.automatico(new Date('2026-12-15T13:00:00Z'));
  assert.equal(r.comprovante.numero, '2026-12');
  assert.equal(r.comprovante.caixinhaAdicionado, 300);
  assert.equal(r.comprovante.caixinhaNovo, 1425.16); // já estava no saldo
  assert.equal(sheets.Caixinha.filter((l) => l[1] === 'entrada dezembro').length, 1);
  assert.equal((await rec.automatico(new Date('2026-12-15T16:00:00Z'))).pulado, 'já emitido');
});

test('prévia não grava nada; verificação confere o código; lista traz a situação do morador', async () => {
  const { rec, sheets } = montar();
  const antes = sheets.Caixinha.length;
  const p = await rec.previa(new Date('2026-12-14T13:00:00Z'));
  assert.equal(p.previa, true);
  assert.equal(sheets.Caixinha.length, antes);
  assert.ok(!sheets.Comprovantes || sheets.Comprovantes.length === 1);
  await rec.emitir({ morador: 'ALLAN', admin: 'GUILHERME' });
  const r = await rec.emitirComprovante({ valor: 2500, pagoEm: '2026-12-15', caixinha: 300, admin: 'GUILHERME' });
  const { codigoVerificacao } = require('../src/recibos');
  const cod = codigoVerificacao({ numero: r.comprovante.numero, morador: 'CASA', valor: 2500, pagoEm: '2026-12-15' });
  assert.equal(cod.length, 10);
  assert.equal((await rec.verificar({ numero: '2026-12', codigo: cod })).valido, true);
  assert.equal((await rec.verificar({ numero: '2026-12', codigo: 'ABCDE12345' })).valido, false);
  const l = await rec.listar('allan');
  assert.equal(l.comprovantes[0].minhaSituacao, 'CONFIRMADO');
  assert.equal(l.comprovantes[0].meuTotal, 1365.37);
});

test('pix copia e cola tem CRC válido', () => {
  const { pixCopiaECola, crc16 } = require('../src/lib/pix');
  const p = pixCopiaECola({ chave: 'a@b.com', nome: 'Guilherme', cidade: 'Campinas', valor: 10, txid: 'X1' });
  assert.equal(crc16(p.slice(0, -4)), p.slice(-4));
  assert.match(p, /5405 ?10\.00/.source ? /540510\.00/ : /x/);
});

test('Pix identificado no banco confirma sozinho e não duplica', async () => {
  const { rec, sheets } = montar();
  const c0 = await rec.cobrancas();
  assert.equal(c0.moradores.find((m) => m.nome === 'ALLAN').total, 1365.37);
  assert.equal(c0.moradores.find((m) => m.nome === 'ALLAN').pago, false);
  const r = await rec.confirmarPix({ morador: 'Allan', valor: '1365.37', pagoEm: '2026-12-12', origem: 'Nubank' });
  assert.equal(r.recibo.forma, 'Pix');
  assert.equal(sheets.Recibos[1][9], 'AUTOMÁTICO');
  assert.match(sheets.Recibos[1][7], /automaticamente/);
  const r2 = await rec.confirmarPix({ morador: 'ALLAN', valor: 1365.37 });
  assert.ok(r2.jaTinha);
  assert.equal(sheets.Recibos.length, 2);
  assert.equal((await rec.cobrancas()).moradores.find((m) => m.nome === 'ALLAN').pago, true);
});
