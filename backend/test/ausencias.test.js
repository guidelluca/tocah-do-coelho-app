const test = require('node:test');
const assert = require('node:assert/strict');
const a = require('../src/lib/ausencias');

test('ymd aceita os formatos da planilha', () => {
  assert.equal(a.ymd('2026-12-23'), '2026-12-23');
  assert.equal(a.ymd("'2026-12-23"), '2026-12-23');
  assert.equal(a.ymd('3/1/2027'), '2027-01-03');
  assert.equal(a.ymd('x'), '');
});

test('validarPeriodo', () => {
  const hoje = '2026-12-21';
  assert.equal(a.validarPeriodo({ saida: '2026-12-23', volta: '2027-01-05', hoje }), '');
  assert.match(a.validarPeriodo({ saida: '2026-12-23', volta: '2026-12-23', hoje }), /depois/);
  assert.match(a.validarPeriodo({ saida: '2026-12-01', volta: '2026-12-10', hoje }), /já passou/);
  assert.match(a.validarPeriodo({ saida: '2026-12-22', volta: '2027-12-22', hoje }), /no máximo/);
});

test('parse, sobreposição e visão', () => {
  const rows = [a.AUSENCIAS_HEADER,
    ['aus_1', 'ALLAN', "'2026-12-23", "'2027-01-05", '', '20/12/2026 23:40', 'ATIVA', 'ALLAN|2026-12-23|2027-01-05|ATIVA'],
    ['aus_2', 'FELIPE', '28/12/2026', '04/01/2027', '', '', 'CANCELADA', '']];
  const aus = a.parseAusencias(rows);
  assert.equal(aus.length, 2);
  assert.equal(aus[0].aplicada, true);
  assert.equal(aus[0].dias, 13);
  assert.ok(a.sobreposta(aus, { morador: 'ALLAN', saida: '2027-01-01', volta: '2027-01-10' }));
  assert.equal(a.sobreposta(aus, { morador: 'ALLAN', saida: '2027-01-05', volta: '2027-01-10' }), null);
  assert.equal(a.sobreposta(aus, { morador: 'FELIPE', saida: '2026-12-28', volta: '2027-01-02' }), null);
  const sup = a.parseSuplencias([a.SUPLENCIAS_HEADER, ['2026-12-28', 'COZINHA', 'ALLAN', 'RAMON', '2', '1.5', 'aus_1', '']]);
  const v = a.visaoAusencias(aus, sup, '2026-12-21');
  assert.equal(v.length, 1);
  assert.equal(v[0].emAndamento, false);
  assert.deepEqual(v[0].coberturas, [{ semana: '2026-12-28', tarefa: 'COZINHA', suplente: 'RAMON' }]);
});
