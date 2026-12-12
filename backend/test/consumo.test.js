const test = require('node:test');
const assert = require('node:assert');
const { analisarConsumo, m3DaConta, custoAgua } = require('../src/lib/consumo');

test('Sanasa: exemplo oficial de 15 m³ = R$ 230,69 e a inversão volta para 15 m³', () => {
  assert.strictEqual(custoAgua(15), 230.69);
  assert.strictEqual(m3DaConta(230.69).m3, 15);
  assert.strictEqual(custoAgua(10), 119.64);
  assert.ok(m3DaConta(100).minimo);
});

test('cascata contínua entre faixas', () => {
  for (const m of [15, 20, 25, 30, 50]) assert.ok(Math.abs(custoAgua(m) - custoAgua(m + 1e-9)) < 0.05, `faixa ${m}`);
});

test('análise de dezembro: luz e água acima do ideal', () => {
  const a = analisarConsumo({ itens: [['Aluguel do imóvel', 4000], ['Água', 664.27], ['Luz', 651.84], ['Internet', 185]], itensAnt: [['Água', 664.27], ['Luz', 94.6]], moradores: 5 });
  const luz = a.contas.find((c) => c.conta === 'Luz');
  const agua = a.contas.find((c) => c.conta === 'Água');
  assert.strictEqual(luz.consumo, 656);
  assert.strictEqual(luz.status, 'alto');
  assert.strictEqual(agua.consumo, 32);
  assert.strictEqual(agua.litrosPessoaDia, 213);
  assert.ok(agua.notas.some((n) => /idêntico/.test(n)));
  assert.deepStrictEqual(a.acima, ['Luz', 'Água']);
});

test('conta dentro do ideal não gera ações; Config muda a tarifa', () => {
  const a = analisarConsumo({ itens: [['Luz', 250], ['Água', 230.69]], moradores: 5 });
  assert.strictEqual(a.contas[0].status, 'ok');
  assert.strictEqual(a.contas[0].acoes.length, 0);
  assert.strictEqual(a.contas[1].status, 'ok');
  const b = analisarConsumo({ itens: [['Luz', 500]], moradores: 5, cfg: { tarifaKwh: '1,00', iluminacaoPublica: '0' } });
  assert.strictEqual(b.contas[0].consumo, 500);
});
