/**
 * Recibos de pagamento do aluguel (comprovante mensal de cada morador).
 *
 * Fluxo: o morador paga → o responsável financeiro (admin) confirma o recebimento no app →
 * nasce um recibo numerado na aba "Recibos" → o morador recebe a notificação na hora e,
 * em até ~10 min, o Apps Script manda o e-mail com o PDF (coluna "email" vira ENVIADO).
 *
 * Não é nota fiscal (isso só empresa emite): é um recibo/comprovante de pagamento entre moradores.
 */

const { analisarConsumo, serieHistorica, anotarHistorico } = require('./lib/consumo');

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
  ['contaQuePaga', 'Contas da casa que pagou direto'],
  ['dividas', 'Gastos coletivos e acertos'],
];

/** Mesmo código de verificação do PDF (Apps Script codigoRecibo_): SHA-256 dos dados, 5 bytes em hex. */
function codigoVerificacao({ numero, morador, valor, pagoEm }) {
  const crypto = require('crypto');
  const iso = String(pagoEm || '').slice(0, 10);
  const dataBr = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : String(pagoEm || '');
  const base = [String(numero), String(morador), Number(valor || 0).toFixed(2), dataBr].join('|');
  return crypto.createHash('sha256').update(base, 'utf8').digest().subarray(0, 5).toString('hex').toUpperCase();
}

function createRecibos(deps) {
  const { readRangeOrEmpty, appendRow, writeCells, ensureSheetExists, readActiveFinanceSheetRows, readPreviousFinanceSheetRows, readFinanceHistory, readConfig, fin, feedLib, getCell, toNumberLike, brl, push, log = console } = deps;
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
  async function quadroDoMes(fonte) {
    const { activeSheet, rows } = fonte || (await readActiveFinanceSheetRows({ fresh: true }));
    const parsed = fin.parseFinanceSnapshot(rows);
    const ref = fin.parseMonthSheetTitle?.(activeSheet);
    const mesNome = ref ? `${fin.MONTHS_PT_FULL?.[ref.monthIdx] || ''} de ${ref.year}`.trim() : activeSheet;
    const porMorador = {};
    (parsed.residents || []).forEach((r) => {
      // Meses antigos (fonte informada) aceitam ex-moradores também (Samuel, Vitor, Luisa...).
      const bruto = String(r.nome || '').trim().toUpperCase();
      const nome = morador(r.nome) || (fonte && /^[A-ZÀ-Ú][A-ZÀ-Ú .'-]{1,40}$/.test(bruto) && bruto !== 'TOTAL' ? bruto : null);
      if (!nome) return;
      const itens = ITENS.map(([k, rotulo]) => [rotulo, numero(r[k])]).filter(([, v]) => Math.abs(v) >= 0.005);
      const n = (k) => numero(r[k]);
      porMorador[nome] = {
        total: n('total'),
        itens,
        // Colunas agrupadas para a tabela de aluguéis individuais do comprovante da casa.
        partes: Object.fromEntries(Object.entries({
          aluguel: n('aluguel'),
          contas: n('agua') + n('luz') + n('net') + n('iptu'),
          caixinha: n('caixinha'),
          outros: n('sofa') + n('dryWall') + n('multas'),
          ajustes: n('contaQuePaga') + n('dividas'),
        }).map(([k, v]) => [k, Number(v.toFixed(2))])),
      };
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
      const bonito = { net: 'Internet', iptu: 'IPTU', agua: 'Água', 'água': 'Água', luz: 'Luz', caixinha: 'Caixinha', gas: 'Gás', 'gás': 'Gás' }[chave] || chave.charAt(0).toUpperCase() + chave.slice(1);
      casaItens.push([bonito, Number(v.toFixed(2))]);
    });
    const coletivos = (parsed.gastosColetivos || []).reduce((t, g) => t + numero(g.quanto), 0);
    const casa = {
      itens: casaItens,
      totalFixo: Number(casaItens.reduce((t, it) => t + it[1], 0).toFixed(2)),
      coletivos: Number(coletivos.toFixed(2)),
      qtdColetivos: (parsed.gastosColetivos || []).length,
      moradores: Object.keys(porMorador).length,
      totalMoradores: Number(Object.values(porMorador).reduce((t, m) => t + m.total, 0).toFixed(2)),
      // Contas da casa que algum morador pagou direto (sai do total dele, não passa pelo responsável).
      contasPagasMoradores: Number((-soma('contaQuePaga')).toFixed(2)),
    };
    // Anexo (folha 2): gastos coletivos e acertos individuais do mês, como estão no quadro.
    const curto = (t) => String(t || '').split(' | ')[0].trim().slice(0, 70);
    const anexo = {
      coletivos: (parsed.gastosColetivos || []).filter((g) => numero(g.quanto)).map((g) => [morador(g.quem) || String(g.quem || ''), numero(g.quanto), String(g.oQue || ''), curto(g.obs)]),
      acertos: (parsed.acertosIndividuais || []).filter((a) => numero(a.deveQuanto)).map((a) => [morador(a.quem) || String(a.quem || ''), numero(a.deveQuanto), morador(a.paraQuem) || String(a.paraQuem || ''), curto(a.obs)]),
    };
    return { activeSheet, mesNome, porMorador, casa, anexo };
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
    const comp = await comprovanteDoMes().catch(() => null);
    return {
      ok: true,
      mes: activeSheet,
      mesNome,
      comprovante: comp?.atual || null,
      sugestao: comp?.sugestao || null,
      moradores: nomes.map((nome) => {
        const recibo = lista.find((r) => r.mes === activeSheet && r.morador === nome && r.status !== 'CANCELADO') || null;
        return { nome, total: porMorador[nome]?.total ?? null, itens: porMorador[nome]?.itens || [], marcouPago: pagos.includes(nome), recibo };
      }),
    };
  }

  /** Para o Apps Script: quanto cada um deve no mês aberto e se já tem recibo. */
  async function cobrancas() {
    const p = await painel();
    return { ok: true, mes: p.mes, mesNome: p.mesNome, moradores: p.moradores.map((m) => ({ nome: m.nome, total: m.total, pago: !!m.recibo, recibo: m.recibo?.numero || null })) };
  }

  /** Pix identificado no e-mail do banco: confirma sozinho (idempotente: se já tem recibo, não duplica). */
  async function confirmarPix({ morador: alvo, valor, pagoEm, origem }) {
    const nome = morador(alvo);
    if (!nome) throw Object.assign(new Error('Morador não identificado.'), { status: 400 });
    const { activeSheet } = await quadroDoMes();
    const ja = (await lerRecibos()).find((r) => r.mes === activeSheet && r.morador === nome && r.status !== 'CANCELADO');
    if (ja) return { ok: true, jaTinha: true, recibo: { numero: ja.numero } };
    return emitir({ morador: nome, valor, pagoEm, forma: 'Pix', obs: `Pix identificado automaticamente (${String(origem || 'banco').slice(0, 60)})`, admin: 'AUTOMÁTICO' });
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
    // E-mail de confirmação de pagamento (recibo em PDF) para o morador: o Apps Script envia (na hora, quando foi o Pix automático).
    await appendRow(`${SHEET}!A:M`, [num, activeSheet, nome, Number(v.toFixed(2)), JSON.stringify(itens), data, formaOk, String(obs || '').slice(0, 200), agora, admin || '', 'PENDENTE', '', 'ATIVO']);
    // Recebeu: os lembretes de pagamento param para ele.
    await push.marcarAluguelPago({ usuario: nome, pago: true }).catch(() => {});
    const dataBr = data.split('-').reverse().join('/');
    push.depois(() => push.notificar({
      para: nome,
      categoria: 'aluguel',
      titulo: `✅ Seu aluguel de ${mesNome.split(' de ')[0].toLowerCase()} foi confirmado`,
      corpo: `${dinheiro(v)} recebido em ${dataBr} (${formaOk}). O recibo de pagamento chega no seu e-mail.`,
      abrir: 'Inicio',
      tag: `recibo-${num}`,
    }));
    log.info?.(`[recibo] ${num} ${nome} ${v}`);
    return { ok: true, recibo: { numero: num, mes: activeSheet, mesNome, morador: nome, valor: v, pagoEm: data, forma: formaOk }, message: `Pagamento de ${nomeBonito(nome)} confirmado (nº ${num}). Ele já foi avisado no celular.` };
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

  /* ---------- Comprovante geral da casa: pagamento à imobiliária + aporte na caixinha ---------- */

  const CSHEET = 'Comprovantes';
  const CHEADER = ['numero', 'mes', 'imobiliaria', 'valorImobiliaria', 'pagoEm', 'forma', 'caixinhaAdicionado', 'caixinhaAnterior', 'caixinhaNovo', 'dados', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status', 'arquivo'];
  const CC = Object.fromEntries(CHEADER.map((h, i) => [h, i]));
  let cpronto = false;

  async function lerComprovantes() {
    if (!cpronto) {
      await ensureSheetExists(CSHEET, CHEADER);
      cpronto = true;
    }
    const rows = await readRangeOrEmpty(`${CSHEET}!A:Q`, { fresh: true });
    return rows.slice(1).map((r, i) => ({
      row: i + 2,
      numero: getCell(r, CC.numero),
      mes: getCell(r, CC.mes),
      imobiliaria: getCell(r, CC.imobiliaria),
      valorImobiliaria: numero(getCell(r, CC.valorImobiliaria)),
      pagoEm: getCell(r, CC.pagoEm),
      forma: getCell(r, CC.forma),
      caixinhaAdicionado: numero(getCell(r, CC.caixinhaAdicionado)),
      lancouCaixinha: (() => {
        try {
          return !!JSON.parse(getCell(r, CC.dados) || '{}').lancouCaixinha;
        } catch {
          return false;
        }
      })(),
      caixinhaNovo: numero(getCell(r, CC.caixinhaNovo)),
      email: getCell(r, CC.email),
      status: getCell(r, CC.status) || 'ATIVO',
      arquivo: getCell(r, CC.arquivo),
      moradores: (() => {
        try {
          return (JSON.parse(getCell(r, CC.dados) || '{}').moradores || []).map((m) => ({ nome: m.nome, total: m.total, situacao: m.situacao }));
        } catch {
          return [];
        }
      })(),
    })).filter((c) => c.numero);
  }

  async function saldoCaixinha() {
    const rows = await readRangeOrEmpty('Caixinha!C2', { fresh: true });
    return numero(getCell(rows[0], 0));
  }

  async function comprovanteDoMes() {
    const [{ activeSheet, mesNome, casa }, lista, cfg] = await Promise.all([quadroDoMes(), lerComprovantes(), readConfig ? readConfig() : {}]);
    const atual = lista.find((c) => c.mes === activeSheet && c.status !== 'CANCELADO') || null;
    const aluguelImovel = (casa.itens.find((it) => /aluguel/i.test(it[0])) || [])[1] || 0;
    const caixinhaMes = (casa.itens.find((it) => /caixinha/i.test(it[0])) || [])[1] || 0;
    return {
      atual,
      sugestao: { imobiliaria: (cfg && cfg.imobiliaria) || 'Lanza Imóveis', valor: aluguelImovel, caixinha: caixinhaMes },
      mesNome,
    };
  }

  async function emitirComprovante({ imobiliaria, valor, pagoEm, forma, caixinha, lancarCaixinha = true, obs, admin, automatico = false, previa = false }) {
    const { activeSheet, mesNome, porMorador, casa, anexo } = await quadroDoMes();
    const lista = await lerComprovantes();
    const ja = lista.find((c) => c.mes === activeSheet && c.status !== 'CANCELADO');
    if (ja && !previa) throw Object.assign(new Error(`O comprovante de ${mesNome} já foi emitido (nº ${ja.numero}). Cancele antes para emitir outro.`), { status: 409 });
    const v = numero(valor);
    if (!(v > 0)) throw Object.assign(new Error('Informe quanto foi pago à imobiliária.'), { status: 400 });
    const cx = Math.max(0, numero(caixinha));
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const data = /^\d{4}-\d{2}-\d{2}$/.test(String(pagoEm || '')) ? String(pagoEm) : hoje;
    const formaOk = FORMAS.includes(forma) ? forma : 'Pix';
    const imob = String(imobiliaria || 'Lanza Imóveis').trim().slice(0, 60);
    const ref = fin.parseMonthSheetTitle?.(activeSheet);
    const num = ref ? `${ref.year}-${String(ref.monthIdx + 1).padStart(2, '0')}` : activeSheet;
    const numFinal = lista.some((c) => c.numero === num) ? `${num}-${lista.filter((c) => c.numero.startsWith(num)).length + 1}` : num;

    // Caixinha: saldo antes, aporte do mês (vira uma entrada na aba Caixinha) e novo total.
    const saldoAgora = await saldoCaixinha();
    // "Já lancei": o aporte já está no saldo da planilha → anterior = saldo − aporte.
    const anterior = Number((lancarCaixinha ? saldoAgora : saldoAgora - cx).toFixed(2));
    if (lancarCaixinha && cx > 0 && !previa) {
      const [a, m, d] = data.split('-');
      await appendRow('Caixinha!A:D', [`${d}/${m}`, `entrada ${mesNome.split(' de ')[0].toLowerCase()}`, Number(cx.toFixed(2)), `comprovante nº ${numFinal}`]);
    }
    const novo = Number((anterior + cx).toFixed(2));

    const pagos = new Set(await push.statusAluguel().then((r) => r.pagos || []).catch(() => []));
    const confirmados = new Set((await lerRecibos()).filter((r) => r.mes === activeSheet && r.status !== 'CANCELADO').map((r) => r.morador));
    const moradores = Object.entries(porMorador).map(([nome, m]) => ({ nome, total: m.total, partes: m.partes, itens: m.itens, situacao: confirmados.has(nome) ? 'CONFIRMADO' : pagos.has(nome) ? 'INFORMADO' : 'PENDENTE' }));
    // Mês anterior (comparativo) e movimentação da caixinha no mês (extrato).
    let anteriorMes = null;
    try {
      const prev = readPreviousFinanceSheetRows ? await readPreviousFinanceSheetRows(activeSheet) : null;
      if (prev) {
        const q = await quadroDoMes({ activeSheet: prev.sheet, rows: prev.rows });
        anteriorMes = { mes: prev.sheet, mesNome: q.mesNome, itens: q.casa.itens, totalFixo: q.casa.totalFixo, totalMoradores: q.casa.totalMoradores, coletivos: q.casa.coletivos };
      }
    } catch (e) {
      log.warn?.('[comprovante] mês anterior', e?.message);
    }
    const movCaixinha = [];
    try {
      const mm = ref ? String(ref.monthIdx + 1).padStart(2, '0') : '';
      const linhas = await readRangeOrEmpty('Caixinha!A:D', { fresh: true });
      linhas.slice(-40).forEach((l) => {
        const d = getCell(l, 0).match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
        if (!d || String(d[2]).padStart(2, '0') !== mm) return;
        if (d[3] && ref && Number(d[3].length === 2 ? `20${d[3]}` : d[3]) !== ref.year) return;
        movCaixinha.push([`${d[1].padStart(2, '0')}/${mm}`, getCell(l, 1), numero(getCell(l, 2))]);
      });
      if (previa && lancarCaixinha && cx > 0) {
        const [, m2, d2] = data.split('-');
        movCaixinha.push([`${d2}/${m2}`, `entrada ${mesNome.split(' de ')[0].toLowerCase()} (prevista)`, cx]);
      }
    } catch {}
    // Análise de consumo (luz em kWh, água em m³) contra a referência ideal, para o e-mail do comprovante.
    let consumo = null;
    try {
      const cfgC = (readConfig ? await readConfig() : {}) || {};
      consumo = analisarConsumo({ itens: casa.itens, itensAnt: anteriorMes?.itens, moradores: casa.moradores, cfg: cfgC });
      // Últimos 12 meses (11 anteriores + o atual) para os gráficos do e-mail.
      const hist = readFinanceHistory ? await readFinanceHistory(activeSheet, 11).catch(() => []) : [];
      const meses = [];
      for (const h of hist) {
        try {
          const q = await quadroDoMes({ activeSheet: h.sheet, rows: h.rows });
          meses.push({ year: h.year, monthIdx: h.monthIdx, itens: q.casa.itens, moradores: q.casa.moradores, totalFixo: q.casa.totalFixo });
        } catch {}
      }
      if (ref) meses.push({ year: ref.year, monthIdx: ref.monthIdx, itens: casa.itens, moradores: casa.moradores, totalFixo: casa.totalFixo, atual: true });
      consumo.historico = serieHistorica(meses, cfgC);
      anotarHistorico(consumo, consumo.historico, cfgC);
    } catch (e) {
      log.warn?.('[comprovante] consumo', e?.message);
    }
    const dados = { casa, moradores, mesNome, competencia: activeSheet, lancouCaixinha: !!(lancarCaixinha && cx > 0), automatico: !!automatico, anteriorMes, movCaixinha, anexo, consumo };
    const agora = new Date().toISOString();
    if (previa) {
      return { ok: true, previa: true, comprovante: { numero: numFinal, mes: activeSheet, imobiliaria: imob, valor: v, pagoEm: data, forma: formaOk, caixinhaAdicionado: cx, caixinhaAnterior: anterior, caixinhaNovo: novo, dados, obs: String(obs || ''), emitidoEm: `${data}T09:00:00-03:00` } };
    }
    await appendRow(`${CSHEET}!A:Q`, [numFinal, activeSheet, imob, Number(v.toFixed(2)), data, formaOk, Number(cx.toFixed(2)), anterior, novo, JSON.stringify(dados), String(obs || '').slice(0, 200), agora, admin || '', 'PENDENTE', '', 'ATIVO', '']);

    const dataBr = data.split('-').reverse().join('/');
    const mesCurto = mesNome.split(' de ')[0].toLowerCase();
    push.depois(() => push.notificar({
      categoria: 'aluguel',
      titulo: `🏦 Aluguel de ${mesCurto} pago à ${imob}`,
      corpo: `${dinheiro(v)} pago em ${dataBr}${cx > 0 ? ` · caixinha +${dinheiro(cx)} → ${dinheiro(novo)}` : ''}. O comprovante completo em PDF vai para o seu e-mail.`,
      abrir: 'Financas',
      tag: `comprovante-${numFinal}`,
    }));
    return {
      ok: true,
      comprovante: { numero: numFinal, mes: activeSheet, imobiliaria: imob, valor: v, pagoEm: data, caixinhaAdicionado: cx, caixinhaAnterior: anterior, caixinhaNovo: novo },
      message: `Comprovante nº ${numFinal} emitido. Todos foram avisados no celular; o PDF vai por e-mail em até 10 min.`,
    };
  }

  /**
   * Caixinha mês a mês, reconstruída da aba Caixinha (datas dd/mm; o ano vem da primeira data com ano e
   * vira quando dezembro → janeiro). Linhas sem data herdam o mês da linha anterior.
   */
  async function caixinhaPorMes() {
    const linhas = (await readRangeOrEmpty('Caixinha!A:D', { fresh: true })).slice(2);
    const itens = linhas.map((l) => {
      const d = getCell(l, 0).match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
      return { d: d ? Number(d[1]) : null, m: d ? Number(d[2]) : null, a: d && d[3] ? Number(d[3].length === 2 ? `20${d[3]}` : d[3]) : null, desc: getCell(l, 1), valor: numero(getCell(l, 2)) };
    });
    // Ano: a partir da primeira data com ano, para frente (vira em dez → jan) e para trás (volta em jan → dez).
    const ancora = itens.findIndex((x) => x.a != null);
    if (ancora >= 0) {
      let ano = itens[ancora].a;
      let mes = itens[ancora].m;
      for (let i = ancora; i < itens.length; i += 1) {
        const x = itens[i];
        if (x.m == null) { x.a = ano; x.m = mes; continue; }
        if (x.a != null) ano = x.a;
        else if (x.m < mes - 6) ano += 1;
        x.a = ano;
        mes = x.m;
      }
      ano = itens[ancora].a;
      mes = itens[ancora].m;
      for (let i = ancora - 1; i >= 0; i -= 1) {
        const x = itens[i];
        if (x.m == null) { x.a = ano; x.m = mes; continue; }
        if (x.a != null) ano = x.a;
        else if (x.m > mes + 6) ano -= 1;
        x.a = ano;
        mes = x.m;
      }
    }
    let soma = 0;
    return itens.map((x) => {
      soma += x.valor;
      return { chave: x.a != null && x.m != null ? x.a * 12 + (x.m - 1) : -1, data: x.d ? `${String(x.d).padStart(2, '0')}/${String(x.m).padStart(2, '0')}` : '', desc: x.desc, valor: x.valor, acumulado: Number(soma.toFixed(2)) };
    });
  }

  /** Comprovantes retroativos dos meses já fechados do ano (só registra e arquiva no Drive; não envia e-mail). */
  async function gerarRetroativos({ ano } = {}) {
    const { activeSheet } = await readActiveFinanceSheetRows();
    const refAtivo = fin.parseMonthSheetTitle?.(activeSheet);
    const alvo = Number(ano) || refAtivo?.year;
    const hist = readFinanceHistory ? await readFinanceHistory(activeSheet, 11) : [];
    const lista = await lerComprovantes();
    const cfg = (readConfig ? await readConfig() : {}) || {};
    const venc = Math.min(28, Math.max(1, Number(cfg.vencimentoImobiliaria) || 15));
    const imob = String(cfg.imobiliaria || 'Lanza Imóveis');
    const cxMov = await caixinhaPorMes();
    // Saldo até o fim de um mês = soma de todos os lançamentos com data até esse mês (a aba nem sempre está em ordem).
    const saldoAte = (chave) => Number(cxMov.reduce((t, x) => t + (x.chave <= chave ? x.valor : 0), 0).toFixed(2));
    const quadros = [];
    for (const h of hist) {
      try {
        quadros.push({ h, q: await quadroDoMes({ activeSheet: h.sheet, rows: h.rows }) });
      } catch (e) {
        log.warn?.('[retroativo] quadro', h.sheet, e?.message);
      }
    }
    const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const feitos = [];
    const pulados = [];
    for (let i = 0; i < quadros.length; i += 1) {
      const { h, q } = quadros[i];
      if (h.year !== alvo) continue;
      const mesAba = `${['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][h.monthIdx]}_${h.year}`;
      const num = `${h.year}-${String(h.monthIdx + 1).padStart(2, '0')}`;
      if (lista.some((c) => (c.mes === mesAba || c.mes === h.sheet.trim() || c.numero === num) && c.status !== 'CANCELADO')) { pulados.push(`${mesAba}: já existe`); continue; }
      const aluguel = (q.casa.itens.find((it) => /aluguel/i.test(it[0])) || [])[1] || 0;
      if (!(aluguel > 0)) { pulados.push(`${mesAba}: sem aluguel na aba`); continue; }
      const chave = h.year * 12 + h.monthIdx;
      const doMes = cxMov.filter((x) => x.chave === chave);
      const anterior = saldoAte(chave - 1);
      const novo = saldoAte(chave);
      const aporte = Number(doMes.filter((x) => x.valor > 0).reduce((t, x) => t + x.valor, 0).toFixed(2));
      const prev = i > 0 ? quadros[i - 1] : null;
      const anteriorMes = prev ? { mes: prev.h.sheet.trim(), mesNome: prev.q.mesNome, itens: prev.q.casa.itens, totalFixo: prev.q.casa.totalFixo, totalMoradores: prev.q.casa.totalMoradores, coletivos: prev.q.casa.coletivos } : null;
      let consumo = null;
      try {
        consumo = analisarConsumo({ itens: q.casa.itens, itensAnt: anteriorMes?.itens, moradores: q.casa.moradores, cfg });
        const meses = quadros.slice(Math.max(0, i - 11), i + 1).map((x, k, arr) => ({ year: x.h.year, monthIdx: x.h.monthIdx, itens: x.q.casa.itens, moradores: x.q.casa.moradores, totalFixo: x.q.casa.totalFixo, atual: k === arr.length - 1 }));
        consumo.historico = serieHistorica(meses, cfg);
        anotarHistorico(consumo, consumo.historico, cfg);
      } catch {}
      const moradores = Object.entries(q.porMorador).map(([nome, m]) => ({ nome, total: m.total, partes: m.partes, itens: m.itens, situacao: 'SEM_REGISTRO' }));
      const dados = { casa: q.casa, moradores, mesNome: q.mesNome, competencia: mesAba, lancouCaixinha: false, automatico: false, retroativo: true, emitidoRetroativoEm: hoje, anteriorMes, movCaixinha: doMes.map((x) => [x.data || '—', x.desc, x.valor]), anexo: q.anexo, consumo };
      const data = `${h.year}-${String(h.monthIdx + 1).padStart(2, '0')}-${String(venc).padStart(2, '0')}`;
      // Antes da mudança (aluguel diferente do atual) o favorecido não era necessariamente a mesma imobiliária.
      const aluguelAtual = (await quadroDoMes()).casa.itens.find((it) => /aluguel/i.test(it[0]))?.[1] || 0;
      const favorecido = aluguelAtual && Math.abs(aluguel - aluguelAtual) > 1 ? String(cfg.imobiliariaAnterior || 'Imobiliária da casa anterior') : imob;
      await appendRow(`${CSHEET}!A:Q`, [num, mesAba, favorecido, Number(aluguel.toFixed(2)), data, 'Pix', aporte, anterior, novo, JSON.stringify(dados), `Retroativo: gerado em ${hoje} a partir da planilha`, new Date().toISOString(), 'RETROATIVO', 'ARQUIVAR', '', 'ATIVO', '']);
      feitos.push(num);
    }
    return { ok: true, ano: alvo, gerados: feitos, pulados, message: feitos.length ? `${feitos.length} comprovante(s) retroativo(s) registrados: ${feitos.join(', ')}.` : 'Nenhum comprovante novo para gerar.' };
  }

  async function cancelarComprovante({ numero: num }) {
    const lista = await lerComprovantes();
    const c = lista.find((x) => x.numero === String(num) && x.status !== 'CANCELADO');
    if (!c) throw Object.assign(new Error('Comprovante não encontrado.'), { status: 404 });
    await writeCells(CSHEET, [{ row: c.row, col: CC.status, value: 'CANCELADO' }]);
    if (c.lancouCaixinha && c.caixinhaAdicionado > 0) {
      const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
      await appendRow('Caixinha!A:D', [hoje, `estorno comprovante nº ${c.numero}`, -c.caixinhaAdicionado, 'cancelado no app']);
    }
    return { ok: true, message: `Comprovante nº ${c.numero} cancelado${c.lancouCaixinha && c.caixinhaAdicionado > 0 ? ' e o aporte estornado na caixinha' : ''}.` };
  }

  async function reenviarComprovante({ numero: num }) {
    const lista = await lerComprovantes();
    const c = lista.find((x) => x.numero === String(num));
    if (!c) throw Object.assign(new Error('Comprovante não encontrado.'), { status: 404 });
    await writeCells(CSHEET, [{ row: c.row, col: CC.email, value: 'PENDENTE' }]);
    return { ok: true, message: 'O e-mail com o PDF sai de novo em até 10 min.' };
  }

  /**
   * Todo mês, no dia 15 (Config diaComprovante) a partir das 9h, sai sozinho o comprovante da casa com os dados
   * reais do mês aberto — se ainda não foi emitido à mão. A entrada da caixinha do mês só é lançada se não existir.
   */
  async function automatico(now = new Date()) {
    const cfg = (readConfig ? await readConfig() : {}) || {};
    if (String(cfg.comprovanteAutomatico || 'sim').toLowerCase().startsWith('n')) return { ok: true, pulado: 'desligado' };
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(now).map((x) => [x.type, x.value]));
    const dia = Math.min(28, Math.max(1, Number(cfg.diaComprovante) || 15));
    if (Number(p.day) !== dia || Number(p.hour) < 9) return { ok: true, pulado: 'fora do dia' };
    const { activeSheet } = await readActiveFinanceSheetRows();
    const ref = fin.parseMonthSheetTitle?.(activeSheet);
    if (!ref || ref.year !== Number(p.year) || ref.monthIdx !== Number(p.month) - 1) return { ok: true, pulado: 'mês aberto não é o atual' };
    const { atual } = await comprovanteDoMes();
    if (atual) return { ok: true, pulado: 'já emitido' };
    const args = await argumentosAutomaticos(cfg, p, dia);
    if (!args) return { ok: true, pulado: 'sem valor de aluguel no quadro' };
    const r = await emitirComprovante(args);
    log.info?.(`[comprovante automático] ${r.comprovante.numero}`);
    return r;
  }

  /** Os mesmos dados que o envio automático do dia 15 usaria (valor, caixinha já lançada ou não…). */
  async function argumentosAutomaticos(cfg, p, dia) {
    const { sugestao, mesNome } = await comprovanteDoMes();
    if (!(sugestao.valor > 0)) return null;
    // A entrada da caixinha do mês já foi lançada à mão? Então não lança de novo.
    const mesCurto = mesNome.split(' de ')[0].toLowerCase();
    const sem = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const linhas = await readRangeOrEmpty('Caixinha!A:D', { fresh: true });
    const ja = linhas.slice(-30).find((r) => sem(getCell(r, 1)).includes('entrada') && sem(getCell(r, 1)).includes(sem(mesCurto)) && numero(getCell(r, 2)) > 0);
    const caixinha = ja ? numero(getCell(ja, 2)) : sugestao.caixinha;
    const data = `${p.year}-${String(p.month).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    return {
      imobiliaria: sugestao.imobiliaria,
      valor: Number(cfg.valorImobiliaria) > 0 ? Number(cfg.valorImobiliaria) : sugestao.valor,
      pagoEm: data,
      forma: cfg.formaPagamentoImobiliaria || 'Pix',
      caixinha,
      lancarCaixinha: !ja,
      obs: 'Emitido automaticamente no dia ' + dia + '.',
      admin: 'GUILHERME',
      automatico: true,
    };
  }

  /** Prévia do comprovante do mês aberto, como sairia no dia do envio (não grava nada). */
  async function previa(now = new Date()) {
    const cfg = (readConfig ? await readConfig() : {}) || {};
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(now).map((x) => [x.type, x.value]));
    const dia = Math.min(28, Math.max(1, Number(cfg.diaComprovante) || 15));
    const args = await argumentosAutomaticos(cfg, p, dia);
    if (!args) throw Object.assign(new Error('O quadro do mês ainda não tem o valor do aluguel.'), { status: 400 });
    // Mesmo documento que sai no dia: mesmo número, valores, observação e data.
    return emitirComprovante({ ...args, previa: true });
  }

  /** Conferência pública de autenticidade (QR do comprovante): só dados gerais, nada pessoal. */
  async function verificar({ numero: num, codigo }) {
    const lista = await lerComprovantes();
    const c = lista.find((x) => x.numero === String(num || ''));
    if (!c) return { ok: true, valido: false, motivo: 'Documento não encontrado.' };
    const esperado = codigoVerificacao({ numero: c.numero, morador: 'CASA', valor: c.valorImobiliaria, pagoEm: c.pagoEm });
    const bate = String(codigo || '').replace(/[^0-9A-F]/gi, '').toUpperCase() === esperado;
    return {
      ok: true,
      valido: bate && c.status !== 'CANCELADO',
      cancelado: c.status === 'CANCELADO',
      motivo: !bate ? 'O código não confere com o documento.' : c.status === 'CANCELADO' ? 'Este comprovante foi cancelado.' : '',
      documento: bate ? { numero: c.numero, mes: c.mes, imobiliaria: c.imobiliaria, valor: c.valorImobiliaria, pagoEm: c.pagoEm, caixinhaNovo: c.caixinhaNovo } : null,
    };
  }

  /** Lista para a tela "Comprovantes" do app (com a situação de quem pergunta). */
  async function listar(usuario) {
    const nome = morador(usuario);
    const lista = await lerComprovantes();
    return {
      ok: true,
      comprovantes: lista.filter((c) => c.status !== 'CANCELADO').reverse().slice(0, 24).map((c) => ({
        numero: c.numero, mes: c.mes, imobiliaria: c.imobiliaria, valor: c.valorImobiliaria, pagoEm: c.pagoEm, caixinhaNovo: c.caixinhaNovo,
        arquivo: c.arquivo || '', enviado: c.email === 'ENVIADO', minhaSituacao: (c.moradores || []).find((m) => m.nome === nome)?.situacao || '', meuTotal: (c.moradores || []).find((m) => m.nome === nome)?.total ?? null,
      })),
    };
  }

  return { gerarRetroativos, caixinhaPorMes, painel, cobrancas, confirmarPix, meus, emitir, cancelar, reenviar, comprovanteDoMes, automatico, previa, verificar, listar, quadroDoMes, emitirComprovante, cancelarComprovante, reenviarComprovante, FORMAS, SHEET, HEADER };
}

module.exports = { createRecibos, codigoVerificacao, RECIBOS_HEADER: HEADER };
