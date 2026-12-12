'use strict';
/**
 * Análise de consumo da casa (luz e água) a partir do VALOR das contas.
 *
 * Luz (CPFL Paulista, B1 residencial):
 *   kWh ≈ (valor − iluminação pública) ÷ (tarifa com impostos + bandeira)
 *   Tarifa 2026 sem impostos: TUSD 0,44925 + TE 0,29020 = 0,73945 R$/kWh (reajuste de abr/2026).
 *   Com ICMS 18% + PIS/COFINS ≈ 0,96 R$/kWh. Bandeira de dez/2026: verde (sem adicional).
 *
 * Água (Sanasa Campinas, residencial padrão, a partir de fev/2026, reajuste 5,17%):
 *   Cascata com parcela a deduzir; água + coleta + tratamento de esgoto somados.
 *
 * Tudo é estimativa e pode ser ajustado na aba Config (chaves no fim deste arquivo).
 */

// Sanasa · água tratada + coleta/afastamento + tratamento de esgoto, por faixa (R$/m³ e parcela a deduzir).
const SANASA_2026 = [
  { ate: 10, fixo: 53.65 + 42.92 + 23.07 },
  { ate: 15, tarifa: 9.96 + 7.97 + 4.28, deduz: 45.95 + 36.78 + 19.73 },
  { ate: 20, tarifa: 10.18 + 8.14 + 4.38, deduz: 49.25 + 39.33 + 21.23 },
  { ate: 25, tarifa: 10.43 + 8.34 + 4.48, deduz: 54.25 + 43.33 + 23.23 },
  { ate: 30, tarifa: 12.82 + 10.26 + 5.51, deduz: 114.0 + 91.33 + 48.98 },
  { ate: 50, tarifa: 13.65 + 10.92 + 5.87, deduz: 138.9 + 111.13 + 59.78 },
  { ate: Infinity, tarifa: 20.94 + 16.75 + 9.0, deduz: 503.4 + 402.63 + 216.28 },
];

const PADRAO = {
  tarifaKwh: 0.96, // R$/kWh com impostos
  bandeiraKwh: 0, // adicional da bandeira (verde = 0; amarela ≈ 0,0188 + impostos)
  iluminacaoPublica: 22, // CIP na conta de luz (R$)
  kwhIdealPessoa: 60, // referência eficiente (média brasileira ≈ 55–60 kWh por pessoa/mês)
  kwhLimitePessoa: 90, // acima disso, consumo alto
  litrosIdealPessoaDia: 110, // ONU
  litrosLimitePessoaDia: 150,
  economiasAgua: 1, // quantas "economias" a conta da Sanasa tem
  chuveiroWatts: 5500,
  banhoMinutos: 10, // estimativa para a dica do chuveiro
};

const r2 = (v) => Math.round(v * 100) / 100;
const r0 = (v) => Math.round(v);

function custoAgua(m3, economias = 1) {
  const porEco = m3 / economias;
  const f = SANASA_2026.find((x) => porEco <= x.ate);
  const v = f.fixo != null ? f.fixo : f.tarifa * porEco - f.deduz;
  return r2(v * economias);
}

/** Inverte a cascata da Sanasa: dado o valor da conta, quantos m³. */
function m3DaConta(valor, economias = 1) {
  const porEco = valor / economias;
  if (porEco <= SANASA_2026[0].fixo + 0.01) return { m3: 10 * economias, minimo: true };
  for (const f of SANASA_2026.slice(1)) {
    const m = (porEco + f.deduz) / f.tarifa;
    if (m <= f.ate + 1e-6) return { m3: r2(m * economias), minimo: false };
  }
  return { m3: 0, minimo: false };
}

function num(v, d) {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
}

function lerParametros(cfg = {}) {
  const p = { ...PADRAO };
  for (const k of Object.keys(PADRAO)) p[k] = num(cfg[k], PADRAO[k]);
  return p;
}

function valorDe(itens, re) {
  const it = (itens || []).find((x) => re.test(String(x[0] || '')));
  return it ? Number(it[1]) || 0 : 0;
}

function status(atual, ideal, limite) {
  if (atual <= ideal * 1.05) return 'ok';
  if (atual <= limite) return 'atencao';
  return 'alto';
}

/**
 * @param {object} a
 * @param {Array} a.itens        casa.itens do mês ([nome, valor])
 * @param {Array} [a.itensAnt]   casa.itens do mês anterior
 * @param {number} a.moradores
 * @param {object} [a.cfg]       Config da planilha (para sobrescrever parâmetros)
 */
function analisarConsumo({ itens, itensAnt, moradores, cfg } = {}) {
  const p = lerParametros(cfg);
  const n = Math.max(1, Number(moradores) || 5);
  const out = { moradores: n, contas: [], acima: [], fonte: 'Estimativa a partir do valor das contas (tarifas CPFL Paulista e Sanasa 2026).' };

  // ---------- LUZ ----------
  const luz = valorDe(itens, /^luz/i);
  if (luz > 0) {
    const preco = p.tarifaKwh + p.bandeiraKwh;
    const kwh = Math.max(0, (luz - p.iluminacaoPublica) / preco);
    const ideal = p.kwhIdealPessoa * n;
    const limite = p.kwhLimitePessoa * n;
    const custoIdeal = r2(ideal * preco + p.iluminacaoPublica);
    const luzAnt = valorDe(itensAnt, /^luz/i);
    const kwhAnt = luzAnt > 0 ? Math.max(0, (luzAnt - p.iluminacaoPublica) / preco) : null;
    const st = status(kwh, ideal, limite);
    // Chuveiro: todos tomando 1 banho/dia do tamanho padrão.
    const kwhChuveiro = (p.chuveiroWatts / 1000) * (p.banhoMinutos / 60) * n * 30;
    const kwhChuveiroMenos = (p.chuveiroWatts / 1000) * (4 / 60) * n * 30; // 4 min a menos por banho
    const acoes = [];
    if (st !== 'ok') {
      acoes.push({ texto: `Banho de ${p.banhoMinutos - 4} min em vez de ${p.banhoMinutos} (e chuveiro na posição verão nos dias quentes)`, kwh: r0(kwhChuveiroMenos), reais: r2(kwhChuveiroMenos * preco) });
      acoes.push({ texto: 'Se usarem ar-condicionado: 23–24 °C com porta e janela fechadas; desligar ao sair do quarto', kwh: r0(n * 12), reais: r2(n * 12 * preco) });
      acoes.push({ texto: 'Tirar da tomada o que fica em stand-by (TV, videogame, micro-ondas, carregadores) e trocar lâmpadas antigas por LED', kwh: 25, reais: r2(25 * preco) });
      acoes.push({ texto: 'Máquina de lavar e secadora só com carga cheia; ferro de passar uma vez por semana', kwh: 15, reais: r2(15 * preco) });
      acoes.push({ texto: 'Geladeira/freezer: borracha vedando bem, longe do fogão e sem abrir à toa', kwh: 10, reais: r2(10 * preco) });
    }
    const c = {
      conta: 'Luz',
      valor: r2(luz),
      unidade: 'kWh',
      consumo: r0(kwh),
      porPessoa: r0(kwh / n),
      porPessoaTxt: `${r0(kwh / n)} kWh por pessoa no mês`,
      ideal: r0(ideal),
      limite: r0(limite),
      referencia: `${p.kwhIdealPessoa} kWh por pessoa/mês (consumo eficiente para ${n} pessoas = ${r0(ideal)} kWh)`,
      custoIdeal,
      excesso: r2(Math.max(0, luz - custoIdeal)),
      excessoPct: r0(Math.max(0, (kwh / ideal - 1) * 100)),
      anterior: kwhAnt != null ? { valor: r2(luzAnt), consumo: r0(kwhAnt) } : null,
      status: st,
      preco: r2(preco),
      chuveiroKwh: r0(kwhChuveiro),
      acoes,
      notas: [],
    };
    if (kwhAnt != null && kwhAnt > 0 && kwh / kwhAnt >= 2) c.notas.push(`Subiu de ~${r0(kwhAnt)} kWh para ~${r0(kwh)} kWh em um mês. Se ninguém mudou a rotina, confira a leitura na fatura (às vezes a CPFL estima um mês e cobra a diferença no seguinte).`);
    if (st !== 'ok') c.notas.push(`Só o chuveiro elétrico (${(p.chuveiroWatts / 1000).toLocaleString('pt-BR')} kW, ${p.banhoMinutos} min por banho, ${n} pessoas) gasta por volta de ${r0(kwhChuveiro)} kWh no mês, cerca de ${brl(kwhChuveiro * preco)}.`);
    out.contas.push(c);
  }

  // ---------- ÁGUA ----------
  const agua = valorDe(itens, /^(água|agua)/i);
  if (agua > 0) {
    const { m3, minimo } = m3DaConta(agua, p.economiasAgua);
    const litrosDia = (m3 * 1000) / n / 30;
    const idealM3 = (p.litrosIdealPessoaDia * n * 30) / 1000;
    const limiteM3 = (p.litrosLimitePessoaDia * n * 30) / 1000;
    const custoIdeal = custoAgua(idealM3, p.economiasAgua);
    const aguaAnt = valorDe(itensAnt, /^(água|agua)/i);
    const st = minimo ? 'ok' : status(m3, idealM3, limiteM3);
    // Quanto cai a conta se o consumo cair x m³ (respeitando a cascata da Sanasa).
    const poupa = (x) => r2(agua - custoAgua(Math.max(0, m3 - x), p.economiasAgua));
    const acoes = [];
    if (st !== 'ok') {
      const banhoM3 = (4 * 9 * n * 30) / 1000; // 4 min a menos × 9 L/min
      acoes.push({ texto: 'Banho de até 5 a 8 minutos, fechando o chuveiro para se ensaboar', m3: r2(banhoM3), reais: poupa(banhoM3) });
      acoes.push({ texto: 'Teste de vazamento: com tudo fechado, veja se o hidrômetro continua girando; confira descarga escorrendo e caixa-d’água extravasando', m3: null, reais: null });
      acoes.push({ texto: 'Máquina de lavar só com carga cheia (cada ciclo gasta 100 a 150 L) e louça com a torneira fechada ao ensaboar', m3: 2, reais: poupa(2) });
      acoes.push({ texto: 'Quintal e calçada com balde e vassoura, nunca com mangueira', m3: 1.5, reais: poupa(1.5) });
      acoes.push({ texto: 'Torneira fechada ao escovar os dentes e fazer a barba', m3: 1, reais: poupa(1) });
    }
    const c = {
      conta: 'Água',
      valor: r2(agua),
      unidade: 'm³',
      consumo: r2(m3),
      litrosPessoaDia: r0(litrosDia),
      porPessoaTxt: `${r0(litrosDia)} litros por pessoa por dia`,
      ideal: r2(idealM3),
      limite: r2(limiteM3),
      referencia: `${p.litrosIdealPessoaDia} litros por pessoa/dia (ONU; para ${n} pessoas = ${r2(idealM3).toLocaleString('pt-BR')} m³ no mês)`,
      custoIdeal,
      excesso: r2(Math.max(0, agua - custoIdeal)),
      excessoPct: r0(Math.max(0, (m3 / idealM3 - 1) * 100)),
      anterior: aguaAnt > 0 ? { valor: r2(aguaAnt), consumo: m3DaConta(aguaAnt, p.economiasAgua).m3 } : null,
      status: st,
      acoes,
      notas: [],
    };
    if (minimo) c.notas.push('A conta está na tarifa mínima da Sanasa (até 10 m³).');
    if (aguaAnt > 0 && Math.abs(aguaAnt - agua) < 0.01) c.notas.push(`O valor é idêntico ao do mês anterior (${brl(agua)}). Confira se a conta deste mês foi lançada ou se repetiram a anterior.`);
    if (m3 > 30) c.notas.push('Acima de 30 m³ a Sanasa cobra a faixa mais cara: cada m³ extra custa cerca de R$ 30. Baixar para 25 m³ já muda de faixa.');
    out.contas.push(c);
  }

  out.acima = out.contas.filter((c) => c.status !== 'ok').map((c) => c.conta);
  out.economiaPossivel = r2(out.contas.reduce((t, c) => t + (c.status !== 'ok' ? c.excesso : 0), 0));
  return out;
}

function brl(v) {
  return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Série dos últimos meses: R$ e consumo estimado de luz e água, e total das contas da casa. */
function serieHistorica(meses, cfg) {
  const p = lerParametros(cfg);
  const NOMES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  return (meses || []).map((m) => {
    const n = Math.max(1, Number(m.moradores) || 5);
    const luz = valorDe(m.itens, /^luz/i);
    const agua = valorDe(m.itens, /^(água|agua)/i);
    const kwh = luz > 0 ? r0(Math.max(0, (luz - p.iluminacaoPublica) / (p.tarifaKwh + p.bandeiraKwh))) : null;
    const m3 = agua > 0 ? m3DaConta(agua, p.economiasAgua).m3 : null;
    const contas = r2((m.itens || []).filter((it) => !/aluguel/i.test(it[0])).reduce((t, it) => t + (Number(it[1]) || 0), 0));
    return {
      rotulo: `${NOMES[m.monthIdx]}/${String(m.year).slice(2)}`,
      atual: !!m.atual,
      moradores: n,
      luz: r2(luz), kwh, idealKwh: r0(p.kwhIdealPessoa * n),
      agua: r2(agua), m3, idealM3: r2((p.litrosIdealPessoaDia * n * 30) / 1000),
      contas,
    };
  });
}

/** Acrescenta a média do último ano em cada conta e avisos quando o mês foge muito dela. */
function anotarHistorico(consumo, historico, cfg) {
  if (!consumo || !historico || historico.length < 3) return consumo;
  const p = lerParametros(cfg);
  const preco = p.tarifaKwh + p.bandeiraKwh;
  for (const c of consumo.contas) {
    const campo = c.conta === 'Luz' ? 'luz' : 'agua';
    const meses = historico.length;
    const soma = historico.reduce((t, h) => t + (h[campo] || 0), 0);
    const faltando = historico.filter((h) => !(h[campo] > 0)).map((h) => h.rotulo);
    const mediaValor = soma / meses;
    const mediaConsumo = c.conta === 'Luz' ? r0(Math.max(0, (mediaValor - p.iluminacaoPublica) / preco)) : m3DaConta(mediaValor, p.economiasAgua).m3;
    c.mediaAno = { valor: r2(mediaValor), consumo: mediaConsumo, meses, faltando };
    const u = c.unidade;
    const fmt = (v) => (u === 'kWh' ? `${r0(v)} kWh` : `${String(r2(v)).replace('.', ',')} m³`);
    if (faltando.length && c.consumo > mediaConsumo * 1.5) {
      c.notas = c.notas.filter((n) => !/^Subiu de/.test(n));
      const perto = mediaConsumo <= c.ideal * 1.15 ? `, perto do ideal de ${fmt(c.ideal)}` : '';
      c.notas.unshift(`Este mês está bem acima da média do ano (${fmt(mediaConsumo)}/mês${perto}). ${faltando.length === 1 ? 'O mês' : 'Os meses'} ${faltando.join(', ')} não ${faltando.length === 1 ? 'tem' : 'têm'} conta de ${c.conta.toLowerCase()} na planilha: a conta deste mês pode estar juntando mais de um mês.`);
    } else if (mediaConsumo > c.ideal * 1.05) {
      c.notas.push(`Na média do último ano a casa gastou ${fmt(mediaConsumo)} por mês, ${r0((mediaConsumo / c.ideal - 1) * 100)}% acima do ideal: não é só este mês.`);
    } else if (c.status !== 'ok') {
      c.notas.push(`Na média do último ano o consumo foi de ${fmt(mediaConsumo)} por mês, dentro do ideal: este mês fugiu do normal.`);
    }
  }
  return consumo;
}

module.exports = { anotarHistorico, serieHistorica, analisarConsumo, m3DaConta, custoAgua, PADRAO, SANASA_2026 };
