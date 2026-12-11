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
  try {
    previaComprovanteSeForDia_();
  } catch (e) {
    registrarLog('ERRO prévia do comprovante', String(e));
  }
  try {
    extratoAnualSeForJaneiro_();
  } catch (e) {
    registrarLog('ERRO extrato anual', String(e));
  }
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
  var img = RECIBO_ASSINATURA_B64 ? '<img src="data:image/png;base64,' + RECIBO_ASSINATURA_B64 + '" style="width:225px;height:auto;display:block;margin:0 auto -10px">' : '<div style="height:30px"></div>';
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
var COMP_COLS = ['numero', 'mes', 'imobiliaria', 'valorImobiliaria', 'pagoEm', 'forma', 'caixinhaAdicionado', 'caixinhaAnterior', 'caixinhaNovo', 'dados', 'obs', 'emitidoEm', 'emitidoPor', 'email', 'enviadoEm', 'status', 'arquivo'];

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
        // Guarda o PDF no Drive (pasta compartilhada com os moradores) e anota o link.
        var link = arquivarPdf_(Utilities.newBlob(htmlDoComprovante_(c), 'text/html', 'c.html').getAs('application/pdf').setName('Comprovante-Tocah-' + c.numero + '.pdf'), Utilities.formatDate(c.pagoEm, 'America/Sao_Paulo', 'yyyy'));
        if (link) {
          if (aba.getRange(1, 17).getValue() !== 'arquivo') aba.getRange(1, 17).setValue('arquivo');
          aba.getRange(i + 2, 17).setValue(link);
        }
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

  var anexo = (c.dados && c.dados.anexo) || { coletivos: [], acertos: [] };
  var temAnexo = (anexo.coletivos || []).length + (anexo.acertos || []).length > 0;
  var temDescritivo = moradores.some(function (m) { return m.itens && m.itens.length; });
  var folhas = 1 + (temAnexo ? 1 : 0) + (temDescritivo ? 1 : 0);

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
      '<div style="font-weight:bold;font-size:9pt">Nº ' + escRecibo_(c.numero) + '</div><div style="font-weight:bold;font-size:9pt">SÉRIE CASA</div><div style="font-weight:bold;font-size:9pt">FOLHA 1/' + folhas + '</div></td>' +
      '<td style="border:1px solid ' + C.borda + ';vertical-align:top;padding:0">' +
      '<div style="padding:6px 8px 3px">' + codigoDeBarrasHtml_(chave) + '</div>' +
      '<div style="border-top:1px solid ' + C.borda + ';padding:2px 6px"><div style="font-family:Arial,sans-serif;font-size:5.8pt;color:' + C.rot + '">CHAVE DE VERIFICAÇÃO</div>' +
      '<div style="font-weight:bold;font-size:8.6pt;letter-spacing:.5px;text-align:center;margin-top:1px">' + chave.replace(/(.{4})/g, '$1 ').trim() + '</div></div>' +
      '<table style="width:100%;border-collapse:collapse;border-top:1px solid ' + C.borda + '"><tr>' +
      '<td style="padding:4px 4px 3px 6px;width:66px;vertical-align:middle">' + qrHtml_(urlVerificacao_(c.numero, codigo), 58) + '</td>' +
      '<td style="padding:4px 6px;font-size:7pt;line-height:1.3;vertical-align:middle"><b>Confira a autenticidade:</b> aponte a câmera para o QR ou acesse o app da casa e informe o nº ' + escRecibo_(c.numero) + ' e o código <b>' + codigo.replace(/(.{5})/, '$1-') + '</b>.</td>' +
      '</tr></table></td>' +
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

    '<table style="width:100%;margin-top:3px"><tr><td style="font-size:6.5pt;color:' + C.cinza + '">DATA E HORA DA EMISSÃO: ' + dataBrRecibo_(c.emitidoEm) + ' ' + hora + ' · DOCUMENTO Nº ' + escRecibo_(c.numero) + ' · FOLHA 1' + (folhas > 1 ? ' (anexos a seguir)' : '') + '</td>' +
    '<td style="font-size:6.5pt;color:' + C.cinza + ';text-align:right">Emitido pelo app da República Tocah do Coelho</td></tr></table>' +
    (temAnexo ? anexoHtml_(c, C, th, td, semRS, hora, folhas) : '') +
    (temDescritivo ? descritivoIndividualHtml_(c, C, semRS, folhas) : '') +
    '</body></html>';
}

/** Folha 2: lançamentos do mês (gastos coletivos e acertos individuais) que formam os "gastos/acertos" de cada um. */
function anexoHtml_(c, C, th, td, semRS, hora, folhas) {
  var a = c.dados.anexo;
  var mesTxt = mesPorExtensoRecibo_(c.mes);
  var nome = function (n) { return escRecibo_(primeiroNome_(n)); };
  var secao = function (t) { return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:7pt;font-weight:bold;color:' + C.rot + ';letter-spacing:.6px;margin:10px 0 2px">' + t + '</div>'; };
  var totCol = (a.coletivos || []).reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
  var totAce = (a.acertos || []).reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
  var linhasCol = (a.coletivos || []).map(function (g, i) {
    return '<tr>' + td(String(i + 1).padStart(3, '0'), 'center') + td(nome(g[0])) + td(escRecibo_(g[2])) + td(escRecibo_(g[3])) + td(semRS(g[1]), 'right') + '</tr>';
  }).join('');
  var linhasAce = (a.acertos || []).map(function (g, i) {
    return '<tr>' + td(String(i + 1).padStart(3, '0'), 'center') + td(nome(g[0])) + td('→ ' + nome(g[2])) + td(escRecibo_(g[3])) + td(semRS(g[1]), 'right') + '</tr>';
  }).join('');
  var tabela = function (cab, linhas, total, rotTotal) {
    return '<table style="width:100%;border-collapse:collapse;table-layout:fixed;border-bottom:1px solid ' + C.borda + '">' + cab + linhas +
      '<tr>' + td('') + td('') + td('') + td('<b>' + rotTotal + '</b>', 'right') + td('<b>' + semRS(total) + '</b>', 'right') + '</tr></table>';
  };
  return '<div style="page-break-before:always;break-before:page"></div>' +
    '<table style="width:100%;border-collapse:collapse"><tr><td style="border:1px solid ' + C.borda + ';padding:6px 8px">' +
    '<span style="font-size:11pt;font-weight:bold">REPÚBLICA TOCAH DO COELHO</span> · <span style="color:' + C.rot + ';font-weight:bold">ANEXO DO COMPROVANTE Nº ' + escRecibo_(c.numero) + '</span>' +
    '<div style="font-size:7.5pt;color:' + C.cinza + ';margin-top:2px">Lançamentos de ' + mesTxt + ' que compõem a coluna "gastos / acertos" dos aluguéis individuais.</div></td></tr></table>' +
    secao('GASTOS COLETIVOS DO MÊS (RATEADOS ENTRE OS MORADORES)') +
    tabela('<tr>' + th('Nº', '7%', 'center') + th('Quem pagou', '15%') + th('Categoria', '20%') + th('Descrição', '43%') + th('Valor (R$)', '15%', 'right') + '</tr>', linhasCol, totCol, 'Total') +
    secao('ACERTOS INDIVIDUAIS (QUEM DEVE → PARA QUEM)') +
    tabela('<tr>' + th('Nº', '7%', 'center') + th('Quem deve', '15%') + th('Para quem', '20%') + th('Descrição', '43%') + th('Valor (R$)', '15%', 'right') + '</tr>', linhasAce, totAce, 'Total') +
    '<div style="font-size:6.5pt;color:' + C.cinza + ';margin-top:4px">Os acertos individuais não passam pela casa: são compensados no total de cada morador (quem deve paga a mais, quem recebe paga a menos).</div>' +
    '<table style="width:100%;margin-top:8px"><tr><td style="font-size:6.5pt;color:' + C.cinza + '">DOCUMENTO Nº ' + escRecibo_(c.numero) + ' · ANEXO I</td>' +
    '<td style="font-size:6.5pt;color:' + C.cinza + ';text-align:right">Emitido pelo app da República Tocah do Coelho</td></tr></table>';
}

/** Anexo II: o aluguel de cada morador, item por item, com a descrição de cada coisa que compôs o valor. */
function descritivoIndividualHtml_(c, C, semRS, folhas) {
  var mesTxt = mesPorExtensoRecibo_(c.mes);
  var a = (c.dados && c.dados.anexo) || { coletivos: [], acertos: [] };
  var casa = (c.dados && c.dados.casa) || { itens: [] };
  var moradores = c.dados.moradores || [];
  var n = moradores.length || 1;
  var totalCol = (a.coletivos || []).reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
  var sit = { CONFIRMADO: ['PAGO', C.ok], INFORMADO: ['INFORMADO', '#a15c00'], PENDENTE: ['PENDENTE', '#b3261e'] };
  var contaCasa = function (nome) {
    var it = (casa.itens || []).filter(function (x) { return String(x[0]).toLowerCase() === String(nome).toLowerCase(); })[0];
    return it ? Number(it[1]) : 0;
  };
  var descricaoItem = function (rot, v) {
    var r = String(rot).toLowerCase();
    if (r === 'aluguel') return 'Cota do aluguel do imóvel (' + brlRecibo_(contaCasa('Aluguel do imóvel')) + ' no total)';
    if (r === 'caixinha') return 'Contribuição mensal para a caixinha da casa';
    if (r === 'multas') return 'Multas do mês (tarefas/regras da casa)';
    if (r === 'sofá' || r === 'drywall') return 'Parcela do ' + rot.toLowerCase() + ' da casa';
    var total = contaCasa(rot);
    if (total) return 'Rateio da conta de ' + (rot === 'IPTU' ? 'IPTU' : rot.toLowerCase()) + ' de ' + brlRecibo_(total) + ' (' + (Math.abs(v * n - total) < 0.1 ? '1/' + n : brlRecibo_(v)) + ')';
    return '';
  };
  var linha = function (rot, desc, v, estilo) {
    return '<tr><td style="padding:2px 6px;font-size:7.8pt;vertical-align:top;' + (estilo || '') + '">' + rot +
      (desc ? '<div style="font-size:6.8pt;color:' + C.cinza + '">' + desc + '</div>' : '') + '</td>' +
      '<td style="padding:2px 6px;font-size:7.8pt;text-align:right;white-space:nowrap;vertical-align:top;' + (estilo || '') + '">' + v + '</td></tr>';
  };
  var sub = function (txt, v) {
    return '<tr><td style="padding:1px 6px 1px 18px;font-size:7pt;color:' + C.cinza + '">' + txt + '</td><td style="padding:1px 6px;font-size:7pt;color:' + C.cinza + ';text-align:right;white-space:nowrap">' + v + '</td></tr>';
  };
  var titulo = function (txt, v) {
    return '<tr><td style="padding:4px 6px 1px 10px;font-size:7.6pt;font-weight:bold">' + txt + '</td><td style="padding:4px 6px 1px;font-size:7.6pt;font-weight:bold;text-align:right;white-space:nowrap">' + v + '</td></tr>';
  };
  var cartao = function (mo) {
    var s0 = sit[mo.situacao] || sit.PENDENTE;
    var itens = (mo.itens || []).filter(function (it) { return !/gastos coletivos e acertos|pagou direto|contas que você pagou/i.test(it[0]); });
    var pagouDireto = (mo.itens || []).filter(function (it) { return /pagou direto|contas que você pagou/i.test(it[0]); })[0];
    var pagos = (a.coletivos || []).filter(function (g) { return g[0] === mo.nome; });
    var pagouCol = pagos.reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
    var deve = (a.acertos || []).filter(function (g) { return g[0] === mo.nome; });
    var recebe = (a.acertos || []).filter(function (g) { return g[2] === mo.nome; });
    var somaDeve = deve.reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
    var somaRecebe = recebe.reduce(function (s2, g) { return s2 + Number(g[1]); }, 0);
    var desc = function (g) { return escRecibo_(String(g[3] || '').replace(/\s*·\s*dividido em .*$/i, '') || 'sem descrição'); };

    // Qual conta da casa ele pagou direto (pelo valor)
    var qualConta = '';
    if (pagouDireto) {
      var alvo = Math.abs(Number(pagouDireto[1]));
      var achou = (casa.itens || []).filter(function (it) { return Math.abs(Number(it[1]) - alvo) < 0.02; })[0];
      qualConta = achou ? 'Pagou a conta de ' + String(achou[0]).toLowerCase() + ' da casa: vira crédito' : 'Contas da casa pagas por ele: viram crédito';
    }

    var h = '<table style="width:100%;border-collapse:collapse;border:1px solid ' + C.borda + ';page-break-inside:avoid;break-inside:avoid;margin-bottom:10px">' +
      '<tr><td colspan="2" style="background:' + C.fundo + ';padding:5px 6px;border-bottom:1px solid ' + C.borda + '">' +
      '<b style="font-size:10pt">' + escRecibo_(nomeCompletoMorador_(mo.nome).toUpperCase()) + '</b>' +
      '<span style="float:right;font-family:Arial,sans-serif;font-size:7pt;font-weight:bold;color:' + s0[1] + '">' + s0[0] + ' · ' + brlRecibo_(mo.total) + '</span></td></tr>' +
      itens.map(function (it) { return linha(escRecibo_(it[0]), descricaoItem(it[0], Number(it[1])), semRS(it[1])); }).join('') +
      (pagouDireto ? linha(escRecibo_('Contas da casa que pagou direto'), qualConta, semRS(pagouDireto[1])) : '') +
      linha('<b>Gastos coletivos e acertos</b>', 'Saldo dos lançamentos do mês, detalhados abaixo', '<b>' + semRS(totalCol / n - pagouCol + somaDeve - somaRecebe) + '</b>', 'border-top:1px dotted ' + C.regua) +
      titulo('+ Parte nos gastos coletivos', semRS(totalCol / n)) +
      sub(brlRecibo_(totalCol) + ' em ' + (a.coletivos || []).length + ' compras da casa ÷ ' + n + ' moradores', '') +
      (pagos.length ? titulo('− Gastos coletivos que ele pagou', semRS(-pagouCol)) + pagos.map(function (g) { return sub(escRecibo_(g[2]) + (g[3] ? ' · ' + escRecibo_(g[3]) : ''), semRS(-g[1])); }).join('') : '') +
      (deve.length ? titulo('+ Acertos que ele deve', semRS(somaDeve)) + deve.map(function (g) { return sub('→ ' + escRecibo_(primeiroNome_(g[2])) + ' · ' + desc(g), semRS(g[1])); }).join('') : '') +
      (recebe.length ? titulo('− Acertos a receber', semRS(-somaRecebe)) + recebe.map(function (g) { return sub('← ' + escRecibo_(primeiroNome_(g[0])) + ' · ' + desc(g), semRS(-g[1])); }).join('') : '') +
      '<tr><td style="padding:5px 6px;border-top:1.5px solid ' + C.tinta + ';font-weight:bold">TOTAL A PAGAR NO MÊS</td><td style="padding:5px 6px;border-top:1.5px solid ' + C.tinta + ';font-weight:bold;text-align:right;font-size:10.5pt">' + brlRecibo_(mo.total) + '</td></tr>' +
      '</table>';
    return h;
  };
  return '<div style="page-break-before:always;break-before:page"></div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:10px"><tr><td style="border:1px solid ' + C.borda + ';padding:6px 8px">' +
    '<span style="font-size:11pt;font-weight:bold">REPÚBLICA TOCAH DO COELHO</span> · <span style="color:' + C.rot + ';font-weight:bold">ANEXO II · DESCRITIVO INDIVIDUAL DO ALUGUEL · ' + mesTxt.toUpperCase() + '</span>' +
    '<div style="font-size:7.5pt;color:' + C.cinza + ';margin-top:2px">O que compôs o valor de cada morador no comprovante nº ' + escRecibo_(c.numero) + '. Valores em R$; negativos são créditos (abatem do total).</div></td></tr></table>' +
    moradores.map(cartao).join('') +
    '<table style="width:100%;margin-top:4px"><tr><td style="font-size:6.5pt;color:' + C.cinza + '">DOCUMENTO Nº ' + escRecibo_(c.numero) + ' · ANEXO II</td>' +
    '<td style="font-size:6.5pt;color:' + C.cinza + ';text-align:right">Emitido pelo app da República Tocah do Coelho</td></tr></table>';
}

/** Endereço que o QR abre: tela de verificação do app. */
function urlVerificacao_(numero, codigo) {
  return APP_URL + '?verificar=' + encodeURIComponent(numero) + '&c=' + encodeURIComponent(codigo);
}

/** QR Code como imagem PNG (gerada aqui mesmo, sem serviço externo). tamanho em pt. */
function qrHtml_(texto, tamanho) {
  var q = new TocahQR_.QRCode(-1, TocahQR_.M);
  q.addData(String(texto));
  q.make();
  var n = q.getModuleCount();
  var borda = 3;
  var escala = 4;
  var lado = (n + borda * 2) * escala;
  var png = pngMonocromatico_(lado, lado, function (x, y) {
    var r = Math.floor(y / escala) - borda;
    var c = Math.floor(x / escala) - borda;
    return r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c);
  });
  return '<img src="data:image/png;base64,' + png + '" style="width:' + (tamanho || 60) + 'pt;height:' + (tamanho || 60) + 'pt;display:block">';
}

/** PNG 1 bit (preto/branco) em base64, sem compressão (blocos "stored" do zlib). escuro(x,y) → true = preto. */
function pngMonocromatico_(w, h, escuro) {
  var porLinha = Math.ceil(w / 8);
  var raw = [];
  for (var y = 0; y < h; y += 1) {
    raw.push(0); // filtro "none"
    for (var bx = 0; bx < porLinha; bx += 1) {
      var byte = 0;
      for (var bit = 0; bit < 8; bit += 1) {
        var x = bx * 8 + bit;
        var branco = x >= w || !escuro(x, y);
        if (branco) byte |= 0x80 >> bit;
      }
      raw.push(byte);
    }
  }
  // zlib: cabeçalho + blocos sem compressão + adler32
  var z = [0x78, 0x01];
  for (var i = 0; i < raw.length; i += 65535) {
    var bloco = raw.slice(i, i + 65535);
    var fim = i + 65535 >= raw.length ? 1 : 0;
    var len = bloco.length;
    z.push(fim, len & 255, len >> 8, ~len & 255, (~len >> 8) & 255);
    for (var k = 0; k < bloco.length; k += 1) z.push(bloco[k]);
  }
  var s1 = 1, s2 = 0;
  for (var j = 0; j < raw.length; j += 1) {
    s1 = (s1 + raw[j]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  z.push((s2 >> 8) & 255, s2 & 255, (s1 >> 8) & 255, s1 & 255);

  var tabela = [];
  for (var t = 0; t < 256; t += 1) {
    var cc = t;
    for (var e = 0; e < 8; e += 1) cc = cc & 1 ? 0xedb88320 ^ (cc >>> 1) : cc >>> 1;
    tabela[t] = cc >>> 0;
  }
  var crc = function (bytes) {
    var c2 = 0xffffffff;
    for (var m = 0; m < bytes.length; m += 1) c2 = tabela[(c2 ^ bytes[m]) & 255] ^ (c2 >>> 8);
    return (c2 ^ 0xffffffff) >>> 0;
  };
  var u32 = function (v) { return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; };
  var chunk = function (tipo, dados) {
    var tb = [tipo.charCodeAt(0), tipo.charCodeAt(1), tipo.charCodeAt(2), tipo.charCodeAt(3)];
    return u32(dados.length).concat(tb, dados, u32(crc(tb.concat(dados))));
  };
  var bytes = [137, 80, 78, 71, 13, 10, 26, 10]
    .concat(chunk('IHDR', u32(w).concat(u32(h), [1, 0, 0, 0, 0])))
    .concat(chunk('IDAT', z))
    .concat(chunk('IEND', []));
  return Utilities.base64Encode(bytes.map(function (b2) { return b2 > 127 ? b2 - 256 : b2; }));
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


/* =====================================================================
 * PRÉVIA (dia 14) · ARQUIVO NO DRIVE · EXTRATO ANUAL (janeiro)
 * ===================================================================== */

function chamarServidor_(acao, params) {
  var q = Object.keys(params || {}).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
  var r = UrlFetchApp.fetch(BACKEND_URL + '?action=' + acao + '&segredo=' + encodeURIComponent(segredoPush_()) + (q ? '&' + q : ''), { muteHttpExceptions: true, followRedirects: true });
  var j = {};
  try {
    j = JSON.parse(r.getContentText());
  } catch (e) {}
  if (r.getResponseCode() >= 300 || j.ok === false) throw new Error(j.message || ('servidor respondeu ' + r.getResponseCode()));
  return j;
}

/** Converte a resposta do servidor no objeto que o PDF usa. */
function comprovanteDoServidor_(x) {
  return {
    numero: String(x.numero), mes: String(x.mes), imobiliaria: x.imobiliaria, valor: Number(x.valor) || 0,
    pagoEm: new Date(String(x.pagoEm) + 'T12:00:00-03:00'), forma: x.forma || 'Pix',
    cxAdicionado: Number(x.caixinhaAdicionado) || 0, cxAnterior: Number(x.caixinhaAnterior) || 0, cxNovo: Number(x.caixinhaNovo) || 0,
    dados: x.dados || {}, obs: x.obs || '', emitidoEm: new Date(x.emitidoEm || Date.now()),
  };
}

/** Na véspera (dia 14, 9h) manda a prévia do comprovante só para o responsável financeiro conferir. */
function previaComprovanteSeForDia_() {
  var agora = new Date();
  var diaEnvio = Number(configValor_('diaComprovante', '15')) || 15;
  var dia = Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'd'));
  var hora = Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'H'));
  if (dia !== diaEnvio - 1 || hora < 9) return false;
  var chave = 'previa:' + Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM');
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(chave)) return false;
  enviarPreviaComprovante_();
  props.setProperty(chave, new Date().toISOString());
  return true;
}

function enviarPreviaComprovante_() {
  var r = chamarServidor_('getPreviaComprovante', {});
  var c = comprovanteDoServidor_(r.comprovante);
  var admin = emailDe_('GUILHERME') || Session.getActiveUser().getEmail();
  var pdf = Utilities.newBlob(htmlDoComprovante_(c), 'text/html', 'previa.html').getAs('application/pdf').setName('PREVIA-Comprovante-Tocah-' + c.numero + '.pdf');
  var mesTxt = mesPorExtensoRecibo_(c.mes);
  var dia = configValor_('diaComprovante', '15');
  var alertas = [];
  var ant = c.dados.anteriorMes;
  (c.dados.casa.itens || []).forEach(function (it) {
    var a = ant ? (ant.itens || []).filter(function (x) { return String(x[0]).toLowerCase() === String(it[0]).toLowerCase(); })[0] : null;
    if (a && a[1] && Math.abs((it[1] - a[1]) / a[1]) >= 0.5) alertas.push(it[0] + ': ' + brlRecibo_(a[1]) + ' → ' + brlRecibo_(it[1]));
  });
  var pend = (c.dados.moradores || []).filter(function (m) { return m.situacao !== 'CONFIRMADO'; }).map(function (m) { return primeiroNome_(m.nome); });
  var html = '<div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1d1b22;font-size:14px;line-height:1.55">' +
    '<div style="height:4px;background:#a15c00"></div>' +
    '<h2 style="margin:18px 0 6px">Prévia do comprovante de ' + mesTxt + '</h2>' +
    '<p>Amanhã (dia ' + dia + ') este comprovante vai automaticamente para todos os moradores. Confira o PDF em anexo.</p>' +
    (alertas.length ? '<p style="background:#fff4e5;padding:10px 12px;border-radius:8px"><b>Valores que mudaram muito em relação ao mês anterior:</b><br>' + alertas.map(escRecibo_).join('<br>') + '</p>' : '') +
    (pend.length ? '<p style="background:#fdecea;padding:10px 12px;border-radius:8px"><b>Ainda sem pagamento confirmado no app:</b> ' + pend.join(', ') + '. Toque em "Recebi" no app para quem já pagou.</p>' : '') +
    '<p style="color:#6e6878;font-size:13px">Se algo estiver errado, corrija a planilha hoje: o envio de amanhã usa os dados atualizados. Para não enviar, crie na Config a chave <b>comprovanteAutomatico</b> = não.</p></div>';
  enviarEmail_({ to: admin, subject: '[PRÉVIA] Comprovante de ' + mesTxt + ' · sai amanhã para todos', htmlBody: html, attachments: [pdf], name: 'República Tocah do Coelho', push: false });
  registrarLog('Prévia do comprovante', 'enviada para o responsável financeiro');
}

function enviarPreviaComprovanteAgora() {
  enviarPreviaComprovante_();
  alertaSeguro_('Prévia do comprovante enviada para o seu e-mail.');
}

/** Pasta "Comprovantes Tocah/AAAA" no Drive, compartilhada (só leitura) com os moradores. */
function pastaComprovantes_(ano) {
  var raizNome = 'Comprovantes Tocah do Coelho';
  var it = DriveApp.getFoldersByName(raizNome);
  var raiz = it.hasNext() ? it.next() : DriveApp.createFolder(raizNome);
  var it2 = raiz.getFoldersByName(String(ano));
  var pasta = it2.hasNext() ? it2.next() : raiz.createFolder(String(ano));
  var props = PropertiesService.getScriptProperties();
  var chave = 'pastaCompartilhada:' + raiz.getId();
  var emails = getListaMoradores().map(function (m) { return m.email; }).filter(String).sort().join(',');
  if (props.getProperty(chave) !== emails) {
    emails.split(',').filter(String).forEach(function (e) {
      try {
        raiz.addViewer(e);
      } catch (err) {}
    });
    props.setProperty(chave, emails);
  }
  return pasta;
}

/** Guarda o PDF no Drive e devolve o link. */
function arquivarPdf_(pdf, ano) {
  try {
    var arq = pastaComprovantes_(ano).createFile(pdf);
    return arq.getUrl();
  } catch (e) {
    registrarLog('ERRO arquivo Drive', String(e));
    return '';
  }
}

/** Extrato anual: em janeiro (dia 10, 10h) cada morador recebe o PDF com o que pagou no ano anterior. */
function extratoAnualSeForJaneiro_() {
  var agora = new Date();
  if (Utilities.formatDate(agora, 'America/Sao_Paulo', 'M') !== '1') return false;
  if (Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'd')) < 10 || Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'H')) < 10) return false;
  var ano = Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy')) - 1;
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('extratoAnual:' + ano)) return false;
  enviarExtratosAnuais_(ano, false);
  props.setProperty('extratoAnual:' + ano, new Date().toISOString());
  return true;
}

function enviarExtratosAnuais_(ano, soParaMim) {
  var r = chamarServidor_('getExtratoAnual', { ano: ano });
  if (!r.meses || !r.meses.length) throw new Error('nenhum mês de ' + ano + ' na planilha');
  var moradores = {};
  r.meses.forEach(function (m) { Object.keys(m.moradores || {}).forEach(function (n) { moradores[n] = true; }); });
  var eu = emailDe_('GUILHERME') || Session.getActiveUser().getEmail();
  var lista = soParaMim ? ['GUILHERME'] : Object.keys(moradores);
  lista.forEach(function (nome) {
    var para = soParaMim ? eu : emailDe_(nome);
    if (!para) return;
    var pdf = Utilities.newBlob(htmlExtratoAnual_(r, nome), 'text/html', 'extrato.html').getAs('application/pdf').setName('Extrato-anual-Tocah-' + ano + '-' + primeiroNome_(nome) + '.pdf');
    if (!soParaMim) arquivarPdf_(pdf.copyBlob(), ano);
    enviarEmail_({
      to: para,
      subject: (soParaMim ? '[TESTE] ' : '') + 'Extrato anual ' + ano + ' · ' + primeiroNome_(nome) + ' · República Tocah do Coelho',
      htmlBody: '<div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;color:#1d1b22;max-width:560px;margin:0 auto"><div style="height:4px;background:#6a1b9a"></div>' +
        '<h2 style="margin:18px 0 6px">Extrato anual ' + ano + '</h2><p>Olá, ' + primeiroNome_(nome) + '. Segue em anexo o resumo de tudo o que você pagou na casa em ' + ano + ', mês a mês, com o resumo da casa.</p>' +
        '<p>Atenciosamente,<br><b>' + escRecibo_(configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO)) + '</b></p></div>',
      attachments: [pdf], name: 'República Tocah do Coelho', replyTo: emailDe_('GUILHERME') || undefined, push: false,
    });
  });
  registrarLog('Extrato anual', ano + (soParaMim ? ' (teste)' : ' enviado para todos'));
}

function testeExtratoAnual() {
  var ano = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy'));
  enviarExtratosAnuais_(ano, true);
  alertaSeguro_('Extrato anual de ' + ano + ' (até agora) enviado para o seu e-mail.');
}

function htmlExtratoAnual_(r, nome) {
  var C = { tinta: '#1a1620', borda: '#4a2a63', rot: '#6a1b9a', cinza: '#5c5566', fundo: '#f6f0fa', ok: '#1b6e45' };
  var logo = logoDataUri_();
  var responsavel = configValor_('responsavelFinanceiro', RECIBO_RESPONSAVEL_PADRAO);
  var semRS = function (v) { return brlRecibo_(v).replace('R$ ', ''); };
  var th = function (t, w, a) { return '<td style="border:1px solid ' + C.borda + ';background:' + C.fundo + ';padding:3px 5px;font-family:Arial,sans-serif;font-size:6pt;color:' + C.rot + ';text-transform:uppercase;text-align:' + (a || 'left') + (w ? ';width:' + w : '') + '">' + t + '</td>'; };
  var td = function (v, a, x) { return '<td style="border:1px solid ' + C.borda + ';padding:3px 5px;font-size:8.4pt;text-align:' + (a || 'left') + ';' + (x || '') + '">' + v + '</td>'; };
  var soma = { aluguel: 0, contas: 0, caixinha: 0, outros: 0, ajustes: 0, total: 0 };
  var casaTotal = 0;
  var linhas = r.meses.map(function (m) {
    var me = (m.moradores || {})[nome];
    casaTotal += Number(m.casa.totalFixo) || 0;
    if (!me) return '<tr>' + td(escRecibo_(m.mesNome.charAt(0).toUpperCase() + m.mesNome.slice(1))) + td('—', 'right') + td('—', 'right') + td('—', 'right') + td('—', 'right') + td('—', 'right') + td('não morava', 'right', 'color:' + C.cinza) + '</tr>';
    var p = me.partes || {};
    ['aluguel', 'contas', 'caixinha', 'outros', 'ajustes'].forEach(function (k) { soma[k] += Number(p[k]) || 0; });
    soma.total += Number(me.total) || 0;
    return '<tr>' + td(escRecibo_(m.mesNome.charAt(0).toUpperCase() + m.mesNome.slice(1))) + td(semRS(p.aluguel || 0), 'right') + td(semRS(p.contas || 0), 'right') + td(semRS(p.caixinha || 0), 'right') +
      td(semRS((p.outros || 0) + (p.ajustes || 0)), 'right') + td('<b>' + semRS(me.total) + '</b>', 'right') + td('—', 'right', 'color:' + C.cinza) + '</tr>';
  }).join('');
  var meses = r.meses.filter(function (m) { return (m.moradores || {})[nome]; }).length;
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm 12mm}body{font-family:"Times New Roman",Times,serif;color:' + C.tinta + ';font-size:9pt}td{font-size:9pt}</style></head><body>' +
    '<table style="width:100%;border-collapse:collapse;border:1px solid ' + C.borda + '"><tr>' +
    '<td style="padding:8px;width:70px">' + (logo ? '<img src="' + logo + '" style="width:62px;height:62px;border-radius:10px">' : '') + '</td>' +
    '<td style="padding:8px"><div style="font-size:12pt;font-weight:bold">REPÚBLICA TOCAH DO COELHO</div><div style="font-size:8pt;color:' + C.cinza + '">Resp. financeiro: ' + escRecibo_(responsavel) + '</div></td>' +
    '<td style="padding:8px;text-align:right"><div style="font-size:13pt;font-weight:bold;color:' + C.rot + '">EXTRATO ANUAL ' + r.ano + '</div><div style="font-size:9pt">Morador: <b>' + escRecibo_(nomeCompletoMorador_(nome)) + '</b></div></td></tr></table>' +
    '<table style="width:100%;border-collapse:collapse;margin-top:8px"><tr>' +
    td('<div style="font-family:Arial,sans-serif;font-size:6pt;color:' + C.rot + '">TOTAL PAGO NO ANO</div><b style="font-size:13pt">' + brlRecibo_(soma.total) + '</b>', 'left', 'background:' + C.fundo) +
    td('<div style="font-family:Arial,sans-serif;font-size:6pt;color:' + C.rot + '">MESES NA CASA</div><b style="font-size:13pt">' + meses + '</b>') +
    td('<div style="font-family:Arial,sans-serif;font-size:6pt;color:' + C.rot + '">MÉDIA MENSAL</div><b style="font-size:13pt">' + brlRecibo_(meses ? soma.total / meses : 0) + '</b>') +
    td('<div style="font-family:Arial,sans-serif;font-size:6pt;color:' + C.rot + '">DESPESAS DA CASA NO ANO</div><b style="font-size:13pt">' + brlRecibo_(casaTotal) + '</b>') + '</tr></table>' +
    '<div style="font-family:Arial,sans-serif;font-size:7pt;font-weight:bold;color:' + C.rot + ';margin:10px 0 2px">PAGAMENTOS MÊS A MÊS</div>' +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed">' +
    '<tr>' + th('Competência', '22%') + th('Aluguel', '13%', 'right') + th('Contas', '13%', 'right') + th('Caixinha', '12%', 'right') + th('Outros / acertos', '15%', 'right') + th('Total', '13%', 'right') + th('Obs.', '12%', 'right') + '</tr>' +
    linhas +
    '<tr>' + td('<b>TOTAL ' + r.ano + '</b>', 'left', 'background:' + C.fundo) + td('<b>' + semRS(soma.aluguel) + '</b>', 'right', 'background:' + C.fundo) + td('<b>' + semRS(soma.contas) + '</b>', 'right', 'background:' + C.fundo) +
    td('<b>' + semRS(soma.caixinha) + '</b>', 'right', 'background:' + C.fundo) + td('<b>' + semRS(soma.outros + soma.ajustes) + '</b>', 'right', 'background:' + C.fundo) + td('<b>' + semRS(soma.total) + '</b>', 'right', 'background:' + C.fundo) + td('', 'right', 'background:' + C.fundo) + '</tr></table>' +
    '<p style="font-size:8.5pt;margin-top:12px;text-align:justify">Declaro que os valores acima correspondem à cota de ' + escRecibo_(nomeCompletoMorador_(nome)) + ' no rateio do aluguel e das despesas da República Tocah do Coelho em ' + r.ano + ', conforme os quadros financeiros mensais da casa.</p>' +
    '<div style="margin-top:14px">' + assinaturaHtml_(responsavel, new Date(), codigoRecibo_({ numero: 'ANUAL-' + r.ano, morador: nome, valor: soma.total, pagoEm: new Date() }).replace(/(.{5})/, '$1-')) + '</div>' +
    '<div style="margin-top:18px;border-top:1px solid #dcd6e2;padding-top:6px;font-size:6.5pt;color:' + C.cinza + '">Documento sem valor fiscal · extrato de rateio entre moradores · emitido em ' + dataBrRecibo_(new Date()) + ' pelo app da República Tocah do Coelho.</div>' +
    '</body></html>';
}
