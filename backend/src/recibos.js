/**
 * Recibos de pagamento do aluguel (comprovante mensal de cada morador).
 *
 * Fluxo: o morador paga → o responsável financeiro (admin) confirma o recebimento no app →
 * nasce um recibo numerado na aba "Recibos" → o morador recebe a notificação na hora e,
 * em até ~10 min, o Apps Script manda o e-mail com o PDF (coluna "email" vira ENVIADO).
 *
 * Não é nota fiscal (isso só empresa emite): é um recibo/comprovante de pagamento entre moradores.
 */

const SHEET = 'Recibos';
const HEADER = ['numero', 'mes', 'morador', 'valor', 'itens', 'pagoEm', 'forma', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status'];
const COL = Object.fromEntries(HEADER.map((h, i) => [h, i]));
const FORMAS = ['Pix', 'Transferência', 'Dinheiro', 'Outro'];

// Colunas do quadro do mês que entram no detalhamento do recibo.
const ITENS = [
  ['aluguel', 'Aluguel'],
  ['agua', 'Água'],
  ['luz', 'Luz'],
  ['net', 'Internet'],
  ['iptu', 'IPTU'],
  ['sofa', 'Sofá'],
  ['dryWall', 'Drywall'],
  ['caixinha', 'Caixinha'],
  ['multas', 'Multas'],
  ['contaQuePaga', 'Contas que você pagou'],
  ['dividas', 'Gastos e acertos do mês'],
];

function createRecibos(deps) {
  const { readRangeOrEmpty, appendRow, writeCells, ensureSheetExists, readActiveFinanceSheetRows, fin, feedLib, getCell, toNumberLike, brl, push, log = console } = deps;
  const morador = (v) => feedLib.canonicalResident(v);
  const numero = (v) => {
    const n = toNumberLike(v);
    return Number.isFinite(n) ? n : 0;
  };
  const dinheiro = (v) => (brl ? brl(v) : `R$ ${Number(v).toFixed(2)}`);
  const nomeBonito = (n) => (n ? n.charAt(0) + n.slice(1).toLowerCase() : '');
  let pronto = false;

  async function garantir() {
    if (pronto) return;
    await ensureSheetExists(SHEET, HEADER);
    pronto = true;
  }

  async function lerRecibos() {
    await garantir();
    const rows = await readRangeOrEmpty(`${SHEET}!A:M`, { fresh: true });
    return rows.slice(1).map((r, i) => ({
      row: i + 2,
      numero: getCell(r, COL.numero),
      mes: getCell(r, COL.mes),
      morador: morador(getCell(r, COL.morador)) || getCell(r, COL.morador),
      valor: numero(getCell(r, COL.valor)),
      pagoEm: getCell(r, COL.pagoEm),
      forma: getCell(r, COL.forma),
      obs: getCell(r, COL.obs),
      emitidoEm: getCell(r, COL.emitidoEm),
      email: getCell(r, COL.email),
      enviadoEm: getCell(r, COL.enviadoEm),
      status: getCell(r, COL.status) || 'ATIVO',
    })).filter((r) => r.numero);
  }

  /** Quadro do mês aberto: total e detalhamento de cada morador. */
  async function quadroDoMes() {
    const { activeSheet, rows } = await readActiveFinanceSheetRows({ fresh: true });
    const parsed = fin.parseFinanceSnapshot(rows);
    const ref = fin.parseMonthSheetTitle?.(activeSheet);
    const mesNome = ref ? `${fin.MONTHS_PT_FULL?.[ref.monthIdx] || ''} de ${ref.year}`.trim() : activeSheet;
    const porMorador = {};
    (parsed.residents || []).forEach((r) => {
      const nome = morador(r.nome);
      if (!nome) return;
      const itens = ITENS.map(([k, rotulo]) => [rotulo, numero(r[k])]).filter(([, v]) => Math.abs(v) >= 0.005);
      porMorador[nome] = { total: numero(r.total), itens };
    });
    // Descritivo GERAL da casa no mês (vai no recibo de todo mundo): aluguel do imóvel + contas da casa.
    const soma = (k) => (parsed.residents || []).reduce((t, r) => t + numero(r[k]), 0);
    const casaItens = [];
    const aluguelImovel = soma('aluguel');
    if (aluguelImovel > 0) casaItens.push(['Aluguel do imóvel', Number(aluguelImovel.toFixed(2))]);
    (parsed.contas || []).forEach((c) => {
      const nomeConta = String(c.conta || '').trim();
      const chave = nomeConta.toLowerCase();
      if (!nomeConta || ['total', 'moradores', 'aluguel'].includes(chave)) return;
      const v = numero(c.valor);
      if (Math.abs(v) < 0.005) return;
      casaItens.push([nomeConta.charAt(0).toUpperCase() + nomeConta.slice(1), Number(v.toFixed(2))]);
    });
    const coletivos = (parsed.gastosColetivos || []).reduce((t, g) => t + numero(g.quanto), 0);
    const casa = {
      itens: casaItens,
      totalFixo: Number(casaItens.reduce((t, it) => t + it[1], 0).toFixed(2)),
      coletivos: Number(coletivos.toFixed(2)),
      qtdColetivos: (parsed.gastosColetivos || []).length,
      moradores: Object.keys(porMorador).length,
      totalMoradores: Number(Object.values(porMorador).reduce((t, m) => t + m.total, 0).toFixed(2)),
    };
    return { activeSheet, mesNome, porMorador, casa };
  }

  async function proximoNumero(lista, ano) {
    const doAno = lista.filter((r) => r.numero.startsWith(`${ano}-`)).map((r) => Number(r.numero.split('-')[1]) || 0);
    const n = (doAno.length ? Math.max(...doAno) : 0) + 1;
    return `${ano}-${String(n).padStart(4, '0')}`;
  }

  /** Painel do admin: cada morador do mês com total, "já paguei" e o recibo (se houver). */
  async function painel() {
    const [{ activeSheet, mesNome, porMorador }, lista, pagos] = await Promise.all([
      quadroDoMes(),
      lerRecibos(),
      push.statusAluguel().then((r) => r.pagos || []).catch(() => []),
    ]);
    const nomes = Array.from(new Set([...(feedLib.RESIDENTS || []).map(morador).filter(Boolean), ...Object.keys(porMorador)]));
    return {
      ok: true,
      mes: activeSheet,
      mesNome,
      moradores: nomes.map((nome) => {
        const recibo = lista.find((r) => r.mes === activeSheet && r.morador === nome && r.status !== 'CANCELADO') || null;
        return { nome, total: porMorador[nome]?.total ?? null, itens: porMorador[nome]?.itens || [], marcouPago: pagos.includes(nome), recibo };
      }),
    };
  }

  /** Recibos de um morador (para ele ver no app). */
  async function meus(usuario) {
    const nome = morador(usuario);
    const lista = await lerRecibos();
    return { ok: true, recibos: lista.filter((r) => r.morador === nome && r.status !== 'CANCELADO').reverse().slice(0, 12) };
  }

  async function emitir({ morador: alvo, valor, pagoEm, forma, obs, admin }) {
    const nome = morador(alvo);
    if (!nome) throw Object.assign(new Error('Escolha o morador.'), { status: 400 });
    const { activeSheet, mesNome, porMorador, casa } = await quadroDoMes();
    const lista = await lerRecibos();
    const ja = lista.find((r) => r.mes === activeSheet && r.morador === nome && r.status !== 'CANCELADO');
    if (ja) throw Object.assign(new Error(`${nomeBonito(nome)} já tem o recibo nº ${ja.numero} deste mês. Cancele antes para emitir outro.`), { status: 409 });
    const v = valor != null && valor !== '' ? numero(valor) : porMorador[nome]?.total;
    if (!(v > 0)) throw Object.assign(new Error('Informe o valor recebido.'), { status: 400 });
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const data = /^\d{4}-\d{2}-\d{2}$/.test(String(pagoEm || '')) ? String(pagoEm) : hoje;
    const formaOk = FORMAS.includes(forma) ? forma : 'Pix';
    const num = await proximoNumero(lista, data.slice(0, 4));
    // Recibo traz o descritivo geral da casa + a cota de quem pagou (não o detalhe individual).
    const itens = { casa, cota: Number(v.toFixed(2)), cotaQuadro: porMorador[nome]?.total ?? null };
    const agora = new Date().toISOString();
    await appendRow(`${SHEET}!A:M`, [num, activeSheet, nome, Number(v.toFixed(2)), JSON.stringify(itens), data, formaOk, String(obs || '').slice(0, 200), agora, admin || '', 'PENDENTE', '', 'ATIVO']);
    // Recebeu: os lembretes de pagamento param para ele.
    await push.marcarAluguelPago({ usuario: nome, pago: true }).catch(() => {});
    const dataBr = data.split('-').reverse().join('/');
    push.depois(() => push.notificar({
      para: nome,
      categoria: 'aluguel',
      titulo: `🧾 Recibo nº ${num} · aluguel de ${mesNome.split(' de ')[0].toLowerCase()} recebido`,
      corpo: `${dinheiro(v)} recebido em ${dataBr} (${formaOk}) por ${nomeBonito(admin || 'GUILHERME')}. O comprovante em PDF vai para o seu e-mail.`,
      abrir: 'Inicio',
      tag: `recibo-${num}`,
    }));
    log.info?.(`[recibo] ${num} ${nome} ${v}`);
    return { ok: true, recibo: { numero: num, mes: activeSheet, mesNome, morador: nome, valor: v, pagoEm: data, forma: formaOk }, message: `Recibo nº ${num} emitido. ${nomeBonito(nome)} já foi avisado no celular; o PDF vai por e-mail em até 10 min.` };
  }

  async function cancelar({ numero: num }) {
    const lista = await lerRecibos();
    const r = lista.find((x) => x.numero === String(num));
    if (!r) throw Object.assign(new Error('Recibo não encontrado.'), { status: 404 });
    await writeCells(SHEET, [{ row: r.row, col: COL.status, value: 'CANCELADO' }]);
    await push.marcarAluguelPago({ usuario: r.morador, pago: false }).catch(() => {});
    return { ok: true, message: `Recibo nº ${r.numero} cancelado.` };
  }

  /** E-mail de novo (o Apps Script manda outra vez no próximo ciclo). */
  async function reenviar({ numero: num }) {
    const lista = await lerRecibos();
    const r = lista.find((x) => x.numero === String(num));
    if (!r) throw Object.assign(new Error('Recibo não encontrado.'), { status: 404 });
    await writeCells(SHEET, [{ row: r.row, col: COL.email, value: 'PENDENTE' }]);
    return { ok: true, message: 'O e-mail com o PDF sai de novo em até 10 min.' };
  }

  return { painel, meus, emitir, cancelar, reenviar, FORMAS, SHEET, HEADER };
}

module.exports = { createRecibos, RECIBOS_HEADER: HEADER };
