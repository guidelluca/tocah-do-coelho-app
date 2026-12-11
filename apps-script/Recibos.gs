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
// Assinatura manuscrita do responsável financeiro (PNG transparente embutido).
var RECIBO_ASSINATURA_B64 = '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';
// Logo da casa embutido (não depende de baixar do Drive na hora de gerar o PDF).
var RECIBO_LOGO_B64 = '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';

function reciboCol_(h) {
  return ['numero', 'mes', 'morador', 'valor', 'itens', 'pagoEm', 'forma', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status'].indexOf(h);
}

/** Manda o PDF de todos os recibos com email = PENDENTE. Retorna quantos foram. */
function enviarRecibosPendentes_() {
  var comp = 0;
  try {
    comp = enviarComprovantesPendentes_();
  } catch (e) {
    registrarLog('ERRO comprovantes', String(e));
  }
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECIBOS_ABA);
  if (!aba || aba.getLastRow() < 2) return comp;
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
  return enviados + comp;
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
  var C = { tinta: '#1a1620', borda: '#4a2a63', rot: '#6a1b9a', cinza: '#5c5566', fundo: '#f6f0fa', ok: '#1b6e45' };
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var endereco = configValor_('enderecoCasa', 'Campinas · SP');
  var contato = configValor_('emailFinanceiro', ''); // só aparece se você cadastrar na Config
  var venc = Number(configValor_('vencimentoAluguel', '12')) || 12;
  var mesTxt = mesPorExtensoRecibo_(r.mes);
  var mesCap = mesTxt.charAt(0).toUpperCase() + mesTxt.slice(1);
  var codigo = codigoRecibo_(r);
  var chave = chaveRecibo_(r, codigo);
  var logo = logoDataUri_();
  var vencData = vencimentoDoMes_(r.mes, venc);
  var noPrazo = !vencData || Utilities.formatDate(r.pagoEm, 'America/Sao_Paulo', 'yyyyMMdd') <= Utilities.formatDate(vencData, 'America/Sao_Paulo', 'yyyyMMdd');
  var casa = (r.itens && r.itens.casa) || { itens: [], totalFixo: 0, coletivos: 0, qtdColetivos: 0, moradores: 0, totalMoradores: 0 };
  var nome = nomeCompletoMorador_(r.morador);
  var numFmt = 'Nº ' + escRecibo_(r.numero);
  var hora = Utilities.formatDate(r.emitidoEm, 'America/Sao_Paulo', 'HH:mm');
  var cotaMedia = casa.moradores ? (casa.totalFixo || 0) / casa.moradores : 0;

  // Célula com rótulo pequeno em cima e valor embaixo (padrão de documento fiscal).
  var cel = function (rotulo, valor, estilo) {
    return '<td style="border:1px solid ' + C.borda + ';padding:2px 5px 3px;vertical-align:top;' + (estilo || '') + '">' +
      '<div style="font-family:Arial,Helvetica,sans-serif;font-size:5.8pt;color:' + C.rot + ';text-transform:uppercase;letter-spacing:.3px">' + rotulo + '</div>' +
      '<div style="font-size:8.6pt;margin-top:1px;min-height:11px">' + valor + '</div></td>';
  };
  var secao = function (t) {
    return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:7pt;font-weight:bold;color:' + C.rot + ';letter-spacing:.6px;margin:7px 0 2px">' + t + '</div>';
  };
  var tab = function (linhas) { return '<table style="width:100%;border-collapse:collapse;table-layout:fixed">' + linhas + '</table>'; };

  // Itens (despesas da casa)
  var totalFixo = casa.totalFixo || 0;
  var th = function (t, w, alinha) {
    return '<td style="border:1px solid ' + C.borda + ';background:' + C.fundo + ';padding:3px 4px;font-family:Arial,Helvetica,sans-serif;font-size:5.8pt;color:' + C.rot + ';text-transform:uppercase;text-align:' + (alinha || 'left') + (w ? ';width:' + w : '') + '">' + t + '</td>';
  };
  var td = function (v, alinha) {
    return '<td style="border-left:1px solid ' + C.borda + ';border-right:1px solid ' + C.borda + ';padding:3px 4px;font-size:8pt;text-align:' + (alinha || 'left') + '">' + v + '</td>';
  };
  var itensHtml = (casa.itens || []).map(function (it, i) {
    var pct = totalFixo ? (Number(it[1]) / totalFixo * 100).toFixed(1).replace('.', ',') + '%' : '—';
    return '<tr>' + td(String(i + 1).padStart(3, '0'), 'center') + td(escRecibo_(String(it[0]).toUpperCase())) + td('MÊS', 'center') + td('1,00', 'right') +
      td(brlRecibo_(it[1]).replace('R$ ', ''), 'right') + td(brlRecibo_(it[1]).replace('R$ ', ''), 'right') + td(pct, 'right') + '</tr>';
  }).join('');
  var vazias = '';
  for (var k = (casa.itens || []).length; k < 9; k += 1) vazias += '<tr>' + td('&nbsp;') + td('') + td('') + td('') + td('') + td('') + td('') + '</tr>';

  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:9mm 10mm}' +
    'body{font-family:"Times New Roman",Times,serif;color:' + C.tinta + ';font-size:8.6pt;margin:0}td{font-size:8.6pt}</style></head><body>' +

    // ---------- CANHOTO ----------
    tab('<tr>' +
      '<td colspan="2" style="border:1px solid ' + C.borda + ';padding:4px 6px;font-size:7.6pt;line-height:1.35">Recebemos da <b>REPÚBLICA TOCAH DO COELHO</b> o recibo de pagamento indicado ao lado. ' +
      'Emissão: ' + dataBrRecibo_(r.emitidoEm) + ' &nbsp; Pagador: ' + escRecibo_(nome) + ' &nbsp; Valor total: ' + brlRecibo_(r.valor) + '</td>' +
      '<td rowspan="2" style="border:1px solid ' + C.borda + ';width:22%;text-align:center;vertical-align:middle;padding:4px">' +
      '<div style="font-size:11pt;font-weight:bold;color:' + C.rot + '">RECIBO TOCAH</div><div style="font-weight:bold">' + numFmt + '</div><div style="font-weight:bold">Série 1</div></td></tr>' +
      '<tr>' + cel('Data do recebimento', '&nbsp;', 'width:26%;height:22px') + cel('Identificação e assinatura do recebedor', '&nbsp;') + '</tr>') +
    '<div style="border-top:1.2px dashed ' + C.cinza + ';margin:7px 0 6px"></div>' +

    // ---------- CABEÇALHO ----------
    tab('<tr>' +
      '<td style="border:1px solid ' + C.borda + ';width:40%;padding:6px;vertical-align:top">' +
      '<table style="border-collapse:collapse"><tr>' +
      (logo ? '<td style="vertical-align:top;padding-right:7px"><img src="' + logo + '" style="width:62px;height:62px;border-radius:10px"></td>' : '') +
      '<td style="vertical-align:top"><div style="font-size:11pt;font-weight:bold;line-height:1.15">REPÚBLICA TOCAH<br>DO COELHO</div>' +
      '<div style="font-size:7pt;margin-top:4px;line-height:1.35">' + escRecibo_(endereco) + '<br>Resp. financeiro: ' + escRecibo_(responsavel) + (contato ? '<br>' + escRecibo_(contato) : '') + '</div></td>' +
      '</tr></table></td>' +
      '<td style="border:1px solid ' + C.borda + ';width:21%;text-align:center;vertical-align:top;padding:5px 4px">' +
      '<div style="font-size:14pt;font-weight:bold;color:' + C.rot + ';letter-spacing:1px">RECIBO</div>' +
      '<div style="font-size:7pt;line-height:1.2">Documento de recibo<br>de pagamento da casa</div>' +
      '<table style="margin:5px auto 3px;border-collapse:collapse"><tr><td style="font-size:7pt;text-align:left;padding-right:6px;line-height:1.3">0 - COBRANÇA<br>1 - PAGAMENTO</td>' +
      '<td style="border:1px solid ' + C.tinta + ';width:16px;height:16px;text-align:center;font-weight:bold">1</td></tr></table>' +
      '<div style="font-weight:bold;font-size:9pt">' + numFmt + '</div><div style="font-weight:bold;font-size:9pt">SÉRIE 1</div><div style="font-weight:bold;font-size:9pt">FOLHA 1/1</div></td>' +
      '<td style="border:1px solid ' + C.borda + ';vertical-align:top;padding:0">' +
      '<div style="padding:6px 8px 3px">' + codigoDeBarrasHtml_(chave) + '</div>' +
      '<div style="border-top:1px solid ' + C.borda + ';padding:2px 6px"><div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">CHAVE DE VERIFICAÇÃO</div>' +
      '<div style="font-weight:bold;font-size:8.6pt;letter-spacing:.5px;text-align:center;margin-top:1px">' + chave.replace(/(.{4})/g, '$1 ').trim() + '</div></div>' +
      '<div style="border-top:1px solid ' + C.borda + ';padding:4px 6px;text-align:center;font-size:7.2pt;line-height:1.3">Consulta de autenticidade com o responsável financeiro<br>da República Tocah do Coelho · código <b>' + codigo.replace(/(.{5})/, '$1-') + '</b></div></td>' +
      '</tr>') +
    tab('<tr>' + cel('Natureza da operação', 'RATEIO DE ALUGUEL E DESPESAS DA CASA', 'width:61%') +
      cel('Protocolo de confirmação', '<b>Pagamento confirmado por ' + escRecibo_(String(responsavel).split(' ')[0]) + '</b> · ' + dataBrRecibo_(r.emitidoEm) + ' ' + hora, 'text-align:center') + '</tr>') +
    tab('<tr>' + cel('Competência', mesCap.toUpperCase()) + cel('Vencimento', vencData ? dataBrRecibo_(vencData) : '—') +
      cel('Situação', '<b style="color:' + C.ok + '">QUITADO' + (vencData ? (noPrazo ? ' NO PRAZO' : ' COM ATRASO') : '') + '</b>') + '</tr>') +

    // ---------- PAGADOR ----------
    secao('PAGADOR / MORADOR') +
    tab('<tr>' + cel('Nome', escRecibo_(nome.toUpperCase()), 'width:58%') + cel('Condição', 'MORADOR') + cel('Data da emissão', dataBrRecibo_(r.emitidoEm) + ' ' + hora) + '</tr>') +
    tab('<tr>' + cel('Endereço', 'REPÚBLICA TOCAH DO COELHO · ' + escRecibo_(endereco.toUpperCase()), 'width:58%') + cel('Forma de pagamento', escRecibo_(r.forma.toUpperCase())) + cel('Data do pagamento', dataBrRecibo_(r.pagoEm)) + '</tr>') +

    // ---------- CÁLCULO ----------
    secao('CÁLCULO DO RATEIO') +
    tab('<tr>' + cel('Total das despesas fixas da casa', brlRecibo_(totalFixo), 'text-align:right') +
      cel('Gastos coletivos no mês', brlRecibo_(casa.coletivos || 0) + (casa.qtdColetivos ? ' (' + casa.qtdColetivos + ')' : ''), 'text-align:right') +
      cel('Moradores no rateio', String(casa.moradores || '—'), 'text-align:right') +
      cel('Cota média por morador', cotaMedia ? brlRecibo_(cotaMedia) : '—', 'text-align:right') + '</tr>' +
      '<tr>' + cel('Total da casa no mês', brlRecibo_(casa.totalMoradores || totalFixo), 'text-align:right') +
      cel('Ajustes da cota (acertos/gastos)', brlRecibo_(r.valor - (cotaMedia || r.valor)), 'text-align:right') +
      cel('Desconto', '0,00', 'text-align:right') +
      cel('Valor total do recibo', '<b style="font-size:10pt">' + brlRecibo_(r.valor) + '</b>', 'text-align:right;background:' + C.fundo) + '</tr>') +

    // ---------- ITENS ----------
    secao('DADOS DAS DESPESAS DA CASA') +
    '<div style="position:relative">' +
    (logo ? '<img src="' + logo + '" style="position:absolute;left:50%;top:20px;width:140px;height:140px;margin-left:-70px;border-radius:70px;opacity:.06">' : '') +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:1px solid ' + C.borda + '">' +
    '<tr>' + th('Código', '7%', 'center') + th('Descrição da despesa', '41%') + th('Unid.', '7%', 'center') + th('Qtde.', '8%', 'right') +
    th('Valor unit.', '13%', 'right') + th('Valor total', '13%', 'right') + th('% do total', '11%', 'right') + '</tr>' +
    itensHtml + vazias + '</table></div>' +

    // ---------- DADOS ADICIONAIS ----------
    secao('DADOS ADICIONAIS') +
    tab('<tr><td style="border:1px solid ' + C.borda + ';width:64%;vertical-align:top;padding:3px 6px;height:118px">' +
      '<div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">INFORMAÇÕES COMPLEMENTARES</div>' +
      '<div style="font-size:7.8pt;line-height:1.4;margin-top:2px;text-align:justify">Declaro que recebi de ' + escRecibo_(nome) + ' a importância de ' + brlRecibo_(r.valor) +
      ' (' + escRecibo_(valorPorExtenso_(r.valor)) + '), referente à sua cota no rateio do aluguel e das despesas comuns da casa na competência de ' + mesTxt + ', dando plena quitação deste valor.' +
      (r.obs ? ' Obs.: ' + escRecibo_(r.obs) : '') + '</div>' +
      '<div style="margin-top:6px">' + assinaturaHtml_(responsavel, r.emitidoEm, codigo.replace(/(.{5})/, '$1-')) + '</div></td>' +
      '<td style="border:1px solid ' + C.borda + ';vertical-align:top;padding:3px 6px">' +
      '<div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">RESERVADO À CASA</div>' +
      controleDaCasaHtml_(chave) +
      '<div style="text-align:center;margin-top:8px"><div style="display:inline-block;border:2px solid ' + C.ok + ';color:' + C.ok + ';padding:4px 10px;font-family:Arial,sans-serif;font-weight:bold;font-size:10pt;letter-spacing:1px">PAGO</div></div>' +
      '<div style="font-size:7pt;text-align:center;color:' + C.cinza + ';margin-top:8px;line-height:1.35">Documento sem valor fiscal.<br>Recibo de pagamento entre moradores.</div></td></tr>') +

    '<table style="width:100%;margin-top:3px"><tr><td style="font-size:6.5pt;color:' + C.cinza + '">DATA E HORA DA EMISSÃO: ' + dataBrRecibo_(r.emitidoEm) + ' ' + hora + '</td>' +
    '<td style="font-size:6.5pt;color:' + C.cinza + ';text-align:right">Emitido pelo app da República Tocah do Coelho</td></tr></table>' +
    '</body></html>';
}

/** Bloco de assinatura: rubrica manuscrita + nome + selo de assinatura eletrônica. */
function assinaturaHtml_(responsavel, quando, codigo) {
  var img = RECIBO_ASSINATURA_B64 ? '<img src="data:image/png;base64,' + RECIBO_ASSINATURA_B64 + '" style="width:215px;height:auto;display:block;margin:0 auto -8px">' : '<div style="height:30px"></div>';
  return '<div style="text-align:center">' + img +
    '<div style="border-top:1px solid #1a1620;width:66%;margin:0 auto;padding-top:2px;font-size:8.2pt;font-weight:bold">' + escRecibo_(responsavel) + '</div>' +
    '<div style="font-size:6.8pt;color:#5c5566">Responsável financeiro · República Tocah do Coelho</div>' +
    '<div style="display:inline-block;margin-top:5px;border:1px solid #6a1b9a;border-radius:4px;padding:2px 7px;font-family:Arial,Helvetica,sans-serif;font-size:6pt;color:#6a1b9a;letter-spacing:.2px">' +
    '&#10003; ASSINADO ELETRONICAMENTE POR ' + escRecibo_(String(responsavel).toUpperCase()) + ' · ' + dataBrRecibo_(quando) + ' ' + Utilities.formatDate(quando, 'America/Sao_Paulo', 'HH:mm') + ' (BRT) · ' + codigo + '</div></div>';
}

/** Chave de verificação de 32 dígitos (ano+mês+número+código), só da casa. */
function chaveRecibo_(r, codigo) {
  var digitos = String(parseInt(codigo, 16));
  var base = String(r.numero).replace(/\D/g, '') + Utilities.formatDate(r.pagoEm, 'America/Sao_Paulo', 'yyyyMMdd') + digitos;
  return (base + '00000000000000000000000000000000').slice(0, 32);
}

/**
 * Código de barras Intercalado 2 de 5 (o mesmo padrão dos boletos) da chave numérica.
 * É legível por leitor de código de barras; larguras em % para caber em qualquer caixa.
 */
function codigoDeBarrasHtml_(chave, altura, modulo) {
  var dig = String(chave).replace(/\D/g, '');
  if (dig.length % 2) dig = '0' + dig;
  var P = ['NNWWN', 'WNNNW', 'NWNNW', 'WWNNN', 'NNWNW', 'WNWNN', 'NWWNN', 'NNNWW', 'WNNWN', 'NWNWN'];
  var w = [1, 1, 1, 1]; // início: barra, espaço, barra, espaço (estreitos)
  for (var i = 0; i < dig.length; i += 2) {
    var barras = P[Number(dig[i])];
    var espacos = P[Number(dig[i + 1])];
    for (var k = 0; k < 5; k += 1) w.push(barras[k] === 'W' ? 3 : 1, espacos[k] === 'W' ? 3 : 1);
  }
  w.push(3, 1, 1); // fim: barra larga, espaço, barra
  var m = modulo || 0.6; // largura do módulo em pt
  var h = altura || 34;
  // Barras desenhadas com BORDA (sai sempre na impressão/PDF; cor de fundo às vezes some).
  var cels = w.map(function (x, j) {
    var larg = (x * m).toFixed(2) + 'pt';
    return j % 2 === 0
      ? '<td style="padding:0;width:0;border-left:' + larg + ' solid #000"></td>'
      : '<td style="padding:0;width:' + larg + ';min-width:' + larg + '"></td>';
  }).join('');
  return '<table style="border-collapse:collapse;height:' + h + 'px;margin:0 auto"><tr style="height:' + h + 'px">' + cels + '</tr></table>';
}

/** 32 dígitos → 20.261215.261215.3517-4180.6310.000.000 (para ler embaixo do código de barras). */
function chaveFormatada_(chave) {
  var d = String(chave).replace(/\D/g, '');
  return d.slice(0, 2) + '.' + d.slice(2, 8) + '.' + d.slice(8, 14) + '.' + d.slice(14, 18) + '-' + d.slice(18, 22) + '.' + d.slice(22, 26) + '.' + d.slice(26, 29) + '.' + d.slice(29, 32);
}

/** Caixa "Controle da casa": código de barras com o número por baixo (como o campo de controle das notas). */
function controleDaCasaHtml_(chave) {
  return '<div style="border:1px solid #1a1620;padding:4px 8px 3px;margin:4px 2px 0">' +
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:6.2pt;color:#1a1620;margin-bottom:2px">Controle da Casa</div>' +
    codigoDeBarrasHtml_(chave, 40, 0.5) +
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:7pt;text-align:center;letter-spacing:.3px;margin-top:2px">' + chaveFormatada_(chave) + '</div></div>';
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
  if (RECIBO_LOGO_B64) return 'data:image/jpeg;base64,' + RECIBO_LOGO_B64;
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
  alertaSeguro_(n ? '✅ ' + n + ' documento(s) enviado(s) por e-mail.' : 'Nada pendente. (O comprovante nasce quando você toca em "Paguei a imobiliária" no app.)');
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

/* =====================================================================
 * COMPROVANTE GERAL DA CASA (mensal)
 * Pagamento do aluguel à imobiliária + aporte na caixinha + finanças da casa
 * + aluguéis individuais. Vai por e-mail para todos os moradores.
 * Nasce no app (Admin → "Paguei a imobiliária"), aba "Comprovantes".
 * ===================================================================== */

var COMPROVANTES_ABA = 'Comprovantes';
var COMP_COLS = ['numero', 'mes', 'imobiliaria', 'valorImobiliaria', 'pagoEm', 'forma', 'caixinhaAdicionado', 'caixinhaAnterior', 'caixinhaNovo', 'dados', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status'];

function compCol_(h) {
  return COMP_COLS.indexOf(h);
}

function enviarComprovantesPendentes_() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(COMPROVANTES_ABA);
  if (!aba || aba.getLastRow() < 2) return 0;
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, COMP_COLS.length).getValues();
  var enviados = 0;
  dados.forEach(function (linha, i) {
    if (String(linha[compCol_('email')]).toUpperCase() !== 'PENDENTE' || String(linha[compCol_('status')]).toUpperCase() === 'CANCELADO') return;
    var c = comprovanteDaLinha_(linha);
    try {
      // Um único e-mail: para o responsável financeiro, com todos os moradores em cópia.
      var admin = emailDe_('GUILHERME');
      var copia = getListaMoradores().map(function (m) { return m.email; }).filter(function (e) { return e && e !== admin; });
      if (!admin && !copia.length) throw new Error('nenhum e-mail de morador');
      if (enviarComprovantePorEmail_(c, admin || copia.shift(), false, copia.join(','))) {
        aba.getRange(i + 2, compCol_('email') + 1, 1, 2).setValues([['ENVIADO', new Date()]]);
        registrarLog('Comprovante da casa enviado', 'Nº ' + c.numero + ' para todos');
        enviados += 1;
      }
    } catch (e) {
      aba.getRange(i + 2, compCol_('email') + 1).setValue('ERRO: ' + String(e.message || e).slice(0, 80));
      registrarLog('ERRO comprovante', 'Nº ' + c.numero + ': ' + String(e));
    }
  });
  return enviados;
}

function comprovanteDaLinha_(linha) {
  var dados = {};
  try {
    dados = JSON.parse(linha[compCol_('dados')] || '{}');
  } catch (e) {}
  var pagoEm = linha[compCol_('pagoEm')];
  var emitidoEm = linha[compCol_('emitidoEm')];
  return {
    numero: String(linha[compCol_('numero')]),
    mes: String(linha[compCol_('mes')]),
    imobiliaria: String(linha[compCol_('imobiliaria')] || 'Lanza Imóveis'),
    valor: Number(linha[compCol_('valorImobiliaria')]) || 0,
    pagoEm: pagoEm instanceof Date ? pagoEm : new Date(String(pagoEm) + 'T12:00:00-03:00'),
    forma: String(linha[compCol_('forma')] || 'Pix'),
    cxAdicionado: Number(linha[compCol_('caixinhaAdicionado')]) || 0,
    cxAnterior: Number(linha[compCol_('caixinhaAnterior')]) || 0,
    cxNovo: Number(linha[compCol_('caixinhaNovo')]) || 0,
    dados: dados,
    obs: String(linha[compCol_('obs')] || ''),
    emitidoEm: emitidoEm instanceof Date ? emitidoEm : new Date(emitidoEm || Date.now()),
  };
}

function enviarComprovantePorEmail_(c, para, teste, cc) {
  var pdf = Utilities.newBlob(htmlDoComprovante_(c), 'text/html', 'comprovante.html').getAs('application/pdf').setName('Comprovante-Tocah-' + c.numero + '.pdf');
  var mesTxt = mesPorExtensoRecibo_(c.mes);
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var corpo =
    '<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1d1b22;font-size:14px;line-height:1.55">' +
    '<div style="height:4px;background:#6a1b9a"></div>' +
    '<div style="padding:22px 4px 6px"><div style="font-size:12px;letter-spacing:1.5px;color:#6e6878">REPÚBLICA TOCAH DO COELHO</div>' +
    '<div style="font-size:20px;font-weight:bold;margin-top:4px">Comprovante do aluguel de ' + mesTxt + '</div></div>' +
    '<p style="margin:10px 4px">Olá, pessoal.</p>' +
    '<p style="margin:10px 4px">O aluguel de <b>' + mesTxt + '</b> foi pago à <b>' + escRecibo_(c.imobiliaria) + '</b>. Segue em anexo o comprovante completo, com o resumo financeiro da casa, a caixinha e o aluguel de cada morador.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:14px">' +
    linhaEmailRecibo_('Pago à ' + escRecibo_(c.imobiliaria), '<b>' + brlRecibo_(c.valor) + '</b>') +
    linhaEmailRecibo_('Data do pagamento', dataBrRecibo_(c.pagoEm) + ' · ' + c.forma) +
    (c.cxAdicionado ? linhaEmailRecibo_('Adicionado na caixinha', '+ ' + brlRecibo_(c.cxAdicionado)) : '') +
    linhaEmailRecibo_('Novo total da caixinha', '<b style="color:#1b6e45">' + brlRecibo_(c.cxNovo) + '</b>') +
    '</table>' +
    '<p style="margin:10px 4px;color:#6e6878;font-size:13px">Guardem este e-mail como comprovante. Dúvidas ou divergências, é só responder esta mensagem.</p>' +
    '<p style="margin:18px 4px 0">Atenciosamente,<br><b>' + escRecibo_(responsavel) + '</b><br><span style="color:#6e6878;font-size:13px">Responsável financeiro · República Tocah do Coelho</span></p></div>';
  var adminEmail = emailDe_('GUILHERME');
  var opts = {
    to: para,
    subject: (teste ? '[TESTE] ' : '') + 'Comprovante nº ' + c.numero + ' · aluguel de ' + mesTxt + ' pago · República Tocah do Coelho',
    htmlBody: corpo,
    attachments: [pdf],
    name: 'República Tocah do Coelho',
    push: false, // o servidor já avisou todo mundo no celular
  };
  if (cc) opts.cc = cc;
  if (adminEmail) opts.replyTo = adminEmail;
  return enviarEmail_(opts);
}

function htmlDoComprovante_(c) {
  var C = { tinta: '#1a1620', borda: '#4a2a63', rot: '#6a1b9a', cinza: '#5c5566', fundo: '#f6f0fa', ok: '#1b6e45' };
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var endereco = configValor_('enderecoCasa', 'Campinas · SP');
  var contato = configValor_('emailFinanceiro', ''); // só aparece se você cadastrar na Config
  var venc = Number(configValor_('vencimentoImobiliaria', '15')) || 15;
  var mesTxt = mesPorExtensoRecibo_(c.mes);
  var mesCap = mesTxt.charAt(0).toUpperCase() + mesTxt.slice(1);
  var logo = logoDataUri_();
  var vencData = vencimentoDoMes_(c.mes, venc);
  var noPrazo = !vencData || Utilities.formatDate(c.pagoEm, 'America/Sao_Paulo', 'yyyyMMdd') <= Utilities.formatDate(vencData, 'America/Sao_Paulo', 'yyyyMMdd');
  var casa = (c.dados && c.dados.casa) || { itens: [], totalFixo: 0, coletivos: 0, qtdColetivos: 0, moradores: 0, totalMoradores: 0 };
  var moradores = (c.dados && c.dados.moradores) || [];
  var codigo = codigoRecibo_({ numero: c.numero, morador: 'CASA', valor: c.valor, pagoEm: c.pagoEm });
  var chave = chaveRecibo_({ numero: c.numero, pagoEm: c.pagoEm }, codigo);
  var hora = Utilities.formatDate(c.emitidoEm, 'America/Sao_Paulo', 'HH:mm');
  var arrecadado = moradores.reduce(function (s, m) { return s + (Number(m.total) || 0); }, 0);

  var cel = function (rotulo, valor, estilo) {
    return '<td style="border:1px solid ' + C.borda + ';padding:2px 5px 3px;vertical-align:top;' + (estilo || '') + '">' +
      '<div style="font-family:Arial,Helvetica,sans-serif;font-size:5.8pt;color:' + C.rot + ';text-transform:uppercase;letter-spacing:.3px">' + rotulo + '</div>' +
      '<div style="font-size:8.6pt;margin-top:1px;min-height:11px">' + valor + '</div></td>';
  };
  var secao = function (t) { return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:7pt;font-weight:bold;color:' + C.rot + ';letter-spacing:.6px;margin:7px 0 2px">' + t + '</div>'; };
  var tab = function (l) { return '<table style="width:100%;border-collapse:collapse;table-layout:fixed">' + l + '</table>'; };
  var th = function (t, w, a) { return '<td style="border:1px solid ' + C.borda + ';background:' + C.fundo + ';padding:3px 4px;font-family:Arial,Helvetica,sans-serif;font-size:5.8pt;color:' + C.rot + ';text-transform:uppercase;text-align:' + (a || 'left') + (w ? ';width:' + w : '') + '">' + t + '</td>'; };
  var td = function (v, a, extra) { return '<td style="border-left:1px solid ' + C.borda + ';border-right:1px solid ' + C.borda + ';padding:3px 4px;font-size:8pt;text-align:' + (a || 'left') + ';' + (extra || '') + '">' + v + '</td>'; };
  var semRS = function (v) { return brlRecibo_(v).replace('R$ ', ''); };

  var totalFixo = casa.totalFixo || 0;
  var ant = (c.dados && c.dados.anteriorMes) || null;
  var valorAnt = function (nome) {
    if (!ant) return null;
    var it = (ant.itens || []).filter(function (x) { return String(x[0]).toLowerCase() === String(nome).toLowerCase(); })[0];
    return it ? Number(it[1]) : 0;
  };
  var variacao = function (atual, antes) {
    if (antes == null) return '—';
    if (!antes) return atual ? 'novo' : '—';
    var v = (atual - antes) / Math.abs(antes) * 100;
    var txt = (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%';
    return '<span style="color:' + (v > 0.05 ? '#b3261e' : v < -0.05 ? C.ok : C.cinza) + '">' + txt + '</span>';
  };
  var despesas = (casa.itens || []).map(function (it, i) {
    var pct = totalFixo ? (Number(it[1]) / totalFixo * 100).toFixed(1).replace('.', ',') + '%' : '—';
    var antes = valorAnt(it[0]);
    return '<tr>' + td(String(i + 1).padStart(3, '0'), 'center') + td(escRecibo_(String(it[0]).toUpperCase())) +
      (ant ? td(antes == null ? '—' : semRS(antes), 'right', 'color:' + C.cinza) : '') + td(semRS(it[1]), 'right') +
      (ant ? td(variacao(Number(it[1]), antes), 'right') : '') + td(pct, 'right') + '</tr>';
  }).join('');
  var sit = { CONFIRMADO: ['PAGO', C.ok], INFORMADO: ['INFORMADO', '#a15c00'], PENDENTE: ['PENDENTE', '#b3261e'] };
  var soma = { aluguel: 0, contas: 0, caixinha: 0, outros: 0, ajustes: 0, total: 0 };
  var individuais = moradores.map(function (m) {
    var p = m.partes || {};
    ['aluguel', 'contas', 'caixinha', 'outros', 'ajustes'].forEach(function (k) { soma[k] += Number(p[k]) || 0; });
    soma.total += Number(m.total) || 0;
    var s = sit[m.situacao] || sit.PENDENTE;
    return '<tr>' + td(escRecibo_(primeiroNome_(m.nome).toUpperCase())) + td(semRS(p.aluguel || 0), 'right') + td(semRS(p.contas || 0), 'right') + td(semRS(p.caixinha || 0), 'right') +
      td(semRS(p.outros || 0), 'right') + td(semRS(p.ajustes || 0), 'right') + td('<b>' + semRS(m.total || 0) + '</b>', 'right') +
      td('<b style="color:' + s[1] + ';font-family:Arial,sans-serif;font-size:6.6pt">' + s[0] + '</b>', 'center') + '</tr>';
  }).join('');
  var totalInd = '<tr>' + ['TOTAL', semRS(soma.aluguel), semRS(soma.contas), semRS(soma.caixinha), semRS(soma.outros), semRS(soma.ajustes), semRS(soma.total), ''].map(function (v, i) {
    return '<td style="border:1px solid ' + C.borda + ';background:' + C.fundo + ';padding:3px 4px;font-size:8pt;font-weight:bold;text-align:' + (i ? 'right' : 'left') + '">' + v + '</td>';
  }).join('') + '</tr>';

  // Extrato da caixinha no mês
  var mov = (c.dados && c.dados.movCaixinha) || [];
  var cxEntradas = mov.filter(function (m) { return m[2] > 0; }).reduce(function (s2, m) { return s2 + m[2]; }, 0);
  var cxSaidas = mov.filter(function (m) { return m[2] < 0; }).reduce(function (s2, m) { return s2 + m[2]; }, 0);
  if (!mov.length && c.cxAdicionado) cxEntradas = c.cxAdicionado;
  // Saldo no início do mês = novo total − entradas − saídas do mês (o saldo da planilha já inclui as saídas).
  var cxInicio = mov.length ? c.cxNovo - cxEntradas - cxSaidas : c.cxAnterior;
  var movHtml = mov.map(function (m) {
    return '<tr>' + td(m[0], 'center') + td(escRecibo_(String(m[1]).charAt(0).toUpperCase() + String(m[1]).slice(1))) +
      td('<span style="color:' + (m[2] < 0 ? '#b3261e' : C.ok) + '">' + (m[2] < 0 ? '- ' : '+ ') + semRS(Math.abs(m[2])) + '</span>', 'right') + '</tr>';
  }).join('');

  // Conciliação: de onde veio o dinheiro x para onde foi
  var contasCasa = (casa.itens || []).filter(function (it) { return !/aluguel|caixinha/i.test(it[0]); }).reduce(function (s2, it) { return s2 + Number(it[1]); }, 0);
  var origens = [['Cotas a receber dos moradores', arrecadado], ['Contas pagas direto por moradores', casa.contasPagasMoradores || 0]];
  var aplicacoes = [['Aluguel pago à ' + c.imobiliaria, c.valor], ['Aporte na caixinha', c.cxAdicionado], ['Contas da casa (água, luz, internet, IPTU)', contasCasa]];
  var totOrig = origens.reduce(function (s2, o) { return s2 + Number(o[1]); }, 0);
  var totApl = aplicacoes.reduce(function (s2, o) { return s2 + Number(o[1]); }, 0);
  var linhasConc = function (titulo, lista, total) {
    return '<table style="width:100%;border-collapse:collapse">' +
      '<tr><td colspan="2" style="background:' + C.fundo + ';padding:3px 6px;font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + ';letter-spacing:.3px;border-bottom:1px solid ' + C.borda + '">' + titulo + '</td></tr>' +
      lista.map(function (o) {
        return '<tr><td style="padding:3px 6px;font-size:8pt">' + escRecibo_(o[0]) + '</td><td style="padding:3px 6px;font-size:8pt;text-align:right;white-space:nowrap">' + brlRecibo_(o[1]) + '</td></tr>';
      }).join('') +
      '<tr><td style="padding:4px 6px;font-weight:bold;border-top:1px solid ' + C.borda + '">Total</td><td style="padding:4px 6px;font-weight:bold;text-align:right;border-top:1px solid ' + C.borda + '">' + brlRecibo_(total) + '</td></tr></table>';
  };

  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:8mm 10mm}' +
    'body{font-family:"Times New Roman",Times,serif;color:' + C.tinta + ';font-size:8.4pt;margin:0}td{font-size:8.4pt}</style></head><body>' +

    // CABEÇALHO
    tab('<tr>' +
      '<td style="border:1px solid ' + C.borda + ';width:40%;padding:6px;vertical-align:top"><table style="border-collapse:collapse"><tr>' +
      (logo ? '<td style="vertical-align:top;padding-right:7px"><img src="' + logo + '" style="width:62px;height:62px;border-radius:10px"></td>' : '') +
      '<td style="vertical-align:top"><div style="font-size:11pt;font-weight:bold;line-height:1.15">REPÚBLICA TOCAH<br>DO COELHO</div>' +
      '<div style="font-size:7pt;margin-top:4px;line-height:1.35">' + escRecibo_(endereco) + '<br>Resp. financeiro: ' + escRecibo_(responsavel) + (contato ? '<br>' + escRecibo_(contato) : '') + '</div></td></tr></table></td>' +
      '<td style="border:1px solid ' + C.borda + ';width:21%;text-align:center;vertical-align:top;padding:5px 4px">' +
      '<div style="font-size:12pt;font-weight:bold;color:' + C.rot + ';letter-spacing:.5px">COMPROVANTE</div>' +
      '<div style="font-size:7pt;line-height:1.2">Pagamento do aluguel<br>e prestação de contas</div>' +
      '<table style="margin:5px auto 3px;border-collapse:collapse"><tr><td style="font-size:7pt;text-align:left;padding-right:6px;line-height:1.3">0 - COBRANÇA<br>1 - PAGAMENTO</td>' +
      '<td style="border:1px solid ' + C.tinta + ';width:16px;height:16px;text-align:center;font-weight:bold">1</td></tr></table>' +
      '<div style="font-weight:bold;font-size:9pt">Nº ' + escRecibo_(c.numero) + '</div><div style="font-weight:bold;font-size:9pt">SÉRIE CASA</div><div style="font-weight:bold;font-size:9pt">FOLHA 1/1</div></td>' +
      '<td style="border:1px solid ' + C.borda + ';vertical-align:top;padding:0">' +
      '<div style="padding:6px 8px 3px">' + codigoDeBarrasHtml_(chave) + '</div>' +
      '<div style="border-top:1px solid ' + C.borda + ';padding:2px 6px"><div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">CHAVE DE VERIFICAÇÃO</div>' +
      '<div style="font-weight:bold;font-size:8.6pt;letter-spacing:.5px;text-align:center;margin-top:1px">' + chave.replace(/(.{4})/g, '$1 ').trim() + '</div></div>' +
      '<div style="border-top:1px solid ' + C.borda + ';padding:4px 6px;text-align:center;font-size:7.2pt;line-height:1.3">Consulta de autenticidade com o responsável financeiro<br>da República Tocah do Coelho · código <b>' + codigo.replace(/(.{5})/, '$1-') + '</b></div></td>' +
      '</tr>') +
    tab('<tr>' + cel('Natureza da operação', 'PAGAMENTO DE ALUGUEL À IMOBILIÁRIA E APORTE NA CAIXINHA', 'width:61%') +
      cel('Protocolo de emissão', '<b>Emitido por ' + escRecibo_(String(responsavel).split(' ')[0]) + '</b> · ' + dataBrRecibo_(c.emitidoEm) + ' ' + hora, 'text-align:center') + '</tr>') +
    tab('<tr>' + cel('Competência', mesCap.toUpperCase()) + cel('Vencimento', vencData ? dataBrRecibo_(vencData) : '—') +
      cel('Situação', '<b style="color:' + C.ok + '">PAGO' + (vencData ? (noPrazo ? ' NO PRAZO' : ' COM ATRASO') : '') + '</b>') + '</tr>') +

    // FAVORECIDO
    secao('FAVORECIDO / IMOBILIÁRIA') +
    tab('<tr>' + cel('Nome / razão social', escRecibo_(c.imobiliaria.toUpperCase()), 'width:46%') + cel('Data do pagamento', dataBrRecibo_(c.pagoEm)) +
      cel('Forma de pagamento', escRecibo_(c.forma.toUpperCase())) + cel('Valor pago', '<b style="font-size:10pt">' + brlRecibo_(c.valor) + '</b>', 'text-align:right;background:' + C.fundo) + '</tr>') +
    tab('<tr>' + cel('Locatário', 'REPÚBLICA TOCAH DO COELHO · ' + escRecibo_(endereco.toUpperCase()), 'width:46%') + cel('Pago por', escRecibo_(responsavel.toUpperCase())) + cel('Referente a', 'ALUGUEL ' + mesCap.toUpperCase()) + '</tr>') +

    // CAIXINHA
    secao('CAIXINHA DA CASA · EXTRATO DO MÊS') +
    tab('<tr>' + cel('Saldo no início do mês', brlRecibo_(cxInicio), 'text-align:right') + cel('Entradas no mês', '+ ' + brlRecibo_(cxEntradas), 'text-align:right') +
      cel('Saídas no mês', '- ' + brlRecibo_(Math.abs(cxSaidas)), 'text-align:right') +
      cel('Novo total da caixinha', '<b style="font-size:10pt;color:' + C.ok + '">' + brlRecibo_(c.cxNovo) + '</b>', 'text-align:right;background:' + C.fundo) + '</tr>') +
    (movHtml ? '<table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:1px solid ' + C.borda + ';margin-top:-1px">' +
      '<tr>' + th('Data', '12%', 'center') + th('Lançamento', '64%') + th('Valor (R$)', '24%', 'right') + '</tr>' + movHtml + '</table>' : '') +

    // CONCILIAÇÃO
    secao('CONCILIAÇÃO FINANCEIRA DO MÊS') +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed"><tr>' +
    '<td style="width:50%;vertical-align:top;padding:0;border:1px solid ' + C.borda + '">' + linhasConc('ORIGENS DOS RECURSOS', origens, totOrig) + '</td>' +
    '<td style="width:50%;vertical-align:top;padding:0;border:1px solid ' + C.borda + '">' + linhasConc('APLICAÇÕES', aplicacoes, totApl) + '</td>' +
    '</tr></table>' +
    '<div style="font-size:6.5pt;color:' + C.cinza + ';margin-top:2px">Diferença entre origens e aplicações: <b>' + brlRecibo_(totOrig - totApl) + '</b>' +
    (Math.abs(totOrig - totApl) < 10 ? ' (arredondamentos do rateio).' : ' — confira o quadro do mês.') + ' Gastos coletivos (' + brlRecibo_(casa.coletivos || 0) + ', ' + (casa.qtdColetivos || 0) + ' lançamentos) e acertos individuais são compensados entre os moradores.</div>' +

    // DESPESAS
    secao('DESPESAS GERAIS DA CASA') +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:1px solid ' + C.borda + '">' +
    '<tr>' + th('Código', '8%', 'center') + th('Descrição', ant ? '34%' : '56%') +
    (ant ? th(escRecibo_(ant.mesNome.split(' de ')[0]) + ' (R$)', '16%', 'right') : '') + th(escRecibo_(mesTxt.split(' de ')[0]) + ' (R$)', '16%', 'right') +
    (ant ? th('Variação', '13%', 'right') : '') + th('% do total', ant ? '13%' : '20%', 'right') + '</tr>' + despesas +
    '<tr>' + td('') + td('<b>TOTAL DAS DESPESAS FIXAS</b>') + (ant ? td('<b>' + semRS(ant.totalFixo || 0) + '</b>', 'right', 'color:' + C.cinza) : '') +
    td('<b>' + semRS(totalFixo) + '</b>', 'right') + (ant ? td(variacao(totalFixo, ant.totalFixo || 0), 'right') : '') + td('100,0%', 'right') + '</tr></table>' +

    // ALUGUÉIS INDIVIDUAIS
    secao('ALUGUÉIS INDIVIDUAIS · ' + mesCap.toUpperCase()) +
    '<div style="position:relative">' +
    (logo ? '<img src="' + logo + '" style="position:absolute;left:50%;top:10px;width:110px;height:110px;margin-left:-55px;border-radius:55px;opacity:.06">' : '') +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:1px solid ' + C.borda + '">' +
    '<tr>' + th('Morador', '15%') + th('Aluguel', '12%', 'right') + th('Contas', '12%', 'right') + th('Caixinha', '11%', 'right') + th('Outros', '10%', 'right') +
    th('Gastos / acertos', '13%', 'right') + th('Total', '14%', 'right') + th('Situação', '13%', 'center') + '</tr>' +
    individuais + totalInd + '</table></div>' +
    '<div style="font-size:6.5pt;color:' + C.cinza + ';margin-top:2px">Contas = água, luz, internet e IPTU · Outros = sofá, drywall e multas · Gastos/acertos = contas que o morador pagou direto, gastos coletivos e acertos do mês (negativo = crédito).</div>' +

    // DADOS ADICIONAIS
    secao('DADOS ADICIONAIS') +
    tab('<tr><td style="border:1px solid ' + C.borda + ';width:64%;vertical-align:top;padding:3px 6px">' +
      '<div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">INFORMAÇÕES COMPLEMENTARES</div>' +
      '<div style="font-size:7.8pt;line-height:1.4;margin-top:2px;text-align:justify">Declaro que efetuei o pagamento de ' + brlRecibo_(c.valor) + ' (' + escRecibo_(valorPorExtenso_(c.valor)) + ') à ' + escRecibo_(c.imobiliaria) +
      ', referente ao aluguel da competência de ' + mesTxt + ', e o aporte de ' + brlRecibo_(c.cxAdicionado) + ' na caixinha da casa, que passa a ter saldo de ' + brlRecibo_(c.cxNovo) + '. Valores conforme o quadro financeiro da casa.' +
      (c.obs ? ' Obs.: ' + escRecibo_(c.obs) : '') + '</div>' +
      '<div style="margin-top:6px">' + assinaturaHtml_(responsavel, c.emitidoEm, codigo.replace(/(.{5})/, '$1-')) + '</div></td>' +
      '<td style="border:1px solid ' + C.borda + ';vertical-align:top;padding:3px 6px">' +
      '<div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">RESERVADO À CASA</div>' +
      controleDaCasaHtml_(chave) +
      '<div style="text-align:center;margin-top:8px"><div style="display:inline-block;border:2px solid ' + C.ok + ';color:' + C.ok + ';padding:4px 10px;font-family:Arial,sans-serif;font-weight:bold;font-size:10pt;letter-spacing:1px">PAGO</div></div>' +
      '<div style="font-size:7pt;text-align:center;color:' + C.cinza + ';margin-top:8px;line-height:1.35">Documento sem valor fiscal.<br>Prestação de contas entre moradores.</div></td></tr>') +

    '<table style="width:100%;margin-top:3px"><tr><td style="font-size:6.5pt;color:' + C.cinza + '">DATA E HORA DA EMISSÃO: ' + dataBrRecibo_(c.emitidoEm) + ' ' + hora + ' · DOCUMENTO Nº ' + escRecibo_(c.numero) + ' · PÁGINA 1 DE 1</td>' +
    '<td style="font-size:6.5pt;color:' + C.cinza + ';text-align:right">Emitido pelo app da República Tocah do Coelho</td></tr></table>' +
    '</body></html>';
}

/** Exemplo do comprovante da casa, só para você (não grava nada). */
function testeComprovanteExemplo() {
  var eu = Session.getActiveUser().getEmail() || emailDe_('GUILHERME');
  enviarComprovantePorEmail_(comprovanteExemplo_(), eu, true);
  alertaSeguro_('Comprovante de exemplo enviado para ' + eu + '.');
}

function comprovanteExemplo_() {
  var mes = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'M')) - 1] + '_' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy');
  var mor = function (nome, al, ct, aj, tot, sit) { return { nome: nome, total: tot, partes: { aluguel: al, contas: ct, caixinha: 60, outros: 0, ajustes: aj }, situacao: sit }; };
  return {
    numero: 'TESTE', mes: mes, imobiliaria: 'Lanza Imóveis', valor: 6316, pagoEm: new Date(), forma: 'Pix', cxAdicionado: 300, cxAnterior: 1425.16, cxNovo: 1725.16, obs: 'Exemplo gerado pelo menu de testes.', emitidoEm: new Date(),
    dados: {
      casa: { itens: [['Aluguel do imóvel', 6000], ['Água', 664.27], ['Luz', 651.84], ['Internet', 185], ['IPTU', 316], ['Caixinha', 300]], totalFixo: 8117.11, coletivos: 742.6, qtdColetivos: 11, moradores: 5, totalMoradores: 8117.11 },
      moradores: [mor('ALLAN', 1200, 363.42, -258.05, 1365.37, 'CONFIRMADO'), mor('RAMON', 1200, 363.42, 120.4, 1743.82, 'CONFIRMADO'), mor('GUSTAVO', 1200, 363.42, 44.9, 1668.32, 'INFORMADO'), mor('GUILHERME', 1200, 363.42, -210.2, 1413.22, 'CONFIRMADO'), mor('FELIPE', 1200, 363.42, 303.0, 1926.42, 'PENDENTE')],
    },
  };
}
