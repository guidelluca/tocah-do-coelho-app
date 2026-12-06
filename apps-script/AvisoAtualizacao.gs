/**
 * E-mail avisando a casa da versão nova do app (notificações no celular, aluguel, máquina…),
 * com o passo a passo para reinstalar na Tela de Início e ativar as notificações.
 *
 * Fica no MESMO projeto do BotTocah-tarefas.gs (usa as cores e helpers de e-mail de lá).
 *   1) testeAvisoAtualizacao()  → manda só para você.
 *   2) enviarAvisoAtualizacao() → manda para todos os moradores (uma vez só).
 * Também aparecem no menu: Bot Tarefas → Aviso do app novo.
 * As imagens (logo, foto da galera e o celular com as notificações) vão dentro do e-mail.
 */

function htmlPassosAtualizacao_(icone, titulo, passos) {
  var ff = htmlEmailFontStack();
  var itens = passos.map(function (p, i) {
    return '<tr>' +
        '<td valign="top" width="34" style="padding:0 10px 10px 0;">' +
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>' +
        '<td width="26" height="26" align="center" valign="middle" style="width:26px;height:26px;border-radius:50%;background-color:' + TOCAH_COR.primarySoft +
        ';color:' + TOCAH_COR.onPrimarySoft + ';font-family:' + ff + ';font-size:13px;font-weight:900;line-height:26px;text-align:center;">' + (i + 1) + '</td></tr></table></td>' +
        '<td valign="top" style="padding:3px 0 10px;font-family:' + ff + ';font-size:14px;font-weight:600;line-height:1.5;color:' + TOCAH_COR.text + ';">' + p + '</td>' +
        '</tr>';
  }).join('');
  return htmlEmailCard_(
      '<div style="font-family:' + ff + ';font-size:16px;font-weight:900;color:' + TOCAH_COR.text + ';margin:0 0 12px;">' + icone + ' ' + titulo + '</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' + itens + '</table>');
}

function htmlNovidadeAtualizacao_(icone, titulo, texto) {
  var ff = htmlEmailFontStack();
  return '<tr><td valign="top" width="44" style="padding:0 12px 14px 0;">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>' +
      '<td width="40" height="40" align="center" valign="middle" style="width:40px;height:40px;border-radius:14px;background-color:' + TOCAH_COR.primarySoft +
      ';font-size:20px;line-height:40px;text-align:center;">' + icone + '</td></tr></table></td>' +
      '<td valign="top" style="padding:0 0 14px;font-family:' + ff + ';">' +
      '<div style="font-size:14px;font-weight:900;color:' + TOCAH_COR.text + ';">' + titulo + '</div>' +
      '<div style="margin-top:2px;font-size:13px;font-weight:600;line-height:1.45;color:' + TOCAH_COR.textMuted + ';">' + texto + '</div>' +
      '</td></tr>';
}

var AVISO_FOTO_CASA_URL = 'https://lh3.googleusercontent.com/d/1GLeZgJ8o3l5Gvp8j5_W42Ld3f-puR2aQ=w1200';

var AVISO_CELULAR_URL = 'https://guidelluca.github.io/tocah-do-coelho-app/email/celular-notificacoes.png';

/** Texto de um lado, celular com as notificações do outro (tabela de 2 colunas: funciona no Gmail). */
function htmlCelularAoLado_() {
  var ff = htmlEmailFontStack();
  var item = function (icone, texto) {
    return '<tr><td valign="top" width="30" style="padding:0 8px 10px 0;font-size:18px;line-height:22px;">' + icone + '</td>' +
        '<td valign="top" style="padding:0 0 10px;font-family:' + ff + ';font-size:13px;font-weight:700;line-height:1.4;color:' + TOCAH_COR.text + ';">' + texto + '</td></tr>';
  };
  return htmlEmailCard_(
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>' +
      '<td valign="middle" style="padding:4px 14px 4px 2px;font-family:' + ff + ';">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.primary + ';">Novidade</div>' +
      '<div style="margin:4px 0 12px;font-size:22px;font-weight:900;line-height:1.2;color:' + TOCAH_COR.text + ';">Os avisos da casa agora chegam no seu celular</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' +
      item('🔒', 'Com o app fechado e o celular bloqueado') +
      item('🛒', 'Gasto coletivo: quem pagou e a sua parte') +
      item('🤝', 'Acerto individual: quem te deve e o que você deve') +
      item('🏠', 'Planilha fechando e dia de pagar o aluguel') +
      item('🧺', 'Seu dia da máquina de lavar') +
      '</table></td>' +
      '<td valign="middle" width="190" align="center" style="width:190px;padding:4px 0;">' +
      '<img src="' + AVISO_CELULAR_URL + '" alt="Notificações da República Tocah do Coelho no celular" width="180" style="display:block;width:180px;max-width:180px;height:auto;border:0;" />' +
      '</td></tr></table>');
}

function montarHtmlAvisoAtualizacao_(nome) {
  var ff = htmlEmailFontStack();
  var link = APP_URL || 'https://guidelluca.github.io/tocah-do-coelho-app/';
  var cfgFecha = configValor_('fechamentoPlanilha', '10');
  var cfgVence = configValor_('vencimentoAluguel', '12');

  var novidades = [
    ['🔔', 'Notificações no celular', 'Chegam com o app fechado e o celular bloqueado, igual WhatsApp. Você escolhe o que quer receber.'],
    ['🛒', 'Gastos coletivos e acertos individuais', 'Aviso na hora com quem pagou, sua parte e como fica seu aluguel do mês. Quem te deve e o que você deve.'],
    ['🏠', 'Aluguel', 'Aviso quando a planilha vai fechar (dia ' + cfgFecha + ') e 4 lembretes no dia de pagar (dia ' + cfgVence + '). Pagou? Toque em "Já paguei" e eles param.'],
    ['🧺', 'Máquina de lavar', 'Aviso às 8h no seu dia, e a escala da semana aparece no Início.'],
    ['🐷', 'Caixinha, tarefas, Nilde e feed', 'Entradas e saídas da caixinha, lembretes de tarefa, Nilde sem comer e posts da casa.'],
    ['📶', 'Lança mesmo com o servidor dormindo', 'O app abre na hora com o que já estava salvo. O que você lançar vai para a planilha sozinho quando ele acordar.'],
  ];
  var cardNovidades = htmlEmailCard_(
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';margin:0 0 14px;">O que tem de novo</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' +
      novidades.map(function (n) { return htmlNovidadeAtualizacao_(n[0], n[1], n[2]); }).join('') + '</table>');

  var iphone = htmlPassosAtualizacao_('', 'No iPhone', [
    'Se você já tem o ícone do app na Tela de Início: segure o ícone → <b>Remover app</b> → <b>Remover da Tela de Início</b>.',
    'Abra o link do app no <b>Safari</b> (tem que ser o Safari).',
    'Toque em <b>Compartilhar</b> (quadrado com a seta para cima) → <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.',
    'Abra o app <b>pelo ícone novo do coelho</b>.',
    'No Início, toque em <b>Avisos da casa no celular</b> → <b>Ativar notificações</b> → <b>Permitir</b>.',
  ]);
  var android = htmlPassosAtualizacao_('', 'No Android', [
    'Se você já tem o atalho antigo do app: segure o ícone e remova.',
    'Abra o link do app no <b>Chrome</b>.',
    'Toque nos <b>três pontinhos</b> → <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).',
    'Abra pelo ícone do coelho, toque em <b>Avisos da casa no celular</b> → <b>Ativar notificações</b> → <b>Permitir</b>.',
  ]);

  var dica = htmlEmailCard_(
      '<div style="font-family:' + ff + ';font-size:13px;font-weight:600;line-height:1.55;color:' + TOCAH_COR.textMuted + ';">' +
      '<b style="color:' + TOCAH_COR.text + ';">Deu certo?</b> Na hora de ativar chega uma notificação de teste. Depois, em <b>sino → Notificações no celular</b>, ' +
      'dá para escolher o que receber (gastos, aluguel, máquina, tarefas, Nilde, feed). ' +
      'iPhone precisa do iOS 16.4 ou mais novo. Os e-mails continuam chegando normalmente.</div>');

  var botao = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px;border-collapse:separate;"><tr>' +
      '<td align="center" style="border-radius:16px;background-color:' + TOCAH_COR.primary + ';">' +
      '<a href="' + link + '" style="display:block;padding:15px 18px;font-family:' + ff +
      ';font-size:15px;font-weight:900;color:#FFFFFF;text-decoration:none;border-radius:16px;">Abrir o app e instalar 🐰</a></td></tr></table>\n';

  return (
      htmlEmailDocOpen('Saiu o app novo da Tocah: notificações no celular. Reinstale na Tela de Início em 1 minuto.') +
      htmlEmailHeroRoxo((nome ? 'Oi, ' + nomeCurto_(nome) + '!' : 'Fala, galera!') + ' Saiu o app novo da casa', '🔔 Agora o app manda notificação no celular. Leva 1 minuto para ativar, o passo a passo está aqui embaixo.', true, 'República Tocah do Coelho') +
      '<tr><td style="padding:0 0 14px;"><img src="' + AVISO_FOTO_CASA_URL + '" alt="A galera da Tocah" width="100%" style="display:block;width:100%;max-width:600px;height:auto;border-radius:22px;" /></td></tr>\n' +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlCelularAoLado_() + '</td></tr>\n' +
      '<tr><td>' + botao + '</td></tr>\n' +
      '<tr><td>' + cardNovidades + '</td></tr>\n' +
      '<tr><td>' + htmlEmailLead('<b>Importante:</b> quem já tinha o app na Tela de Início precisa <b>remover e adicionar de novo</b>. O ícone antigo não recebe notificação.', true) + '</td></tr>\n' +
      '<tr><td>' + iphone + '</td></tr>\n' +
      '<tr><td>' + android + '</td></tr>\n' +
      '<tr><td>' + dica + '</td></tr>\n' +
      '<tr><td>' + botao + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      '<tr><td align="center" style="padding:10px 16px 0;font-family:' + ff + ';">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';">🐰 República Tocah do Coelho</div>' +
      '<div style="margin-top:6px;font-size:12px;font-weight:600;line-height:1.5;color:' + TOCAH_COR.textSubtle + ';">Link do app: <a href="' + link + '" style="color:' + TOCAH_COR.primary + ';font-weight:800;">' + link.replace(/^https:\/\//, '') + '</a></div>' +
      '</td></tr>\n' +
      htmlEmailDocClose()
  );
}

/**
 * Coloca as imagens DENTRO do e-mail (anexadas inline): aparecem mesmo se o Gmail bloquear imagens
 * externas. Troca cada URL pelo cid da imagem baixada; se alguma não baixar, fica a URL mesmo.
 */
function comImagensDentro_(html) {
  var fontes = { logo: LOGO_URL, galera: AVISO_FOTO_CASA_URL, celular: AVISO_CELULAR_URL };
  var inline = {};
  Object.keys(fontes).forEach(function (id) {
    var url = fontes[id];
    if (!url || html.indexOf(url) < 0) return;
    try {
      var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
      if (r.getResponseCode() !== 200) return;
      inline[id] = r.getBlob().setName(id + (/png/i.test(r.getHeaders()['Content-Type'] || '') ? '.png' : '.jpg'));
      html = html.split('src="' + url + '"').join('src="cid:' + id + '"');
    } catch (e) {}
  });
  return { html: html, inlineImages: inline };
}

var ASSUNTO_AVISO_ATUALIZACAO = '🐰 App novo da Tocah: notificações no celular (reinstale em 1 minuto)';

/** Manda só para você (quem está rodando o script). */
function testeAvisoAtualizacao() {
  var eu = Session.getActiveUser().getEmail() || (getListaMoradores(true).filter(function (m) { return normNome_(m.nome) === 'GUILHERME'; })[0] || {}).email;
  var m = comImagensDentro_(montarHtmlAvisoAtualizacao_('GUILHERME'));
  enviarEmail_({ to: eu, subject: '[TESTE] ' + ASSUNTO_AVISO_ATUALIZACAO, htmlBody: m.html, inlineImages: m.inlineImages, push: false });
  try {
    SpreadsheetApp.getUi().alert('Teste enviado para ' + eu + '.');
  } catch (e) {}
}

/** Manda para todos os moradores. Só uma vez (se rodar de novo, pergunta antes). */
function enviarAvisoAtualizacao() {
  var props = PropertiesService.getScriptProperties();
  var ui = null;
  try {
    ui = SpreadsheetApp.getUi();
  } catch (e) {}
  if (props.getProperty('avisoAtualizacaoPush') && ui) {
    var r = ui.alert('Esse aviso já foi enviado em ' + props.getProperty('avisoAtualizacaoPush') + '. Mandar de novo?', ui.ButtonSet.YES_NO);
    if (r !== ui.Button.YES) return;
  }
  var enviados = [];
  getListaMoradores().forEach(function (m) {
    if (!m.email) return;
    var mail = comImagensDentro_(montarHtmlAvisoAtualizacao_(m.nome));
    enviarEmail_({ to: m.email, subject: ASSUNTO_AVISO_ATUALIZACAO, htmlBody: mail.html, inlineImages: mail.inlineImages, push: false });
    enviados.push(nomeCurto_(m.nome));
  });
  props.setProperty('avisoAtualizacaoPush', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM HH:mm'));
  registrarLog('Aviso do app novo', 'Enviado para ' + enviados.join(', '));
  if (ui) ui.alert('✅ Aviso enviado para ' + enviados.join(', ') + '.');
}

/* ---------- E-mail curto: reinstalar o app (correção do toque deslocado no iPhone) ---------- */

var ASSUNTO_REINSTALAR = '🐰 App da Tocah: reinstale para pegar a versão corrigida';

function montarHtmlReinstalar_() {
  var ff = htmlEmailFontStack();
  var link = APP_URL || 'https://guidelluca.github.io/tocah-do-coelho-app/';
  var botao = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px;border-collapse:separate;"><tr>' +
      '<td align="center" style="border-radius:16px;background-color:' + TOCAH_COR.primary + ';">' +
      '<a href="' + link + '" style="display:block;padding:15px 18px;font-family:' + ff +
      ';font-size:15px;font-weight:900;color:#FFFFFF;text-decoration:none;border-radius:16px;">Abrir o app no Safari 🐰</a></td></tr></table>\n';
  var oQueRolou = htmlEmailCard_(
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';margin:0 0 8px;">O que rolou</div>' +
      '<div style="font-family:' + ff + ';font-size:14px;font-weight:600;line-height:1.55;color:' + TOCAH_COR.text + ';">' +
      'No iPhone com o app na Tela de Início, os toques ficaram deslocados: você tocava num lugar e o app entendia o de cima ' +
      '(ex.: escolhia seu nome e abria o de outro morador). <b>Já está corrigido</b>, só falta reinstalar o ícone.</div>');
  var iphone = htmlPassosAtualizacao_('📱', 'iPhone: reinstale em 1 minuto', [
    'Segure o ícone do coelho → <b>Remover app</b> → <b>Remover da Tela de Início</b>.',
    'Abra o link no <b>Safari</b> (botão aqui embaixo).',
    '<b>Compartilhar</b> → <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.',
    'Abra pelo ícone novo, escolha seu nome e ative as notificações.',
  ]);
  var android = htmlEmailCard_(
      '<div style="font-family:' + ff + ';font-size:14px;font-weight:600;line-height:1.55;color:' + TOCAH_COR.textMuted + ';">' +
      '<b style="color:' + TOCAH_COR.text + ';">🤖 Android:</b> não teve o problema, não precisa fazer nada. ' +
      '<b style="color:' + TOCAH_COR.text + ';">Nada se perde:</b> os dados ficam na planilha.</div>');
  return (
      htmlEmailDocOpen('Já corrigimos o toque deslocado no iPhone. Reinstale o ícone do app em 1 minuto.') +
      htmlEmailHeroRoxo('Reinstale o app da casa', '🔧 Corrigido! Quem usa iPhone só precisa reinstalar o ícone.', true, 'República Tocah do Coelho') +
      htmlEmailCorpoAbre() +
      '<tr><td>' + oQueRolou + '</td></tr>\n' +
      '<tr><td>' + iphone + '</td></tr>\n' +
      '<tr><td>' + botao + '</td></tr>\n' +
      '<tr><td>' + android + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      '<tr><td align="center" style="padding:10px 16px 0;font-family:' + ff + ';">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';">🐰 República Tocah do Coelho</div>' +
      '<div style="margin-top:6px;font-size:12px;font-weight:600;color:' + TOCAH_COR.textSubtle + ';">' + link.replace(/^https:\/\//, '') + '</div></td></tr>\n' +
      htmlEmailDocClose()
  );
}

function testeAvisoReinstalar() {
  var eu = Session.getActiveUser().getEmail() || (getListaMoradores(true).filter(function (m) { return normNome_(m.nome) === 'GUILHERME'; })[0] || {}).email;
  var m = comImagensDentro_(montarHtmlReinstalar_());
  enviarEmail_({ to: eu, subject: '[TESTE] ' + ASSUNTO_REINSTALAR, htmlBody: m.html, inlineImages: m.inlineImages, push: false });
  try {
    SpreadsheetApp.getUi().alert('Teste enviado para ' + eu + '.');
  } catch (e) {}
}

function enviarAvisoReinstalar() {
  var enviados = [];
  getListaMoradores().forEach(function (m) {
    if (!m.email) return;
    var mail = comImagensDentro_(montarHtmlReinstalar_());
    enviarEmail_({ to: m.email, subject: ASSUNTO_REINSTALAR, htmlBody: mail.html, inlineImages: mail.inlineImages, push: false });
    enviados.push(nomeCurto_(m.nome));
  });
  registrarLog('Aviso reinstalar app', 'Enviado para ' + enviados.join(', '));
  try {
    SpreadsheetApp.getUi().alert('✅ Enviado para ' + enviados.join(', ') + '.');
  } catch (e) {}
}
