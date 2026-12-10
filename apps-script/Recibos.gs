/**
 * RECIBOS DE PAGAMENTO DO ALUGUEL · PDF por e-mail
 * ------------------------------------------------------------------
 * O app cria o recibo na aba "Recibos" quando o Guilherme confirma que recebeu
 * (coluna email = PENDENTE). Aqui o script gera o PDF e manda por e-mail para o morador
 * (com cópia oculta para o responsável financeiro) e marca email = ENVIADO.
 *
 * Roda sozinho na conferência de 10 em 10 minutos (tickAvaliacaoTocah).
 * Menu: Bot Tarefas → 🧾 Recibos.
 *
 * Não é nota fiscal (só empresa emite): é um recibo de pagamento entre moradores.
 */

var RECIBOS_ABA = 'Recibos';
var RECIBO_COR = { roxo: '#6a1b9a', roxoClaro: '#f3e8f8', texto: '#1f1a24', cinza: '#6b6475', linha: '#e7e1ec', verde: '#1b7f4b' };
var RECIBO_RESPONSAVEL_PADRAO = 'Guilherme de Luca Santos';

function reciboCol_(h) {
  return ['numero', 'mes', 'morador', 'valor', 'itens', 'pagoEm', 'forma', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status'].indexOf(h);
}

/** Manda o PDF de todos os recibos com email = PENDENTE. Retorna quantos foram. */
function enviarRecibosPendentes_() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECIBOS_ABA);
  if (!aba || aba.getLastRow() < 2) return 0;
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, 13).getValues();
  var enviados = 0;
  dados.forEach(function (linha, i) {
    var status = String(linha[reciboCol_('status')] || 'ATIVO').toUpperCase();
    if (String(linha[reciboCol_('email')]).toUpperCase() !== 'PENDENTE' || status === 'CANCELADO') return;
    var r = reciboDaLinha_(linha);
    var linhaPlanilha = i + 2;
    try {
      var para = emailDe_(r.morador);
      if (!para) throw new Error('sem e-mail cadastrado para ' + r.morador);
      if (enviarReciboPorEmail_(r, para, false)) {
        aba.getRange(linhaPlanilha, reciboCol_('email') + 1, 1, 2).setValues([['ENVIADO', new Date()]]);
        registrarLog('Recibo enviado', 'Nº ' + r.numero + ' para ' + r.morador);
        enviados += 1;
      }
    } catch (e) {
      aba.getRange(linhaPlanilha, reciboCol_('email') + 1).setValue('ERRO: ' + String(e.message || e).slice(0, 80));
      registrarLog('ERRO recibo', 'Nº ' + r.numero + ': ' + String(e));
    }
  });
  return enviados;
}

function reciboDaLinha_(linha) {
  var itens = {};
  try {
    itens = JSON.parse(linha[reciboCol_('itens')] || '{}');
  } catch (e) {}
  if (Array.isArray(itens)) itens = { casa: null }; // recibo antigo, sem descritivo da casa
  var pagoEm = linha[reciboCol_('pagoEm')];
  var emitidoEm = linha[reciboCol_('emitidoEm')];
  return {
    numero: String(linha[reciboCol_('numero')]),
    mes: String(linha[reciboCol_('mes')]),
    morador: String(linha[reciboCol_('morador')]),
    valor: Number(linha[reciboCol_('valor')]) || 0,
    itens: itens,
    pagoEm: pagoEm instanceof Date ? pagoEm : new Date(String(pagoEm) + 'T12:00:00-03:00'),
    forma: String(linha[reciboCol_('forma')] || 'Pix'),
    obs: String(linha[reciboCol_('obs')] || ''),
    emitidoEm: emitidoEm instanceof Date ? emitidoEm : new Date(emitidoEm || Date.now()),
  };
}

function enviarReciboPorEmail_(r, para, teste) {
  var pdf = pdfDoRecibo_(r);
  var mesTxt = mesPorExtensoRecibo_(r.mes);
  var adminEmail = emailDe_('GUILHERME');
  var nome = primeiroNome_(r.morador);
  var corpo =
    '<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1d1b22;font-size:14px;line-height:1.55">' +
    '<div style="height:4px;background:#6a1b9a"></div>' +
    '<div style="padding:22px 4px 6px"><div style="font-size:12px;letter-spacing:1.5px;color:#6e6878">REPÚBLICA TOCAH DO COELHO</div>' +
    '<div style="font-size:20px;font-weight:bold;margin-top:4px">Recibo de pagamento nº ' + r.numero + '</div></div>' +
    '<p style="margin:10px 4px">Olá, ' + nome + '.</p>' +
    '<p style="margin:10px 4px">Confirmamos o recebimento da sua cota do aluguel e das despesas da casa referente a <b>' + mesTxt + '</b>. O recibo em PDF segue em anexo.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px">' +
    linhaEmailRecibo_('Valor recebido', '<b>' + brlRecibo_(r.valor) + '</b>') +
    linhaEmailRecibo_('Data do pagamento', dataBrRecibo_(r.pagoEm)) +
    linhaEmailRecibo_('Forma de pagamento', r.forma) +
    linhaEmailRecibo_('Situação', '<b style="color:#1b6e45">Quitado</b>') +
    '</table>' +
    '<p style="margin:10px 4px;color:#6e6878;font-size:13px">Guarde este e-mail como comprovante. Em caso de divergência, responda esta mensagem.</p>' +
    '<p style="margin:18px 4px 0">Atenciosamente,<br><b>' + configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO) + '</b><br><span style="color:#6e6878;font-size:13px">Responsável financeiro · República Tocah do Coelho</span></p>' +
    '</div>';
  var opts = {
    to: para,
    subject: (teste ? '[TESTE] ' : '') + 'Recibo de pagamento nº ' + r.numero + ' · aluguel de ' + mesTxt + ' · República Tocah do Coelho',
    htmlBody: corpo,
    attachments: [pdf],
    name: 'República Tocah do Coelho',
    push: false, // a notificação no celular o servidor já mandou na hora da confirmação
  };
  if (!teste && adminEmail && adminEmail !== para) opts.bcc = adminEmail;
  if (adminEmail) opts.replyTo = adminEmail;
  return enviarEmail_(opts);
}

function linhaEmailRecibo_(rotulo, valor) {
  return '<tr><td style="padding:9px 4px;border-bottom:1px solid #dcd6e2;color:#6e6878">' + rotulo + '</td>' +
    '<td style="padding:9px 4px;border-bottom:1px solid #dcd6e2;text-align:right">' + valor + '</td></tr>';
}

/** PDF A4 do recibo. */
function pdfDoRecibo_(r) {
  var html = htmlDoRecibo_(r);
  return Utilities.newBlob(html, 'text/html', 'recibo.html').getAs('application/pdf').setName('Recibo-Tocah-' + r.numero + '.pdf');
}

function htmlDoRecibo_(r) {
  var C = { tinta: '#1d1b22', cinza: '#6e6878', claro: '#9a94a3', regua: '#dcd6e2', fundo: '#f7f5f9', marca: '#6a1b9a', ok: '#1b6e45' };
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var endereco = configValor_('enderecoCasa', 'Campinas · SP');
  var contato = configValor_('emailFinanceiro', emailDe_('GUILHERME') || '');
  var venc = Number(configValor_('vencimentoAluguel', '12')) || 12;
  var mesTxt = mesPorExtensoRecibo_(r.mes);
  var codigo = codigoRecibo_(r);
  var logo = logoDataUri_();
  var vencData = vencimentoDoMes_(r.mes, venc);
  var noPrazo = !vencData || dataBrRecibo_(r.pagoEm).split('/').reverse().join('') <= dataBrRecibo_(vencData).split('/').reverse().join('');
  var casa = (r.itens && r.itens.casa) || { itens: [], totalFixo: 0, coletivos: 0, qtdColetivos: 0, moradores: 0, totalMoradores: 0 };
  var nome = nomeCompletoMorador_(r.morador);
  var rot = function (t) { return '<div style="font-size:7.5pt;letter-spacing:1.2px;text-transform:uppercase;color:' + C.claro + '">' + t + '</div>'; };
  var celMeta = function (t, v) { return '<td style="padding:9px 12px;border-right:1px solid ' + C.regua + ';vertical-align:top">' + rot(t) + '<div style="font-size:9.5pt;font-weight:bold;margin-top:3px">' + v + '</div></td>'; };
  var linhaItem = function (n, it) {
    return '<tr><td style="padding:7px 12px;border-bottom:1px solid ' + C.regua + ';color:' + C.cinza + ';width:28px">' + n + '</td>' +
      '<td style="padding:7px 12px;border-bottom:1px solid ' + C.regua + '">' + escRecibo_(it[0]) + '</td>' +
      '<td style="padding:7px 12px;border-bottom:1px solid ' + C.regua + ';text-align:right;white-space:nowrap">' + brlRecibo_(it[1]) + '</td></tr>';
  };
  var linhas = (casa.itens || []).map(function (it, i) { return linhaItem(i + 1, it); }).join('') ||
    '<tr><td colspan="3" style="padding:9px 12px;color:' + C.cinza + '">Descritivo da casa indisponível para esta competência.</td></tr>';
  var totalLinha = function (t, v, forte) {
    var extra = forte ? 'font-weight:bold;font-size:10.5pt;border-top:2px solid ' + C.tinta + ';padding-top:9px;' : 'color:' + C.cinza + ';';
    return '<tr><td style="padding:5px 12px;text-align:right;' + extra + '">' + t + '</td>' +
      '<td style="padding:5px 12px;text-align:right;white-space:nowrap;width:130px;' + extra + '">' + v + '</td></tr>';
  };
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:14mm 16mm}td{font-size:9.5pt}body{font-family:Helvetica,Arial,sans-serif;color:' + C.tinta + ';font-size:9.5pt;line-height:1.45}table{border-collapse:collapse}</style></head><body>' +
    // Faixa superior
    '<div style="height:5px;background:' + C.marca + '"></div>' +
    // Emitente x documento
    '<table style="width:100%;margin-top:16px"><tr>' +
    '<td style="vertical-align:top;width:60%"><table><tr>' +
    (logo ? '<td style="vertical-align:middle;padding-right:12px"><img src="' + logo + '" style="width:52px;height:52px;border-radius:26px"></td>' : '') +
    '<td style="vertical-align:middle"><div style="font-size:14pt;font-weight:bold;letter-spacing:.2px">República Tocah do Coelho</div>' +
    '<div style="color:' + C.cinza + ';font-size:8.5pt;margin-top:2px">' + escRecibo_(endereco) + (contato ? ' · ' + escRecibo_(contato) : '') + '</div>' +
    '<div style="color:' + C.cinza + ';font-size:8.5pt">Responsável financeiro: ' + escRecibo_(responsavel) + '</div></td></tr></table></td>' +
    '<td style="vertical-align:top;text-align:right">' +
    '<div style="font-size:16pt;font-weight:bold;letter-spacing:3px;color:' + C.marca + '">RECIBO</div>' +
    '<div style="font-size:8.5pt;color:' + C.cinza + ';letter-spacing:.5px">de pagamento</div>' +
    '<div style="margin-top:8px;font-size:11pt;font-weight:bold">Nº ' + escRecibo_(r.numero) + '</div>' +
    '<div style="font-size:8.5pt;color:' + C.cinza + '">Emitido em ' + dataBrRecibo_(r.emitidoEm) + '</div></td>' +
    '</tr></table>' +
    // Metadados
    '<table style="width:100%;margin-top:18px;border:1px solid ' + C.regua + ';background:' + C.fundo + '"><tr>' +
    celMeta('Pagador', escRecibo_(nomeCompletoMorador_(r.morador))) +
    celMeta('Competência', mesTxt.charAt(0).toUpperCase() + mesTxt.slice(1)) +
    celMeta('Vencimento', vencData ? dataBrRecibo_(vencData) : '—') +
    celMeta('Pagamento', dataBrRecibo_(r.pagoEm)) +
    '<td style="padding:9px 12px;vertical-align:top">' + rot('Forma') + '<div style="font-size:9.5pt;font-weight:bold;margin-top:3px">' + escRecibo_(r.forma) + '</div></td>' +
    '</tr></table>' +
    // Declaração
    '<p style="margin:18px 0 0;text-align:justify">Declaro, para os devidos fins, que recebi de <b>' + escRecibo_(nome) + '</b> a importância de <b>' + brlRecibo_(r.valor) + '</b> ' +
    '(' + escRecibo_(valorPorExtenso_(r.valor)) + '), correspondente à sua cota no rateio das despesas da República Tocah do Coelho na competência de ' + mesTxt + ', ' +
    'cujo descritivo geral segue abaixo, pelo que dou plena e geral quitação deste valor.</p>' +
    // Descritivo geral da casa
    '<div style="margin-top:18px;font-size:8pt;letter-spacing:1.4px;font-weight:bold;color:' + C.marca + '">DESCRITIVO GERAL DA CASA · ' + mesTxt.toUpperCase() + '</div>' +
    '<table style="width:100%;margin-top:6px">' +
    '<tr><td style="padding:7px 12px;border-bottom:2px solid ' + C.tinta + ';font-size:7.5pt;letter-spacing:1.2px;color:' + C.cinza + '">#</td>' +
    '<td style="padding:7px 12px;border-bottom:2px solid ' + C.tinta + ';font-size:7.5pt;letter-spacing:1.2px;color:' + C.cinza + '">DESPESA DA CASA</td>' +
    '<td style="padding:7px 12px;border-bottom:2px solid ' + C.tinta + ';font-size:7.5pt;letter-spacing:1.2px;color:' + C.cinza + ';text-align:right">VALOR</td></tr>' +
    linhas +
    '</table>' +
    '<table style="width:100%;margin-top:6px">' +
    totalLinha('Total das despesas fixas da casa', brlRecibo_(casa.totalFixo || 0), true) +
    (casa.coletivos ? totalLinha('Gastos coletivos lançados no mês (' + casa.qtdColetivos + ')', brlRecibo_(casa.coletivos)) : '') +
    (casa.moradores ? totalLinha('Moradores no rateio', String(casa.moradores)) : '') +
    (casa.totalMoradores ? totalLinha('Total a pagar pela casa no mês (todos os moradores)', brlRecibo_(casa.totalMoradores)) : '') +
    '</table>' +
    // Cota paga
    '<table style="width:100%;margin-top:16px;background:' + C.fundo + ';border-left:4px solid ' + C.marca + '"><tr>' +
    '<td style="padding:12px 16px">' + rot('Cota paga por ' + escRecibo_(primeiroNome_(r.morador))) +
    '<div style="font-size:8.5pt;color:' + C.cinza + ';margin-top:3px">Rateio do aluguel, contas, caixinha e acertos do mês conforme o quadro da casa.</div></td>' +
    '<td style="padding:12px 16px;text-align:right;white-space:nowrap"><div style="font-size:15pt;font-weight:bold;color:' + C.marca + '">' + brlRecibo_(r.valor) + '</div></td>' +
    '</tr></table>' +
    (r.obs ? '<p style="margin:12px 0 0;color:' + C.cinza + '"><b style="color:' + C.tinta + '">Observações:</b> ' + escRecibo_(r.obs) + '</p>' : '') +
    // Situação + assinatura
    '<table style="width:100%;margin-top:30px"><tr>' +
    '<td style="width:46%;vertical-align:bottom"><div style="border:1.5px solid ' + C.ok + ';color:' + C.ok + ';padding:10px 14px;display:inline-block">' +
    '<div style="font-size:7.5pt;letter-spacing:1.2px">SITUAÇÃO</div><div style="font-size:11pt;font-weight:bold;margin-top:2px">QUITADO' + (vencData ? (noPrazo ? ' · NO PRAZO' : ' · COM ATRASO') : '') + '</div></div></td>' +
    '<td style="width:54%;text-align:center;vertical-align:bottom">' +
    '<div style="font-size:8.5pt;color:' + C.cinza + ';margin-bottom:26px">Campinas, ' + dataLongaRecibo_(r.emitidoEm) + '.</div>' +
    '<div style="border-top:1px solid ' + C.tinta + ';margin:0 24px;padding-top:6px;font-weight:bold">' + escRecibo_(responsavel) + '</div>' +
    '<div style="font-size:8.5pt;color:' + C.cinza + '">Responsável financeiro · República Tocah do Coelho</div></td>' +
    '</tr></table>' +
    // Autenticação
    '<table style="width:100%;margin-top:30px;border-top:1px solid ' + C.regua + '"><tr>' +
    '<td style="padding-top:10px;font-size:7.5pt;color:' + C.claro + ';line-height:1.5">' +
    'Documento gerado eletronicamente pelo sistema da República Tocah do Coelho. A autenticidade pode ser conferida pelo código ao lado junto ao responsável financeiro. ' +
    'Este recibo comprova pagamento entre moradores e não substitui nota fiscal.</td>' +
    '<td style="padding-top:10px;text-align:right;width:150px;vertical-align:top">' + rot('Código de verificação') +
    '<div style="font-family:Courier,monospace;font-size:11pt;font-weight:bold;letter-spacing:2px;margin-top:2px">' + codigo.replace(/(.{5})/, '$1-') + '</div></td>' +
    '</tr></table>' +
    '</body></html>';
}

/** Data de vencimento do aluguel na competência (ex.: DEZ_2026, dia 12 → 12/12/2026). */
function vencimentoDoMes_(aba, dia) {
  var curtos = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  var m = String(aba || '').trim().toUpperCase().match(/^([A-ZÇ]{3})[A-ZÇ]*_?(\d{2,4})/);
  if (!m || curtos.indexOf(m[1]) < 0) return null;
  var ano = Number(m[2].length === 2 ? '20' + m[2] : m[2]);
  return new Date(ano, curtos.indexOf(m[1]), Math.min(28, Math.max(1, dia)), 12);
}

/* ---------- utilidades ---------- */

function logoDataUri_() {
  try {
    var b = UrlFetchApp.fetch(LOGO_URL + '=w160', { muteHttpExceptions: true, followRedirects: true });
    if (b.getResponseCode() !== 200) return '';
    var tipo = b.getHeaders()['Content-Type'] || 'image/png';
    return 'data:' + tipo.split(';')[0] + ';base64,' + Utilities.base64Encode(b.getContent());
  } catch (e) {
    return '';
  }
}

function codigoRecibo_(r) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, [r.numero, r.morador, r.valor.toFixed(2), dataBrRecibo_(r.pagoEm)].join('|'));
  return bytes.slice(0, 5).map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('').toUpperCase();
}

function brlRecibo_(v) {
  var n = Number(v) || 0;
  var s = Math.abs(n).toFixed(2).split('.');
  return (n < 0 ? '- ' : '') + 'R$ ' + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1];
}

function dataBrRecibo_(d) {
  return Utilities.formatDate(d, 'America/Sao_Paulo', 'dd/MM/yyyy');
}

function dataLongaRecibo_(d) {
  var meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var dia = Utilities.formatDate(d, 'America/Sao_Paulo', 'd');
  var mes = Number(Utilities.formatDate(d, 'America/Sao_Paulo', 'M')) - 1;
  return dia + ' de ' + meses[mes] + ' de ' + Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy');
}

/** DEZ_2026 → "dezembro de 2026". */
function mesPorExtensoRecibo_(aba) {
  var curtos = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  var meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var m = String(aba || '').trim().toUpperCase().match(/^([A-ZÇ]{3})[A-ZÇ]*_?(\d{2,4})/);
  if (!m) return String(aba || '');
  var i = curtos.indexOf(m[1]);
  var ano = m[2].length === 2 ? '20' + m[2] : m[2];
  return i >= 0 ? meses[i] + ' de ' + ano : String(aba);
}

function primeiroNome_(nome) {
  var n = String(nome || '').trim().toLowerCase();
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/** Nome completo se a aba CONTATOS/moradores tiver; senão o primeiro nome. */
function nomeCompletoMorador_(nome) {
  try {
    var m = getListaMoradores(true).filter(function (x) { return normNome_(x.nome) === normNome_(nome); })[0];
    if (m && m.nomeCompleto) return m.nomeCompleto;
  } catch (e) {}
  return primeiroNome_(nome);
}

function escRecibo_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** 1365.37 → "mil trezentos e sessenta e cinco reais e trinta e sete centavos". */
function valorPorExtenso_(valor) {
  var n = Math.round((Number(valor) || 0) * 100);
  var reais = Math.floor(n / 100);
  var cent = n % 100;
  var partes = [];
  if (reais > 0) partes.push(inteiroPorExtenso_(reais) + (reais === 1 ? ' real' : (reais % 1000000 === 0 ? ' de reais' : ' reais')));
  if (cent > 0) partes.push(inteiroPorExtenso_(cent) + (cent === 1 ? ' centavo' : ' centavos'));
  return partes.length ? partes.join(' e ') : 'zero real';
}

function inteiroPorExtenso_(n) {
  var un = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  var dez = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  var cen = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  function ate999(x) {
    if (x === 0) return '';
    if (x === 100) return 'cem';
    var c = Math.floor(x / 100);
    var r = x % 100;
    var out = [];
    if (c) out.push(cen[c]);
    if (r) out.push(r < 20 ? un[r] : dez[Math.floor(r / 10)] + (r % 10 ? ' e ' + un[r % 10] : ''));
    return out.join(' e ');
  }
  if (n === 0) return 'zero';
  var milhoes = Math.floor(n / 1000000);
  var milhares = Math.floor((n % 1000000) / 1000);
  var resto = n % 1000;
  var grupos = [];
  if (milhoes) grupos.push(milhoes === 1 ? 'um milhão' : ate999(milhoes) + ' milhões');
  if (milhares) grupos.push(milhares === 1 ? 'mil' : ate999(milhares) + ' mil');
  if (resto) grupos.push(ate999(resto));
  // "e" antes do último grupo quando ele é < 100 ou centena redonda (ex.: "mil e duzentos", "mil e cinquenta").
  if (grupos.length > 1 && resto && (resto < 100 || resto % 100 === 0)) {
    var ultimo = grupos.pop();
    return grupos.join(' ') + ' e ' + ultimo;
  }
  return grupos.join(' ');
}

/* ---------- menu ---------- */

function enviarRecibosAgora() {
  var n = enviarRecibosPendentes_();
  alertaSeguro_(n ? '✅ ' + n + ' recibo(s) enviado(s) por e-mail.' : 'Nenhum recibo pendente. (Os recibos nascem quando você confirma o recebimento no app.)');
}

/** Gera um recibo de exemplo e manda só para você. Não grava nada na planilha. */
function testeReciboExemplo() {
  var eu = Session.getActiveUser().getEmail() || emailDe_('GUILHERME');
  var r = {
    numero: 'TESTE-0001', mes: ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'M')) - 1] + '_' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy'), morador: 'GUILHERME', valor: 1365.37,
    itens: { casa: { itens: [['Aluguel do imóvel', 6000], ['Água', 664.27], ['Luz', 651.84], ['Internet', 185], ['IPTU', 316], ['Caixinha', 300]], totalFixo: 8117.11, coletivos: 742.6, qtdColetivos: 11, moradores: 5, totalMoradores: 8117.11 }, cota: 1365.37 },
    pagoEm: new Date(), forma: 'Pix', obs: 'Exemplo gerado pelo menu de testes.', emitidoEm: new Date(),
  };
  enviarReciboPorEmail_(r, eu, true);
  alertaSeguro_('Recibo de exemplo enviado para ' + eu + '.');
}
