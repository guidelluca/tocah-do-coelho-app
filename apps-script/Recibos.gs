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
  var itens = [];
  try {
    itens = JSON.parse(linha[reciboCol_('itens')] || '[]');
  } catch (e) {}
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
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:' + RECIBO_COR.texto + '">' +
    '<div style="background:' + RECIBO_COR.roxo + ';color:#fff;border-radius:14px 14px 0 0;padding:20px 24px">' +
    '<div style="font-size:12px;letter-spacing:1.5px;opacity:.85">REPÚBLICA TOCAH DO COELHO</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-top:4px">🧾 Pagamento confirmado</div></div>' +
    '<div style="border:1px solid ' + RECIBO_COR.linha + ';border-top:0;border-radius:0 0 14px 14px;padding:22px 24px">' +
    '<p style="margin:0 0 14px">Oi, ' + nome + '! O pagamento do seu aluguel de <b>' + mesTxt + '</b> foi recebido e confirmado.</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:14px">' +
    linhaEmailRecibo_('Recibo nº', r.numero) +
    linhaEmailRecibo_('Valor', '<b style="color:' + RECIBO_COR.verde + '">' + brlRecibo_(r.valor) + '</b>') +
    linhaEmailRecibo_('Pago em', dataBrRecibo_(r.pagoEm) + ' · ' + r.forma) +
    '</table>' +
    '<p style="margin:16px 0 0;color:' + RECIBO_COR.cinza + ';font-size:13px">O comprovante completo, com o detalhamento do mês, está em PDF neste e-mail. Guarde para sua organização.</p>' +
    '</div></div>';
  var opts = {
    to: para,
    subject: (teste ? '[TESTE] ' : '') + '🧾 Recibo nº ' + r.numero + ' · aluguel de ' + mesTxt + ' · Tocah',
    htmlBody: corpo,
    attachments: [pdf],
    name: 'República Tocah do Coelho',
    push: false, // a notificação no celular o servidor já mandou na hora da confirmação
  };
  if (!teste && adminEmail && adminEmail !== para) opts.bcc = adminEmail;
  return enviarEmail_(opts);
}

function linhaEmailRecibo_(rotulo, valor) {
  return '<tr><td style="padding:8px 0;border-bottom:1px solid ' + RECIBO_COR.linha + ';color:' + RECIBO_COR.cinza + '">' + rotulo + '</td>' +
    '<td style="padding:8px 0;border-bottom:1px solid ' + RECIBO_COR.linha + ';text-align:right">' + valor + '</td></tr>';
}

/** PDF A4 do recibo. */
function pdfDoRecibo_(r) {
  var html = htmlDoRecibo_(r);
  return Utilities.newBlob(html, 'text/html', 'recibo.html').getAs('application/pdf').setName('Recibo-Tocah-' + r.numero + '.pdf');
}

function htmlDoRecibo_(r) {
  var C = RECIBO_COR;
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var mesTxt = mesPorExtensoRecibo_(r.mes);
  var codigo = codigoRecibo_(r);
  var logo = logoDataUri_();
  var itensHtml = (r.itens || []).map(function (it) {
    return '<tr><td style="padding:7px 10px;border-bottom:1px solid ' + C.linha + '">' + escRecibo_(it[0]) + '</td>' +
      '<td style="padding:7px 10px;border-bottom:1px solid ' + C.linha + ';text-align:right">' + brlRecibo_(it[1]) + '</td></tr>';
  }).join('');
  if (!itensHtml) itensHtml = '<tr><td style="padding:7px 10px;border-bottom:1px solid ' + C.linha + '">Rateio do aluguel e despesas da casa</td><td style="padding:7px 10px;border-bottom:1px solid ' + C.linha + ';text-align:right">' + brlRecibo_(r.valor) + '</td></tr>';
  var dado = function (rotulo, valor) {
    return '<td style="padding:8px 10px;width:25%;vertical-align:top"><div style="font-size:9px;letter-spacing:1px;color:' + C.cinza + '">' + rotulo + '</div><div style="font-size:12px;font-weight:bold;margin-top:3px">' + valor + '</div></td>';
  };
  return '<html><head><meta charset="utf-8"><style>@page{size:A4;margin:16mm}body{font-family:Arial,Helvetica,sans-serif;color:' + C.texto + ';font-size:12px}</style></head><body>' +
    // Cabeçalho
    '<table style="width:100%;border-collapse:collapse"><tr>' +
    '<td style="width:64px;vertical-align:middle">' + (logo ? '<img src="' + logo + '" style="width:56px;height:56px;border-radius:28px">' : '') + '</td>' +
    '<td style="vertical-align:middle"><div style="font-size:18px;font-weight:bold;color:' + C.roxo + '">República Tocah do Coelho</div>' +
    '<div style="color:' + C.cinza + ';font-size:11px;margin-top:2px">Campinas · SP</div></td>' +
    '<td style="text-align:right;vertical-align:middle"><div style="font-size:10px;letter-spacing:2px;color:' + C.cinza + '">RECIBO DE PAGAMENTO</div>' +
    '<div style="font-size:20px;font-weight:bold;margin-top:2px">Nº ' + escRecibo_(r.numero) + '</div></td>' +
    '</tr></table>' +
    '<div style="height:3px;background:' + C.roxo + ';margin:12px 0 18px"></div>' +
    // Valor em destaque
    '<table style="width:100%;border-collapse:collapse;background:' + C.roxoClaro + '"><tr>' +
    '<td style="padding:16px 18px"><div style="font-size:10px;letter-spacing:1.5px;color:' + C.roxo + '">VALOR RECEBIDO</div>' +
    '<div style="font-size:28px;font-weight:bold;color:' + C.roxo + ';margin-top:4px">' + brlRecibo_(r.valor) + '</div>' +
    '<div style="color:' + C.cinza + ';margin-top:2px">(' + escRecibo_(valorPorExtenso_(r.valor)) + ')</div></td>' +
    '<td style="padding:16px 18px;text-align:right;vertical-align:middle"><div style="display:inline-block;border:2px solid ' + C.verde + ';color:' + C.verde + ';font-weight:bold;padding:6px 12px;font-size:12px;letter-spacing:1px">PAGO</div></td>' +
    '</tr></table>' +
    // Declaração
    '<p style="line-height:1.6;margin:18px 0">Recebi de <b>' + escRecibo_(nomeCompletoMorador_(r.morador)) + '</b> a importância de <b>' + brlRecibo_(r.valor) + '</b>, ' +
    'referente ao rateio do aluguel e das despesas da casa da competência de <b>' + mesTxt + '</b>, conforme o detalhamento abaixo, dando plena quitação deste valor.</p>' +
    // Dados
    '<table style="width:100%;border-collapse:collapse;border:1px solid ' + C.linha + '"><tr>' +
    dado('PAGADOR', escRecibo_(primeiroNome_(r.morador))) + dado('COMPETÊNCIA', mesTxt) + dado('DATA DO PAGAMENTO', dataBrRecibo_(r.pagoEm)) + dado('FORMA', escRecibo_(r.forma)) +
    '</tr></table>' +
    // Detalhamento
    '<div style="font-size:10px;letter-spacing:1.5px;color:' + C.cinza + ';margin:20px 0 6px">DETALHAMENTO DO MÊS</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
    '<tr><td style="padding:7px 10px;background:' + C.roxo + ';color:#fff;font-weight:bold">Item</td><td style="padding:7px 10px;background:' + C.roxo + ';color:#fff;font-weight:bold;text-align:right">Valor</td></tr>' +
    itensHtml +
    '<tr><td style="padding:9px 10px;font-weight:bold">Total pago</td><td style="padding:9px 10px;font-weight:bold;text-align:right;color:' + C.roxo + '">' + brlRecibo_(r.valor) + '</td></tr>' +
    '</table>' +
    (r.obs ? '<p style="margin:12px 0 0;color:' + C.cinza + '"><b>Observação:</b> ' + escRecibo_(r.obs) + '</p>' : '') +
    // Assinatura
    '<table style="width:100%;border-collapse:collapse;margin-top:36px"><tr>' +
    '<td style="width:50%;vertical-align:bottom;color:' + C.cinza + ';font-size:11px">Campinas, ' + dataLongaRecibo_(r.emitidoEm) + '</td>' +
    '<td style="width:50%;text-align:center"><div style="border-top:1px solid ' + C.texto + ';padding-top:6px;font-weight:bold">' + escRecibo_(responsavel) + '</div>' +
    '<div style="color:' + C.cinza + ';font-size:11px">Responsável financeiro · República Tocah do Coelho</div></td>' +
    '</tr></table>' +
    // Rodapé
    '<div style="margin-top:34px;padding-top:10px;border-top:1px solid ' + C.linha + ';color:' + C.cinza + ';font-size:9px;line-height:1.5">' +
    'Recibo emitido pelo app da República Tocah do Coelho em ' + dataBrRecibo_(r.emitidoEm) + '. Código de verificação: <b>' + codigo + '</b>. ' +
    'Este documento é um recibo de pagamento entre moradores e não substitui nota fiscal.</div>' +
    '</body></html>';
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
    itens: [['Aluguel', 1200], ['Água', 132.85], ['Luz', 130.37], ['Internet', 37], ['Caixinha', 60], ['Gastos e acertos do mês', -194.85]],
    pagoEm: new Date(), forma: 'Pix', obs: 'Exemplo gerado pelo menu de testes.', emitidoEm: new Date(),
  };
  enviarReciboPorEmail_(r, eu, true);
  alertaSeguro_('Recibo de exemplo enviado para ' + eu + '.');
}
