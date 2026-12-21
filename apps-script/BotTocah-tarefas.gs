/**
 * BOT TOCAH — RODÍZIO DE TAREFAS
 * E-mails e painéis no visual do app · escala publicada no app (aba EscalaApp)
 * Lembretes pulam quem já marcou a tarefa no app (aba TarefasFeed)
 *
 * MENU "Bot Tarefas": este arquivo NÃO tem onOpen() de propósito, para não brigar com o onOpen()
 * do Bot Tocah (gastos/aluguel) no mesmo projeto. Na 1ª vez, no editor do Apps Script, escolha a
 * função  instalarMenuBotTarefas  na lista lá em cima e clique em Executar. Depois o menu aparece
 * sozinho toda vez que a planilha abrir (gatilho "Ao abrir").
 */

/** Faixa roxa escura do topo dos e-mails, como imagem: o Gmail no modo noturno não altera imagens. */
const FAIXA_EMAIL_URL = 'https://guidelluca.github.io/tocah-do-coelho-app/email/faixa-tocah.png';
const LOGO_URL = 'https://lh3.googleusercontent.com/d/1K-KUlO4ZNy5TFz1YIsVh__uxICixnkBS';

/** Roda uma vez pelo editor: liga o gatilho "Ao abrir" que cria o menu Bot Tarefas. */
function instalarMenuBotTarefas() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'abrirMenuBotTarefas') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('abrirMenuBotTarefas').forSpreadsheet(ss).onOpen().create();
  try {
    abrirMenuBotTarefas();
    ss.toast('Menu Bot Tarefas instalado. Ele aparece sempre que a planilha abrir.', 'Bot Tarefas', 8);
  } catch (e) {}
}

/** Cria o menu Bot Tarefas (chamado pelo gatilho "Ao abrir"). */
function abrirMenuBotTarefas() {
  try {
    atualizarAbaPainelMes();
  } catch (e) {}

  var ui = SpreadsheetApp.getUi();

  var escala = ui.createMenu('Escala da semana (e-mail)')
      .addItem('Enviar para todos', 'rodizioTarefasTocah')
      .addSeparator();
  (function () { try { return getListaMoradores(true); } catch (e) { return []; } })().forEach(function (m) {
    escala.addItem('Enviar só para ' + m.nome, 'enviarIndividual_' + m.nome.replace(/\s/g, ''));
  });

  var apresentacao = ui.createMenu('Como funcionam as tarefas (e-mail)')
      .addItem('🧪 Teste: mandar só para mim', 'enviarApresentacaoTarefasTESTE')
      .addItem('Enviar para o Felipe', 'enviarApresentacao_FELIPE')
      .addItem('Enviar para todos', 'enviarApresentacaoTarefasTodos')
      .addSeparator();
  (function () { try { return getListaMoradores(true); } catch (e) { return []; } })().forEach(function (m) {
    apresentacao.addItem('Enviar só para ' + m.nome, 'enviarApresentacao_' + m.nome.replace(/\s/g, ''));
  });
  apresentacao.addSeparator().addItem('Abrir o descritivo das tarefas', 'abrirDescritivoTarefas');

  var banheirao = ui.createMenu('Banheirão (e-mail)')
      .addItem('Enviar escala do banheirão', 'rodizioBanheiraoTocah')
      .addItem('Lembrete do banheirão', 'lembreteBanheiraoTocah');

  var cobrancas = ui.createMenu('Cobranças (e-mail)')
      .addItem('Lembrete de multa (geral)', 'lembreteUltimoDiaTocah')
      .addItem('Conferir entregas e avaliação agora', 'tickAvaliacaoTocah')
      .addSeparator()
      .addItem('Manter servidor sempre acordado', 'ligarServidorSempreAcordado');

  var umaAUma = ui.createMenu('Automações uma a uma')
      .addItem('Ligar escala semanal (seg 8h)', 'configurarEnvioAutomaticoSegunda')
      .addItem('Desligar escala semanal', 'removerEnvioAutomatico')
      .addSeparator()
      .addItem('Ligar lembretes diários (8h)', 'configurarEnvioDiario')
      .addItem('Desligar lembretes diários', 'removerEnvioDiario')
      .addSeparator()
      .addItem('Ligar cobrança e avaliação (a cada 10 min)', 'instalarGatilhoAvaliacao')
      .addItem('Desligar cobrança e avaliação', 'removerGatilhoAvaliacao')
      .addSeparator()
      .addItem('Ligar atualização da escala no app (seg 1h e todo dia 7h)', 'instalarGatilhoEscalaApp')
      .addItem('Desligar atualização da escala no app', 'removerGatilhoEscalaApp')
      .addSeparator()
      .addItem('Ligar lembrete de domingo (18h)', 'configurarLembreteDomingo')
      .addItem('Desligar lembrete de domingo', 'removerLembreteDomingo')
      .addSeparator()
      .addItem('Ligar lembrete da máquina de lavar (todo dia 8h)', 'ligarLembretesMaquina')
      .addItem('Desligar lembrete da máquina de lavar', 'desligarLembretesMaquina');

  var paineis = ui.createMenu('Painéis')
      .addItem('Painel de ferramentas (barra lateral)', 'mostrarSidebarTarefas')
      .addItem('Escala do mês', 'mostrarPainelPrevisao')
      .addItem('Status da semana (quem já entregou)', 'mostrarStatusDaSemana')
      .addItem('Plano de notificações', 'mostrarPainelNotificacoes');

  var maquina = ui.createMenu('Escala da máquina de lavar')
      .addItem('Ver escala da máquina', 'mostrarEscalaMaquina')
      .addItem('Mandar o lembrete de hoje agora', 'lembreteMaquinaHojeManual')
      .addItem('Teste: mandar o lembrete de hoje só para mim', 'testeLembreteMaquina')
      .addSeparator()
      .addItem('Ligar lembrete da máquina (todo dia 8h)', 'ligarLembretesMaquina')
      .addItem('Desligar lembretes da máquina', 'desligarLembretesMaquina');

  var gastosMenu = ui.createMenu('Avisos de gastos (e-mail)')
      .addItem('Conferir gastos novos agora', 'verificarNovosGastosManual')
      .addItem('Teste: e-mail do último gasto só para mim', 'testeAvisoGasto')
      .addSeparator()
      .addItem('Ligar avisos de gastos', 'ligarAvisosGastos')
      .addItem('Desligar avisos de gastos', 'desligarAvisosGastos');

  var avisoApp = ui.createMenu('Aviso do app novo (e-mail)')
      .addItem('Teste: mandar só para mim', 'testeAvisoAtualizacao')
      .addItem('Mandar para todos os moradores', 'enviarAvisoAtualizacao')
      .addSeparator()
      .addItem('Reinstalar (correção do iPhone): teste só para mim', 'testeAvisoReinstalar')
      .addItem('Reinstalar (correção do iPhone): mandar para todos', 'enviarAvisoReinstalar');

  var rodizio = ui.createMenu('Rodízio')
      .addItem('Pular rodízio (geral)', 'alertaAvancarRodizio')
      .addItem('Pular só o banheirão', 'alertaAvancarBanheirao');

  var testesPush = ui.createMenu('🧪 Testes de notificação (só Guilherme)')
      .addItem('Mandar TODOS os formatos', 'testeTodasNotificacoes')
      .addSeparator()
      .addItem('Só finanças (gastos, acertos, contas, caixinha)', 'testeNotificacoesFinancas')
      .addItem('Só aluguel (planilha fechando, pagar, mês fechado)', 'testeNotificacoesAluguel')
      .addItem('Só tarefas (tarefa, lixo, máquina, escala)', 'testeNotificacoesTarefas')
      .addItem('Só casa (Nilde e feed)', 'testeNotificacoesCasa');

  var recibosMenu = ui.createMenu('🧾 Comprovantes do aluguel')
      .addItem('Enviar comprovantes pendentes agora', 'enviarRecibosAgora')
      .addItem('Ligar envio imediato (confirmação na hora)', 'ligarEnvioImediato')
      .addItem('Salvar no Drive da casa os documentos já enviados', 'arquivarRecibosEnviados')
      .addItem('Gerar comprovantes retroativos do ano (só Drive)', 'gerarComprovantesRetroativos')
      .addItem('Organizar o Drive da casa (prévia)', 'organizarDriveCasaPrevia')
      .addItem('Organizar o Drive da casa (executar)', 'organizarDriveCasa')
      .addItem('Prévia do comprovante deste mês (só para mim)', 'enviarPreviaComprovanteAgora')
      .addItem('Teste: comprovante da casa só para mim', 'testeComprovanteExemplo')
      .addItem('Teste: extrato anual (só para mim)', 'testeExtratoAnual')
      .addItem('Teste: recibo individual só para mim', 'testeReciboExemplo')
      .addSeparator()
      .addItem('Pix automático: simular com os e-mails do banco', 'testePixAutomatico')
      .addItem('Pix automático: verificar agora', 'verificarPixAgora');

  var ausenciasMenu = ui.createMenu('✈️ Ausências e suplentes')
      .addItem('Registrar ausência', 'abrirRegistroAusencia')
      .addItem('Alterar, encerrar ou cancelar ausência', 'abrirEncerrarAusencia')
      .addItem('Aplicar mudanças feitas na aba Ausencias', 'processarAusenciasComAviso')
      .addItem('Ver fila de suplência', 'mostrarFilaSuplencia');

  ui.createMenu('Bot Tarefas')
      .addSubMenu(ausenciasMenu)
      .addSubMenu(recibosMenu)
      .addSubMenu(testesPush)
      .addSubMenu(escala)
      .addSubMenu(apresentacao)
      .addSubMenu(banheirao)
      .addSubMenu(cobrancas)
      .addSubMenu(maquina)
      .addSubMenu(gastosMenu)
      .addSubMenu(avisoApp)
      .addSeparator()
      .addItem('Ligar tudo automático', 'ligarTudoAutomatico')
      .addItem('Desligar tudo automático', 'desligarTudoAutomatico')
      .addItem('Ver automações ligadas', 'verAutomacoes')
      .addSubMenu(umaAUma)
      .addSeparator()
      .addSubMenu(paineis)
      .addSubMenu(rodizio)
      .addSeparator()
      .addItem('Atualizar escala no app agora', 'publicarEscalaParaAppComAviso')
      .addItem('Abrir o app da casa', 'abrirAppDaCasa')
      .addToUi();
}

function mostrarSidebarTarefas() {
  var html = HtmlService.createHtmlOutput(getHtmlSidebar())
      .setTitle('🛠️ Ferramentas - Tarefas Tocah')
      .setWidth(320);
  SpreadsheetApp.getUi().showSidebar(html);
}

function getHtmlSidebar() {
  const moradores = getListaMoradores(true);
  const feitos = concluidasNoApp_();
  const atribuicoes = getAtribuicoesSemana();
  const feitosN = atribuicoes.filter(function (a) { return feitos[normNome_(a.morador.nome)]; }).length;
  var botoesIndividuais = moradores.map(function (m, i) {
    var cor = TOCAH_AVATAR[i % TOCAH_AVATAR.length];
    var ok = feitos[normNome_(m.nome)];
    return '<button onclick="run(this,\'enviarIndividualPorNome\',\'' + m.nome + '\',\'E-mail enviado para ' + m.nome + '\')">' +
        '<span style="display:inline-flex;align-items:center;gap:10px;width:100%">' +
        '<span class="av" style="width:28px;height:28px;font-size:13px;background:' + cor.bg + ';color:' + cor.fg + '">' + m.nome.charAt(0) + '</span>' +
        '<span class="grow">' + m.nome.charAt(0) + m.nome.slice(1).toLowerCase() + '</span>' +
        (ok ? '<span class="pill ok">✅</span>' : '<span class="pill wait">⏳</span>') + '</span></button>';
  }).join('');

  return htmlPainelDoc_(
      '<div class="hero"><div class="ov light">Tarefas da casa</div><div class="h1">Ferramentas Tocah</div>' +
      '<div class="sub">' + String(getPeriodoValidade()).replace('🗓️ ', '') + ' · ' + feitosN + '/' + atribuicoes.length + ' feitas no app</div></div>' +
      '<button class="primary" onclick="run(this,\'rodizioTarefasTocah\',null,\'Escala enviada pra todos!\')">📢 Enviar escala pra todos</button>' +
      '<button class="soft" onclick="google.script.run.mostrarStatusDaSemana()">✅ Status da semana</button>' +
      '<button class="soft" onclick="google.script.run.mostrarPainelPrevisao()">📅 Escala das próximas 4 semanas</button>' +
      '<button class="soft" onclick="window.open(\'' + APP_URL + '\',\'_blank\')">📱 Abrir o app da casa</button>' +
      '<div class="sec" style="margin-top:14px">Como funcionam as tarefas (e-mail)</div>' +
      '<button class="soft" onclick="run(this,\'enviarApresentacaoTarefasTESTE\',null,\'Teste enviado pra você!\')">🧪 Teste: mandar só para mim</button>' +
      '<button onclick="if(confirm(\'Mandar o e-mail Como funcionam as tarefas para o Felipe?\'))run(this,\'enviarApresentacao_FELIPE\',null,\'Enviado para o Felipe!\')">📘 Enviar para o Felipe</button>' +
      '<button onclick="run(this,\'enviarApresentacaoTarefasTodos\',null,\'Enviado para todos!\')">📘 Enviar para todos</button>' +
      '<div class="sec" style="margin-top:14px">Enviar só para</div>' + botoesIndividuais +
      '<div class="sec" style="margin-top:14px">Rodízio</div>' +
      '<button onclick="if(confirm(\'Avançar a escala geral em 1 semana?\'))run(this,\'avancarRodizioManualmente\',null,\'Rodízio avançado! O app já foi atualizado.\')">🔄 Pular rodízio geral</button>' +
      '<button class="danger" onclick="if(confirm(\'Avançar só o banheirão pra próxima pessoa?\'))run(this,\'avancarBanheiraoManualmente\',null,\'Banheirão avançado!\')">🚿 Pular só o banheirão</button>' +
      '<div class="sec" style="margin-top:14px">Lembretes</div>' +
      '<button onclick="run(this,\'lembreteUltimoDiaTocah\',null,\'Lembrete de multa enviado!\')">🚨 Lembrete de multa (geral)</button>' +
      '<button onclick="run(this,\'lembreteDomingoPendentes\',null,\'Lembrete enviado só pra quem falta!\')">⏰ Lembrar só quem falta marcar</button>' +
      '<div class="sec" style="margin-top:14px">Automações</div>' +
      '<button onclick="run(this,\'configurarEnvioAutomaticoSegunda\',null,\'Envio de segunda ligado!\')">⏰ Ligar envio de segunda (8h)</button>' +
      '<button onclick="run(this,\'configurarEnvioDiario\',null,\'Lembretes diários ligados!\')">📅 Ligar lembretes diários (8h)</button>' +
      '<button onclick="run(this,\'configurarLembreteDomingo\',null,\'Lembrete de domingo ligado!\')">🔔 Ligar lembrete de domingo (18h)</button>' +
      '<button onclick="run(this,\'instalarGatilhoEscalaApp\',null,\'Atualização automática do app ligada!\')">📱 Ligar atualização do app</button>' +
      '<button onclick="run(this,\'ligarTudoAutomatico\',null,\'Tudo automático ligado!\')">Ligar tudo automático</button>' +
      '<button class="soft" onclick="google.script.run.mostrarPainelNotificacoes()">🔔 Ver plano de notificações</button>' +
      '<div id="status" role="status"></div>' +
      '<script>' +
      'function msg(t,err){var el=document.getElementById("status");el.textContent=t;el.className=err?"err":"";el.style.display="block";clearTimeout(window._t);window._t=setTimeout(function(){el.style.display="none"},5000);}' +
      'function run(btn,fn,arg,ok){btn.disabled=true;var r=google.script.run.withSuccessHandler(function(){btn.disabled=false;msg("✅ "+ok)}).withFailureHandler(function(e){btn.disabled=false;msg("❌ "+(e&&e.message||e),true)});' +
      'arg===null?r[fn]():r[fn](arg);}' +
      '</script>'
  );
}

function getOffsetRotacao() {
  var props = PropertiesService.getDocumentProperties();
  var offset = props.getProperty('OFFSET_ROTACAO');
  return offset ? parseInt(offset, 10) : 0;
}

/** Pula o rodízio geral 1 semana (vale da semana atual em diante). */
function avancarRodizioManualmente() {
  var props = PropertiesService.getDocumentProperties();
  props.setProperty('RODIZIO_PULOS', String(getPulosRodizio_() + 1));
  atualizarAbaPainelMes();
}

function alertaAvancarRodizio() {
  var ui = SpreadsheetApp.getUi();
  if (
      ui.alert('🔄 Avançar Rodízio Geral', 'Tem certeza que deseja rotacionar TODOS os moradores?', ui.ButtonSet.YES_NO) ==
      ui.Button.YES
  ) {
    avancarRodizioManualmente();
    ui.alert('✅ Rodízio avançado com sucesso!');
  }
}

function getOffsetBanheirao() {
  var props = PropertiesService.getDocumentProperties();
  var offset = props.getProperty('OFFSET_BANHEIRAO');
  return offset ? parseInt(offset, 10) : 0;
}

/** Passa o banheirão para a próxima pessoa do grupo (vale da semana atual em diante). */
function avancarBanheiraoManualmente() {
  var props = PropertiesService.getDocumentProperties();
  props.setProperty('BANHEIRAO_PULOS', String(getPulosBanheirao_() + 1));
  atualizarAbaPainelMes();
}

function alertaAvancarBanheirao() {
  var ui = SpreadsheetApp.getUi();
  if (
      ui.alert(
          '🚿 Avançar SÓ Banheirão',
          'Tem certeza que deseja passar o banheirão para o próximo sem alterar as outras tarefas?',
          ui.ButtonSet.YES_NO
      ) == ui.Button.YES
  ) {
    avancarBanheiraoManualmente();
    ui.alert('✅ Banheirão avançado com sucesso!');
  }
}

function enviarIndividualPorNome(nome) {
  executarEnvioIndividual(false, nome);
}

/**
 * Moradores. Quem tem "inicio" (segunda-feira, AAAA-MM-DD) só entra na escala, nos e-mails da casa e nas
 * cobranças a partir dessa semana. getListaMoradores(true) devolve todo mundo (menu, previsões, apresentação).
 */
function getListaMoradores(incluirFuturos) {
  var todos = getListaMoradoresCompleta_();
  if (incluirFuturos) return todos;
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  return todos.filter(function (m) { return !m.inicio || m.inicio <= hoje; });
}

function getListaMoradoresCompleta_() {
  return [
    { nome: 'ALLAN', email: 'allanmlima16@gmail.com', tel: '5519994945961' },
    { nome: 'RAMON', email: 'ramondominguess01@gmail.com', tel: '5531994335366' },
    { nome: 'GUSTAVO', email: 'gustavolucena2015@gmail.com', tel: '5582996959438' },
    { nome: 'GUILHERME', email: 'guilhermedeluca75@gmail.com', tel: '5512988931752' },
    // TODO: coloque o telefone do Felipe (formato 55DDDNUMERO) para o link de WhatsApp funcionar.
    { nome: 'FELIPE', email: 'flpiresa@gmail.com', tel: '', inicio: '2026-11-23' }, // entra na casa em 23/11
  ];
}

/* =====================================================================
 * RODÍZIO (v2, nov/2026) · TODAS as tarefas giram, inclusive o lixo
 *
 * Semanas especiais (ESCALAS_ESPECIAIS), na transição do Vitor para o Felipe:
 *   09/11–15/11: como estava (o lixo era do Vitor, que saiu)
 *   16/11–22/11: 4 moradores; o Guilherme faz Quintal + Nilde e também o Lixo
 * A partir de 23/11 (Felipe na casa), toda segunda cada morador passa para a PRÓXIMA tarefa da
 * lista de getTarefasBase() (Quintal → Lavanderia → Cozinha → Sala → Lixo → Quintal...).
 * Em 5 semanas todo mundo passa por todas.
 * Semanas antes de 09/11 continuam com a regra antiga (só para a cobrança não mudar de dono).
 * ===================================================================== */

/** Semanas com escala fixa (segunda AAAA-MM-DD → morador: trechos das tarefas). Valem acima do rodízio. */
var ESCALAS_ESPECIAIS = {
  '2026-11-09': { ALLAN: ['QUINTAL'], RAMON: ['LAVANDERIA'], GUSTAVO: ['COZINHA'], GUILHERME: ['SALA'] },
  '2026-11-16': { ALLAN: ['LAVANDERIA'], RAMON: ['COZINHA'], GUSTAVO: ['SALA'], GUILHERME: ['QUINTAL', 'LIXO'] },
};
/** Antes desta segunda vale a regra antiga. */
var RODIZIO_LEGADO_ATE_MS = Date.parse('2026-11-09T00:00:00-03:00');
/** Rodízio de 5: começa nesta segunda, com esta escala (trecho do nome da área). */
var RODIZIO_ANCORA_MS = Date.parse('2026-11-23T00:00:00-03:00');
var RODIZIO_ANCORA_ESCALA = { ALLAN: 'COZINHA', RAMON: 'SALA', GUSTAVO: 'LIXO', GUILHERME: 'LAVANDERIA', FELIPE: 'QUINTAL' };
/** Banheirão: rodízio só entre estas pessoas, nesta ordem. Na semana de 09/11 era o Ramon. */
var BANHEIRAO_GRUPO = ['ALLAN', 'RAMON', 'GUSTAVO'];
var BANHEIRAO_ANCORA_MS = Date.parse('2026-11-09T00:00:00-03:00');
var BANHEIRAO_ANCORA = 'RAMON';

function segundaDaSemana_(offsetSemana) {
  return inicioSemanaSP_().getTime() + (offsetSemana || 0) * 7 * 86400000;
}

function semanasDesde_(ancoraMs, offsetSemana) {
  return Math.round((segundaDaSemana_(offsetSemana) - ancoraMs) / (7 * 86400000));
}

/** Semanas entre a semana pedida e o início do rodízio de 5 (0 = semana de 23/11/2026). */
function semanasDesdeAncora_(offsetSemana) {
  return semanasDesde_(RODIZIO_ANCORA_MS, offsetSemana);
}

/** Junta 2 tarefas numa só (ex.: Quintal + Nilde e Lixo na mesma semana). */
function juntarTarefas_(lista) {
  if (lista.length === 1) return Object.assign({}, lista[0]);
  return {
    area: lista.map(function (t) { return t.area; }).join(' + '),
    prazo: lista.every(function (t) { return /^DI[ÁA]RIO$/i.test(t.prazo); }) ? 'DIÁRIO' : lista[0].prazo,
    freq: lista.map(function (t) { return t.freq; }).join(' / '),
    desc: lista.map(function (t) { return '<b>' + nomeBonitoTarefa_(t.area) + ':</b> ' + t.desc; }).join('<br><br>'),
    // cada tarefa com o próprio prazo e frequência (o e-mail mostra uma por uma)
    partes: lista.reduce(function (acc, t) { return acc.concat(t.partes || [t]); }, []),
  };
}

function getPulosRodizio_() {
  return parseInt(PropertiesService.getDocumentProperties().getProperty('RODIZIO_PULOS') || '0', 10) || 0;
}

function getPulosBanheirao_() {
  return parseInt(PropertiesService.getDocumentProperties().getProperty('BANHEIRAO_PULOS') || '0', 10) || 0;
}

/** Regra antiga (até 15/11/2026): mantida só para semanas anteriores ao ponto de partida. */
function getSemanaRotativa() {
  const dataReferencia = new Date(2024, 0, 1);
  const hoje = new Date();
  const msPorSemana = 7 * 24 * 60 * 60 * 1000;
  return Math.floor((hoje.getTime() - dataReferencia.getTime()) / msPorSemana) + getOffsetRotacao();
}

/** Ordem do rodízio: cada semana o morador anda uma posição nesta lista. */
function getTarefasBase() {
  return [
    {
      area: 'QUINTAL + COELHA NILDE 🐰',
      prazo: 'DIÁRIO',
      freq: 'Quintal 2 em 2 dias / Nilde TODOS OS DIAS (2x)',
      desc:
          'Varrer toda a área externa e a lavanderia.<br><br>🥕 <b>ALIMENTAÇÃO DA NILDE:</b><br>• <b>Base (80%):</b> Feno de gramíneas à vontade (essencial para o desgaste dos dentes e digestão).<br>• <b>Manhã:</b> Feno novo + Folhas verdes escuras (rúcula, agrião, chicória).<br>• <b>Tarde/Noite:</b> Ração extrusada de qualidade (apenas 10-15% da dieta).<br>• <b>Água:</b> Trocar e manter fresca todo dia.<br>• <b>Atenção:</b> Petiscos como maçã (sem semente) e cenoura apenas 1 a 2 vezes por semana!',
    },
    {
      area: 'LAVANDERIA E PANOS',
      prazo: 'SEGUNDA-FEIRA',
      freq: 'Semanal',
      desc: 'Lavar todos os panos sujos. Limpar a lavanderia e varrer o chão.',
    },
    {
      area: 'COZINHA',
      prazo: 'DOMINGO',
      freq: 'Conforme demanda + diário',
      desc:
          'Limpar pia, fogão, trocar papel alumínio, limpar micro-ondas e filtro. Guardar louças sempre que o escorredor encher. O ralo da pia deve ser limpo todos os dias. Varrer e passar pano no chão até domingo.',
    },
    {
      area: 'SALA, CORREDOR E GARAGEM',
      prazo: 'DOMINGO',
      freq: 'Semanal',
      desc: 'Tirar lixos, destruir teias de aranha, varrer tudo, passar pano na TV/estante e organizar a bagunça.',
    },
    {
      area: 'LIXO',
      prazo: 'DIÁRIO',
      freq: 'Diária',
      desc: 'Retirar lixos, levar orgânico na lixeira e organizar os recicláveis no portão lateral.',
    },
  ];
}

function indiceTarefaPorTrecho_(tarefas, trecho) {
  for (var i = 0; i < tarefas.length; i++) if (tarefas[i].area.indexOf(trecho) !== -1) return i;
  return -1;
}

/** Regra antiga: 4 tarefas girando entre Allan, Ramon, Gustavo e Guilherme (o lixo era fixo). */
function getAtribuicoesLegado_(offsetSemana) {
  var legado = ['COZINHA', 'SALA', 'QUINTAL', 'LAVANDERIA'];
  var tarefas = getTarefasBase();
  var semana = getSemanaRotativa() + offsetSemana;
  var out = [];
  getListaMoradores(true).forEach(function (morador, i) {
    if (i >= legado.length) return; // o Felipe não existia nessas semanas
    var idx = indiceTarefaPorTrecho_(tarefas, legado[(i + semana) % legado.length]);
    out.push({ morador: morador, tarefa: Object.assign({}, tarefas[idx]) });
  });
  return out;
}

/** Escala do rodízio SEM as ausências (a versão com suplentes é getAtribuicoesSemana, no fim do arquivo). */
function getAtribuicoesSemanaBase_(offsetSemana) {
  if (offsetSemana === undefined) offsetSemana = 0;
  var segunda = segundaDaSemana_(offsetSemana);
  var tarefas = getTarefasBase();
  var todos = getListaMoradores(true);

  var chave = Utilities.formatDate(new Date(segunda + 12 * 3600000), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var especial = ESCALAS_ESPECIAIS[chave];
  if (especial) {
    return todos.filter(function (m) { return especial[m.nome]; }).map(function (m) {
      var lista = especial[m.nome].map(function (t) { return tarefas[indiceTarefaPorTrecho_(tarefas, t)]; });
      return { morador: m, tarefa: juntarTarefas_(lista) };
    });
  }
  if (segunda < RODIZIO_LEGADO_ATE_MS) return getAtribuicoesLegado_(offsetSemana);

  var passo = semanasDesdeAncora_(offsetSemana) + getPulosRodizio_();
  var usados = {};
  var atribuicoes = [];
  todos.forEach(function (morador, i) {
    if (morador.inicio && Date.parse(morador.inicio + 'T00:00:00-03:00') > segunda) return; // ainda não chegou
    var base = indiceTarefaPorTrecho_(tarefas, RODIZIO_ANCORA_ESCALA[morador.nome] || '');
    if (base < 0) base = i; // morador novo fora do ponto de partida: entra pela posição na lista
    var idx = (((base + passo) % tarefas.length) + tarefas.length) % tarefas.length;
    if (usados[idx]) registrarLog('ERRO rodízio', 'Duas pessoas com a mesma tarefa: confira RODIZIO_ANCORA_ESCALA.');
    usados[idx] = true;
    atribuicoes.push({ morador: morador, tarefa: Object.assign({}, tarefas[idx]) });
  });
  return atribuicoes;
}

/** Banheirão do rodízio SEM as ausências (a versão com suplentes é getBanheiraoSemana). */
function getBanheiraoSemanaBase_(offsetSemana) {
  if (offsetSemana === undefined) offsetSemana = 0;
  const moradores = getListaMoradores(true);
  var semanas = semanasDesde_(BANHEIRAO_ANCORA_MS, offsetSemana);
  var sorteadoNome;
  if (semanas < 0) {
    // regra antiga
    var semanaEfetivaBanheirao = getSemanaRotativa() + getOffsetBanheirao() + offsetSemana;
    sorteadoNome = BANHEIRAO_GRUPO[((semanaEfetivaBanheirao % BANHEIRAO_GRUPO.length) + BANHEIRAO_GRUPO.length) % BANHEIRAO_GRUPO.length];
  } else {
    var n = BANHEIRAO_GRUPO.length;
    var base = Math.max(0, BANHEIRAO_GRUPO.indexOf(BANHEIRAO_ANCORA));
    sorteadoNome = BANHEIRAO_GRUPO[(((base + semanas + getPulosBanheirao_()) % n) + n) % n];
  }
  for (var i = 0; i < moradores.length; i++) {
    if (moradores[i].nome === sorteadoNome) return moradores[i];
  }
  return null;
}

function getTarefaBanheirao() {
  return {
    area: 'BANHEIRÃO',
    prazo: 'DOMINGO',
    freq: 'Semanal (rotativo)',
    desc: 'Lavar vaso, pia, box, limpar ralo, espelho e chão.',
  };
}

function getPeriodoValidade(offsetSemana) {
  if (offsetSemana === undefined) offsetSemana = 0;
  const hoje = new Date();
  const diaSemana = hoje.getDay();
  const distSegunda = diaSemana === 0 ? 6 : diaSemana - 1;

  const dataSegunda = new Date(hoje);
  dataSegunda.setDate(hoje.getDate() - distSegunda + offsetSemana * 7);

  const dataDomingo = new Date(dataSegunda);
  dataDomingo.setDate(dataSegunda.getDate() + 6);

  function formatarData(d) {
    return (
        String(d.getDate()).padStart(2, '0') +
        '/' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '/' +
        d.getFullYear()
    );
  }
  return '🗓️ ' + formatarData(dataSegunda) + ' até ' + formatarData(dataDomingo);
}

function rodizioTarefasTocah() {
  executarEnvioGeral(false);
}

function rodizioBanheiraoTocah() {
  executarEnvioSoloBanheirao(false);
}

function lembreteBanheiraoTocah() {
  executarEnvioSoloBanheirao(true);
}

function lembreteUltimoDiaTocah() {
  executarEnvioGeral(true);
}

function executarEnvioSoloBanheirao(isLembrete) {
  garantirAusenciasAplicadas_();
  const banheiraoResp = getBanheiraoSemana();
  const tarefaBanheirao = getTarefaBanheirao();
  if (!banheiraoResp) {
    try {
      SpreadsheetApp.getUi().alert('❌ Não foi possível definir responsável pelo banheirão.');
    } catch (e) {}
    return;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const abaWhats = ss.getSheetByName('Envios WhatsApp');
  const dadosAba = abaWhats ? abaWhats.getDataRange().getValues() : [];
  const htmlBody = montarHtmlEmailApenasBanheirao(isLembrete, banheiraoResp, tarefaBanheirao);
  const todosEmails = getListaMoradores()
      .map(function (m) {
        return m.email;
      })
      .join(', ');
  const assunto = (isLembrete ? '🚨 ' : '🚿 ') + 'Banheirão Tocah — ' + (isLembrete ? 'Lembrete (multa)' : 'Esta semana');
  enviarEmail_({ to: todosEmails, subject: assunto, htmlBody: htmlBody });
  if (abaWhats) atualizarLinkWhatsBanheirao(banheiraoResp, tarefaBanheirao, isLembrete, abaWhats, dadosAba);
  try {
    SpreadsheetApp.getUi().alert('✅ Email do banheirão enviado para todos!');
  } catch (e) {}
}

function executarEnvioGeral(isLembrete, silencioso) {
  if (silencioso === undefined) silencioso = false;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const abaWhats = ss.getSheetByName('Envios WhatsApp');
  const dadosAba = abaWhats ? abaWhats.getDataRange().getValues() : [];
  const atribuicoes = atribuicoesComAjustes_(0);
  const banheiraoResp = getBanheiraoSemana();
  const tarefaBanheirao = getTarefaBanheirao();
  const emoji = isLembrete ? '🚨' : '📋';

  const status = isLembrete ? concluidasNoApp_() : null;
  const htmlBody = montarHtmlEmailUnico(atribuicoes, isLembrete, banheiraoResp, tarefaBanheirao, status);
  const assunto = emoji + (isLembrete ? ' Escala Tocah · fechamento da semana' : ' Escala Tocah · tarefas da semana');
  const todosEmails = getListaMoradores()
      .map(function (m) {
        return m.email;
      })
      .join(', ');

  enviarEmail_({ to: todosEmails, subject: assunto, htmlBody: htmlBody });
  registrarLog(isLembrete ? 'Lembrete de multa' : 'Escala da semana', 'Enviado para todos');

  atribuicoes.forEach(function (a) {
    atualizarLinkWhatsTarefa(a.morador, a.tarefa, isLembrete, abaWhats, dadosAba);
  });
  if (banheiraoResp && abaWhats) {
    atualizarLinkWhatsBanheirao(banheiraoResp, tarefaBanheirao, isLembrete, abaWhats, dadosAba);
  }

  if (!silencioso) {
    try {
      SpreadsheetApp.getUi().alert('✅ Email enviado para todos com a escala completa!');
    } catch (e) {}
  }
}

function atualizarLinkWhatsTarefa(morador, tarefa, isLembrete, aba, dadosAba) {
  if (!aba) return;
  const textoWhats =
      (isLembrete ? '🚨 *Fechamento da semana · Tocah*' : '📋 *Escala da semana · Tocah*') +
      '\n\nOi, ' + morador.nome.charAt(0) + morador.nome.slice(1).toLowerCase() + '! Sua tarefa:' +
      '\n📍 *' + nomeBonitoTarefa_(tarefa.area) + '*' +
      '\n⏰ ' + prazoBonito_(tarefa.prazo) + ' · ' + tarefa.freq +
      '\n\n📝 ' + limparHtmlEscala_(tarefa.desc) +
      '\n\n📱 Escala e avisos no app: ' + APP_URL;
  const linkWhats = 'https://api.whatsapp.com/send?phone=' + morador.tel + '&text=' + encodeURIComponent(textoWhats);
  for (var j = 1; j < dadosAba.length; j++) {
    if (dadosAba[j][0] && dadosAba[j][0].toString().toUpperCase().indexOf(morador.nome) !== -1) {
      aba.getRange(j + 1, 7).setFormula('=HYPERLINK("' + linkWhats + '"; "📱 Link Tarefa")');
      break;
    }
  }
}

function atualizarLinkWhatsBanheirao(morador, tarefa, isLembrete, aba, dadosAba) {
  if (!aba) return;
  const textoWhats =
      (isLembrete ? '🚨 *Banheirão · último aviso*' : '🚿 *Banheirão da semana · Tocah*') +
      '\n\n' + morador.nome.charAt(0) + morador.nome.slice(1).toLowerCase() + ', o banheirão é seu nesta semana!' +
      '\n⏰ ' + prazoBonito_(tarefa.prazo) +
      '\n📝 ' + limparHtmlEscala_(tarefa.desc) +
      '\n\nApp da casa: ' + APP_URL;
  const linkWhats = 'https://api.whatsapp.com/send?phone=' + morador.tel + '&text=' + encodeURIComponent(textoWhats);
  for (var k = 1; k < dadosAba.length; k++) {
    if (dadosAba[k][0] && dadosAba[k][0].toString().toUpperCase().indexOf(morador.nome) !== -1) {
      aba.getRange(k + 1, 8).setFormula('=HYPERLINK("' + linkWhats + '"; "🚿 Link Banheirão")');
      break;
    }
  }
}

function executarEnvioIndividual(isLembrete, nomeEspecifico) {
  const atribuicoes = atribuicoesComAjustes_(0);
  const morador = getListaMoradores(true).find(function (m) {
    return m.nome === nomeEspecifico;
  });
  if (!morador) {
    try { SpreadsheetApp.getUi().alert('❌ Morador não encontrado!'); } catch (e) {}
    throw new Error('Morador não encontrado: ' + nomeEspecifico);
  }
  const status = isLembrete ? concluidasNoApp_() : null;
  const htmlBody = montarHtmlEmailUnico(atribuicoes, isLembrete, getBanheiraoSemana(), getTarefaBanheirao(), status);
  enviarEmail_({ to: morador.email, subject: '📋 Escala Tocah · tarefas da semana', htmlBody: htmlBody });
  registrarLog('Escala individual', 'Enviado para ' + nomeEspecifico);
  try { SpreadsheetApp.getUi().alert('✅ E-mail enviado para ' + nomeEspecifico); } catch (e) {}
}

function enviarIndividual_ALLAN() {
  executarEnvioIndividual(false, 'ALLAN');
}
function enviarIndividual_RAMON() {
  executarEnvioIndividual(false, 'RAMON');
}
function enviarIndividual_GUSTAVO() {
  executarEnvioIndividual(false, 'GUSTAVO');
}
function enviarIndividual_GUILHERME() {
  executarEnvioIndividual(false, 'GUILHERME');
}
function enviarIndividual_FELIPE() {
  executarEnvioIndividual(false, 'FELIPE');
}

function configurarEnvioAutomaticoSegunda() {
  removerEnvioAutomatico(true);
  ScriptApp.newTrigger('enviarEscalaAutomaticaSegunda').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
  try {
    SpreadsheetApp.getUi().alert('✅ Semanal ativado (Seg 8h)!');
  } catch (e) {}
}

function removerEnvioAutomatico(silencioso) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarEscalaAutomaticaSegunda') ScriptApp.deleteTrigger(t);
  });
  if (!silencioso) {
    try {
      SpreadsheetApp.getUi().alert('✅ Desativado.');
    } catch (e) {}
  }
}

function enviarEscalaAutomaticaSegunda() {
  try {
    publicarEscalaParaApp();
  } catch (e) {}
  executarEnvioGeral(false, true);
}

function configurarEnvioDiario() {
  removerEnvioDiario(true);
  ScriptApp.newTrigger('enviarNotificacoesDiarias').timeBased().everyDays(1).atHour(8).create();
  try {
    SpreadsheetApp.getUi().alert('✅ Lembretes diários ativados para as 8h da manhã todos os dias!');
  } catch (e) {}
}

function removerEnvioDiario(silencioso) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarNotificacoesDiarias') ScriptApp.deleteTrigger(t);
  });
  if (!silencioso) {
    try {
      SpreadsheetApp.getUi().alert('✅ Lembretes diários desativados.');
    } catch (e) {}
  }
}

function enviarNotificacoesDiarias() {
  const atribuicoes = atribuicoesComAjustes_(0);
  const banheiraoResp = getBanheiraoSemana();
  const tarefaBanheirao = getTarefaBanheirao();
  const ligada = avaliacaoLigada_();
  const feitos = ligada ? concluidasNoApp_() : {};

  // Segunda já tem o e-mail da escala às 8h: não manda o diário junto.
  const ehSegunda = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'u') === '1';
  const temSemanal = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'enviarEscalaAutomaticaSegunda';
  });
  if (ehSegunda && temSemanal) {
    // O lixo é todo dia: na segunda quem está com ele recebe ao menos a notificação no celular.
    var doLixo = atribuicoes.filter(function (a) { return ehLixo_(a.tarefa); }).map(function (a) { return a.morador.nome; });
    if (doLixo.length) pushApp_(doLixo, 'tarefas', '🗑️ Lixo de hoje', 'Tirar o lixo hoje: orgânico na lixeira e recicláveis no portão lateral.', 'Tarefas', 'lixo-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'));
    registrarLog('Lembretes diários', 'Pulado: segunda já tem o e-mail da escala.' + (doLixo.length ? ' Lixo no celular: ' + doLixo.join(', ') : ''));
    return;
  }

  var enviados = [];
  var pulados = [];

  // Com a régua de cobrança ligada (gatilho de hora em hora), quem está perto do prazo
  // ou atrasado recebe os avisos dela — o diário simples não sai junto.
  var reguaAtiva = ligada && ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tickAvaliacaoTocah'; });
  var feitosAnt = reguaAtiva && cicloKey_(-1) >= avaliacaoInicio_() ? concluidasNoApp_(-1) : null;
  var estado = reguaAtiva ? estadoAvaliacaoDoApp_() : null;

  atribuicoes.forEach(function (a) {
    if (feitos[normNome_(a.morador.nome)] && !tarefaDiaria_(a.tarefa)) {
      pulados.push(a.morador.nome);
      return;
    }
    var rAtual = estadoResidente_(estado, 0, a.morador.nome);
    if (rAtual && rAtual.status === 'dispensado') {
      pulados.push(a.morador.nome + ' (dispensado)');
      return;
    }
    var rAnt = estadoResidente_(estado, -1, a.morador.nome);
    var devendoAnt = feitosAnt && !feitosAnt[normNome_(a.morador.nome)] && !(rAnt && rAnt.status === 'dispensado');
    if (reguaAtiva && !feitos[normNome_(a.morador.nome)] && (temCobrancaHoje_(a, 0, estado) || devendoAnt)) {
      pulados.push(a.morador.nome + ' (régua)');
      return;
    }
    var descExtra = banheiraoResp && a.morador.nome === banheiraoResp.nome ? htmlEmailExtraBanheirao(tarefaBanheirao) : '';
    var htmlBody = montarHtmlLembreteDiario(a.morador.nome, a.tarefa.area, a.tarefa.freq, a.tarefa.desc, descExtra, a.tarefa.prazo);
    enviarEmail_({ to: a.morador.email, subject: 'Lembrete do dia · Tocah 🐰', htmlBody: htmlBody, push: pushDoLembrete_(a.tarefa) });
    enviados.push(a.morador.nome);
  });
  registrarLog('Lembretes diários', 'Enviados: ' + (enviados.join(', ') || '—') + (pulados.length ? ' · Já feitos no app: ' + pulados.join(', ') : ''));
}

function mostrarPainelPrevisao() {
  var htmlContent = getHtmlPrevisaoMes();
  var html = HtmlService.createHtmlOutput(htmlContent)
      .setTitle('📅 Escala do Mês - República Tocah')
      .setWidth(850)
      .setHeight(600);
  SpreadsheetApp.getUi().showModalDialog(html, '📅 Visão Geral - Próximas 4 Semanas');
}

function getHtmlPrevisaoMes() {
  var blocos = '';
  for (var w = 0; w < 4; w++) {
    var periodo = String(getPeriodoValidade(w)).replace('🗓️ ', '');
    var atribuicoes = getAtribuicoesSemana(w);
    var banheirao = getBanheiraoSemana(w);
    var tiles = atribuicoes.map(function (a) {
      return '<div class="tile"><div class="ov">' + a.morador.nome + '</div><div class="tt">' + nomeBonitoTarefa_(a.tarefa.area) + '</div></div>';
    }).join('');
    if (banheirao) tiles += '<div class="tile b"><div class="ov">' + banheirao.nome + '</div><div class="tt">🚿 Banheirão</div></div>';
    blocos += '<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">' +
        '<div class="tt" style="font-size:15px">' + periodo + '</div>' + (w === 0 ? '<span class="pill pp">Semana atual</span>' : '') +
        '</div><div class="grid">' + tiles + '</div></div>';
  }
  return htmlPainelDoc_(
      '<div class="hero"><div class="ov light">Planejamento</div><div class="h1">Próximas 4 semanas</div>' +
      '<div class="sub">A semana atual é a mesma que aparece no app.</div></div>' + blocos);
}

function atualizarAbaPainelMes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const nomeAba = '📅 Escala do Mês';
  var aba = ss.getSheetByName(nomeAba);

  if (!aba) {
    aba = ss.insertSheet(nomeAba, 0);
  }
  aba.clear();

  aba.setColumnWidth(1, 220);
  aba.setColumnWidth(2, 130);
  aba.setColumnWidth(3, 160);
  aba.setColumnWidth(4, 160);
  aba.setColumnWidth(5, 130);
  aba.setColumnWidth(6, 120);
  aba.setColumnWidth(7, 140);

  aba
      .getRange('A1:G1')
      .merge()
      .setValue('🐰 REPÚBLICA TOCAH - PREVISÃO DE 4 SEMANAS')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setBackground('#4A148C')
      .setFontColor('white')
      .setFontSize(16)
      .setFontWeight('bold');
  aba.setRowHeight(1, 50);

  const headers = [
    '🗓️ PERÍODO DA SEMANA',
    '🍳 COZINHA',
    '📺 SALA/GARAGEM',
    '🥕 QUINTAL + NILDE',
    '🧺 LAVANDERIA',
    '🗑️ LIXO',
    '🚿 BANHEIRÃO',
  ];
  aba
      .getRange('A2:G2')
      .setValues([headers])
      .setBackground('#6A1B9A')
      .setFontColor('white')
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
  aba.setRowHeight(2, 40);

  var rowData = [];
  var bgColors = [];

  function moradorPorTrechoArea(atribs, trecho) {
    for (var i = 0; i < atribs.length; i++) {
      if (atribs[i].tarefa.area.indexOf(trecho) !== -1) return atribs[i].morador.nome;
    }
    return '-';
  }

  for (var w = 0; w < 4; w++) {
    var periodo = getPeriodoValidade(w);
    var atribuicoes = getAtribuicoesSemana(w);
    var banheirao = getBanheiraoSemana(w);

    if (w === 0) periodo = '⭐ ' + periodo.replace('🗓️ ', '') + ' (ATUAL)';

    var pCozinha = moradorPorTrechoArea(atribuicoes, 'COZINHA');
    var pSala = moradorPorTrechoArea(atribuicoes, 'SALA');
    var pQuintal = moradorPorTrechoArea(atribuicoes, 'QUINTAL');
    var pLavanderia = moradorPorTrechoArea(atribuicoes, 'LAVANDERIA');
    var pLixo = moradorPorTrechoArea(atribuicoes, 'LIXO');
    var pBanheirao = banheirao ? banheirao.nome : '-';

    rowData.push([periodo, pCozinha, pSala, pQuintal, pLavanderia, pLixo, pBanheirao]);

    var corLinha = w === 0 ? '#F2E7F9' : w % 2 === 0 ? '#F6F4FA' : '#FFFFFF';
    bgColors.push([corLinha, corLinha, corLinha, corLinha, corLinha, corLinha, '#FBE6E8']);
  }

  var dataRange = aba.getRange(3, 1, rowData.length, 7); // antes era 6 fixo e dava erro com 4 linhas
  dataRange.setValues(rowData);
  dataRange.setBackgrounds(bgColors);
  dataRange.setHorizontalAlignment('center').setVerticalAlignment('middle').setFontSize(11);

  for (var r = 3; r <= 6; r++) {
    aba.setRowHeight(r, 45);
  }

  aba.getRange('A1:G6').setBorder(true, true, true, true, true, true, '#E7E2EF', SpreadsheetApp.BorderStyle.SOLID);
  aba.getRange('A3:A6').setFontWeight('bold').setFontColor('#4A148C');
  aba.getRange('G3:G6').setFontColor('#951E28').setFontWeight('bold');

  aba.setHiddenGridlines(true);
  aba.setFrozenRows(2);

  // Mantém o app Tocah em dia sempre que o painel é atualizado (abrir planilha, pular rodízio etc.)
  try {
    publicarEscalaParaApp();
  } catch (e) {
    registrarLog('ERRO EscalaApp', String(e));
  }
}

function registrarLog(acao, detalhes) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const nomeAba = 'LOG_SISTEMA';
  var abaLog = ss.getSheetByName(nomeAba);

  if (!abaLog) {
    abaLog = ss.insertSheet(nomeAba);
    abaLog.appendRow(['DATA E HORA', 'AÇÃO', 'DETALHES']);
    abaLog
        .getRange('A1:C1')
        .setBackground('#4a148c')
        .setFontColor('white')
        .setFontWeight('bold')
        .setHorizontalAlignment('center');
    abaLog.setColumnWidth(1, 160);
    abaLog.setColumnWidth(2, 220);
    abaLog.setColumnWidth(3, 500);
    abaLog.setFrozenRows(1);
  }

  const agora = new Date();
  const dataFormatada = Utilities.formatDate(agora, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');

  abaLog.appendRow([dataFormatada, acao, detalhes]);
}

function mostrarPainelNotificacoes() {
  var html = HtmlService.createHtmlOutput(getHtmlPlanoNotificacoes())
      .setTitle('🔔 Plano de Notificações - Tocah')
      .setWidth(700)
      .setHeight(550);
  SpreadsheetApp.getUi().showModalDialog(html, '🔔 Acompanhamento de Notificações da Semana');
}

function getHtmlPlanoNotificacoes() {
  const triggers = ScriptApp.getProjectTriggers();
  function tem(fn) { return triggers.some(function (t) { return t.getHandlerFunction() === fn; }); }
  const temSemanal = tem('enviarEscalaAutomaticaSegunda');
  const temDiario = tem('enviarNotificacoesDiarias');
  const temDomingo = tem('lembreteDomingoPendentes');
  const temApp = tem('publicarEscalaParaApp');
  const temAvaliacao = tem('tickAvaliacaoTocah');

  const tz = 'America/Sao_Paulo';
  const agora = new Date();
  const ini = inicioSemanaSP_();
  const hojeKey = Utilities.formatDate(agora, tz, 'yyyy-MM-dd');
  const horaAgora = Number(Utilities.formatDate(agora, tz, 'H'));
  const nomes = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

  function tag(ativo, passou, hora) {
    if (!ativo) return '<span class="pill off">Desligado</span>';
    return passou ? '<span class="pill ok">Enviado</span>' : '<span class="pill wait">' + hora + '</span>';
  }

  var linhas = '';
  for (var i = 0; i < 7; i++) {
    var dia = new Date(ini.getTime() + i * 86400000 + 12 * 3600000);
    var key = Utilities.formatDate(dia, tz, 'yyyy-MM-dd');
    var passouDia = key < hojeKey;
    var ehHoje = key === hojeKey;
    var semanal = i === 0 ? tag(temSemanal, passouDia || (ehHoje && horaAgora >= 8), '8h') : '<span class="muted">—</span>';
    var diario = i === 0 && temSemanal ? '<span class="muted">no e-mail de segunda</span>' : tag(temDiario, passouDia || (ehHoje && horaAgora >= 8), '8h');
    var domingo = i === 6 ? tag(temDomingo, passouDia || (ehHoje && horaAgora >= 18), '18h') : '<span class="muted">—</span>';
    linhas += '<tr' + (ehHoje ? ' class="today"' : '') + '><td><b style="font-weight:900">' + nomes[i] + '</b> ' +
        Utilities.formatDate(dia, tz, 'dd/MM') + (ehHoje ? ' <span class="pill pp">Hoje</span>' : '') + '</td>' +
        '<td>' + semanal + '</td><td>' + diario + '</td><td>' + domingo + '</td></tr>';
  }

  return htmlPainelDoc_(
      '<div class="hero"><div class="ov light">Automações</div><div class="h1">Plano de notificações</div>' +
      '<div class="sub">Atualização do app: ' + (temApp ? 'ligada (seg 1h + todo dia 7h)' : 'desligada — ligue pelo menu') +
      ' · Avisos da avaliação: ' + (temAvaliacao ? 'de hora em hora' : 'desligados') + '</div></div>' +
      '<div class="card"><table><thead><tr><th>Dia</th><th>Escala</th><th>Diário</th><th>Só quem falta</th></tr></thead><tbody>' +
      linhas + '</tbody></table></div>' +
      '<div class="muted center">Lembretes diários e de domingo pulam quem já marcou a tarefa no app (tarefas diárias sempre recebem o diário).</div>'
  );
}

/* =====================================================================
 * CONEXÃO COM O APP TOCAH
 * Publica a escala da semana atual na aba "EscalaApp" (uma linha por morador).
 * O app lê essa aba. Não mexa no cabeçalho dela; o conteúdo é regravado sozinho.
 * ===================================================================== */

const ABA_ESCALA_APP = 'EscalaApp';

function limparHtmlEscala_(t) {
  return String(t || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
}

function publicarEscalaParaApp() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(ABA_ESCALA_APP) || ss.insertSheet(ABA_ESCALA_APP);

  try {
    processarAusencias_({ semPublicar: true }); // aplica ausências novas ou alteradas antes de publicar
  } catch (e) {
    registrarLog('ERRO ausências', String(e));
  }
  const atribuicoes = getAtribuicoesSemana(0);
  const banheirao = getBanheiraoSemana(0);
  const tarefaBanheirao = getTarefaBanheirao();
  const periodo = String(getPeriodoValidade(0)).replace('🗓️ ', '');
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  const linhas = [['periodo', 'morador', 'tarefa', 'prazo', 'frequencia', 'descricao', 'extra', 'extraDescricao', 'atualizadoEm']];
  atribuicoes.forEach(function (a) {
    const temBanheirao = banheirao && banheirao.nome === a.morador.nome;
    linhas.push([
      periodo,
      a.morador.nome,
      a.tarefa.area,
      a.tarefa.prazo || '',
      a.tarefa.freq || '',
      limparHtmlEscala_(a.tarefa.desc),
      temBanheirao ? tarefaBanheirao.area : '',
      temBanheirao ? limparHtmlEscala_(tarefaBanheirao.desc) : '',
      agora,
    ]);
  });

  aba.clearContents();
  aba.getRange(1, 1, linhas.length, linhas[0].length).setNumberFormat('@').setValues(linhas);
  aba.setFrozenRows(1);

  try {
    publicarCiclosEscala_();
  } catch (e) {
    registrarLog('ERRO CiclosEscala', String(e));
  }
}

function publicarEscalaParaAppComAviso() {
  publicarEscalaParaApp();
  try {
    SpreadsheetApp.getUi().alert('✅ Escala publicada! O app atualiza em até 2 minutos.');
  } catch (e) {}
}

function instalarGatilhoEscalaApp() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'publicarEscalaParaApp') ScriptApp.deleteTrigger(t);
  });
  // Segunda de madrugada (virada da semana) e todo dia antes dos lembretes das 8h.
  ScriptApp.newTrigger('publicarEscalaParaApp').timeBased()
      .onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(1).inTimezone('America/Sao_Paulo').create();
  ScriptApp.newTrigger('publicarEscalaParaApp').timeBased()
      .everyDays(1).atHour(7).inTimezone('America/Sao_Paulo').create();
  publicarEscalaParaApp();
  try {
    SpreadsheetApp.getUi().alert('✅ Atualização automática do app ligada (seg 1h + todo dia 7h).');
  } catch (e) {}
}


/* =====================================================================
 * E-MAILS · identidade visual do app Tocah
 * (mesmas cores, cantos arredondados, avatares e fontes pesadas do app)
 * ===================================================================== */

const APP_URL = 'https://guidelluca.github.io/tocah-do-coelho-app/';
/** Descritivo completo das tarefas (página publicada junto com o app). */
const GUIA_TAREFAS_URL = APP_URL + 'tarefas/';

// Visual dos e-mails das tarefas: sóbrio (faixa escura, fios finos, sem emojis), igual ao "Escala atualizada".
const TOCAH_COR = {
  bg: '#EFEEF2',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F6F9',
  text: '#1F1D24',
  textMuted: '#6E6A78',
  textSubtle: '#9A96A3',
  border: '#E7E4EC',
  primary: '#6A1B9A',
  primaryDark: '#241336',
  primarySoft: '#F5F0F9',
  onPrimarySoft: '#4B1A6E',
  dangerSoft: '#FBF1F2',
  onDangerSoft: '#8A2430',
  danger: '#A3313D',
  warningSoft: '#FAF6EE',
  onWarningSoft: '#6B4A12',
  successSoft: '#F0F6F2',
  onSuccessSoft: '#24583A',
  escuroSub: '#B9A9CC',
  escuroFio: '#3A2650',
};

const TOCAH_AVATAR = [
  { bg: '#ECE6F3', fg: '#4B2A6B' },
  { bg: '#E4ECF2', fg: '#24465E' },
  { bg: '#E5EFE8', fg: '#275238' },
  { bg: '#F3E7EA', fg: '#6B2A3A' },
  { bg: '#F3ECE2', fg: '#6A4A1F' },
];

function htmlEmailFontStack() {
  return 'Helvetica, Arial, sans-serif';
}

/** "SALA, CORREDOR E GARAGEM" -> "Sala, Corredor e Garagem" (como no app). */
function nomeBonitoTarefa_(valor) {
  var pequenas = ['E', 'DA', 'DE', 'DO', 'DAS', 'DOS', 'A', 'O'];
  return String(valor || '')
      .split(' ')
      .map(function (p, i) {
        if (!p) return p;
        var up = p.toUpperCase();
        if (i > 0 && pequenas.indexOf(up) !== -1) return p.toLowerCase();
        if (p !== up) return p;
        return p.charAt(0) + p.slice(1).toLowerCase();
      })
      .join(' ');
}

function prazoBonito_(prazo) {
  var p = String(prazo || '').trim();
  if (!p) return '';
  if (/^DI[ÁA]RIO$/i.test(p)) return 'Todo dia';
  return 'Até ' + p.toLowerCase();
}

function corAvatar_(nome) {
  var lista = getListaMoradores(true);
  var idx = -1;
  for (var i = 0; i < lista.length; i++) if (lista[i].nome === nome) idx = i;
  if (idx < 0) {
    idx = 0;
    for (var j = 0; j < String(nome).length; j++) idx = (idx + String(nome).charCodeAt(j)) % TOCAH_AVATAR.length;
  }
  return TOCAH_AVATAR[idx % TOCAH_AVATAR.length];
}


/** Monograma (inicial do morador) em quadrado de cantos suaves, sempre na mesma cor para cada um. */
function htmlEmailAvatar_(nome, tamanho) {
  var t = tamanho || 40;
  var c = corAvatar_(nome);
  var ini = String(nome || '?').trim().charAt(0).toUpperCase();
  return (
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>' +
      '<td width="' + t + '" height="' + t + '" align="center" valign="middle" style="width:' + t + 'px;height:' + t + 'px;border-radius:' + Math.max(4, Math.round(t * 0.2)) + 'px;' +
      'background-color:' + c.bg + ';color:' + c.fg + ';font-family:' + htmlEmailFontStack() + ';font-size:' + Math.round(t * 0.4) +
      'px;font-weight:bold;line-height:' + t + 'px;text-align:center;">' + ini + '</td></tr></table>'
  );
}

/** Rótulo pequeno (antes era "pílula"): caixa alta, cantos retos. */
function htmlEmailPill_(texto, bg, fg) {
  return (
      '<span style="display:inline-block;margin:0 6px 6px 0;padding:4px 8px;border-radius:2px;background-color:' + bg +
      ';color:' + fg + ';font-family:' + htmlEmailFontStack() + ';font-size:10px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;line-height:1.3;">' + texto + '</span>'
  );
}

function htmlLogoTarefas() {
  if (!LOGO_URL) return '';
  return '<img src="' + LOGO_URL + '" alt="" width="28" height="28" style="display:block;width:28px;height:28px;border-radius:50%;" />';
}

function htmlEmailDocOpen(preheaderTexto) {
  var pre = preheaderTexto ?
      '<div style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;max-height:0;overflow:hidden;mso-hide:all;">' +
      preheaderTexto + '</div>' : '';
  return (
      '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      '<meta name="color-scheme" content="light">\n<meta name="supported-color-schemes" content="light">\n</head>\n' +
      '<body style="margin:0;padding:0;background-color:' + TOCAH_COR.bg + ';-webkit-text-size-adjust:100%;">\n' + pre +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:' + TOCAH_COR.bg + ';border-collapse:collapse;">\n' +
      '<tr><td align="center" style="padding:28px 12px;">\n' +
      '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;background-color:#FFFFFF;">\n'
  );
}

function htmlEmailDocClose() {
  return '</table>\n</td></tr>\n</table>\n</body>\n</html>';
}

/** Cabeçalho: faixa escura com o nome da casa e o título do e-mail. */
/** Faixa escura com logo e nome da casa (imagem; se o e-mail bloquear imagens, fica o fundo roxo). */
function htmlEmailFaixaTopo_() {
  return '<tr><td style="background-color:#241336;padding:0;line-height:0;font-size:0;">' +
      '<img src="' + FAIXA_EMAIL_URL + '" width="600" alt="República Tocah do Coelho" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#ffffff;font-size:12px;"></td></tr>\n';
}

function htmlEmailHeroRoxo(tituloPrincipal, linhaSecundaria, tituloSemCaixaAlta, overline) {
  var ff = htmlEmailFontStack();
  if (/Tocah do Coelho/i.test(String(tituloPrincipal)) && linhaSecundaria) {
    // o nome da casa já está na faixa de cima: o título vira o assunto do e-mail
    tituloPrincipal = textoSemEmoji_(linhaSecundaria);
    linhaSecundaria = '';
  }
  var C = TOCAH_COR;
  return (
      htmlEmailFaixaTopo_() +
      '<tr><td style="background-color:#FFFFFF;padding:24px 32px 26px;border-bottom:1px solid ' + C.border + ';font-family:' + ff + ';">' +
      '<div style="font-size:11px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;color:' + C.primary + ';">' + (overline || 'Tarefas da casa') + '</div>' +
      '<div style="margin-top:8px;font-size:24px;line-height:1.25;color:' + C.text + ';">' + tituloPrincipal + '</div>' +
      (linhaSecundaria ? '<div style="margin-top:6px;font-size:14px;line-height:1.5;color:' + C.textMuted + ';">' + linhaSecundaria + '</div>' : '') +
      '</td></tr>\n'
  );
}

function htmlEmailHeroRose(tituloPrincipal, linhaSecundaria) {
  return htmlEmailHeroRoxo(tituloPrincipal, linhaSecundaria, true, 'Banheirão');
}

function htmlEmailCorpoAbre() {
  return '<tr><td style="padding:26px 32px 14px;font-family:' + htmlEmailFontStack() + ';">\n' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">\n';
}

function htmlEmailCorpoFecha() {
  return '</table>\n</td></tr>\n';
}

/** Bloco com fio fino. */
function htmlEmailCard_(conteudo, estiloExtra) {
  return (
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;border-collapse:separate;' +
      'background-color:' + TOCAH_COR.surface + ';border:1px solid ' + TOCAH_COR.border + ';' + (estiloExtra || '') + '">\n' +
      '<tr><td style="padding:16px 18px;font-family:' + htmlEmailFontStack() + ';">\n' + conteudo + '</td></tr></table>\n'
  );
}

function htmlEmailChipPeriodo(textoPeriodo) {
  var t = String(textoPeriodo || '').replace('🗓️ ', '');
  return '<div style="margin:0 0 12px;font-family:' + htmlEmailFontStack() + ';font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' + TOCAH_COR.textMuted + ';">Semana · ' + t + '</div>\n';
}

function htmlEmailChipPeriodoRose(textoPeriodo) {
  return htmlEmailChipPeriodo(textoPeriodo);
}

function htmlEmailLead(texto, isAlerta) {
  var ff = htmlEmailFontStack();
  if (isAlerta) {
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;border-collapse:collapse;background-color:' + TOCAH_COR.dangerSoft + ';border-left:3px solid ' + TOCAH_COR.danger + ';">' +
        '<tr><td style="padding:12px 16px;font-family:' + ff + ';font-size:14px;line-height:1.55;color:' + TOCAH_COR.onDangerSoft + ';">' + texto + '</td></tr></table>\n'
    );
  }
  return '<p style="margin:0 0 16px;font-family:' + ff + ';font-size:14px;line-height:1.65;color:' + TOCAH_COR.textMuted + ';">' + texto + '</p>\n';
}

/** Mantida por compatibilidade (linha rótulo/valor). */
function htmlEmailCampoCard(label, valor, corAccent, icone) {
  return (
      '<tr><td style="padding:9px 0;border-bottom:1px solid ' + TOCAH_COR.border + ';font-family:' + htmlEmailFontStack() + ';">' +
      '<span style="font-size:10px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' + TOCAH_COR.textMuted + ';">' + label + '</span><br>' +
      '<span style="font-size:14px;color:' + TOCAH_COR.text + ';">' + valor + '</span></td></tr>\n'
  );
}

function htmlEmailLinhaGradiente() {
  return '';
}

function htmlEmailDescricao_(desc, cor) {
  return '<div style="margin-top:12px;font-size:13px;line-height:1.6;color:' + (cor || TOCAH_COR.textMuted) + ';">' + desc + '</div>\n';
}

/** Quadro "Extra da semana" (banheirão junto da tarefa). */
function htmlEmailExtraBanheirao(tarefaBanheirao) {
  var cobrindo = '';
  try {
    var base = getBanheiraoSemanaBase_(0), atual = getBanheiraoSemana(0);
    if (base && atual && normNome_(base.nome) !== normNome_(atual.nome)) cobrindo = ' <span style="font-weight:normal;color:' + TOCAH_COR.textMuted + ';">· cobrindo ' + nomeCurto_(base.nome) + '</span>';
  } catch (e) {}
  return (
      '<div style="margin-top:14px;padding:12px 14px;border-left:3px solid ' + TOCAH_COR.primary + ';background-color:' + TOCAH_COR.surfaceAlt + ';">' +
      '<div style="font-size:13px;font-weight:bold;color:' + TOCAH_COR.text + ';">Extra da semana: ' +
      nomeBonitoTarefa_(tarefaBanheirao.area) + ' · ' + prazoBonito_(tarefaBanheirao.prazo).toLowerCase() + cobrindo + '</div>' +
      '<div style="margin-top:6px;font-size:13px;line-height:1.55;color:' + TOCAH_COR.textMuted + ';">' +
      tarefaBanheirao.desc + '</div></div>\n'
  );
}

/** Card do morador: monograma + nome + tarefa + rótulos de prazo/frequência + descrição. */
function htmlEmailCartaoMorador_(nome, tarefa, extraHtml, destaque, feitoEm) {
  var ff = htmlEmailFontStack();
  var topo =
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>\n' +
      '<td width="50" valign="top" style="width:50px;">' + htmlEmailAvatar_(nome, 36) + '</td>\n' +
      '<td valign="top" style="font-family:' + ff + ';">\n' +
      '<div style="font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' + TOCAH_COR.textMuted + ';">' + nomeCurto_(nome) + '</div>\n' +
      '<div style="margin-top:2px;font-size:17px;font-weight:bold;line-height:1.3;color:' + TOCAH_COR.text + ';">' + nomeBonitoTarefa_(tarefa.area).replace(/\s*🐰/, '') + '</div>\n' +
      '</td></tr></table>\n';
  var statusPill = '';
  if (feitoEm === false) statusPill = htmlEmailPill_('Falta marcar no app', TOCAH_COR.warningSoft, TOCAH_COR.onWarningSoft);
  else if (feitoEm) statusPill = htmlEmailPill_('Feita no app', TOCAH_COR.successSoft, TOCAH_COR.onSuccessSoft);
  if (tarefa.partes && tarefa.partes.length > 1) {
    // mais de uma tarefa na semana (ex.: cobrindo alguém): um bloco por tarefa, cada um com prazo e frequência
    var blocos = tarefa.partes.map(function (t, k) {
      return '<div style="margin-top:14px;padding-top:' + (k ? 14 : 0) + 'px;' + (k ? 'border-top:1px solid ' + TOCAH_COR.border + ';' : '') + '">' +
          '<div style="font-size:14px;font-weight:bold;color:' + TOCAH_COR.text + ';">' + nomeBonitoTarefa_(t.area).replace(/\s*🐰/, '') +
          (t.suplenciaDe ? ' <span style="font-size:12px;font-weight:normal;color:' + TOCAH_COR.textMuted + ';">· cobrindo ' + nomeCurto_(t.suplenciaDe) + '</span>' : '') + '</div>' +
          '<div style="margin-top:6px;">' + (t.prazo ? htmlEmailPill_(prazoBonito_(t.prazo), TOCAH_COR.primarySoft, TOCAH_COR.onPrimarySoft) : '') +
          (t.freq ? htmlEmailPill_(t.freq, TOCAH_COR.surfaceAlt, TOCAH_COR.textMuted) : '') + '</div>' +
          htmlEmailDescricao_(String(t.desc || '').replace(/^<b>Cobrindo [^<]*<\/b><br>/, '')).replace('margin-top:12px', 'margin-top:4px') + '</div>';
    }).join('');
    return htmlEmailCard_(topo + (statusPill ? '<div style="margin-top:10px;">' + statusPill + '</div>' : '') +
        '<div style="margin-top:6px;font-size:12px;color:' + TOCAH_COR.textMuted + ';">' + tarefa.partes.length + ' tarefas nesta semana</div>' + blocos + (extraHtml || ''),
        destaque ? 'border-left:3px solid ' + TOCAH_COR.primary + ';' : '');
  }
  var pills = '<div style="margin-top:10px;">' + statusPill +
      (tarefa.prazo ? htmlEmailPill_(prazoBonito_(tarefa.prazo), TOCAH_COR.primarySoft, TOCAH_COR.onPrimarySoft) : '') +
      (tarefa.freq ? htmlEmailPill_(tarefa.freq, TOCAH_COR.surfaceAlt, TOCAH_COR.textMuted) : '') +
      '</div>\n';
  return htmlEmailCard_(topo + pills + htmlEmailDescricao_(tarefa.desc) + (extraHtml || ''),
      destaque ? 'border-left:3px solid ' + TOCAH_COR.primary + ';' : '');
}

function htmlEmailCartaoTarefaRoxo(nome, tarefa) {
  return htmlEmailCartaoMorador_(nome, tarefa, '');
}

function htmlEmailCartaoBanheirao(nome, tarefa) {
  return htmlEmailCartaoMorador_(nome, tarefa, '', true);
}

function htmlEmailSeparadorBanheirao() {
  return '';
}

function htmlEmailCaixaMulta() {
  return (
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px;border-collapse:collapse;background-color:' + TOCAH_COR.surfaceAlt + ';border:1px solid ' + TOCAH_COR.border + ';">\n' +
      '<tr><td style="padding:14px 16px;font-family:' + htmlEmailFontStack() + ';font-size:13px;line-height:1.55;color:' + TOCAH_COR.textMuted + ';">' +
      '<b style="color:' + TOCAH_COR.text + ';">Regras da casa:</b> multa de R$&nbsp;60,00 para a caixinha ' +
      'em caso de descumprimento ou atraso recorrente nas tarefas combinadas.</td></tr></table>\n'
  );
}

function htmlEmailBotaoApp_() {
  if (!APP_URL) return '';
  return (
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px;border-collapse:collapse;"><tr>' +
      '<td style="background-color:' + TOCAH_COR.primary + ';">' +
      '<a href="' + APP_URL + '" style="display:inline-block;padding:12px 24px;font-family:' + htmlEmailFontStack() +
      ';font-size:13px;font-weight:bold;letter-spacing:.02em;color:#FFFFFF;text-decoration:none;">Abrir o app da casa</a></td></tr></table>\n'
  );
}

function htmlEmailRodape(textoRodape) {
  return (
      '<tr><td style="padding:4px 32px 30px;font-family:' + htmlEmailFontStack() + ';">' + htmlEmailBotaoApp_() + '</td></tr>\n' +
      '<tr><td style="padding:18px 32px;background-color:' + TOCAH_COR.surfaceAlt + ';border-top:1px solid ' + TOCAH_COR.border + ';font-family:' + htmlEmailFontStack() + ';font-size:11px;line-height:1.6;color:' + TOCAH_COR.textMuted + ';">' +
      (textoRodape || 'Mensagem automática das tarefas da República Tocah do Coelho, Campinas/SP. A escala também está no app. ' +
        '<a href="' + GUIA_TAREFAS_URL + '" style="color:' + TOCAH_COR.primary + ';text-decoration:none;">Como funcionam as tarefas</a>.') + '</td></tr>\n'
  );
}

function htmlEmailSpacer(px) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
      '<td style="font-size:0;line-height:0;height:' + px + 'px;">&nbsp;</td></tr></table>';
}

/* ---------- Montagem dos 3 e-mails ---------- */

function montarHtmlEmailUnico(atribuicoes, isLembrete, banheiraoResp, tarefaBanheirao, statusApp) {
  const periodo = getPeriodoValidade();
  const preheader = isLembrete ?
      'Prazo no fim da semana — confira o que falta na Tocah.' :
      'Escala da semana: quem cuida de cada área, prazos e o que fazer.';
  var intro = isLembrete ?
      'O prazo da semana está acabando. Confiram o que falta pra ninguém pagar multa:' :
      'Quem cuida de cada área nesta semana, até quando e o que fazer. A escala também fica no app da casa.';
  if (isLembrete && statusApp) {
    var faltam = atribuicoes.filter(function (a) { return !statusApp[normNome_(a.morador.nome)]; })
        .map(function (a) { return a.morador.nome.charAt(0) + a.morador.nome.slice(1).toLowerCase(); });
    intro = faltam.length ?
        'O prazo da semana está acabando. Ainda falta marcar no app: <b>' + faltam.join(', ') + '</b>.' :
        'Todo mundo já marcou a tarefa no app nesta semana. Valeu, galera! 🎉';
  }

  try {
    var fora = lerAusencias_().filter(function (x) { return x.status === 'ATIVA' && x.volta && diasForaNaSemana_(x, 0) >= SUPLENCIA_DIAS_MIN; });
    if (fora.length) {
      intro += '<br><br><b style="color:' + TOCAH_COR.text + ';">Fora nesta semana:</b> ' + fora.map(function (x) {
        return nomeCurto_(x.morador) + ' (' + dataBr_(x.saida) + ' a ' + dataBr_(x.volta) + ')';
      }).join(', ') + '. As tarefas deles estão com os suplentes abaixo; as que podem esperar ficam pausadas.';
    }
  } catch (e) {}

  var cards = '';
  atribuicoes.forEach(function (a) {
    var temB = banheiraoResp && banheiraoResp.nome === a.morador.nome && tarefaBanheirao;
    var feitoEm = statusApp ? (statusApp[normNome_(a.morador.nome)] || false) : undefined;
    cards += '<tr><td>' + htmlEmailCartaoMorador_(a.morador.nome, a.tarefa, temB ? htmlEmailExtraBanheirao(tarefaBanheirao) : '', false, feitoEm) + '</td></tr>\n';
  });

  return (
      htmlEmailDocOpen(preheader) +
      htmlEmailHeroRoxo('República Tocah do Coelho', isLembrete ? '🚨 Lembrete de fechamento da semana' : '📋 Tarefas da semana', false,
          isLembrete ? 'Lembrete' : 'Escala da semana') +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlEmailChipPeriodo(periodo) + htmlEmailLead(intro, isLembrete) + '</td></tr>\n' +
      (!isLembrete ? safePendentesSemanaPassada_() : '') +
      cards +
      '<tr><td>' + htmlEmailCaixaMulta() + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      htmlEmailRodape() +
      htmlEmailDocClose()
  );
}

function montarHtmlLembreteDiario(nomeMorador, areaResumo, freq, descHtml, extraBanheiraoHtml, prazo, ultimoDia) {
  const periodo = getPeriodoValidade();
  const atrasada = ultimoDia === 'atrasada';
  const preheader = atrasada ?
      'Sua tarefa da semana passada ainda não foi entregue no app. Dá até quarta 23h59.' :
      ultimoDia ?
      'Último dia da semana — falta marcar sua tarefa no app.' :
      'Oi, ' + nomeMorador + ' — sua tarefa de hoje na Tocah.';
  var tarefa = { area: areaResumo, prazo: prazo || '', freq: freq, desc: descHtml };
  return (
      htmlEmailDocOpen(preheader) +
      htmlEmailHeroRoxo('Oi, ' + nomeMorador.charAt(0) + nomeMorador.slice(1).toLowerCase() + '!',
          atrasada ? '⚠️ Tarefa da semana passada atrasada' : ultimoDia ? '⏰ Hoje é o último dia da semana' : 'Valeu por cuidar da casa 💜', true,
          atrasada ? 'Atraso' : ultimoDia ? 'Último dia' : 'Lembrete do dia') +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlEmailChipPeriodo(atrasada ? getPeriodoValidade(-1) : periodo) +
      htmlEmailLead(atrasada ?
          'Ainda não chegou a foto da sua tarefa da semana passada. Entregue no app até <b>quarta 23h59</b> — depois disso entra multa na Caixinha. O atraso em dias fica registrado.' :
          ultimoDia ?
          'Sua tarefa ainda não está marcada como feita no app. Se já fez, é só marcar; se não, ainda dá tempo:' :
          'Um toque rápido pra manter a rotina em dia. Essa é a sua tarefa da semana:', !!ultimoDia) + '</td></tr>\n' +
      '<tr><td>' + htmlEmailCartaoMorador_(nomeMorador, tarefa, extraBanheiraoHtml || '', true, ultimoDia ? false : undefined) + '</td></tr>\n' +
      '<tr><td>' + htmlEmailCaixaMulta() + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      htmlEmailRodape() +
      htmlEmailDocClose()
  );
}

function montarHtmlEmailApenasBanheirao(isLembrete, banheiraoResp, tarefaBanheirao) {
  const periodo = getPeriodoValidade();
  const preheader = isLembrete ? 'Último aviso: banheirão até domingo.' : 'Quem está no banheirão nesta semana.';
  const intro = isLembrete ?
      'Última chamada: o banheirão precisa estar em ordem até domingo. Multa de R$ 60,00, como combinado.' :
      'Escala do banheirão desta semana: prazo e o que fazer.';
  return (
      htmlEmailDocOpen(preheader) +
      htmlEmailHeroRose('República Tocah do Coelho', isLembrete ? '🚨 Lembrete de fechamento' : 'Rotina semanal da casa') +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlEmailChipPeriodoRose(periodo) + htmlEmailLead(intro, isLembrete) +
      htmlEmailCartaoBanheirao(banheiraoResp.nome, tarefaBanheirao) + '</td></tr>\n' +
      '<tr><td>' + htmlEmailCaixaMulta() + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      htmlEmailRodape() +
      htmlEmailDocClose()
  );
}


/* =====================================================================
 * STATUS DO APP · quem já marcou a tarefa como feita nesta semana
 * O app grava cada "concluí" na aba TarefasFeed (tipo "check").
 * ===================================================================== */

function normNome_(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
}

/** Segunda-feira 00:00 (horário de Brasília) da semana atual. */
function inicioSemanaSP_() {
  var agora = new Date();
  var diaSemana = Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'u')); // 1 = segunda ... 7 = domingo
  var hojeStr = Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd');
  var fuso = Utilities.formatDate(agora, 'America/Sao_Paulo', 'XXX') || '-03:00'; // segue o horário de verão se voltar
  var hoje0 = new Date(hojeStr + 'T00:00:00' + fuso);
  return new Date(hoje0.getTime() - (diaSemana - 1) * 24 * 60 * 60 * 1000);
}

/** { NOME: Date } de quem já entregou a tarefa pelo app (semana atual, ou outra com offsetSemanas = -1). */
function concluidasNoApp_(offsetSemanas) {
  var feitos = {};
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TarefasFeed');
    if (!aba || aba.getLastRow() < 1) return feitos;
    var ini = inicioSemanaSP_().getTime() + (offsetSemanas || 0) * 7 * 86400000;
    var fim = ini + 7 * 24 * 60 * 60 * 1000;
    var chave = cicloKey_(offsetSemanas || 0);
    var linhas = aba.getRange(1, 1, aba.getLastRow(), 4).getValues(); // ciclo | ts | tipo | quem
    linhas.forEach(function (l) {
      if (String(l[2]).toLowerCase() !== 'check') return;
      var ts = l[1] instanceof Date ? l[1] : new Date(String(l[1]));
      var ciclo = String(l[0] || '').trim();
      var daSemana = /^\d{4}-W\d{2}$/.test(ciclo) ? ciclo === chave : (!isNaN(ts.getTime()) && ts.getTime() >= ini && ts.getTime() < fim);
      if (!daSemana) return;
      var quem = normNome_(l[3]);
      if (quem) feitos[quem] = ts;
    });
  } catch (e) {
    registrarLog('ERRO status do app', String(e));
  }
  return feitos;
}

/** Semana em que a avaliação com foto começou (aba Config do app: avaliacaoInicio). */
function avaliacaoInicio_() {
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
    if (!aba) return '2026-W46';
    var linhas = aba.getDataRange().getValues();
    for (var i = 0; i < linhas.length; i++) if (String(linhas[i][0]).trim() === 'avaliacaoInicio') return String(linhas[i][1]).trim();
  } catch (e) {}
  return '2026-W46';
}

function ehLixo_(tarefa) {
  return normNome_((tarefa && tarefa.area) || '').indexOf('LIXO') !== -1;
}

/** Texto da notificação no celular do lembrete diário: a tarefa da pessoa, com o lixo em destaque. */
function pushDoLembrete_(tarefa) {
  var area = String((tarefa && tarefa.area) || '').trim();
  var r = resumoTarefa_(area);
  var nome = area.charAt(0) + area.slice(1).toLowerCase();
  if (ehLixo_(tarefa)) {
    var outra = normNome_(area).replace(/\s*\+?\s*LIXO\s*/, '').trim();
    return {
      titulo: '🗑️ Lixo de hoje' + (outra ? ' · e ' + nome.replace(/\s*\+?\s*lixo\s*/i, '') + ' na semana' : ''),
      corpo: 'Tirar o lixo hoje: orgânico na lixeira e recicláveis no portão lateral.',
      abrir: 'Tarefas',
      categoria: 'tarefas',
    };
  }
  return { titulo: r.icone + ' Sua tarefa: ' + nome, corpo: r.resumo || 'Toque para ver no app.', abrir: 'Tarefas', categoria: 'tarefas' };
}

function tarefaDiaria_(tarefa) {
  return /^DI[ÁA]RIO$/i.test(String((tarefa && tarefa.prazo) || '').trim());
}

/* =====================================================================
 * LEMBRETE AUTOMÁTICO DE DOMINGO · só para quem ainda não marcou no app
 * ===================================================================== */

function lembreteDomingoPendentes() {
  if (!avaliacaoLigada_()) return; // entrega com foto desligada
  if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tickAvaliacaoTocah'; })) {
    cobrancaTarefasTocah(); // a régua já cobre o domingo (hoje, 18h e 22h)
    return;
  }
  var atribuicoes = atribuicoesComAjustes_(0);
  var feitos = concluidasNoApp_();
  var banheiraoResp = getBanheiraoSemana();
  var tarefaBanheirao = getTarefaBanheirao();
  var pendentes = atribuicoes.filter(function (a) { return !feitos[normNome_(a.morador.nome)]; });
  if (!pendentes.length) {
    registrarLog('Lembrete de domingo', 'Ninguém pendente — todo mundo marcou no app 🎉');
    return;
  }
  pendentes.forEach(function (a) {
    var extra = banheiraoResp && banheiraoResp.nome === a.morador.nome ? htmlEmailExtraBanheirao(tarefaBanheirao) : '';
    var html = montarHtmlLembreteDiario(a.morador.nome, a.tarefa.area, a.tarefa.freq, a.tarefa.desc, extra, a.tarefa.prazo, true);
    enviarEmail_({ to: a.morador.email, subject: '⏰ Último dia · marque sua tarefa no app Tocah', htmlBody: html });
  });
  registrarLog('Lembrete de domingo', 'Enviado para: ' + pendentes.map(function (a) { return a.morador.nome; }).join(', '));
}

function configurarLembreteDomingo() {
  removerLembreteDomingo(true);
  ScriptApp.newTrigger('lembreteDomingoPendentes').timeBased()
      .onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(18).inTimezone('America/Sao_Paulo').create();
  try {
    SpreadsheetApp.getUi().alert('✅ Lembrete de domingo ligado (18h), só para quem ainda não marcou a tarefa no app.');
  } catch (e) {}
}

function removerLembreteDomingo(silencioso) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'lembreteDomingoPendentes') ScriptApp.deleteTrigger(t);
  });
  if (!silencioso) {
    try {
      SpreadsheetApp.getUi().alert('✅ Lembrete de domingo desligado.');
    } catch (e) {}
  }
}

/* =====================================================================
 * STATUS DA SEMANA NA PLANILHA (quem marcou no app)
 * ===================================================================== */

function mostrarStatusDaSemana() {
  var html = HtmlService.createHtmlOutput(getHtmlStatusSemana()).setWidth(460).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'Status da semana · Tocah');
}

function getHtmlStatusSemana() {
  var atribuicoes = getAtribuicoesSemana();
  var feitos = concluidasNoApp_();
  var banheiro = getBanheiraoSemana();
  var feitosN = 0;
  var linhas = atribuicoes.map(function (a, i) {
    var quando = feitos[normNome_(a.morador.nome)];
    if (quando) feitosN++;
    var cor = TOCAH_AVATAR[i % TOCAH_AVATAR.length];
    return '<div class="row">' +
        '<div class="av" style="background:' + cor.bg + ';color:' + cor.fg + '">' + a.morador.nome.charAt(0) + '</div>' +
        '<div class="grow"><div class="ov">' + a.morador.nome + (banheiro && banheiro.nome === a.morador.nome ? ' · 🚿 banheirão' : '') + '</div>' +
        '<div class="tt">' + nomeBonitoTarefa_(a.tarefa.area) + '</div></div>' +
        (quando ?
          '<span class="pill ok">✅ ' + Utilities.formatDate(quando, 'America/Sao_Paulo', "EEE HH'h'mm") + '</span>' :
          '<span class="pill wait">⏳ Pendente</span>') +
        '</div>';
  }).join('');
  var pct = Math.round((feitosN / Math.max(1, atribuicoes.length)) * 100);
  return htmlPainelDoc_(
      '<div class="hero"><div class="ov light">' + String(getPeriodoValidade()).replace('🗓️ ', '') + '</div>' +
      '<div class="h1">Status da semana</div>' +
      '<div class="sub">' + feitosN + ' de ' + atribuicoes.length + ' já marcaram no app</div>' +
      '<div class="bar"><div style="width:' + pct + '%"></div></div></div>' +
      '<div class="card">' + linhas + '</div>' +
      '<div class="muted center">Lido da aba TarefasFeed (o que o app grava quando alguém conclui).</div>'
  );
}

/* =====================================================================
 * VISUAL DOS PAINÉIS DA PLANILHA (sidebar e janelas) · igual ao app
 * ===================================================================== */

function htmlPainelCss_() {
  return (
      '<style>' +
      ':root{--bg:#F6F4FA;--sf:#FFFFFF;--alt:#F3EFF8;--tx:#1C1A26;--mu:#625D75;--su:#8F8AA3;--bd:#E7E2EF;' +
      '--p:#6A1B9A;--pd:#4A148C;--ps:#F2E7F9;--ops:#55137E;--ds:#FBE6E8;--ods:#951E28;--ws:#FCF0DA;--ows:#7A4700;--ss:#E4F4EA;--oss:#14663A}' +
      '@media (prefers-color-scheme:dark){:root{--bg:#110F17;--sf:#1B1924;--alt:#23202E;--tx:#F3F0FA;--mu:#B3ADC4;--su:#827C96;--bd:#2D2939;' +
      '--p:#C894EA;--pd:#4A148C;--ps:#2E2140;--ops:#E6CFF6;--ds:#3A1A20;--ods:#FFB3BA;--ws:#352813;--ows:#F8D49C;--ss:#17301F;--oss:#9BE6BA}}' +
      '*{box-sizing:border-box}body{margin:0;padding:14px;background:var(--bg);color:var(--tx);' +
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-weight:600}" +
      '.hero{border-radius:22px;padding:16px;margin-bottom:12px;color:#fff;background:linear-gradient(135deg,#6A1B9A,#4A148C)}' +
      '.ov{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--su)}.ov.light{color:rgba(255,255,255,.78)}' +
      '.h1{font-size:19px;font-weight:900;margin-top:2px}.sub{font-size:13px;margin-top:4px;color:rgba(255,255,255,.85)}' +
      '.bar{height:8px;border-radius:99px;background:rgba(255,255,255,.25);margin-top:10px;overflow:hidden}.bar div{height:100%;background:#fff;border-radius:99px}' +
      '.card{background:var(--sf);border:1px solid var(--bd);border-radius:20px;padding:12px 14px;margin-bottom:12px}' +
      '.sec{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--p);margin:4px 2px 8px}' +
      '.row{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--bd)}.row:last-child{border-bottom:0}' +
      '.av{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;flex:none}' +
      '.grow{flex:1;min-width:0}.tt{font-size:14px;font-weight:900}' +
      '.pill{display:inline-block;padding:5px 10px;border-radius:99px;font-size:11px;font-weight:800;white-space:nowrap}' +
      '.ok{background:var(--ss);color:var(--oss)}.wait{background:var(--ws);color:var(--ows)}.off{background:var(--ds);color:var(--ods)}.pp{background:var(--ps);color:var(--ops)}' +
      'button{width:100%;min-height:44px;border:0;border-radius:14px;padding:11px 14px;margin-bottom:8px;font:inherit;font-weight:800;font-size:13px;' +
      'cursor:pointer;text-align:left;background:var(--sf);color:var(--tx);border:1px solid var(--bd)}' +
      'button:hover{border-color:var(--p)}button.primary{background:var(--p);color:#fff;border-color:var(--p);text-align:center;font-weight:900}' +
      '@media (prefers-color-scheme:dark){button.primary{color:#1D0F29}}' +
      'button.soft{background:var(--ps);color:var(--ops);border-color:transparent}button.danger{background:var(--ds);color:var(--ods);border-color:transparent}' +
      'button:disabled{opacity:.6;cursor:wait}' +
      '.muted{font-size:12px;color:var(--su);line-height:1.45}.center{text-align:center}' +
      '#status{position:sticky;bottom:0;display:none;margin-top:8px;padding:12px 14px;border-radius:14px;font-size:13px;font-weight:800;background:var(--ss);color:var(--oss)}' +
      '#status.err{background:var(--ds);color:var(--ods)}' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}' +
      '.tile{background:var(--alt);border-radius:16px;padding:10px 12px}.tile.b{background:var(--ds)}.tile.b .tt,.tile.b .ov{color:var(--ods)}' +
      'table{width:100%;border-collapse:collapse}td,th{padding:10px 6px;border-bottom:1px solid var(--bd);font-size:13px;text-align:left}th{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--su)}' +
      'tr.today td{background:var(--ps)}' +
      '</style>'
  );
}

function htmlPainelDoc_(corpo) {
  return '<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8">' + htmlPainelCss_() + '</head><body>' + corpo + '</body></html>';
}

function abrirAppDaCasa() {
  var html = HtmlService.createHtmlOutput(htmlPainelDoc_(
      '<div class="hero"><div class="ov light">App da casa</div><div class="h1">Abrindo o app Tocah…</div></div>' +
      '<button class="primary" onclick="window.open(\'' + APP_URL + '\',\'_blank\');google.script.host.close()">Abrir o app 🐰</button>' +
      '<script>window.open(\'' + APP_URL + '\',\'_blank\');</script>')).setWidth(320).setHeight(190);
  SpreadsheetApp.getUi().showModalDialog(html, 'Tocah');
}


/* =====================================================================
 * AVALIAÇÃO SEMANAL DAS TAREFAS (app) · e-mails, histórico da escala e Drive
 * O app grava: entregas (TarefasFeed, tipo "check"), notas (AvaliacoesTarefas),
 * resultado (Desempenho), multas (MultasTarefas) e avisos pendentes (AvisosEmail).
 * Este script só manda os e-mails dos avisos e guarda as fotos no Drive.
 * ===================================================================== */

const BACKEND_URL = 'https://tocah-do-coelho-app.onrender.com/api';
const ABA_CICLOS_ESCALA = 'CiclosEscala';
const ABA_AVISOS = 'AvisosEmail';
const PASTA_AVALIACOES = 'Tocah · Avaliações das tarefas';

/** Ciclo (semana ISO "2026-W46") da semana atual + offset, no horário de Brasília. */
function cicloKey_(offsetSemanas) {
  var seg = new Date(inicioSemanaSP_().getTime() + (offsetSemanas || 0) * 7 * 86400000 + 12 * 3600000);
  var d = new Date(Date.UTC(seg.getUTCFullYear(), seg.getUTCMonth(), seg.getUTCDate()));
  var dia = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dia);
  var inicioAno = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  var semana = Math.ceil(((d - inicioAno) / 86400000 + 1) / 7);
  return d.getUTCFullYear() + '-W' + (semana < 10 ? '0' : '') + semana;
}

/** Guarda quem fez o quê em cada semana (o app usa para avaliar a semana passada). */
function publicarCiclosEscala_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_CICLOS_ESCALA);
  if (!aba) {
    aba = ss.insertSheet(ABA_CICLOS_ESCALA);
    aba.appendRow(['ciclo', 'morador', 'tarefa', 'extra', 'atualizadoEm']);
    aba.setFrozenRows(1);
  }
  var dados = aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, 5).getValues() : [];
  var agora = new Date().toISOString();
  [-1, 0].forEach(function (off) {
    var ciclo = cicloKey_(off);
    var jaTem = dados.some(function (r) { return String(r[0]) === ciclo; });
    if (off === -1 && jaTem) return; // semana passada nunca é reescrita
    var atrib = getAtribuicoesSemana(off);
    var banh = getBanheiraoSemana(off);
    var tb = getTarefaBanheirao();
    var novas = atrib.map(function (a) {
      return [ciclo, a.morador.nome, nomeBonitoTarefa_(a.tarefa.area), banh && banh.nome === a.morador.nome ? nomeBonitoTarefa_(tb.area) : '', agora];
    });
    if (jaTem) {
      // semana atual: atualiza as linhas (ex.: pulou o rodízio)
      for (var i = dados.length - 1; i >= 0; i--) {
        if (String(dados[i][0]) === ciclo) aba.deleteRow(i + 2);
      }
      dados = dados.filter(function (r) { return String(r[0]) !== ciclo; });
    }
    aba.getRange(aba.getLastRow() + 1, 1, novas.length, 5).setNumberFormat('@').setValues(novas);
    dados = dados.concat(novas);
  });
}

/** Foto de uma entrega (data URL direto ou PHOTO_REF dividido na aba TarefasFotos) → Blob. */
function fotoDaEntrega_(valor, nomeArquivo) {
  var dado = String(valor || '').trim();
  if (!dado) return null;
  if (dado.indexOf('PHOTO_REF:') === 0) {
    var id = dado.replace('PHOTO_REF:', '').trim();
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TarefasFotos');
    if (!aba || aba.getLastRow() < 1) return null;
    var colA = aba.getRange(1, 1, aba.getLastRow(), 1).getValues();
    var partes = [];
    for (var r = 0; r < colA.length; r++) {
      if (String(colA[r][0]).trim() !== id) continue;
      var row = aba.getRange(r + 1, 1, 1, 4).getValues()[0];
      partes.push({ idx: Number(row[1] || 0), chunk: String(row[3] || '') });
    }
    dado = partes.sort(function (a, b) { return a.idx - b.idx; }).map(function (p) { return p.chunk; }).join('');
  }
  var m = dado.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
  if (!m) return null;
  try {
    return Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nomeArquivo || 'foto.jpg');
  } catch (e) {
    return null;
  }
}

/** { NOME: [foto principal, fotos extras...] } das entregas do ciclo. */
function fotosDasEntregas_(ciclo) {
  var out = {};
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('TarefasFeed');
  if (!aba || aba.getLastRow() < 2) return out;
  var linhas = aba.getRange(2, 1, aba.getLastRow() - 1, 8).getValues();
  var principal = {};
  linhas.forEach(function (l) {
    if (String(l[0]) !== ciclo || String(l[2]).toLowerCase() !== 'check') return;
    var nome = normNome_(l[3]);
    if (principal[nome]) return;
    principal[nome] = String(l[1]);
    out[nome] = l[7] ? [l[7]] : [];
  });
  linhas.forEach(function (l) {
    if (String(l[0]) !== ciclo || String(l[2]).toLowerCase() !== 'check_photo' || !l[7]) return;
    var nome = normNome_(l[3]);
    if (principal[nome] && String(l[4]) === principal[nome]) out[nome].push(l[7]);
  });
  return out;
}

function nomeCurto_(n) {
  n = String(n || '');
  return n.charAt(0) + n.slice(1).toLowerCase();
}

function dataBonita_(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  var dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var u = Number(Utilities.formatDate(d, 'America/Sao_Paulo', 'u')) % 7;
  return dias[u] + ' ' + Utilities.formatDate(d, 'America/Sao_Paulo', "dd/MM, HH'h'mm");
}

function emailDe_(nome) {
  var m = getListaMoradores(true).filter(function (x) { return normNome_(x.nome) === normNome_(nome); })[0];
  return m ? m.email : '';
}

function pillStatusEntrega_(e) {
  if (e.status === 'dispensado') return htmlEmailPill_('Dispensado da semana', TOCAH_COR.surfaceAlt, TOCAH_COR.textMuted);
  if (e.status === 'entregue') {
    return e.atrasoDias ?
      htmlEmailPill_('Entregue +' + e.atrasoDias + (e.atrasoDias > 1 ? ' dias' : ' dia'), TOCAH_COR.warningSoft, TOCAH_COR.onWarningSoft) :
      htmlEmailPill_('✅ No prazo', TOCAH_COR.successSoft, TOCAH_COR.onSuccessSoft);
  }
  return htmlEmailPill_('Não entregou', TOCAH_COR.dangerSoft, TOCAH_COR.onDangerSoft);
}

/** Linha de 5 estrelas clicáveis: cada uma abre a página de avaliação já com a nota marcada. */
function estrelasLinkEmail_(link, alvo) {
  if (!link) return '';
  var ff = htmlEmailFontStack();
  var celulas = '';
  for (var n = 1; n <= 5; n++) {
    celulas += '<td align="center" style="padding:0 2px;"><a href="' + link + '&alvo=' + encodeURIComponent(alvo) + '&nota=' + n + '#' + alvo + '" ' +
      'style="display:block;padding:8px 0;border-radius:12px;background-color:' + TOCAH_COR.surfaceAlt + ';font-family:' + ff + ';font-size:20px;line-height:1;color:#6A1B9A;text-decoration:none;" title="' + n + ' estrela' + (n > 1 ? 's' : '') + '">' +
      '★<span style="display:block;margin-top:2px;font-size:11px;font-weight:800;color:' + TOCAH_COR.textMuted + ';">' + n + '</span></a></td>';
  }
  return '<div style="margin-top:12px;font-family:' + ff + ';font-size:12px;font-weight:800;color:' + TOCAH_COR.textMuted + ';text-align:center;">Toque na nota (confirma na página):</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px;border-collapse:separate;table-layout:fixed;"><tr>' + celulas + '</tr></table>';
}

function cardEntregaEmail_(e, cid, totalFotos, link) {
  var ff = htmlEmailFontStack();
  var foto = cid ?
    '<img src="cid:' + cid + '" alt="Foto da tarefa de ' + nomeCurto_(e.nome) + '" width="560" style="display:block;width:100%;max-width:560px;height:auto;margin-top:12px;border-radius:16px;" />' :
    '<div style="margin-top:12px;padding:18px;border-radius:16px;background-color:' + TOCAH_COR.surfaceAlt + ';text-align:center;font-size:13px;font-weight:700;color:' + TOCAH_COR.textMuted + ';">Foto no app</div>';
  var topo =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>' +
    '<td width="56" valign="top" style="width:56px;">' + htmlEmailAvatar_(e.nome, 44) + '</td>' +
    '<td valign="top" style="font-family:' + ff + ';">' +
    '<div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';">' + e.nome + '</div>' +
    '<div style="margin-top:2px;font-size:17px;font-weight:900;line-height:1.25;color:' + TOCAH_COR.text + ';">' + nomeBonitoTarefa_(e.tarefa) + (e.extra ? ' + ' + nomeBonitoTarefa_(e.extra) : '') + '</div>' +
    '</td></tr></table>';
  var mais = totalFotos > 1 ? '<div style="margin-top:8px;font-size:13px;font-weight:800;color:' + TOCAH_COR.primary + ';">📷 +' + (totalFotos - 1) + ' foto' + (totalFotos > 2 ? 's' : '') + ' no app</div>' : '';
  return htmlEmailCard_(topo + '<div style="margin-top:10px;">' + pillStatusEntrega_(e) + '</div>' + (e.status === 'entregue' ? foto + mais + estrelasLinkEmail_(link, e.nome) : ''));
}

function botaoAvaliar_(texto, url) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 14px;border-collapse:collapse;"><tr>' +
    '<td style="background-color:' + TOCAH_COR.primary + ';">' +
    '<a href="' + (url || APP_URL) + '" style="display:inline-block;padding:12px 24px;font-family:' + htmlEmailFontStack() +
    ';font-size:13px;font-weight:bold;color:#FFFFFF;text-decoration:none;">' + texto + '</a></td></tr></table>';
}

function htmlAvaliacaoAberta_(destNome, aviso, cids, totais) {
  var p = aviso.payload;
  var outros = p.entregas.filter(function (e) { return normNome_(e.nome) !== normNome_(destNome); });
  var entregues = outros.filter(function (e) { return e.status === 'entregue'; });
  var link = (p.links || {})[normNome_(destNome)] || '';
  var cards = outros.map(function (e) { return '<tr><td>' + cardEntregaEmail_(e, cids[normNome_(e.nome)], (totais || {})[normNome_(e.nome)] || 0, link) + '</td></tr>'; }).join('');
  return htmlEmailDocOpen('Avaliação aberta: avalie ' + entregues.length + ' tarefas até ' + dataBonita_(p.fechamento) + '.') +
    htmlEmailHeroRoxo('Avaliação da semana', '⭐ Semana ' + p.periodo + ' · fecha ' + dataBonita_(p.fechamento), true, 'Tarefas da casa') +
    htmlEmailCorpoAbre() +
    '<tr><td>' + htmlEmailLead('Oi, ' + nomeCurto_(destNome) + '! Todo mundo já mandou a foto (ou o prazo acabou). Avalie aqui pelo e-mail (toque nas estrelas) ou pelo app — vale o mesmo e aparece nos dois na hora. É anônimo, de 1 a 5.') + '</td></tr>' +
    '<tr><td>' + botaoAvaliar_('Avaliar todos pelo navegador ⭐', link) + '</td></tr>' +
    cards +
    htmlEmailCorpoFecha() + htmlEmailRodape() + htmlEmailDocClose();
}

function linkAvaliacaoDe_(ciclo, nome) {
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_AVISOS);
    if (!aba || aba.getLastRow() < 2) return '';
    var linhas = aba.getRange(2, 1, aba.getLastRow() - 1, 6).getValues();
    for (var i = 0; i < linhas.length; i++) {
      if (String(linhas[i][1]) === 'avaliacao_aberta' && String(linhas[i][2]) === ciclo) {
        return (JSON.parse(String(linhas[i][5] || '{}')).links || {})[normNome_(nome)] || '';
      }
    }
  } catch (e) {}
  return '';
}

function htmlLembreteAvaliacao_(destNome, faltam, aviso) {
  var p = aviso.payload;
  var link = p.link || linkAvaliacaoDe_(aviso.ciclo || '', destNome);
  return htmlEmailDocOpen('Faltam ' + faltam + ' notas suas na avaliação da semana.') +
    htmlEmailHeroRoxo('Oi, ' + nomeCurto_(destNome) + '!', '⏰ A avaliação fecha ' + dataBonita_(p.fechamento), true, 'Avaliação da semana') +
    htmlEmailCorpoAbre() +
    '<tr><td>' + htmlEmailLead('Faltam <b>' + faltam + '</b> nota' + (faltam > 1 ? 's' : '') + ' suas na avaliação da semana ' + p.periodo + '. Leva 1 minuto.', true) + '</td></tr>' +
    '<tr><td>' + botaoAvaliar_('Avaliar agora ⭐', link) + '</td></tr>' +
    htmlEmailCorpoFecha() + htmlEmailRodape() + htmlEmailDocClose();
}

function htmlAvaliacaoEncerrada_(aviso, linkPasta) {
  var p = aviso.payload;
  var lista = p.resultados.slice();
  var ff = htmlEmailFontStack();
  var fmt = function (v) { return v === null || v === undefined ? '—' : Number(v).toFixed(1).replace('.', ','); };
  var linhas = lista.map(function (r, i) {
    var sub = r.entregou ? (r.atrasoDias ? 'Entregou com ' + r.atrasoDias + (r.atrasoDias > 1 ? ' dias' : ' dia') + ' de atraso' : 'Entregou no prazo') : 'Não entregou';
    return '<tr>' +
      '<td width="52" style="width:52px;padding:10px 0;border-bottom:1px solid ' + TOCAH_COR.border + ';">' + htmlEmailAvatar_(r.nome, 38) + '</td>' +
      '<td style="padding:10px 0;border-bottom:1px solid ' + TOCAH_COR.border + ';font-family:' + ff + ';">' +
      '<div style="font-size:15px;font-weight:900;color:' + TOCAH_COR.text + ';">' + nomeCurto_(r.nome) + '</div>' +
      '<div style="font-size:12px;font-weight:600;color:' + TOCAH_COR.textMuted + ';">' + sub + '</div>' +
      (r.multa ? '<div style="margin-top:4px;">' + htmlEmailPill_('Multa R$ ' + r.multa + ' · ' + r.motivo, TOCAH_COR.dangerSoft, TOCAH_COR.onDangerSoft) + '</div>' : '') +
      '</td>' +
      '<td align="right" style="padding:10px 0;border-bottom:1px solid ' + TOCAH_COR.border + ';font-family:' + ff + ';font-size:16px;font-weight:900;color:' + TOCAH_COR.text + ';white-space:nowrap;">⭐ ' + fmt(r.media) + '</td>' +
      '</tr>';
  }).join('');
  var tabela = htmlEmailCard_('<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.primary + ';">Resultado</div>' +
    '<div style="margin:2px 0 8px;font-size:19px;font-weight:900;color:' + TOCAH_COR.text + ';">Notas da semana</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' + linhas + '</table>');
  var temMulta = lista.some(function (r) { return r.multa; });
  return htmlEmailDocOpen('Resultado da avaliação da semana ' + p.periodo + '.') +
    htmlEmailHeroRoxo('Resultado da semana', '🏁 Semana ' + p.periodo, true, 'Avaliação encerrada') +
    htmlEmailCorpoAbre() +
    '<tr><td>' + tabela + '</td></tr>' +
    (temMulta ? '<tr><td>' + htmlEmailLead('As multas já foram lançadas na Caixinha automaticamente.') + '</td></tr>' : '') +
    (linkPasta ? '<tr><td>' + htmlEmailLead('📁 As fotos dessa semana ficaram guardadas no Drive: <a href="' + linkPasta + '" style="color:' + TOCAH_COR.primary + ';font-weight:800;">abrir pasta</a>.') + '</td></tr>' : '') +
    '<tr><td>' + botaoAvaliar_('Ver ranking no app 🏆') + '</td></tr>' +
    htmlEmailCorpoFecha() + htmlEmailRodape() + htmlEmailDocClose();
}

/** Guarda as fotos da semana numa pasta do Drive. Retorna o link da pasta. */
function arquivarFotosNoDrive_(ciclo, periodo, entregas) {
  try {
    var it = DriveApp.getFoldersByName(PASTA_AVALIACOES);
    var raiz = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_AVALIACOES);
    var nomePasta = ciclo + ' · ' + periodo.replace(/\//g, '-');
    var itS = raiz.getFoldersByName(nomePasta);
    var pasta = itS.hasNext() ? itS.next() : raiz.createFolder(nomePasta);
    var fotos = fotosDasEntregas_(ciclo);
    entregas.forEach(function (e) {
      var nome = normNome_(e.nome);
      (fotos[nome] || []).forEach(function (valor, i) {
        var arquivo = nome + ' - ' + nomeBonitoTarefa_(e.tarefa).replace(/[\\/:*?"<>|]/g, '') + (i ? ' (' + (i + 1) + ')' : '') + '.jpg';
        if (pasta.getFilesByName(arquivo).hasNext()) return;
        var blob = fotoDaEntrega_(valor, arquivo);
        if (blob) pasta.createFile(blob);
      });
    });
    return pasta.getUrl();
  } catch (e) {
    registrarLog('ERRO arquivo no Drive', String(e));
    return '';
  }
}

/**
 * Roda de hora em hora: acorda o app (processa prazos), lê os avisos pendentes e manda os e-mails.
 */
function manterServidorAcordado_() {
  try {
    UrlFetchApp.fetch(BACKEND_URL.replace(/\/api$/, '') + '/health', { muteHttpExceptions: true, followRedirects: true });
  } catch (e) {}
}

/** Gatilho próprio a cada 5 min, 24h: o Render grátis dorme com 15 min sem uso, então nunca dá tempo de dormir. */
function manterServidorAcordado() {
  manterServidorAcordado_();
  // Pix automático: lê os e-mails do banco a cada 5 min e confirma os aluguéis pagos.
  try {
    verificarPixRecebidos_(false);
  } catch (e) {
    registrarLog('ERRO Pix automático', String(e));
  }
  // Recibos confirmados (no app ou pelo leitor de Pix da conta pessoal): e-mail de confirmação em até 5 min.
  try {
    enviarRecibosIndividuaisPendentes_();
  } catch (e) {
    registrarLog('ERRO recibos', String(e));
  }
  // Ausências registradas pelo app: define os suplentes, manda a escala atualizada e publica no app em até 5 min.
  try {
    processarAusencias_();
  } catch (e) {
    registrarLog('ERRO ausências', String(e));
  }
}

function ligarServidorSempreAcordado() {
  apagarGatilhos_('manterServidorAcordado');
  ScriptApp.newTrigger('manterServidorAcordado').timeBased().everyMinutes(5).create();
  manterServidorAcordado_();
  alertaSeguro_('✅ Servidor sempre acordado: o app recebe um "toque" a cada 5 minutos, 24h por dia.');
}

function tickAvaliacaoTocah() {
  var hora = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H'));
  // De madrugada não cobra ninguém, mas mantém o servidor acordado (o Render grátis dorme após 15 min
  // sem uso; 24h por dia cabe nas 750 h/mês do plano grátis). Assim o app nunca abre "dormindo".
  if (hora < 7) {
    manterServidorAcordado_();
    return;
  }
  var erroTick = '';
  try {
    // Também mantém o servidor acordado de dia (o Render grátis dorme após 15 min sem uso).
    var ultimaEd = PropertiesService.getScriptProperties().getProperty('ultimaEdicaoFinancas') || '';
    UrlFetchApp.fetch(BACKEND_URL + '?action=tickAvaliacao&ultimaEdicaoFin=' + ultimaEd, { muteHttpExceptions: true, followRedirects: true });
  } catch (e) {
    erroTick = 'servidor não respondeu (deve estar acordando)';
  }
  // Entrega com foto e avaliação semanal não estão em uso na casa: só cobra se avaliacaoAtiva = sim na Config.
  var avaliacaoLigada = avaliacaoLigada_();
  var estado = avaliacaoLigada ? estadoAvaliacaoDoApp_() : true;
  if (avaliacaoLigada) {
    try {
      cobrancaTarefasTocah(estado);
    } catch (e) {
      registrarLog('ERRO cobrança de tarefas', String(e));
    }
    try {
      cobrancaAvaliacaoTocah_(estado);
    } catch (e) {
      registrarLog('ERRO cobrança de avaliação', String(e));
    }
  }
  try {
    verificarNovosGastos_();
  } catch (e) {
    registrarLog('ERRO avisos de gastos', String(e));
  }
  try {
    // Recibos de aluguel confirmados no app: manda o PDF por e-mail (Recibos.gs).
    if (typeof enviarRecibosPendentes_ === 'function') enviarRecibosPendentes_();
  } catch (e) {
    registrarLog('ERRO recibos', String(e));
  }
  try {
    if (Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'u') === '1') limparMarcasAntigas_();
  } catch (e) {}
  salvarStatusApps_({ erro: estado ? '' : erroTick || 'não deu pra ler o estado do app' });
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_AVISOS);
  if (!aba || aba.getLastRow() < 2) return;
  var linhas = aba.getRange(2, 1, aba.getLastRow() - 1, 6).getValues();
  linhas.forEach(function (l, i) {
    if (String(l[4] || '').trim()) return; // já enviado
    var aviso = { id: l[0], tipo: String(l[1]), ciclo: String(l[2]), payload: {} };
    try {
      aviso.payload = JSON.parse(String(l[5] || '{}'));
    } catch (e) {
      return;
    }
    try {
      enviarAviso_(aviso, estado);
      aba.getRange(i + 2, 5).setValue(new Date().toISOString());
      registrarLog('Aviso de avaliação', aviso.id + ' enviado');
    } catch (e) {
      registrarLog('ERRO aviso de avaliação', aviso.id + ': ' + String(e));
    }
  });
}

/**
 * Quantas notas ainda faltam para cada morador no ciclo, lido do app NA HORA.
 * Devolve null se o app não respondeu (aí não dá pra saber quem já avaliou).
 */
function faltamAvaliar_(estado, cicloKey) {
  if (!estado) return null;
  var c = [estado.anterior, estado.atual].filter(function (x) { return x && x.key === cicloKey; })[0];
  if (!c || !c.avaliacoes || !c.avaliacoes.porAvaliador) return null;
  var out = {};
  Object.keys(c.avaliacoes.porAvaliador).forEach(function (nome) {
    var v = c.avaliacoes.porAvaliador[nome];
    out[normNome_(nome)] = Math.max(0, (v.total || 0) - (v.feitas || 0));
  });
  return out;
}

function enviarAviso_(aviso, estado) {
  var p = aviso.payload || {};
  if (aviso.tipo === 'avaliacao_aberta') {
    var fotos = fotosDasEntregas_(aviso.ciclo);
    var blobs = {};
    var totais = {};
    (p.entregas || []).forEach(function (e) {
      var n = normNome_(e.nome);
      if (e.status === 'entregue' && fotos[n] && fotos[n].length) {
        totais[n] = fotos[n].length;
        var b = fotoDaEntrega_(fotos[n][0], 'tarefa-' + n.toLowerCase() + '.jpg');
        if (b) blobs[n] = b;
      }
    });
    var faltamAberta = faltamAvaliar_(estado || estadoAvaliacaoDoApp_(), aviso.ciclo);
    var pulados = [];
    getListaMoradores().forEach(function (m) {
      // Quem já deu todas as notas (o app abre na hora; o e-mail sai minutos depois) não recebe.
      if (faltamAberta && faltamAberta[normNome_(m.nome)] === 0) {
        pulados.push(nomeCurto_(m.nome));
        return;
      }
      var cids = {};
      var inline = {};
      Object.keys(blobs).forEach(function (n) {
        if (n === normNome_(m.nome)) return;
        cids[n] = 'tarefa' + n.toLowerCase();
        inline[cids[n]] = blobs[n];
      });
      enviarEmail_({
        to: m.email,
        subject: '⭐ Avaliação da semana aberta · Tocah',
        htmlBody: htmlAvaliacaoAberta_(m.nome, aviso, cids, totais),
        inlineImages: inline,
      });
    });
    if (pulados.length) registrarLog('Avaliação aberta', 'Não enviado (já avaliaram tudo): ' + pulados.join(', '));
  } else if (aviso.tipo === 'cobranca_manual') {
    // A cobrança foi pedida no app, mas sai minutos depois: confere de novo quem ainda deve.
    var faltamAgora = p.tipo === 'avaliacao' ? faltamAvaliar_(estado || estadoAvaliacaoDoApp_(), aviso.ciclo) : null;
    var entregaAgora = p.tipo === 'avaliacao' ? null : (estado || null);
    var ignorados = [];
    (p.pendentes || []).forEach(function (x) {
      var email = emailDe_(x.nome);
      if (!email) return;
      if (p.tipo === 'avaliacao') {
        if (faltamAgora) {
          var f = faltamAgora[normNome_(x.nome)];
          if (f === 0) { ignorados.push(nomeCurto_(x.nome)); return; }
          if (typeof f === 'number') x.faltam = f;
        }
        enviarEmail_({ to: email, subject: '📣 O Guilherme pediu: faltam ' + x.faltam + ' notas suas · Tocah', htmlBody: htmlLembreteAvaliacao_(x.nome, x.faltam, { ciclo: aviso.ciclo, payload: { periodo: p.periodo, fechamento: p.fechamento, link: x.link } }) });
      } else {
        var rAgora = entregaAgora ? residenteDoCiclo_(entregaAgora, aviso.ciclo, x.nome) : null;
        if (rAgora && (rAgora.status === 'entregue' || rAgora.status === 'dispensado')) { ignorados.push(nomeCurto_(x.nome)); return; }
        var a = getAtribuicoesSemana(0).filter(function (q) { return normNome_(q.morador.nome) === normNome_(x.nome); })[0] ||
          { morador: { nome: x.nome, email: email }, tarefa: { area: x.tarefa, freq: '', desc: '' } };
        a.tarefa.area = x.tarefa || a.tarefa.area;
        var pz = { prazo: Date.parse(x.prazo), tolerancia: Date.parse(x.tolerancia), lavanderia: false };
        var est = x.status === 'atrasada' ? 'atrasada_manual' : 'prazo_hoje';
        var mail = montarHtmlCobranca_(a, x.status === 'atrasada' ? -1 : 0, est, pz, '');
        enviarEmail_({ to: email, subject: '📣 Cobrança da casa: ' + mail.assunto, htmlBody: mail.html });
      }
    });
    if (ignorados.length) registrarLog('Cobrança do admin', 'Não enviado (já ' + (p.tipo === 'avaliacao' ? 'avaliaram' : 'entregaram') + '): ' + ignorados.join(', '));
  } else if (aviso.tipo === 'lembrete_avaliacao') {
    // coberto pelo lembrete diário das 19h (cobrancaAvaliacaoTocah_)
  } else if (aviso.tipo === 'multa_confirmada') {
    avisarMultas_(aviso);
  } else if (aviso.tipo === 'avaliacao_encerrada') {
    avisarMultas_(aviso);
    var link = arquivarFotosNoDrive_(aviso.ciclo, p.periodo || aviso.ciclo, p.resultados || []);
    var todos = getListaMoradores().map(function (m) { return m.email; }).join(', ');
    enviarEmail_({ to: todos, subject: '🏁 Resultado da avaliação da semana · Tocah', htmlBody: htmlAvaliacaoEncerrada_(aviso, link) });
  }
}

function instalarGatilhoAvaliacao() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'tickAvaliacaoTocah') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tickAvaliacaoTocah').timeBased().everyMinutes(10).create();
  tickAvaliacaoTocah();
  try {
    SpreadsheetApp.getUi().alert('✅ Avisos ligados: a cada 10 minutos (das 7h à meia-noite) o script cobra quem não entregou (2 dias antes, véspera, dia do prazo 9h/18h/22h, atraso todo dia e o último dia 18h/22h antes da multa) e quem não avaliou (todo dia 19h). Isso também mantém o app acordado de dia.');
  } catch (e) {}
}


var AUTOMACOES_TOCAH_ = [
  { fn: 'enviarEscalaAutomaticaSegunda', nome: 'Escala da semana por e-mail', quando: 'segunda 8h' },
  { fn: 'enviarNotificacoesDiarias', nome: 'Lembretes diários', quando: 'todo dia 8h' },
  { fn: 'tickAvaliacaoTocah', nome: 'Cobrança de entrega e de avaliação', quando: 'a cada 10 min, das 7h à meia-noite' },
  { fn: 'publicarEscalaParaApp', nome: 'Escala no app', quando: 'segunda 1h e todo dia 7h' },
  { fn: 'lembreteDomingoPendentes', nome: 'Lembrete de domingo', quando: 'domingo 18h' },
  { fn: 'lembreteMaquinaHoje', nome: 'Máquina de lavar: aviso de quem lava', quando: 'todo dia 8h' },
  { fn: 'manterServidorAcordado', nome: 'Servidor sempre acordado', quando: 'a cada 5 min, 24h' },
];

function apagarGatilhos_(fn) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === fn) ScriptApp.deleteTrigger(t);
  });
}

function alertaSeguro_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {}
}

/** Liga de uma vez tudo o que precisa rodar sozinho. Pode clicar de novo sem duplicar nada. */
function ligarTudoAutomatico() {
  ['enviarEscalaAutomaticaSegunda', 'enviarNotificacoesDiarias', 'tickAvaliacaoTocah', 'publicarEscalaParaApp', 'lembreteDomingoPendentes']
      .forEach(apagarGatilhos_);
  var tz = 'America/Sao_Paulo';
  ScriptApp.newTrigger('enviarEscalaAutomaticaSegunda').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).inTimezone(tz).create();
  ScriptApp.newTrigger('enviarNotificacoesDiarias').timeBased().everyDays(1).atHour(8).inTimezone(tz).create();
  ScriptApp.newTrigger('tickAvaliacaoTocah').timeBased().everyMinutes(10).create();
  apagarGatilhos_('manterServidorAcordado');
  ScriptApp.newTrigger('manterServidorAcordado').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('publicarEscalaParaApp').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(1).inTimezone(tz).create();
  ScriptApp.newTrigger('publicarEscalaParaApp').timeBased().everyDays(1).atHour(7).inTimezone(tz).create();
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'abrirMenuBotTarefas'; })) {
    ScriptApp.newTrigger('abrirMenuBotTarefas').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onOpen().create();
  }
  apagarGatilhos_('lembreteMaquinaHoje');
  apagarGatilhos_('lembreteMaquinaAmanha');
  ScriptApp.newTrigger('lembreteMaquinaHoje').timeBased().everyDays(1).atHour(8).inTimezone(tz).create();
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'marcarEdicaoFinancas_'; })) {
    ScriptApp.newTrigger('marcarEdicaoFinancas_').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onEdit().create();
  }
  // O lembrete de domingo fica de fora: a cobrança automática já avisa domingo 9h, 18h e 22h.
  try { publicarEscalaParaApp(); } catch (e) {}
  try { tickAvaliacaoTocah(); } catch (e) {}
  registrarLog('Automações', 'Tudo ligado');
  alertaSeguro_('✅ Tudo automático ligado.\n\n' +
      '• Escala da semana por e-mail: segunda 8h\n' +
      '• Lembretes diários: todo dia 8h\n' +
      '• Servidor sempre acordado: toque a cada 5 min, 24h (o app não abre mais "dormindo")\n' +
      '• Cobrança de entrega e de avaliação: a cada 10 min (das 7h à meia-noite), só para quem ainda deve\n' +
      '• Escala no app: segunda 1h e todo dia 7h\n' +
      '• Máquina de lavar: e-mail às 8h para quem lava no dia\n' +
      '• Gastos novos (app ou planilha): e-mail para os envolvidos em até 10 min\n\n' +
      'Não precisa fazer mais nada: segue rodando toda semana.');
}

function desligarTudoAutomatico() {
  AUTOMACOES_TOCAH_.forEach(function (a) { apagarGatilhos_(a.fn); });
  registrarLog('Automações', 'Tudo desligado');
  alertaSeguro_('Automações desligadas. Nenhum e-mail sai sozinho até você ligar de novo.');
}

function verAutomacoes() {
  var ativos = {};
  ScriptApp.getProjectTriggers().forEach(function (t) { ativos[t.getHandlerFunction()] = true; });
  var linhas = AUTOMACOES_TOCAH_.map(function (a) {
    return (ativos[a.fn] ? '✅ ' : '⛔ ') + a.nome + ' (' + a.quando + ')';
  });
  var conta = contaQueRoda_(), casa = emailCasa_();
  var aviso = casa && conta && conta !== casa
    ? '\n\n⚠️ Você está logado em ' + conta + '. A lista acima são só as automações DESTA conta. Os e-mails para os moradores só saem da conta da casa (' + casa + '): entre nela e use "Ligar tudo"; nesta conta, use "Desligar tudo".'
    : '\n\nConta: ' + (conta || '?') + (conta === casa ? ' (conta da casa ✅)' : '');
  alertaSeguro_('Automações\n\n' + linhas.join('\n') + aviso);
}

function removerGatilhoAvaliacao() {
  apagarGatilhos_('tickAvaliacaoTocah');
  alertaSeguro_('Cobrança e avaliação automáticas desligadas.');
}

function removerGatilhoEscalaApp() {
  apagarGatilhos_('publicarEscalaParaApp');
  alertaSeguro_('Atualização automática da escala no app desligada.');
}


/* =====================================================================
 * RÉGUA DE COBRANÇA · e-mails que apertam conforme o prazo chega
 * Roda junto com o gatilho de hora em hora (tickAvaliacaoTocah). Só manda entre 8h e 23h,
 * só para quem ainda NÃO entregou a foto no app, e cada aviso sai uma vez só.
 * ===================================================================== */

var HORA = 60 * 60 * 1000;
var DIA = 24 * HORA;

function agoraSP_() {
  var d = new Date();
  return {
    ms: d.getTime(),
    hora: Number(Utilities.formatDate(d, 'America/Sao_Paulo', 'H')),
    dia: Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd'),
  };
}

function diaSP_(ms) {
  return Utilities.formatDate(new Date(ms), 'America/Sao_Paulo', 'yyyy-MM-dd');
}

/** Prazo e fim da tolerância de uma tarefa no ciclo (offset 0 = semana atual, -1 = passada). */
function prazosDoCiclo_(offset, area) {
  var segunda = inicioSemanaSP_().getTime() + offset * 7 * DIA;
  var lav = /LAVANDERIA/.test(normNome_(area));
  return {
    prazo: segunda + (lav ? 8 : 7) * DIA - 1, // dom 23h59 (lavanderia: seg 23h59)
    tolerancia: segunda + 10 * DIA - 1, // qua seguinte 23h59
    lavanderia: lav,
  };
}

/** Qual aviso cabe agora para quem ainda não entregou. Retorna { id, nivel } ou null. */
function estagioCobranca_(p, agora) {
  var hojeEhPrazo = diaSP_(p.prazo) === agora.dia;
  var hojeEhTolerancia = diaSP_(p.tolerancia) === agora.dia;
  if (agora.ms <= p.prazo) {
    var diasAte = Math.round((Date.parse(diaSP_(p.prazo) + 'T12:00:00-03:00') - Date.parse(agora.dia + 'T12:00:00-03:00')) / DIA);
    if (hojeEhPrazo && agora.hora >= 22) return { id: 'prazo_2h', nivel: 5 };
    if (hojeEhPrazo && agora.hora >= 18) return { id: 'prazo_ultima', nivel: 4 };
    if (hojeEhPrazo && agora.hora >= 9) return { id: 'prazo_hoje', nivel: 3 };
    if (diasAte === 1 && agora.hora >= 12) return { id: 'prazo_amanha', nivel: 2 };
    if (diasAte === 2 && agora.hora >= 12) return { id: 'prazo_2dias', nivel: 1 };
    return null;
  }
  if (agora.ms <= p.tolerancia) {
    if (hojeEhTolerancia && agora.hora >= 22) return { id: 'multa_2h', nivel: 8 };
    if (hojeEhTolerancia && agora.hora >= 18) return { id: 'multa_ultima', nivel: 7 };
    if (agora.hora >= 9) return { id: 'atrasada_' + agora.dia, nivel: 6 };
  }
  return null;
}

var COBRANCA_TEXTOS = {
  prazo_2dias: { assunto: '⏳ Faltam 2 dias pra sua tarefa · Tocah', over: 'Faltam 2 dias', linha: '⏳ Prazo {prazo}', lead: 'A foto da sua tarefa ainda não chegou no app. Dá tempo de sobra: faz e manda até <b>{prazo}</b>.', alerta: false },
  prazo_amanha: { assunto: '📅 Amanhã é o prazo da sua tarefa · Tocah', over: 'Prazo amanhã', linha: '📅 Vence amanhã · {prazo}', lead: 'Amanhã é o prazo. Bora deixar pronto hoje e mandar a foto no app?', alerta: false },
  prazo_hoje: { assunto: '⏰ Hoje é o prazo da sua tarefa · Tocah', over: 'Hoje é o prazo', linha: '⏰ Vence hoje às 23h59', lead: 'Hoje é o último dia. Faz a tarefa e manda a foto no app até <b>23h59</b> pra não contar atraso.', alerta: true },
  prazo_ultima: { assunto: '🚨 Última chamada: sua tarefa vence hoje · Tocah', over: 'Última chamada', linha: '🚨 Vence hoje às 23h59', lead: 'Última chamada! Sua tarefa ainda não foi entregue e vence hoje às <b>23h59</b>. Depois disso começa a contar atraso.', alerta: true },
  prazo_2h: { assunto: '⏰ Faltam 2 horas pra sua tarefa · Tocah', over: 'Faltam 2 horas', linha: '⏰ Vence às 23h59', lead: 'Faltam umas <b>2 horas</b>. Manda a foto no app agora pra entrar no prazo.', alerta: true },
  atrasada: { assunto: '⚠️ Sua tarefa está atrasada ({dias}) · Tocah', over: 'Atrasada', linha: '⚠️ Atrasada há {dias}', lead: 'Sua tarefa está atrasada há <b>{dias}</b> e o atraso fica registrado no seu desempenho. Entregue no app até <b>{tolerancia}</b> — depois disso entra <b>multa de R$ {multa}</b> na Caixinha.', alerta: true },
  multa_ultima: { assunto: '🚨 Hoje 23h59 entra multa de R$ {multa} · Tocah', over: 'Último aviso', linha: '🚨 Multa hoje às 23h59', lead: 'Último aviso: se a foto não chegar no app até <b>hoje 23h59</b>, entra <b>multa de R$ {multa}</b> na Caixinha automaticamente.', alerta: true },
  multa_2h: { assunto: '⏰ 2 horas para a multa de R$ {multa} · Tocah', over: 'Faltam 2 horas', linha: '⏰ Multa às 23h59', lead: 'Faltam umas <b>2 horas</b> pra multa de <b>R$ {multa}</b>. Manda a foto no app agora.', alerta: true },
};

function multaValor_() {
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
    if (aba) {
      var linhas = aba.getDataRange().getValues();
      for (var i = 0; i < linhas.length; i++) if (String(linhas[i][0]).trim() === 'avaliacaoMultaValor') return String(linhas[i][1]).trim() || '60';
    }
  } catch (e) {}
  return '60';
}

function textoCobranca_(estagioId, vars) {
  var base = COBRANCA_TEXTOS[estagioId.indexOf('atrasada_') === 0 ? 'atrasada' : estagioId] || COBRANCA_TEXTOS.prazo_hoje;
  var f = function (s) {
    return String(s).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] !== undefined ? vars[k] : ''; });
  };
  return { assunto: f(base.assunto), over: f(base.over), linha: f(base.linha), lead: f(base.lead), alerta: base.alerta };
}

function montarHtmlCobranca_(a, offset, estagioId, p, extraHtml) {
  var atrasoDias = Math.max(1, Math.ceil((Date.now() - p.prazo) / DIA));
  var vars = {
    prazo: dataBonita_(new Date(p.prazo).toISOString()),
    tolerancia: dataBonita_(new Date(p.tolerancia).toISOString()),
    dias: atrasoDias + (atrasoDias > 1 ? ' dias' : ' dia'),
    multa: multaValor_(),
  };
  var t = textoCobranca_(estagioId, vars);
  var tarefa = { area: a.tarefa.area, prazo: p.lavanderia ? 'SEGUNDA-FEIRA' : 'DOMINGO', freq: a.tarefa.freq, desc: a.tarefa.desc };
  return {
    assunto: t.assunto,
    html:
      htmlEmailDocOpen(t.lead.replace(/<[^>]+>/g, '')) +
      htmlEmailHeroRoxo('Oi, ' + nomeCurto_(a.morador.nome) + '!', t.linha, true, t.over) +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlEmailChipPeriodo(getPeriodoValidade(offset)) + htmlEmailLead(t.lead, t.alerta) + '</td></tr>' +
      '<tr><td>' + botaoAvaliar_('Mandar a foto no app 📸') + '</td></tr>' +
      '<tr><td>' + htmlEmailCartaoMorador_(a.morador.nome, tarefa, extraHtml || '', true, false) + '</td></tr>' +
      '<tr><td>' + htmlEmailCaixaMulta() + '</td></tr>' +
      htmlEmailCorpoFecha() + htmlEmailRodape() + htmlEmailDocClose(),
  };
}

function jaEnviado_(chave) {
  return !!PropertiesService.getScriptProperties().getProperty(chave);
}

function marcarEnviado_(chave) {
  PropertiesService.getScriptProperties().setProperty(chave, new Date().toISOString());
}

/** Limpa marcas de avisos de semanas antigas (mantém só as últimas 3). */
function limparMarcasAntigas_() {
  var props = PropertiesService.getScriptProperties();
  var limite = cicloKey_(-3);
  var todas = props.getProperties();
  Object.keys(todas).forEach(function (k) {
    var m = k.match(/^(cob|aval):(\d{4}-W\d{2}):/);
    if (m && m[2] < limite) props.deleteProperty(k);
  });
}

/** Situação do morador no app (prazo ajustado pelo admin, dispensa etc.). null se o app não respondeu. */
/** Ajustes do admin (aba AjustesTarefas) do ciclo: { NOME|*: { tipo: valor } } — o mais recente vale. */
function ajustesDoCiclo_(offset) {
  var out = {};
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('AjustesTarefas');
    if (!aba || aba.getLastRow() < 2) return out;
    var chave = cicloKey_(offset);
    var linhas = aba.getRange(2, 1, aba.getLastRow() - 1, 9).getValues()
        .filter(function (l) { return String(l[1]) === chave && normNome_(l[8] || 'SIM') !== 'NAO'; })
        .sort(function (x, y) { return String(x[7]) < String(y[7]) ? -1 : 1; });
    linhas.forEach(function (l) {
      var quem = normNome_(l[2]) || '*';
      out[quem] = out[quem] || {};
      out[quem][String(l[3]).toLowerCase()] = String(l[4]);
    });
  } catch (e) {}
  return out;
}

/** Situação calculada só com a planilha (quando o servidor não responde): prazos ajustados, dispensa, troca. */
function residenteDaPlanilha_(offset, a) {
  var aj = ajustesDoCiclo_(offset);
  var nome = normNome_(a.morador.nome);
  var meu = aj[nome] || {};
  var geral = aj['*'] || {};
  if (meu.dispensa) return { nome: nome, status: 'dispensado' };
  var tarefa = meu.tarefa || a.tarefa.area;
  var p = prazosDoCiclo_(offset, tarefa);
  var prazo = Date.parse(meu.prazo || geral.prazo || '') || p.prazo;
  var tol = Math.max(prazo, Date.parse(meu.tolerancia || geral.tolerancia || '') || p.tolerancia);
  var agora = Date.now();
  var status = agora > tol ? 'nao_entregue' : agora > prazo ? 'atrasada' : 'no_prazo';
  return { nome: nome, status: status, tarefa: tarefa, prazo: new Date(prazo).toISOString(), tolerancia: new Date(tol).toISOString() };
}

/** Escala com os ajustes do admin (troca de tarefa e dispensa) para os e-mails. */
function atribuicoesComAjustes_(offset) {
  garantirAusenciasAplicadas_();
  var aj = ajustesDoCiclo_(offset);
  return getAtribuicoesSemana(offset)
      .filter(function (a) { return !((aj[normNome_(a.morador.nome)] || {}).dispensa); })
      .map(function (a) {
        var t = (aj[normNome_(a.morador.nome)] || {}).tarefa;
        if (!t) return a;
        return { morador: a.morador, tarefa: { area: t, prazo: /LAVANDERIA/.test(normNome_(t)) ? 'SEGUNDA-FEIRA' : 'DOMINGO', freq: 'Semanal', desc: 'Tarefa trocada pelo admin nesta semana.' } };
      });
}

/* ---------- e-mail com controle de cota ---------- */

/** E-mail oficial da casa: todo e-mail para os moradores sai só desta conta (aba Config, chave emailCasa). */
function emailCasa_() {
  return String(configValor_('emailCasa', 'casamarela443@gmail.com') || '').trim().toLowerCase();
}

function contaQueRoda_() {
  try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

/** Tira emojis (e o espaço que vinha junto) de um texto. */
function textoSemEmoji_(t) {
  return String(t || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}][\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]*(\u{200D}[\p{Extended_Pictographic}][\u{FE0F}]?)*\s?/gu, '')
      .replace(/\u{FE0F}/gu, '').replace(/ {2,}/g, ' ').replace(/^\s+|\s+$/g, '');
}

/** Padroniza o visual de todo e-mail: sem emojis, sem letras extra-pesadas e sem cantos muito arredondados. */
function htmlEmailSobrio_(html) {
  return String(html)
      .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}][\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]*(\u{200D}[\p{Extended_Pictographic}][\u{FE0F}]?)*\s?/gu, '')
      .replace(/\u{FE0F}/gu, '')
      .replace(/font-weight:\s*(800|900)/g, 'font-weight:bold')
      .replace(/border-radius:\s*(999px|(1[0-9]|2[0-9]|3[0-9])px)/g, 'border-radius:2px');
}

/**
 * Modo noturno.
 * Gmail no iPhone inverte as cores sozinho e ignora CSS de modo escuro: as faixas escuras e os botões viram
 * "imagem de fundo" (que ele não inverte) e o texto claro em cima delas passa pelo truque de mix-blend-mode,
 * que devolve a cor original. No Mail do iPhone (que respeita CSS), há uma versão escura própria.
 */
var EMAIL_FUNDOS_ESCUROS = ['#241336', '#6A1B9A', '#3A2650', '#A77DC6'];
var EMAIL_TEXTOS_CLAROS = ['#FFFFFF', '#FFF', '#B9A9CC', '#CBBFD8', '#D9C6FA'];

function emailModoEscuro_(html) {
  html = String(html || '');
  if (html.indexOf('gm-scr') !== -1) return html; // já tratado
  // 1) fundos escuros: repete a cor como imagem (o Gmail não inverte imagem de fundo)
  html = html.replace(/style="([^"]*)"/g, function (m, st) {
    if (/background-image/i.test(st)) return m;
    var bg = st.match(/background-color:\s*(#[0-9a-f]{3,6})/i);
    if (!bg || EMAIL_FUNDOS_ESCUROS.indexOf(bg[1].toUpperCase()) === -1) return m;
    return 'style="' + st.replace(/;?\s*$/, '') + ';background-image:linear-gradient(' + bg[1] + ',' + bg[1] + ');"';
  });
  // 2) texto claro (sobre fundo escuro): mantém a cor no Gmail com mix-blend-mode
  html = html.replace(/<(div|td|span|a)(\s[^>]*?style="([^"]*)"[^>]*)>([^<]+)<\/\1>/g, function (m, tag, attrs, st, txt) {
    var cor = st.match(/(?:^|;)\s*color:\s*(#[0-9a-f]{3,6})/i);
    if (!cor || EMAIL_TEXTOS_CLAROS.indexOf(cor[1].toUpperCase()) === -1 || !txt.trim()) return m;
    return '<' + tag + attrs + '><span class="gm-scr"><span class="gm-dif">' + txt + '</span></span></' + tag + '>';
  });
  var css = '<style>' +
    ':root{color-scheme:light dark;supported-color-schemes:light dark;}' +
    'u + .body .gm-scr{background:#000;mix-blend-mode:screen;}' +
    'u + .body .gm-dif{background:#000;mix-blend-mode:difference;}' +
    '@media (prefers-color-scheme: dark){' +
    '.body,[style*="background-color:#EFEEF2"],[style*="background-color:#efeef2"],[style*="background-color:#efefef"],[style*="background-color:#f2f1f4"],[style*="background-color:#F6F4FA"]{background-color:#121016!important;}' +
    '[style*="background-color:#FFFFFF"],[style*="background-color:#ffffff"]{background-color:#1c1a22!important;}' +
    '[style*="background-color:#F7F6F9"],[style*="background-color:#faf9fb"],[style*="background-color:#fafafa"],[style*="background-color:#f6f6f6"],[style*="background-color:#F5F0F9"],[style*="background-color:#f5f0f9"],' +
    '[style*="background-color:#ece9f0"],[style*="background-color:#FAF6EE"],[style*="background-color:#FBF1F2"],[style*="background-color:#F0F6F2"],[style*="background-color:#fbf6ea"]{background-color:#27232e!important;}' +
    '[style*="color:#1F1D24"],[style*="color:#1f1d24"],[style*="color:#1a1a1a"],[style*="color:#1f1f1f"],[style*="color:#1C1A26"]{color:#f1eff5!important;}' +
    '[style*="color:#6E6A78"],[style*="color:#6e6a78"],[style*="color:#666666"],[style*="color:#777777"],[style*="color:#9A96A3"],[style*="color:#9a96a3"],[style*="color:#a19dab"],[style*="color:#6b6b6b"]{color:#b9b4c4!important;}' +
    '[style*=";color:#6A1B9A"],[style*=";color:#6a1b9a"],[style*=";color:#4B1A6E"],[style*="color:#3b2a7a"]{color:#cfaef2!important;}' +
    '[style*="#E7E4EC"],[style*="#e7e4ec"],[style*="#e6e3ea"],[style*="#dddddd"],[style*="#d6d6d6"],[style*="#e3e3e3"]{border-color:#3a3644!important;}' +
    '}</style>';
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<meta name="color-scheme"[^>]*>/i, '').replace(/<meta name="supported-color-schemes"[^>]*>/i, '');
    html = html.replace(/<head([^>]*)>/i, '<head$1><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' + css);
    html = html.replace(/<body(?![^>]*class=)([^>]*)>/i, '<body class="body"$1>');
  } else {
    html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' + css +
      '</head><body class="body" style="margin:0;padding:0;">' + html + '</body></html>';
  }
  return html;
}

function enviarEmail_(opts) {
  // Remetente: só a conta da casa manda e-mail para os moradores. Rodando em outra conta (ex.: a pessoal),
  // só deixa passar teste para você mesmo; o resto fica pendente e sai quando a conta da casa rodar.
  var casa = emailCasa_();
  var conta = contaQueRoda_();
  if (casa && conta && conta !== casa) {
    var todos = String([opts.to, opts.cc, opts.bcc].filter(Boolean).join(',')).split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
    var soParaSi = todos.length && todos.every(function (x) { return x === conta; });
    if (!soParaSi) {
      registrarLog('E-mail bloqueado', 'Rodando na conta ' + conta + ', não na da casa (' + casa + '): "' + opts.subject + '" não saiu.');
      salvarStatusApps_({ erro: 'automações rodando na conta ' + conta + '; ative-as logado em ' + casa });
      return false;
    }
  }
  if (casa) opts.replyTo = casa; // respostas vão para a casa, nunca para um e-mail pessoal
  opts.subject = textoSemEmoji_(opts.subject);
  if (opts.htmlBody) opts.htmlBody = emailModoEscuro_(htmlEmailSobrio_(opts.htmlBody));
  var restantes = MailApp.getRemainingDailyQuota();
  var destinatarios = String([opts.to, opts.cc, opts.bcc].filter(Boolean).join(',')).split(',').filter(function (x) { return x.trim(); }).length || 1;
  if (restantes < destinatarios) {
    registrarLog('ERRO cota de e-mail', 'Cota do dia acabou: não enviado "' + opts.subject + '" para ' + opts.to);
    salvarStatusApps_({ erro: 'cota diária de e-mail do Google acabou' });
    return false;
  }
  var push = opts.push;
  var mail = {};
  Object.keys(opts).forEach(function (k) { if (k !== 'push') mail[k] = opts[k]; });
  MailApp.sendEmail(mail);
  // Todo e-mail das tarefas também vira notificação no celular de quem recebeu (quem ativou no app).
  if (push !== false) {
    try {
      notificarCelular_(opts.to, opts.subject, push || {});
    } catch (e) {}
  }
  return true;
}

/* ---------- Notificações no celular (pelo servidor do app) ---------- */

/** Segredo compartilhado com o servidor (aba Config, chave segredoScript). Cria na primeira vez. */
function segredoPush_() {
  var s = configValor_('segredoScript', '');
  if (s) return s;
  s = Utilities.base64EncodeWebSafe(Utilities.getUuid() + Utilities.getUuid()).replace(/=+$/, '').slice(0, 40);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('Config') || ss.insertSheet('Config');
  if (aba.getLastRow() === 0) aba.appendRow(['chave', 'valor']);
  aba.appendRow(['segredoScript', s]);
  return s;
}

/** Manda uma notificação para os moradores (nomes ou 'todos'). Quem não ativou no app simplesmente não recebe. */
function pushApp_(para, categoria, titulo, corpo, abrir, chave) {
  try {
    var r = UrlFetchApp.fetch(BACKEND_URL, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      followRedirects: true,
      payload: JSON.stringify({ action: 'pushEnviar', segredo: segredoPush_(), para: para, categoria: categoria, titulo: titulo, corpo: corpo || '', abrir: abrir || '', chave: chave || '' }),
    });
    return r.getResponseCode() === 200;
  } catch (e) {
    return false;
  }
}

function notificarCelular_(to, assunto, push) {
  var emails = String(to || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
  var moradores = getListaMoradores(true);
  var nomes = moradores.filter(function (m) { return emails.indexOf(String(m.email).toLowerCase()) >= 0; }).map(function (m) { return m.nome; });
  if (!nomes.length) return;
  var titulo = push.titulo || String(assunto || '').replace(/\s*·\s*Tocah\s*🐰?\s*$/i, '').replace(/^\[TESTE\]\s*/, '');
  var a = String(assunto || '').toLowerCase();
  var categoria = push.categoria || (/m[aá]quina|roupa|panos/.test(a) ? 'maquina' : /avalia|nota|multa/.test(a) ? 'avaliacao' : 'tarefas');
  var corpo = push.corpo || (categoria === 'maquina' ? 'Toque para ver a escala da máquina.' : 'Toque para ver no app.');
  var abrir = push.abrir || (categoria === 'maquina' ? 'Inicio' : 'Tarefas');
  pushApp_(nomes.length === moradores.length ? 'todos' : nomes, categoria, titulo, corpo, abrir, push.chave || '');
}

/** Status para o Diagnóstico da Administração (aba Config, chave statusAppsScript). */
function salvarStatusApps_(extra) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var aba = ss.getSheetByName('Config');
    if (!aba) return;
    var dados = aba.getDataRange().getValues();
    var status = { ultimoTick: new Date().toISOString(), emailsRestantes: MailApp.getRemainingDailyQuota(), erro: (extra && extra.erro) || '' };
    var json = JSON.stringify(status);
    for (var i = 0; i < dados.length; i++) {
      if (String(dados[i][0]).trim() === 'statusAppsScript') {
        aba.getRange(i + 1, 2).setValue(json);
        return;
      }
    }
    aba.appendRow(['statusAppsScript', json]);
  } catch (e) {}
}

function residenteDoCiclo_(estado, chave, nome) {
  if (!estado) return null;
  var c = [estado.anterior, estado.atual].filter(function (x) { return x && x.key === chave; })[0];
  if (!c) return null;
  return (c.residents || []).filter(function (r) { return normNome_(r.nome) === normNome_(nome); })[0] || null;
}

function estadoResidente_(estado, offset, nome) {
  if (!estado) return null;
  var chave = cicloKey_(offset);
  var c = [estado.anterior, estado.atual].filter(function (x) { return x && x.key === chave; })[0];
  if (!c) return null;
  return (c.residents || []).filter(function (r) { return normNome_(r.nome) === normNome_(nome); })[0] || null;
}

/** Quem não entregou recebe o aviso certo para o momento (uma vez por estágio). */
function cobrancaTarefasTocah(estadoApp) {
  var agora = agoraSP_();
  if (agora.hora < 8 || agora.hora > 23) return;
  var estado = estadoApp === undefined ? estadoAvaliacaoDoApp_() : estadoApp;
  var inicio = avaliacaoInicio_();
  var enviados = [];
  [-1, 0].forEach(function (offset) {
    var ciclo = cicloKey_(offset);
    if (ciclo < inicio) return;
    var feitos = concluidasNoApp_(offset);
    var atrib = getAtribuicoesSemana(offset);
    var banh = getBanheiraoSemana(offset);
    var tb = getTarefaBanheirao();
    atrib.forEach(function (a) {
      var nome = normNome_(a.morador.nome);
      if (feitos[nome]) return;
      var r = estadoResidente_(estado, offset, nome);
      if (!r) r = residenteDaPlanilha_(offset, a); // servidor não respondeu: usa os ajustes direto da planilha
      if (r && (r.status === 'entregue' || r.status === 'dispensado' || r.status === 'nao_entregue')) return;
      if (r && r.tarefa) a = { morador: a.morador, tarefa: { area: r.tarefa, prazo: a.tarefa.prazo, freq: a.tarefa.freq, desc: a.tarefa.desc } };
      var p = r ? { prazo: Date.parse(r.prazo), tolerancia: Date.parse(r.tolerancia), lavanderia: /LAVANDERIA/.test(normNome_(r.tarefa)) } : prazosDoCiclo_(offset, a.tarefa.area);
      var est = estagioCobranca_(p, agora);
      if (!est) return;
      var chave = 'cob:' + ciclo + ':' + nome + ':' + est.id;
      if (jaEnviado_(chave)) return;
      var extra = banh && banh.nome === a.morador.nome ? htmlEmailExtraBanheirao(tb) : '';
      var email = montarHtmlCobranca_(a, offset, est.id, p, extra);
      enviarEmail_({ to: a.morador.email, subject: email.assunto, htmlBody: email.html });
      marcarEnviado_(chave);
      enviados.push(a.morador.nome + ' (' + est.id + ')');
    });
  });
  if (enviados.length) registrarLog('Cobrança de tarefas', enviados.join(', '));
}

/** Hoje algum aviso da régua cobre essa pessoa? (aí o lembrete diário simples não sai). */
function temCobrancaHoje_(a, offset, estado) {
  var r = estadoResidente_(estado, offset, a.morador.nome);
  var p = r ? { prazo: Date.parse(r.prazo) } : prazosDoCiclo_(offset, a.tarefa.area);
  var hoje = agoraSP_().dia;
  var diasAte = Math.round((Date.parse(diaSP_(p.prazo) + 'T12:00:00-03:00') - Date.parse(hoje + 'T12:00:00-03:00')) / DIA);
  return diasAte <= 2;
}

/** Lembrete de avaliação: todo dia às 19h para quem ainda tem notas pra dar (e no dia de fechar, ao meio-dia). */
function cobrancaAvaliacaoTocah_(dados) {
  var agora = agoraSP_();
  if (!dados || !dados.emAvaliacao || agora.hora < 12) return;
  var ciclo = [dados.anterior, dados.atual].filter(function (c) { return c && c.key === dados.emAvaliacao; })[0];
  if (!ciclo) return;
  var diaFecha = diaSP_(Date.parse(ciclo.fechamento));
  var ultimoDia = diaFecha === agora.dia;
  if (!ultimoDia && agora.hora < 19) return;
  var porAvaliador = (ciclo.avaliacoes && ciclo.avaliacoes.porAvaliador) || {};
  var enviados = [];
  Object.keys(porAvaliador).forEach(function (nome) {
    var v = porAvaliador[nome];
    var faltam = v.total - v.feitas;
    if (faltam <= 0) return;
    var chave = 'aval:' + ciclo.key + ':' + nome + ':' + agora.dia;
    if (jaEnviado_(chave)) return;
    var email = emailDe_(nome);
    if (!email) return;
    var aviso = { ciclo: ciclo.key, payload: { periodo: ciclo.periodo, fechamento: ciclo.fechamento } };
    enviarEmail_({
      to: email,
      subject: ultimoDia ? '🚨 A avaliação fecha hoje · faltam ' + faltam + ' notas suas' : '⭐ Faltam ' + faltam + ' notas suas na avaliação · Tocah',
      htmlBody: htmlLembreteAvaliacao_(nome, faltam, aviso),
    });
    marcarEnviado_(chave);
    enviados.push(nome);
  });
  if (enviados.length) registrarLog('Cobrança de avaliação', enviados.join(', '));
}

/** Busca o estado da avaliação no app (precisa do servidor acordado). */
function estadoAvaliacaoDoApp_() {
  try {
    var r = UrlFetchApp.fetch(BACKEND_URL + '?action=getAvaliacaoSemana', { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) return null;
    return JSON.parse(r.getContentText());
  } catch (e) {
    return null;
  }
}

/** Multa: e-mail pessoal pra quem levou, explicando o motivo. */
function avisarMultas_(aviso) {
  var p = aviso.payload || {};
  (p.resultados || []).forEach(function (r) {
    if (!r.multa) return;
    var email = emailDe_(r.nome);
    if (!email) return;
    var html = htmlEmailDocOpen('Multa de R$ ' + r.multa + ' lançada na Caixinha.') +
      htmlEmailHeroRoxo('Oi, ' + nomeCurto_(r.nome) + '.', '💸 Multa de R$ ' + r.multa + ' · semana ' + (p.periodo || ''), true, 'Multa da semana') +
      htmlEmailCorpoAbre() +
      '<tr><td>' + htmlEmailLead('Foi lançada uma <b>multa de R$ ' + r.multa + '</b> na Caixinha. Motivo: <b>' + r.motivo + '</b>.', true) + '</td></tr>' +
      '<tr><td>' + htmlEmailLead('Isso entra no seu desempenho. Se achar que foi engano, fala no grupo da casa — a multa pode ser removida da aba Caixinha.') + '</td></tr>' +
      '<tr><td>' + botaoAvaliar_('Ver no app') + '</td></tr>' +
      htmlEmailCorpoFecha() + htmlEmailRodape() + htmlEmailDocClose();
    enviarEmail_({ to: email, subject: '💸 Multa de R$ ' + r.multa + ' na Caixinha · Tocah', htmlBody: html });
  });
}

/** Bloco do e-mail de segunda: quem ainda não entregou a semana passada (todo mundo vê). */
function htmlPendentesSemanaPassada_() {
  if (cicloKey_(-1) < avaliacaoInicio_()) return '';
  var feitos = concluidasNoApp_(-1);
  var estado = estadoAvaliacaoDoApp_();
  var pend = getAtribuicoesSemana(-1).filter(function (a) {
    var r = estadoResidente_(estado, -1, a.morador.nome);
    if (r && r.status === 'dispensado') return false;
    return !feitos[normNome_(a.morador.nome)];
  });
  if (!pend.length) return '';
  var nomes = pend.map(function (a) { return '<b>' + nomeCurto_(a.morador.nome) + '</b> (' + nomeBonitoTarefa_(a.tarefa.area) + ')'; }).join(', ');
  return '<tr><td>' + htmlEmailLead('📸 Ainda falta a foto da semana passada: ' + nomes + '. Dá até <b>quarta 23h59</b> — depois disso entra multa de R$ ' + multaValor_() + '.', true) + '</td></tr>\n';
}

/** Entrega com foto + avaliação semanal: desligada, a não ser que a aba Config tenha avaliacaoAtiva = sim. */
function avaliacaoLigada_() {
  return /^(sim|s|true|1)$/i.test(String(configValor_('avaliacaoAtiva', 'não')).trim());
}

function safePendentesSemanaPassada_() {
  if (!avaliacaoLigada_()) return '';
  try {
    return htmlPendentesSemanaPassada_();
  } catch (e) {
    return '';
  }
}

/* =====================================================================
 * E-MAIL "COMO FUNCIONAM AS TAREFAS" · apresentação do rodízio, prazos e multa
 * Menu: Bot Tarefas → Como funcionam as tarefas (e-mail)
 *  - Prévia: só para o admin (com faixa amarela de teste)
 *  - Enviar para todos: cada morador recebe a sua versão (com a tarefa e a sequência dele)
 * O botão principal leva ao descritivo completo (GUIA_TAREFAS_URL).
 * ===================================================================== */

/** Recado opcional no topo do e-mail. Deixe '' para não mostrar. */
var APRESENTACAO_RECADO = 'O Felipe chega no dia 23/11 e entra no rodízio a partir daí. Seja bem-vindo, Felipe! 💜 Na semana de 16 a 22/11, ainda com 4 pessoas, o Guilherme fica com o Quintal + Nilde e também o Lixo.';
var ADMIN_TAREFAS = 'GUILHERME';

function enviarApresentacaoTarefasTESTE() {
  var admin = getListaMoradores(true).filter(function (m) { return m.nome === ADMIN_TAREFAS; })[0];
  if (!admin) throw new Error('Admin não está na lista de moradores.');
  enviarEmail_({
    to: admin.email,
    subject: '[TESTE] 📘 Como funcionam as tarefas da Tocah',
    htmlBody: montarHtmlApresentacaoTarefas_(admin, true),
  });
  registrarLog('Apresentação das tarefas', '[TESTE] Enviado para ' + admin.email);
  alertaSeguro_('✅ Prévia enviada para ' + admin.email + '.');
}

function enviarApresentacaoTarefasTodos() {
  try {
    var ui = SpreadsheetApp.getUi();
    if (ui.alert('📘 Como funcionam as tarefas', 'Enviar o e-mail de apresentação para TODOS os moradores?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  } catch (e) { /* sem tela (gatilho): segue */ }
  var ok = [];
  var falhas = [];
  getListaMoradores(true).forEach(function (m) {
    try {
      var enviado = enviarEmail_({ to: m.email, subject: '📘 Como funcionam as tarefas da Tocah', htmlBody: montarHtmlApresentacaoTarefas_(m, false) });
      (enviado ? ok : falhas).push(m.nome);
    } catch (e) {
      falhas.push(m.nome + ' (' + String(e.message || e) + ')');
    }
  });
  registrarLog('Apresentação das tarefas', 'Enviado: ' + (ok.join(', ') || '—') + (falhas.length ? ' · Falhou: ' + falhas.join(', ') : ''));
  alertaSeguro_('✅ Apresentação enviada para ' + ok.length + ' de ' + getListaMoradores(true).length + '.' + (falhas.length ? '\nFalhou: ' + falhas.join(', ') : ''));
}

function enviarApresentacaoPorNome_(nome) {
  var m = getListaMoradores(true).filter(function (x) { return x.nome === nome; })[0];
  if (!m) throw new Error('Morador não encontrado: ' + nome);
  enviarEmail_({ to: m.email, subject: '📘 Como funcionam as tarefas da Tocah', htmlBody: montarHtmlApresentacaoTarefas_(m, false) });
  registrarLog('Apresentação das tarefas', 'Enviado para ' + nome);
  alertaSeguro_('✅ Apresentação enviada para ' + nome + '.');
}

function enviarApresentacao_ALLAN() { enviarApresentacaoPorNome_('ALLAN'); }
function enviarApresentacao_RAMON() { enviarApresentacaoPorNome_('RAMON'); }
function enviarApresentacao_GUSTAVO() { enviarApresentacaoPorNome_('GUSTAVO'); }
function enviarApresentacao_GUILHERME() { enviarApresentacaoPorNome_('GUILHERME'); }
function enviarApresentacao_FELIPE() { enviarApresentacaoPorNome_('FELIPE'); }

function abrirDescritivoTarefas() {
  var html = HtmlService.createHtmlOutput(htmlPainelDoc_(
      '<div class="hero"><div class="ov light">Tarefas da casa</div><div class="h1">Abrindo o descritivo…</div></div>' +
      '<button class="primary" onclick="window.open(\'' + GUIA_TAREFAS_URL + '\',\'_blank\');google.script.host.close()">Abrir o descritivo 📘</button>' +
      '<script>window.open(\'' + GUIA_TAREFAS_URL + '\',\'_blank\');</script>')).setWidth(320).setHeight(190);
  SpreadsheetApp.getUi().showModalDialog(html, 'Tocah');
}

/** Valor da aba Config (mesmas chaves que o app usa). */
function configValor_(chave, padrao) {
  try {
    var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
    if (aba) {
      var linhas = aba.getDataRange().getValues();
      for (var i = 0; i < linhas.length; i++) {
        if (String(linhas[i][0]).trim() === chave) return String(linhas[i][1]).trim() || padrao;
      }
    }
  } catch (e) {}
  return padrao;
}

/** "16/11 a 22/11" da semana atual + offset. */
function periodoCurto_(offset) {
  var seg = new Date(inicioSemanaSP_().getTime() + (offset || 0) * 7 * 86400000 + 12 * 3600000);
  var dom = new Date(seg.getTime() + 6 * 86400000);
  var f = function (d) { return Utilities.formatDate(d, 'America/Sao_Paulo', 'dd/MM'); };
  return f(seg) + ' a ' + f(dom);
}

/** Ícone e resumo de uma linha de cada tarefa (o detalhe completo fica no descritivo). */
function resumoTarefa_(area) {
  var a = normNome_(area);
  if (a.indexOf('QUINTAL') !== -1) return { icone: '🐰', resumo: 'Quintal varrido a cada 2 dias e a Nilde alimentada 2x por dia, todos os dias.' };
  if (a.indexOf('LAVANDERIA') !== -1) return { icone: '🧺', resumo: 'Lavar os panos da casa, limpar a lavanderia e varrer o chão.' };
  if (a.indexOf('COZINHA') !== -1) return { icone: '🍳', resumo: 'Pia, fogão, micro-ondas e filtro limpos, louça guardada, ralo todo dia e chão até domingo.' };
  if (a.indexOf('SALA') !== -1) return { icone: '📺', resumo: 'Lixinhos, teias, chão varrido, TV e estante sem pó e tudo organizado.' };
  if (a.indexOf('LIXO') !== -1) return { icone: '🗑️', resumo: 'Tirar o lixo todo dia, orgânico na lixeira e recicláveis organizados no portão lateral.' };
  if (a.indexOf('BANHEIR') !== -1) return { icone: '🚿', resumo: 'Vaso, pia, box, ralo, espelho e chão.' };
  return { icone: '🧹', resumo: '' };
}

function montarHtmlApresentacaoTarefas_(morador, ehTeste) {
  var C = TOCAH_COR;
  var ff = htmlEmailFontStack();
  var nome = nomeCurto_(morador.nome);
  var multa = multaValor_();
  var b = function (t) { return '<b style="font-weight:800;color:' + C.text + ';">' + t + '</b>'; };
  var tarefas = getTarefasBase();

  function titulo_(overline, t, sub) {
    return '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + C.primary + ';">' + overline + '</div>' +
        '<div style="margin:3px 0 ' + (sub ? '4px' : '14px') + ';font-size:20px;font-weight:900;line-height:1.25;color:' + C.text + ';">' + t + '</div>' +
        (sub ? '<div style="margin:0 0 14px;font-size:14px;font-weight:600;line-height:1.5;color:' + C.textMuted + ';">' + sub + '</div>' : '');
  }
  function linha_(conteudo) { return '<tr><td>' + conteudo + '</td></tr>\n'; }
  function texto_(t) { return '<div style="font-size:14px;font-weight:600;line-height:1.6;color:' + C.textMuted + ';">' + t + '</div>'; }

  /** Etapa da linha do tempo: selo com o dia + título + texto. */
  function etapa_(rotulo, dia, cor, tituloEtapa, txt, ultimo) {
    var borda = ultimo ? '' : 'border-bottom:1px solid ' + C.border + ';';
    return '<tr>' +
        '<td width="70" valign="top" style="width:70px;padding:12px 0;' + borda + '">' +
        '<div style="width:58px;padding:8px 0 7px;border-radius:14px;text-align:center;background-color:' + cor.bg + ';font-family:' + ff + ';">' +
        '<div style="font-size:9px;font-weight:800;letter-spacing:0.1em;color:' + cor.fg + ';">' + rotulo + '</div>' +
        '<div style="margin-top:2px;font-size:15px;font-weight:900;line-height:1.1;color:' + cor.fg + ';">' + dia + '</div></div></td>' +
        '<td valign="top" style="padding:12px 0;' + borda + 'font-family:' + ff + ';">' +
        '<div style="font-size:15px;font-weight:800;line-height:1.35;color:' + C.text + ';">' + tituloEtapa + '</div>' +
        '<div style="margin-top:3px;font-size:14px;font-weight:600;line-height:1.5;color:' + C.textMuted + ';">' + txt + '</div></td></tr>';
  }

  /** Lista numerada. */
  function passos_(itens) {
    var h = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">';
    for (var i = 0; i < itens.length; i++) {
      var borda = i === itens.length - 1 ? '' : 'border-bottom:1px solid ' + C.border + ';';
      h += '<tr><td width="40" valign="top" style="width:40px;padding:11px 0;' + borda + '">' +
          '<div style="width:28px;height:28px;line-height:28px;border-radius:50%;text-align:center;background-color:' + C.primarySoft +
          ';color:' + C.onPrimarySoft + ';font-family:' + ff + ';font-size:12px;font-weight:900;">' + (i + 1) + '</div></td>' +
          '<td valign="top" style="padding:11px 0;' + borda + 'font-family:' + ff + ';">' +
          '<div style="font-size:15px;font-weight:800;line-height:1.35;color:' + C.text + ';">' + itens[i][0] + '</div>' +
          '<div style="margin-top:2px;font-size:14px;font-weight:600;line-height:1.5;color:' + C.textMuted + ';">' + itens[i][1] + '</div></td></tr>';
    }
    return h + '</table>';
  }

  // ===== Recado de teste / novidade =====
  var banner = ehTeste ?
      linha_('<div style="margin:0 0 12px;padding:12px 16px;border-radius:16px;background-color:' + C.warningSoft + ';border:1px solid #F1DDB4;font-family:' + ff +
          ';font-size:13px;font-weight:700;line-height:1.45;color:' + C.onWarningSoft + ';text-align:center;">⚠️ MODO TESTE — no envio de verdade, cada morador recebe a própria versão.</div>') : '';

  var semanas = semanasDesdeAncora_(0);
  var dataViraTudo = Utilities.formatDate(new Date(RODIZIO_ANCORA_MS + 12 * 3600000), 'America/Sao_Paulo', 'dd/MM');
  var novidade = semanas < 0 ?
      'A partir de ' + b('segunda, ' + dataViraTudo) + ', com 5 moradores, ' + b('todas as tarefas entram no rodízio') + ', inclusive o lixo, que antes era fixo.' :
      'Desde ' + dataViraTudo + ', ' + b('todas as tarefas estão no rodízio') + ', inclusive o lixo.';

  var intro = htmlEmailCard_(
      titulo_('Rodízio', 'Todo mundo passa por tudo') +
      texto_(novidade + ' Toda segunda cada um anda uma casa na lista: ' +
          b('Quintal + Nilde → Lavanderia → Cozinha → Sala → Lixo') + ' e volta pro começo. Em ' + tarefas.length + ' semanas você passa por todas.') +
      (APRESENTACAO_RECADO ? '<div style="margin-top:14px;padding:12px 14px;border-radius:14px;background-color:' + C.primarySoft + ';font-size:14px;font-weight:700;line-height:1.5;color:' + C.onPrimarySoft + ';">' + APRESENTACAO_RECADO + '</div>' : '') +
      '<div style="margin-top:14px;">' +
      htmlEmailPill_('🔄 Troca toda segunda', C.primarySoft, C.onPrimarySoft) +
      htmlEmailPill_('📅 Prazo até domingo', C.successSoft, C.onSuccessSoft) +
      htmlEmailPill_('💸 Multa de R$ ' + multa, C.dangerSoft, C.onDangerSoft) + '</div>');

  // ===== Sua tarefa agora =====
  var atual = getAtribuicoesSemana(0).filter(function (a) { return a.morador.nome === morador.nome; })[0];
  var banh = getBanheiraoSemana(0);
  var tb = getTarefaBanheirao();
  var cardAtual = atual ?
      htmlEmailCartaoMorador_(morador.nome, atual.tarefa, banh && banh.nome === morador.nome ? htmlEmailExtraBanheirao(tb) : '', true) : '';
  var rotuloAtual = 'Sua tarefa nesta semana';
  if (!atual) {
    // Ainda não chegou na casa: mostra a primeira tarefa dele.
    for (var w0 = 1; w0 <= 8 && !cardAtual; w0++) {
      var prim = getAtribuicoesSemana(w0).filter(function (x) { return x.morador.nome === morador.nome; })[0];
      if (prim) {
        rotuloAtual = 'Sua primeira tarefa · a partir de ' + periodoCurto_(w0).split(' a ')[0];
        cardAtual = htmlEmailCartaoMorador_(morador.nome, prim.tarefa, '', true);
      }
    }
  }

  // ===== Sua sequência (esta semana + 4) =====
  var seq = '';
  for (var w = 0; w < tarefas.length; w++) {
    var a = getAtribuicoesSemana(w).filter(function (x) { return x.morador.nome === morador.nome; })[0];
    if (!a) continue;
    var bw = getBanheiraoSemana(w);
    var r = resumoTarefa_(a.tarefa.area);
    var borda = w === tarefas.length - 1 ? '' : 'border-bottom:1px solid ' + C.border + ';';
    seq += '<tr>' +
        '<td valign="middle" style="padding:10px 0;' + borda + 'font-family:' + ff + ';">' +
        '<div style="font-size:12px;font-weight:800;color:' + (w === 0 ? C.primary : C.textSubtle) + ';">' + (w === 0 ? 'ESTA SEMANA · ' : '') + periodoCurto_(w) + '</div>' +
        '<div style="margin-top:2px;font-size:15px;font-weight:800;color:' + C.text + ';">' + r.icone + ' ' + nomeBonitoTarefa_(a.tarefa.area).replace(' 🐰', '') + '</div></td>' +
        '<td align="right" valign="middle" style="padding:10px 0;' + borda + '">' +
        (bw && bw.nome === morador.nome ? htmlEmailPill_('🚿 + banheirão', C.dangerSoft, C.onDangerSoft) : '') + '</td></tr>';
  }
  var cardSeq = htmlEmailCard_(
      titulo_('Sua sequência', 'Suas próximas semanas', 'Previsão do rodízio. A escala oficial de cada semana é a do app.') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' + seq + '</table>');

  // ===== Calendário da semana =====
  var cinza = { bg: C.surfaceAlt, fg: C.textMuted };
  var roxo = { bg: C.primarySoft, fg: C.onPrimarySoft };
  var verde = { bg: C.successSoft, fg: C.onSuccessSoft };
  var amarelo = { bg: C.warningSoft, fg: C.onWarningSoft };
  var vermelho = { bg: C.dangerSoft, fg: C.onDangerSoft };
  var calendario = htmlEmailCard_(
      titulo_('Calendário', 'Como é uma semana', 'A semana vai de segunda a domingo. O resto é automático.') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' +
      etapa_('SEG', '8h', roxo, 'Troca da escala',
          'De madrugada a tarefa nova já aparece no app e, às 8h, chega o e-mail com quem faz o quê na semana.') +
      etapa_('SEG–DOM', 'Faça', cinza, 'Mãos à obra',
          'Lembrete às 8h com a sua tarefa. ' + b('Lixo e Nilde são todo dia') + ', não só uma vez na semana.') +
      etapa_('DOM', '23h59', verde, 'Prazo da tarefa',
          'A tarefa precisa estar feita até domingo 23h59 (' + b('Lavanderia e Panos: segunda 23h59') + '). Antes disso chegam avisos: 2 dias antes, na véspera e no dia (9h, 18h e 22h).') +
      etapa_('SEG–QUA', 'Atraso', amarelo, 'Ainda dá, mas conta atraso',
          'Não deu até domingo? Ainda dá pra fazer até ' + b('quarta 23h59') + '. Cada dia de atraso fica registrado, e chega um lembrete por dia.') +
      etapa_('QUA', '23h59', vermelho, 'Multa automática',
          'Quem não fez a tarefa até quarta 23h59 leva ' + b('multa de R$ ' + multa) + ' na Caixinha, sem ninguém precisar cobrar.', true) +
      '</table>');

  // ===== As tarefas =====
  var itens = tarefas.map(function (t) {
    var r = resumoTarefa_(t.area);
    return [r.icone + ' ' + nomeBonitoTarefa_(t.area).replace(' 🐰', ''), r.resumo + ' <span style="color:' + C.textSubtle + ';">· ' + prazoBonito_(t.prazo) + '</span>'];
  });
  var gruposB = BANHEIRAO_GRUPO.map(nomeCurto_);
  itens.push(['🚿 Banheirão (extra)', resumoTarefa_('BANHEIRAO').resumo + ' Gira só entre ' + gruposB.slice(0, -1).join(', ') + ' e ' + gruposB.slice(-1) +
      ', um por semana, junto com a tarefa normal. <span style="color:' + C.textSubtle + ';">· Até domingo</span>']);
  var cardTarefas = htmlEmailCard_(
      titulo_('As tarefas', 'O que cada uma inclui', 'Resumo. O passo a passo completo de cada uma está no descritivo.') +
      passos_(itens) +
      '<div style="margin-top:14px;">' + botaoAvaliar_('Ver o descritivo completo das tarefas →', GUIA_TAREFAS_URL) + '</div>');

  // ===== Multa =====
  var regrasMulta = passos_([
    ['Não fez a tarefa até quarta 23h59', 'Multa de ' + b('R$ ' + multa) + ' lançada sozinha na Caixinha.'],
    ['Fez com atraso (até quarta)', 'Não tem multa, mas os dias de atraso ficam registrados.'],
  ]);
  var cardMulta = htmlEmailCard_(
      titulo_('Multa', 'Quanto, quando e por quê') +
      '<div style="padding:16px 14px;border-radius:18px;background-color:' + C.dangerSoft + ';text-align:center;">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + C.onDangerSoft + ';">Valor por semana</div>' +
      '<div style="margin-top:4px;font-size:36px;font-weight:900;line-height:1.05;color:' + C.onDangerSoft + ';">R$ ' + multa + '</div>' +
      '<div style="margin-top:6px;font-size:13px;font-weight:700;color:' + C.onDangerSoft + ';">vai para a Caixinha da casa</div></div>' +
      '<div style="margin-top:6px;">' + regrasMulta + '</div>' +
      '<div style="margin-top:12px;padding:14px;border-radius:16px;background-color:' + C.surfaceAlt + ';font-family:' + ff + ';">' +
      '<div style="font-size:14px;font-weight:900;color:' + C.text + ';">Por que existe multa?</div>' +
      '<div style="margin-top:4px;font-size:14px;font-weight:600;line-height:1.55;color:' + C.textMuted + ';">' +
      'Tarefa que não é feita não some: vira louça acumulada, lixo com bicho, a Nilde sem comida, ou trabalho a mais pra outra pessoa. ' +
      'A multa não é pra arrecadar: o dinheiro vai pra Caixinha e volta pra todo mundo em compras da casa. É o jeito justo de quem não fez compensar quem fez.</div></div>' +
      '<div style="margin-top:10px;font-size:13px;font-weight:600;line-height:1.5;color:' + C.textSubtle + ';">Achou que foi engano? Fala no grupo: a multa pode ser revista e removida.</div>');

  // ===== Imprevistos =====
  var cardImprevistos = htmlEmailCard_(
      titulo_('Imprevistos', 'Viagem, doença ou semana puxada') +
      passos_([
        ['Avise antes do prazo', 'Fala no grupo da casa. O admin pode ' + b('trocar sua tarefa, mudar o prazo ou te dispensar') + ' na semana pelo app, e a cobrança para na hora.'],
        ['Quer trocar com alguém?', 'Combinem entre vocês e avisem o admin pra ajustar no app. Sem ajuste, a cobrança vai pra quem está na escala.'],
        ['Não deu tempo até domingo?', 'Ainda dá até quarta 23h59, com atraso registrado. Depois disso entra a multa.'],
      ]));

  // ===== Botão final =====
  var botaoFinal = botaoAvaliar_('Ler o descritivo completo 📘', GUIA_TAREFAS_URL);

  var periodo = getPeriodoValidade(0);
  return (
      htmlEmailDocOpen('Rodízio de todas as tarefas, prazos e multa: tudo o que você precisa saber.') +
      htmlEmailHeroRoxo('Oi, ' + nome + '! Como funcionam as tarefas', '🔄 Rodízio · 📅 prazos · 💸 multa', true, 'Tarefas da casa') +
      htmlEmailCorpoAbre() +
      banner +
      linha_(htmlEmailChipPeriodo(periodo) +
          htmlEmailLead('A casa fica em ordem quando cada um faz a sua parte na semana. Aqui vai o essencial; o detalhe de cada tarefa está no ' +
              '<a href="' + GUIA_TAREFAS_URL + '" style="color:' + C.primary + ';font-weight:800;text-decoration:none;">descritivo completo</a>.')) +
      linha_(intro) +
      linha_(botaoAvaliar_('Ver o descritivo completo das tarefas →', GUIA_TAREFAS_URL)) +
      (cardAtual ? linha_('<div style="margin:6px 4px 8px;font-family:' + ff + ';font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + C.primary + ';">' + rotuloAtual + '</div>' + cardAtual) : '') +
      linha_(cardSeq) +
      linha_(calendario) +
      linha_(cardTarefas) +
      linha_(cardMulta) +
      linha_(cardImprevistos) +
      linha_(botaoFinal) +
      htmlEmailCorpoFecha() +
      htmlEmailRodape('Mensagem automática das tarefas. Dúvidas? Fala no grupo da casa.') +
      htmlEmailDocClose()
  );
}


/* =====================================================================
 * MÁQUINA DE LAVAR · e-mail às 8h para quem lava no dia
 * Escala de segunda a domingo. Pode trocar na aba Config, chave "escalaMaquina":
 *   PANOS,GUILHERME,,FELIPE,GUSTAVO,RAMON,ALLAN   (vazio = dia livre)
 * "PANOS" vai para quem está com Lavanderia e Panos naquela semana.
 * A mesma chave é lida pelo app (Início e Tarefas).
 * ===================================================================== */

var ESCALA_MAQUINA_PADRAO = ['PANOS', 'GUILHERME', '', 'FELIPE', 'GUSTAVO', 'RAMON', 'ALLAN'];
var DIAS_MAQUINA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

function escalaMaquina_() {
  var raw = configValor_('escalaMaquina', '');
  if (!raw) return ESCALA_MAQUINA_PADRAO.slice();
  var partes = raw.split(/[,;]/).map(function (x) { return String(x).trim().toUpperCase(); });
  return DIAS_MAQUINA.map(function (_, i) { return partes[i] || ''; });
}

/** 0 = segunda … 6 = domingo, em SP. */
function diaMaquina_(data) {
  return (Number(Utilities.formatDate(data, 'America/Sao_Paulo', 'u')) + 6) % 7;
}

/** Quem lava na data: { morador, panos, dia, escala } ou null se o dia é livre / ninguém. */
function quemLavaNoDia_(data) {
  var escala = escalaMaquina_();
  var dia = diaMaquina_(data);
  var nome = escala[dia];
  if (!nome) return null;
  var ymd = Utilities.formatDate(data, 'America/Sao_Paulo', 'yyyy-MM-dd');
  var semanaOffset = Math.round((segundaDaData_(data) - inicioSemanaSP_().getTime()) / (7 * 86400000));
  var panos = nome === 'PANOS';
  var morador = null;
  // Lavanderia e Panos vence na segunda seguinte: na segunda, os panos são de quem fechou a semana que acabou.
  if (panos && dia === 0) semanaOffset -= 1;
  if (panos) {
    var a = atribuicoesComAjustes_(semanaOffset).filter(function (x) {
      return /LAVANDERIA/i.test(x.tarefa && x.tarefa.area || '');
    })[0];
    morador = a ? a.morador : null;
  } else {
    morador = getListaMoradores(true).filter(function (m) { return normNome_(m.nome) === normNome_(nome); })[0] || null;
  }
  if (!morador || !morador.email) return null;
  if (morador.inicio && morador.inicio > ymd) return null; // ainda não mora na casa
  return { morador: morador, panos: panos, dia: dia, escala: escala, data: data };
}

/** Meio-dia (ms) da segunda-feira da semana da data, em SP. */
function segundaDaData_(data) {
  var meioDia = new Date(Utilities.formatDate(data, 'America/Sao_Paulo', 'yyyy-MM-dd') + 'T12:00:00-03:00');
  return meioDia.getTime() - diaMaquina_(data) * 86400000 - 12 * 3600000;
}

/** Faixa da semana: 7 bolinhas (Seg…Dom) com a inicial de quem lava; hoje em roxo. */
function htmlSemanaMaquina_(escala, destaque) {
  var ff = htmlEmailFontStack();
  var curtos = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
  var cels = escala.map(function (nome, i) {
    var hoje = i === destaque;
    var c = !nome ? { bg: TOCAH_COR.surfaceAlt, fg: TOCAH_COR.textSubtle } : nome === 'PANOS' ? { bg: '#E0F0FD', fg: '#0B4A75' } : corAvatar_(nome);
    var bolinha = hoje ? { bg: TOCAH_COR.primary, fg: '#FFFFFF' } : c;
    var ini = !nome ? '–' : nome === 'PANOS' ? '🧽' : nome.charAt(0);
    var rot = !nome ? 'livre' : nome === 'PANOS' ? 'panos' : nomeCurto_(nome);
    return '<td align="center" valign="top" width="14%" style="padding:10px 0 12px;border-radius:16px;' +
        (hoje ? 'background-color:' + TOCAH_COR.primarySoft + ';' : '') + '">' +
        '<div style="font-family:' + ff + ';font-size:10px;font-weight:900;letter-spacing:0.08em;color:' + (hoje ? TOCAH_COR.onPrimarySoft : TOCAH_COR.textSubtle) + ';">' + curtos[i] + '</div>' +
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px auto 0;border-collapse:separate;"><tr>' +
        '<td width="34" height="34" align="center" valign="middle" style="width:34px;height:34px;border-radius:50%;background-color:' + bolinha.bg + ';color:' + bolinha.fg +
        ';font-family:' + ff + ';font-size:14px;font-weight:900;line-height:34px;text-align:center;">' + ini + '</td></tr></table>' +
        '<div style="margin-top:5px;font-family:' + ff + ';font-size:10px;font-weight:' + (hoje ? '900' : '700') + ';color:' + (hoje ? TOCAH_COR.onPrimarySoft : TOCAH_COR.textMuted) + ';">' + rot + '</div>' +
        '</td>';
  }).join('');
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;table-layout:fixed;"><tr>' + cels + '</tr></table>';
}

function htmlDicaMaquina_(icone, titulo, texto) {
  var ff = htmlEmailFontStack();
  return '<tr><td valign="top" width="14" style="width:14px;padding:3px 12px 14px 0;"><div style="width:3px;height:34px;background-color:' + TOCAH_COR.primary + ';"></div></td>' +
      '<td valign="top" style="padding:0 0 14px;font-family:' + ff + ';">' +
      '<div style="font-size:14px;font-weight:bold;color:' + TOCAH_COR.text + ';">' + titulo + '</div>' +
      '<div style="margin-top:2px;font-size:13px;line-height:1.5;color:' + TOCAH_COR.textMuted + ';">' + texto + '</div>' +
      '</td></tr>';
}
function montarHtmlMaquina_(q) {
  var ff = htmlEmailFontStack();
  var nome = nomeCurto_(q.morador.nome);
  var diaTxt = DIAS_MAQUINA[q.dia];
  var dataTxt = Utilities.formatDate(q.data, 'America/Sao_Paulo', 'dd/MM');
  var proximo = '';
  for (var k = 1; k <= 7 && !proximo; k++) {
    var n = q.escala[(q.dia + k) % 7];
    if (n) proximo = (k === 1 ? 'amanhã' : DIAS_MAQUINA[(q.dia + k) % 7]) + ' é ' + (n === 'PANOS' ? 'dia dos panos' : 'do ' + nomeCurto_(n));
  }
  var titulo = q.panos ? 'Hoje é dia de lavar os panos da casa' : 'Hoje é seu dia de lavar roupa';
  var sub = q.panos ?
      'A tarefa Lavanderia e Panos está com você, então a máquina hoje é sua.' :
      'A máquina é toda sua hoje, ' + nome + '. Bom dia de roupa limpa!';

  var hero =
      '<tr><td style="padding:0 0 14px;">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-radius:28px;' +
      'background-color:' + TOCAH_COR.primary + ';background-image:linear-gradient(150deg,' + TOCAH_COR.primary + ' 0%,' + TOCAH_COR.primaryDark + ' 100%);">' +
      '<tr><td align="center" style="padding:26px 22px 26px;font-family:' + ff + ';">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.78);">' +
      'Máquina de lavar · ' + diaTxt + ', ' + dataTxt + '</div>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px auto 16px;border-collapse:separate;"><tr>' +
      '<td width="92" height="92" align="center" valign="middle" style="width:92px;height:92px;border-radius:50%;background-color:rgba(255,255,255,0.16);' +
      'border:2px solid rgba(255,255,255,0.32);font-size:46px;line-height:92px;text-align:center;">' + (q.panos ? '🧽' : '🧺') + '</td></tr></table>' +
      '<div style="font-size:24px;font-weight:900;line-height:1.2;color:#FFFFFF;">' + titulo + '</div>' +
      '<div style="margin-top:8px;font-size:14px;font-weight:600;line-height:1.5;color:rgba(255,255,255,0.88);">' + sub + '</div>' +
      '</td></tr></table></td></tr>\n';

  var semana = htmlEmailCard_(
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';margin:0 0 10px;">Escala da máquina</div>' +
      htmlSemanaMaquina_(q.escala, q.dia));

  var dicas = q.panos ? [
    ['🧽', 'Panos de prato e de chão separados', 'Pano de chão nunca junto com o de prato.'],
    ['🔥', 'Água quente ajuda', 'Se der, use o ciclo mais quente para os panos de prato.'],
    ['🧺', 'Libere a máquina e o varal', proximo ? 'Recolha tudo até amanhã cedo: ' + proximo + '.' : 'Recolha tudo até amanhã cedo.'],
  ] : [
    ['👕', 'Separe antes de lavar', 'Brancas de um lado, coloridas e escuras do outro.'],
    ['⏰', 'Recolha até amanhã cedo', proximo ? 'Libere a máquina e o varal: ' + proximo + '.' : 'Libere a máquina e o varal pro próximo.'],
    ['🚪', 'Deixe a tampa aberta no fim', 'Ajuda a máquina a secar e não pegar cheiro.'],
  ];
  var cardDicas = htmlEmailCard_(
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';margin:0 0 14px;">Pra deixar tudo certo</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' +
      dicas.map(function (d) { return htmlDicaMaquina_(d[0], d[1], d[2]); }).join('') + '</table>');

  return (
      htmlEmailDocOpen(titulo + ' · ' + (proximo ? proximo.charAt(0).toUpperCase() + proximo.slice(1) + '.' : '')) +
      hero +
      htmlEmailCorpoAbre() +
      '<tr><td>' + semana + '</td></tr>\n' +
      '<tr><td>' + cardDicas + '</td></tr>\n' +
      htmlEmailCorpoFecha() +
      htmlEmailRodape('Aviso automático da máquina de lavar, todo dia às 8h para quem é a vez. A escala também está no app. Precisa trocar de dia? Combina com alguém no grupo da casa.') +
      htmlEmailDocClose()
  );
}

/** Aviso do dia (8h). opcoes.para = e-mail de teste; opcoes.forcar = ignora "já enviado". */
function enviarLembreteMaquina_(opcoes) {
  opcoes = opcoes || {};
  var hoje = new Date();
  var q = quemLavaNoDia_(hoje);
  var ymd = Utilities.formatDate(hoje, 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (!q) return 'Hoje (' + DIAS_MAQUINA[diaMaquina_(hoje)] + ') a máquina está livre: ninguém para avisar.';
  var props = PropertiesService.getScriptProperties();
  var chave = 'maq:' + ymd;
  if (!opcoes.para && !opcoes.forcar && props.getProperty(chave)) return 'Já avisado hoje.';
  enviarEmail_({
    to: opcoes.para || q.morador.email,
    subject: (opcoes.para ? '[TESTE] ' : '') + (q.panos ? '🧽 Hoje é dia de lavar os panos da casa' : '🧺 Hoje é seu dia de lavar roupa') + ' · Tocah',
    htmlBody: montarHtmlMaquina_(q),
    push: {
      categoria: 'maquina',
      titulo: q.panos ? '🧽 Hoje é dia dos panos da casa' : '🧺 Hoje a máquina é sua',
      corpo: q.panos ? 'Você está com Lavanderia e Panos: panos de prato, de chão e toalhas da cozinha.' : 'Seu dia de lavar roupa. Recolha tudo até amanhã cedo pra liberar pro próximo.',
      abrir: 'Inicio',
    },
  });
  if (!opcoes.para) {
    props.setProperty(chave, String(Date.now()));
    registrarLog('Máquina de lavar', 'Aviso para ' + q.morador.nome + (q.panos ? ' (panos)' : ''));
  }
  return 'Enviado para ' + nomeCurto_(q.morador.nome) + (q.panos ? ' (panos da casa)' : '') + (opcoes.para ? ' (teste no seu e-mail)' : '') + '.';
}

function lembreteMaquinaHoje() { enviarLembreteMaquina_(); }

/** Gatilho antigo da véspera: não manda mais nada (fica só para não dar erro se ainda estiver ligado). */
function lembreteMaquinaAmanha() {}

function lembreteMaquinaHojeManual() {
  alertaSeguro_('Máquina de lavar\n\n' + enviarLembreteMaquina_({ forcar: true }));
}

function testeLembreteMaquina() {
  var eu = Session.getActiveUser().getEmail() || emailDe_('GUILHERME');
  alertaSeguro_('Máquina de lavar\n\n' + enviarLembreteMaquina_({ para: eu }));
}

function mostrarEscalaMaquina() {
  var escala = escalaMaquina_();
  var hoje = diaMaquina_(new Date());
  var linhas = escala.map(function (n, i) {
    return (i === hoje ? '▶ ' : '   ') + DIAS_MAQUINA[i] + ': ' + (!n ? 'livre' : n === 'PANOS' ? 'panos da casa (quem está com Lavanderia e Panos)' : nomeCurto_(n));
  });
  var ativos = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'lembreteMaquinaHoje'; });
  alertaSeguro_('Escala da máquina\n\n' + linhas.join('\n') + '\n\nLembretes automáticos: ' + (ativos ? 'ligado (todo dia 8h)' : 'desligados') +
      '\nPara mudar: aba Config, chave escalaMaquina.');
}

function ligarLembretesMaquina() {
  var tz = 'America/Sao_Paulo';
  apagarGatilhos_('lembreteMaquinaHoje');
  apagarGatilhos_('lembreteMaquinaAmanha');
  ScriptApp.newTrigger('lembreteMaquinaHoje').timeBased().everyDays(1).atHour(8).inTimezone(tz).create();
  alertaSeguro_('✅ Lembrete da máquina ligado: todo dia às 8h quem lava recebe um e-mail. Dia livre não manda nada.');
}

function desligarLembretesMaquina() {
  apagarGatilhos_('lembreteMaquinaHoje');
  apagarGatilhos_('lembreteMaquinaAmanha');
  alertaSeguro_('Lembretes da máquina desligados.');
}


/* =====================================================================
 * AVISOS DE GASTOS · e-mail para os envolvidos a cada gasto novo
 *
 * A cada 10 min (junto do tick) o script lê o mês atual pelo servidor do app (mesma leitura das
 * Finanças do app) e compara com o que já tinha visto. Vale para o que entra pelo app E para o que
 * alguém digita direto na planilha.
 *   • Gasto coletivo novo → e-mail para todos da casa (quem pagou, o quê, valor, parte de cada um).
 *   • Acerto/divisão novo → e-mail para quem deve (quanto e para quem) e para quem recebe.
 *   • Valor corrigido na mesma linha → e-mail "gasto corrigido" (de → para).
 * Quem está digitando na planilha não recebe aviso pela metade: o script espera 3 min sem edição.
 * Na 1ª vez de cada mês ele só memoriza o que já existe (não manda nada do que é antigo).
 * ===================================================================== */

var CHAVE_AVISOS_GASTOS = 'avisoGastosLigado';

function avisosGastosLigados_() {
  return PropertiesService.getScriptProperties().getProperty(CHAVE_AVISOS_GASTOS) !== 'nao';
}

/** Gatilho "Ao editar": anota a hora da última edição numa aba de mês (para não avisar no meio da digitação). */
function marcarEdicaoFinancas_(e) {
  try {
    var nome = e && e.range ? e.range.getSheet().getName() : '';
    if (/^[A-Za-zÇç]{3}[_\s-]+\d{4}$/.test(nome)) {
      PropertiesService.getScriptProperties().setProperty('ultimaEdicaoFinancas', String(Date.now()));
    }
  } catch (err) {}
}

function numDinheiro_(v) {
  if (typeof v === 'number') return v;
  var raw = String(v || '').replace(/[^\d,.-]/g, '');
  if (!raw) return 0;
  if (raw.indexOf(',') >= 0) raw = raw.replace(/\./g, '').replace(',', '.');
  var n = Number(raw);
  return isFinite(n) ? n : 0;
}

function fmtDinheiro_(n) {
  var neg = n < 0;
  var partes = Math.abs(Math.round(n * 100) / 100).toFixed(2).split('.');
  partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '− ' : '') + 'R$ ' + partes[0] + ',' + partes[1];
}

function escHtml_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function lerFinancasDoApp_() {
  try {
    var r = UrlFetchApp.fetch(BACKEND_URL + '?action=getFinanceSnapshot', { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) return null;
    var j = JSON.parse(r.getContentText());
    return j && j.ok !== false && j.mesReferencia ? j : null;
  } catch (e) {
    return null;
  }
}

function itensDoMes_(snap) {
  var itens = [];
  (snap.gastosColetivos || []).forEach(function (g) {
    itens.push({ tipo: 'coletivo', linha: g.rowIndex, quem: g.quem, oQue: g.oQue || '', valor: numDinheiro_(g.quanto), obs: g.obs || '' });
  });
  (snap.acertosIndividuais || []).forEach(function (a) {
    itens.push({ tipo: 'acerto', linha: a.rowIndex, quem: a.quem, paraQuem: a.paraQuem || '', valor: numDinheiro_(a.deveQuanto), obs: a.obs || '' });
  });
  itens.forEach(function (it) {
    it.id = it.tipo === 'coletivo' ?
        ['C', normNome_(it.quem), String(it.oQue).trim().toLowerCase(), it.valor.toFixed(2)].join('|') :
        ['A', normNome_(it.quem), normNome_(it.paraQuem), it.valor.toFixed(2), String(it.obs).trim().toLowerCase()].join('|');
  });
  return itens;
}

/** Morador da casa (com e-mail) pelo nome escrito na planilha. */
function moradorPorNome_(nome) {
  var n = normNome_(nome);
  if (!n) return null;
  return getListaMoradores(true).filter(function (m) {
    var mn = normNome_(m.nome);
    return mn === n || n.indexOf(mn) === 0 || mn.indexOf(n) === 0;
  })[0] || null;
}

function verificarNovosGastos_(opcoes) {
  opcoes = opcoes || {};
  if (!opcoes.forcar && !avisosGastosLigados_()) return 'Avisos de gastos desligados.';
  var props = PropertiesService.getScriptProperties();
  var ultimaEd = Number(props.getProperty('ultimaEdicaoFinancas') || 0);
  if (!opcoes.forcar && Date.now() - ultimaEd < 3 * 60 * 1000) return 'Alguém está editando a planilha; confiro de novo em 10 min.';
  var snap = lerFinancasDoApp_();
  if (!snap) return 'O servidor do app não respondeu; confiro de novo em 10 min.';

  var chave = 'gastosVistos:' + snap.mesReferencia;
  var itens = itensDoMes_(snap);
  var vistosRaw = props.getProperty(chave);
  var salvar = function () {
    props.setProperty(chave, JSON.stringify(itens.map(function (it) { return [it.id, it.linha]; })));
  };
  if (!vistosRaw) {
    salvar();
    return 'Primeira leitura de ' + snap.mesReferencia + ': ' + itens.length + ' lançamentos memorizados (nada enviado).';
  }
  var vistos = JSON.parse(vistosRaw); // [[id, linha], ...]
  var contagem = {};
  vistos.forEach(function (v) { contagem[v[0]] = (contagem[v[0]] || 0) + 1; });
  var novos = [];
  itens.forEach(function (it) {
    if (contagem[it.id]) contagem[it.id] -= 1;
    else novos.push(it);
  });
  // O que sumiu (ainda sobrou na contagem) e estava na mesma linha de um novo = valor corrigido.
  var sumiram = {};
  vistos.forEach(function (v) {
    if (contagem[v[0]] > 0) {
      sumiram[v[1]] = v[0];
      contagem[v[0]] -= 1;
    }
  });
  if (!novos.length) {
    salvar();
    return 'Nenhum gasto novo em ' + snap.mesReferencia + '.';
  }
  var enviados = 0;
  // Acertos lançados juntos (mesmo credor + mesma obs) viram um e-mail só para quem recebe.
  var grupos = {};
  novos.forEach(function (it) {
    var antes = sumiram[it.linha];
    if (antes && antes.charAt(0) === (it.tipo === 'coletivo' ? 'C' : 'A')) {
      it.corrigido = { valorAntes: Number(antes.split('|')[it.tipo === 'coletivo' ? 3 : 3]) };
    }
    if (it.tipo === 'coletivo') {
      enviados += enviarAvisoColetivo_(it, snap, opcoes);
    } else {
      var g = normNome_(it.paraQuem) + '|' + String(it.obs).trim().toLowerCase();
      (grupos[g] = grupos[g] || []).push(it);
    }
  });
  Object.keys(grupos).forEach(function (g) { enviados += enviarAvisoAcertos_(grupos[g], snap, opcoes); });
  if (!opcoes.para) salvar();
  registrarLog('Avisos de gastos', novos.length + ' lançamento(s) novo(s) em ' + snap.mesReferencia + ' · ' + enviados + ' e-mail(s)');
  return novos.length + ' lançamento(s) novo(s) · ' + enviados + ' e-mail(s) enviado(s).';
}

/* ---------- Montagem dos e-mails de gastos ---------- */

function htmlLinhaValor_(rotulo, valor, destaque) {
  var ff = htmlEmailFontStack();
  return '<tr>' +
      '<td style="padding:7px 0;font-family:' + ff + ';font-size:14px;font-weight:700;color:' + TOCAH_COR.textMuted + ';">' + rotulo + '</td>' +
      '<td align="right" style="padding:7px 0;font-family:' + ff + ';font-size:' + (destaque ? '18px' : '14px') + ';font-weight:900;color:' +
      (destaque ? TOCAH_COR.primary : TOCAH_COR.text) + ';white-space:nowrap;">' + valor + '</td></tr>';
}

function htmlTabelaValores_(linhas) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' + linhas.join('') + '</table>';
}

function htmlTituloCard_(t) {
  return '<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:' + TOCAH_COR.textSubtle + ';margin:0 0 8px;">' + t + '</div>';
}

function htmlHeroGasto_(overline, valor, titulo, sub, emoji) {
  return htmlEmailHeroRoxo(titulo, sub || '', true, overline).replace('>Tarefas da casa</td>', '>Finanças da casa</td>').replace(
      '<div style="margin-top:8px;font-size:24px;line-height:1.25;color:' + TOCAH_COR.text + ';">',
      '<div style="margin-top:10px;font-size:30px;font-weight:bold;line-height:1.1;color:' + TOCAH_COR.text + ';">' + valor + '</div>' +
      '<div style="margin-top:8px;font-size:18px;line-height:1.3;color:' + TOCAH_COR.text + ';">');
}

function htmlRodapeGastos_() {
  return htmlEmailRodape('Aviso automático das finanças da casa: sai sempre que entra um gasto novo, pelo app ou direto na planilha. Algo errado? Corrija no app (Finanças) ou avise no grupo.');
}
/** Totais do mês do morador (aba do mês): "seu total" e o que deve/recebe em acertos. */
function htmlResumoMorador_(nome, snap) {
  var n = normNome_(nome);
  var linha = (snap.residents || []).filter(function (r) { return normNome_(r.nome) === n || normNome_(r.nome).indexOf(n) === 0; })[0];
  var deve = 0, recebe = 0;
  (snap.acertosIndividuais || []).forEach(function (a) {
    if (normNome_(a.quem) === n) deve += numDinheiro_(a.deveQuanto);
    if (normNome_(a.paraQuem) === n) recebe += numDinheiro_(a.deveQuanto);
  });
  var linhas = [];
  if (linha && linha.total) linhas.push(htmlLinhaValor_('Seu total do mês até agora', fmtDinheiro_(numDinheiro_(linha.total)), true));
  linhas.push(htmlLinhaValor_('Você deve em acertos', fmtDinheiro_(deve)));
  linhas.push(htmlLinhaValor_('Te devem em acertos', fmtDinheiro_(recebe)));
  return htmlEmailCard_(htmlTituloCard_('Seu mês · ' + escHtml_(snap.mesLabel || snap.mesReferencia)) + htmlTabelaValores_(linhas));
}

function htmlUltimosColetivos_(snap, destaqueLinha) {
  var lista = (snap.gastosColetivos || []).slice(-5).reverse();
  if (!lista.length) return '';
  var total = (snap.gastosColetivos || []).reduce(function (acc, g) { return acc + numDinheiro_(g.quanto); }, 0);
  var linhas = lista.map(function (g) {
    var novo = g.rowIndex === destaqueLinha;
    return htmlLinhaValor_((novo ? '🆕 ' : '') + escHtml_(g.oQue || 'Gasto') + ' <span style="font-weight:600;color:' + TOCAH_COR.textSubtle + ';">· ' + escHtml_(nomeCurto_(g.quem)) + '</span>', fmtDinheiro_(numDinheiro_(g.quanto)));
  });
  linhas.push(htmlLinhaValor_('Total de gastos da casa no mês', fmtDinheiro_(total), true));
  return htmlEmailCard_(htmlTituloCard_('Últimos gastos da casa') + htmlTabelaValores_(linhas));
}

function enviarAvisoColetivo_(it, snap, opcoes) {
  var moradores = getListaMoradores();
  var nDiv = (snap.residents || []).length || moradores.length || 5;
  var parte = it.valor / nDiv;
  var pagador = moradorPorNome_(it.quem);
  var nomePag = pagador ? nomeCurto_(pagador.nome) : it.quem;
  var destinos = opcoes.para ? [{ nome: pagador ? pagador.nome : 'GUILHERME', email: opcoes.para }] : moradores;
  var n = 0;
  destinos.forEach(function (m) {
    if (!m.email) return;
    var ehPagador = pagador && normNome_(m.nome) === normNome_(pagador.nome);
    var corrigido = it.corrigido;
    var titulo = corrigido ? 'Gasto coletivo corrigido' : (ehPagador ? 'Seu gasto coletivo entrou na planilha' : nomePag + ' lançou um gasto coletivo');
    var sub = escHtml_(it.oQue || 'Gasto da casa') + (corrigido ? ' · antes ' + fmtDinheiro_(corrigido.valorAntes) : '');
    var linhas = [
      htmlLinhaValor_('Quem pagou', escHtml_(nomePag)),
      htmlLinhaValor_('Valor total', fmtDinheiro_(it.valor)),
      htmlLinhaValor_('Dividido por', nDiv + ' moradores'),
      htmlLinhaValor_(ehPagador ? 'Sua parte (o resto volta pra você no fechamento)' : 'Sua parte', fmtDinheiro_(parte), true),
    ];
    if (it.obs) linhas.push(htmlLinhaValor_('Obs.', escHtml_(it.obs)));
    var html =
        htmlEmailDocOpen(nomePag + ' · ' + (it.oQue || 'gasto da casa') + ' · ' + fmtDinheiro_(it.valor) + ' · sua parte ' + fmtDinheiro_(parte)) +
        htmlHeroGasto_('Gasto coletivo · ' + escHtml_(snap.mesLabel || snap.mesReferencia), fmtDinheiro_(it.valor), titulo, sub, corrigido ? '✏️' : '🛒') +
        htmlEmailCorpoAbre() +
        '<tr><td>' + htmlEmailCard_(htmlTituloCard_('O gasto') + htmlTabelaValores_(linhas)) + '</td></tr>\n' +
        '<tr><td>' + htmlResumoMorador_(m.nome, snap) + '</td></tr>\n' +
        '<tr><td>' + htmlUltimosColetivos_(snap, it.linha) + '</td></tr>\n' +
        htmlEmailCorpoFecha() + htmlRodapeGastos_() + htmlEmailDocClose();
    enviarEmail_({
      to: m.email,
      subject: (opcoes.para ? '[TESTE] ' : '') + (corrigido ? '✏️ Gasto coletivo corrigido: ' : '🛒 Gasto coletivo: ') + (it.oQue || 'Gasto da casa') + ' · ' + fmtDinheiro_(it.valor) +
          ' · sua parte ' + fmtDinheiro_(parte),
      htmlBody: html,
      push: false, // a notificação de gasto sai do servidor do app, na hora

    });
    n++;
  });
  return n;
}

function enviarAvisoAcertos_(lista, snap, opcoes) {
  var credor = moradorPorNome_(lista[0].paraQuem);
  var nomeCred = credor ? nomeCurto_(credor.nome) : lista[0].paraQuem;
  var motivo = String(lista[0].obs || '').replace(/\s*#\w+$/, '').trim();
  var total = lista.reduce(function (acc, it) { return acc + it.valor; }, 0);
  var n = 0;
  var mandar = function (para, assunto, html) {
    if (!para) return;
    enviarEmail_({ to: opcoes.para || para, subject: (opcoes.para ? '[TESTE] ' : '') + assunto, htmlBody: html, push: false });
    n++;
  };
  // Quem deve: um e-mail para cada.
  lista.forEach(function (it) {
    var dev = moradorPorNome_(it.quem);
    if (!dev || (opcoes.para && n > 0)) return;
    var deveAoCredor = (snap.acertosIndividuais || []).filter(function (a) {
      return normNome_(a.quem) === normNome_(it.quem) && normNome_(a.paraQuem) === normNome_(it.paraQuem);
    }).reduce(function (acc, a) { return acc + numDinheiro_(a.deveQuanto); }, 0);
    var linhas = [
      htmlLinhaValor_('Você deve', fmtDinheiro_(it.valor), true),
      htmlLinhaValor_('Para', escHtml_(nomeCred)),
    ];
    if (motivo) linhas.push(htmlLinhaValor_('Referente a', escHtml_(motivo)));
    if (lista.length > 1) linhas.push(htmlLinhaValor_('Dividido entre', lista.map(function (x) { return escHtml_(nomeCurto_(x.quem)); }).join(', ')));
    if (deveAoCredor > it.valor + 0.009) linhas.push(htmlLinhaValor_('Total que você deve a ' + escHtml_(nomeCred) + ' no mês', fmtDinheiro_(deveAoCredor)));
    var titulo = it.corrigido ? 'Acerto individual corrigido' : 'Você tem um acerto individual novo';
    var html =
        htmlEmailDocOpen('Você deve ' + fmtDinheiro_(it.valor) + ' para ' + nomeCred + (motivo ? ' · ' + motivo : '')) +
        htmlHeroGasto_('Acerto individual · ' + escHtml_(snap.mesLabel || snap.mesReferencia), fmtDinheiro_(it.valor), titulo,
            'para ' + escHtml_(nomeCred) + (motivo ? ' · ' + escHtml_(motivo) : '') + (it.corrigido ? ' · antes ' + fmtDinheiro_(it.corrigido.valorAntes) : ''), it.corrigido ? '✏️' : '🤝') +
        htmlEmailCorpoAbre() +
        '<tr><td>' + htmlEmailCard_(htmlTituloCard_('O acerto') + htmlTabelaValores_(linhas)) + '</td></tr>\n' +
        '<tr><td>' + htmlEmailLead('Pague direto para ' + escHtml_(nomeCred) + ' (Pix ou como combinarem). Depois de pagar, toque em Quitar no app (Finanças → Acertos).') + '</td></tr>\n' +
        '<tr><td>' + htmlResumoMorador_(dev.nome, snap) + '</td></tr>\n' +
        htmlEmailCorpoFecha() + htmlRodapeGastos_() + htmlEmailDocClose();
    mandar(dev.email, (it.corrigido ? '✏️ Acerto individual corrigido: ' : '🤝 Acerto individual: ') + 'você deve ' + fmtDinheiro_(it.valor) + ' para ' + nomeCred + (motivo ? ' · ' + motivo : ''), html);
  });
  // Quem recebe: um e-mail só, com todos.
  if (credor && !(opcoes.para && n > 0)) {
    var linhasC = lista.map(function (it) { return htmlLinhaValor_(escHtml_(nomeCurto_(it.quem)), fmtDinheiro_(it.valor)); });
    if (lista.length > 1) linhasC.push(htmlLinhaValor_('Total a receber', fmtDinheiro_(total), true));
    var quem = lista.map(function (x) { return nomeCurto_(x.quem); });
    var quemTxt = quem.length > 1 ? quem.slice(0, -1).join(', ') + ' e ' + quem[quem.length - 1] : quem[0];
    var htmlC =
        htmlEmailDocOpen(quemTxt + (quem.length > 1 ? ' te devem ' : ' te deve ') + fmtDinheiro_(total) + (motivo ? ' · ' + motivo : '')) +
        htmlHeroGasto_('Acerto individual · ' + escHtml_(snap.mesLabel || snap.mesReferencia), fmtDinheiro_(total),
            escHtml_(quemTxt) + (quem.length > 1 ? ' te devem' : ' te deve'), motivo ? escHtml_(motivo) : 'acerto lançado na planilha', '💸') +
        htmlEmailCorpoAbre() +
        '<tr><td>' + htmlEmailCard_(htmlTituloCard_('Quem te deve') + htmlTabelaValores_(linhasC)) + '</td></tr>\n' +
        '<tr><td>' + htmlResumoMorador_(credor.nome, snap) + '</td></tr>\n' +
        htmlEmailCorpoFecha() + htmlRodapeGastos_() + htmlEmailDocClose();
    mandar(credor.email, '💸 Acerto individual: ' + quemTxt + (quem.length > 1 ? ' te devem ' : ' te deve ') + fmtDinheiro_(total) + (motivo ? ' · ' + motivo : ''), htmlC);
  }
  return n;
}

/* ---------- Botões do menu ---------- */

function verificarNovosGastosManual() {
  alertaSeguro_('Avisos de gastos\n\n' + verificarNovosGastos_({ forcar: true }));
}

function testeAvisoGasto() {
  var eu = Session.getActiveUser().getEmail() || (moradorPorNome_('GUILHERME') || {}).email;
  var snap = lerFinancasDoApp_();
  if (!snap) return alertaSeguro_('O servidor do app não respondeu. Tente de novo em 1 minuto.');
  var itens = itensDoMes_(snap);
  var ultimoC = itens.filter(function (x) { return x.tipo === 'coletivo'; }).pop();
  var ultimoA = itens.filter(function (x) { return x.tipo === 'acerto'; }).pop();
  var n = 0;
  if (ultimoC) n += enviarAvisoColetivo_(ultimoC, snap, { para: eu });
  if (ultimoA) n += enviarAvisoAcertos_([ultimoA], snap, { para: eu });
  alertaSeguro_(n ? 'Mandei ' + n + ' e-mail(s) de teste para ' + eu + ' (último gasto da casa e último acerto do mês).' : 'Não achei gastos neste mês para usar no teste.');
}

function ligarAvisosGastos() {
  PropertiesService.getScriptProperties().setProperty(CHAVE_AVISOS_GASTOS, 'sim');
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'marcarEdicaoFinancas_'; })) {
    ScriptApp.newTrigger('marcarEdicaoFinancas_').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onEdit().create();
  }
  var r = verificarNovosGastos_({ forcar: true });
  var tickLigado = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tickAvaliacaoTocah'; });
  alertaSeguro_('✅ Avisos de gastos ligados.\n\n' + r + (tickLigado ? '' : '\n\n⚠️ A conferência de 10 em 10 min está desligada. Clique em Bot Tarefas → Ligar tudo automático.'));
}

function desligarAvisosGastos() {
  PropertiesService.getScriptProperties().setProperty(CHAVE_AVISOS_GASTOS, 'nao');
  alertaSeguro_('Avisos de gastos desligados.');
}


/* =====================================================================
 * TESTES DE NOTIFICAÇÃO · manda cada formato só para o Guilherme
 * (mesmos textos que o servidor e o script mandam de verdade, com valores de exemplo)
 * ===================================================================== */

var TESTE_PUSH_PARA_ = ['GUILHERME'];

function formatosPushFinancas_() {
  return [
    ['gastos', '🛒 Gasto coletivo · mercado', 'Allan pagou R$ 150,00 · sua parte R$ 30,00 · seu aluguel do mês agora: R$ 1.604,00', 'Financas'],
    ['gastos', '✏️ Gasto coletivo corrigido · mercado', 'Allan pagou R$ 120,00 · antes R$ 150,00 · sua parte R$ 24,00 · seu aluguel do mês agora: R$ 1.598,00', 'Financas'],
    ['gastos', '🤝 Acerto individual · você deve R$ 25,00 para Allan', 'uber · Depois de pagar, toque em Quitar no app.', 'Financas'],
    ['gastos', '💸 Acerto individual · Allan te deve R$ 25,00', 'uber', 'Financas'],
    ['gastos', '💸 Acerto individual · 2 pessoas te devem R$ 40,00', 'pizza · Ramon R$ 20,00, Gustavo R$ 20,00', 'Financas'],
    ['gastos', '✏️ Acerto individual corrigido · você deve R$ 30,00 para Allan', 'uber · antes R$ 25,00 · Depois de pagar, toque em Quitar no app.', 'Financas'],
    ['gastos', '✅ Acerto individual quitado · R$ 25,00', 'Allan → Guilherme · uber · marcado por Allan', 'Financas'],
    ['gastos', '💡 Conta da casa nova · luz', 'R$ 651,84 · vence dia 15 · entra no aluguel do mês · seu aluguel do mês agora: R$ 1.574,00', 'Financas'],
    ['aluguel', '💡 Conta da casa paga · luz', 'R$ 651,84 · marcada por Allan', 'Financas'],
    ['caixinha', '🐷 Caixinha · entrada de R$ 50,00', 'multa da louça · por Ramon', 'Financas'],
    ['caixinha', '🐷 Caixinha · saída de R$ 32,90', 'produto de limpeza · por Allan', 'Financas'],
  ];
}

function formatosPushAluguel_() {
  return [
    ['aluguel', '📊 A planilha de dezembro fecha em 3 dias', 'Lance todos os gastos, contas e acertos que faltam: depois disso o aluguel fecha. · seu aluguel do mês agora: R$ 1.574,00', 'Financas'],
    ['aluguel', '📊 A planilha de dezembro fecha amanhã', 'Lance todos os gastos, contas e acertos que faltam: depois disso o aluguel fecha. · seu aluguel do mês agora: R$ 1.574,00', 'Financas'],
    ['aluguel', '📊 A planilha de dezembro fecha hoje às 23h59', 'Lance todos os gastos, contas e acertos que faltam: depois disso o aluguel fecha. · seu aluguel do mês agora: R$ 1.574,00', 'Financas'],
    ['aluguel', '🏠 Aluguel de novembro fechado', 'Seu total: R$ 1.574,00 · dezembro já está aberto no app.', 'Financas'],
    ['aluguel', '🏠 Amanhã é dia de pagar o aluguel', 'seu aluguel do mês agora: R$ 1.574,00 · Vence amanhã, dia 12. · Já pagou? Toque em "Já paguei" no app e os lembretes param.', 'Inicio'],
    ['aluguel', '🏠 Hoje é dia de pagar o aluguel', 'seu aluguel do mês agora: R$ 1.574,00 · Vence hoje, dia 12 (1/4). · Já pagou? Toque em "Já paguei" no app e os lembretes param.', 'Inicio'],
    ['aluguel', '🏠 Último lembrete: aluguel de dezembro vence hoje', 'seu aluguel do mês agora: R$ 1.574,00 · Vence hoje, dia 12 (4/4). · Já pagou? Toque em "Já paguei" no app e os lembretes param.', 'Inicio'],
  ];
}

function formatosPushTarefas_() {
  var cozinha = pushDoLembrete_({ area: 'COZINHA' });
  var lixo = pushDoLembrete_({ area: 'LIXO' });
  var lixoJunto = pushDoLembrete_({ area: 'QUINTAL + LIXO' });
  return [
    ['tarefas', cozinha.titulo, cozinha.corpo, 'Tarefas'],
    ['tarefas', lixo.titulo, lixo.corpo, 'Tarefas'],
    ['tarefas', lixoJunto.titulo, lixoJunto.corpo, 'Tarefas'],
    ['maquina', '🧺 Hoje é seu dia de lavar roupa', 'Toque para ver a escala da máquina.', 'Inicio'],
    ['maquina', '🧽 Hoje é dia de lavar os panos da casa', 'Toque para ver a escala da máquina.', 'Inicio'],
    ['tarefas', '📋 Escala Tocah · tarefas da semana', 'Toque para ver no app.', 'Tarefas'],
  ];
}

function formatosPushCasa_() {
  return [
    ['nilde', '🐰 A Nilde ainda não comeu de manhã', 'Ninguém marcou o feno da manhã. Quem estiver em casa dá uma força?', 'Nilde'],
    ['nilde', '🐰 Feno da tarde da Nilde', 'Ninguém marcou o feno da tarde ainda.', 'Nilde'],
    ['nilde', '🐰 Ração da noite da Nilde', 'Ninguém marcou a ração da noite ainda.', 'Nilde'],
    ['feed', '🐰 Allan deu feno pra Nilde', 'Manhã', 'Feed'],
    ['feed', '📣 Ramon postou no feed', 'Alguém viu meu carregador?', 'Feed'],
    ['feed', '💬 Gustavo respondeu você', 'tá na sala', 'Feed'],
    ['feed', '❤️ Felipe curtiu seu post', 'Alguém viu meu carregador?', 'Feed'],
  ];
}

/** Manda a lista, uma por vez, com pausa (para cada uma aparecer separada no celular). */
function mandarTestesPush_(nome, lista) {
  var ok = 0;
  var falhas = [];
  lista.forEach(function (f, i) {
    if (pushApp_(TESTE_PUSH_PARA_, f[0], '[teste] ' + f[1], f[2], f[3], '')) ok += 1;
    else falhas.push(f[1]);
    if (i < lista.length - 1) Utilities.sleep(2500);
  });
  registrarLog('Teste de notificações', nome + ': ' + ok + '/' + lista.length + ' aceitas pelo servidor' + (falhas.length ? ' · falharam: ' + falhas.join(' | ') : ''));
  return { ok: ok, total: lista.length, falhas: falhas };
}

function avisoTestePush_(r) {
  alertaSeguro_(
    (r.falhas.length ? '⚠️ ' : '✅ ') + r.ok + ' de ' + r.total + ' notificações aceitas pelo servidor.\n\n' +
    'Elas vão para os aparelhos do Guilherme que ativaram notificações (veja a aba PushLog: "entregue ao serviço" = a Apple/Google aceitaram).' +
    (r.falhas.length ? '\n\nFalharam: ' + r.falhas.join('\n') + '\n\nConfira se o servidor está no ar e se a aba Config tem a chave segredoScript.' : '')
  );
}

function testeNotificacoesFinancas() { avisoTestePush_(mandarTestesPush_('Finanças', formatosPushFinancas_())); }
function testeNotificacoesAluguel() { avisoTestePush_(mandarTestesPush_('Aluguel', formatosPushAluguel_())); }
function testeNotificacoesTarefas() { avisoTestePush_(mandarTestesPush_('Tarefas', formatosPushTarefas_())); }
function testeNotificacoesCasa() { avisoTestePush_(mandarTestesPush_('Casa', formatosPushCasa_())); }

function testeTodasNotificacoes() {
  manterServidorAcordado_(); // acorda o servidor antes da sequência
  var lista = [].concat(formatosPushFinancas_(), formatosPushAluguel_(), formatosPushTarefas_(), formatosPushCasa_());
  avisoTestePush_(mandarTestesPush_('Todos os formatos', lista));
}


/* =====================================================================
 * AUSÊNCIAS E SUPLÊNCIA
 *
 * Quem vai ficar fora é registrado no menu "✈️ Ausências e suplentes" (ou direto na aba Ausencias).
 * Para cada semana em que a pessoa fica fora 5 dias ou mais (em casa 3 dias ou mais, ela mesma faz a tarefa):
 *   • tarefas de nível 1 e 2 vão para um suplente, escolhido pela fila (obrigatório, sem aceite);
 *   • tarefas de nível 3 ficam pausadas até a volta (numa ausência longa, de 31 dias ou mais, também ganham suplente).
 * Fila justa: quem cobriu menos peso nas últimas 8 semanas; no empate, quem foi escalado há mais tempo;
 * ninguém com 2 tarefas na semana; no máximo 1 suplência a cada 3 semanas por pessoa (só quebra se não houver mais ninguém).
 * O resultado fica na aba Suplencias e entra em getAtribuicoesSemana/getBanheiraoSemana, então e-mails, lembretes,
 * app, entrega, avaliação e multa já usam o suplente. A cada mudança sai um e-mail "Escala atualizada" para todos.
 * ===================================================================== */

var ABA_AUSENCIAS = 'Ausencias';
var ABA_SUPLENCIAS = 'Suplencias';
var AUSENCIAS_CAB = ['id', 'morador', 'saida', 'volta', 'obs', 'registradaEm', 'status', 'aplicadaComo'];
var SUPLENCIAS_CAB = ['semana', 'tarefa', 'titular', 'suplente', 'nivel', 'peso', 'ausenciaId', 'criadaEm'];
var SUPLENCIA_DIAS_MIN = 5;          // fora 5+ dias da semana (seg a dom) → precisa de suplente; 3+ dias em casa → faz a própria tarefa
var SUPLENCIA_LONGA_DIAS = 31;       // ausência longa: nível 3 também ganha suplente
var SUPLENCIA_JANELA_SEMANAS = 8;    // justiça: olha as últimas 8 semanas
var SUPLENCIA_INTERVALO_SEMANAS = 3; // no máximo 1 suplência a cada 3 semanas por pessoa
/** Prioridade e peso por tarefa (trecho do nome da área). */
var TAREFA_PRIORIDADE = [
  { trecho: 'QUINTAL', nivel: 1, peso: 1.0 },
  { trecho: 'LIXO', nivel: 1, peso: 1.0 },
  { trecho: 'COZINHA', nivel: 2, peso: 1.5 },
  { trecho: 'BANHEIR', nivel: 2, peso: 1.5 },
  { trecho: 'LAVANDERIA', nivel: 3, peso: 1.0 },
  { trecho: 'SALA', nivel: 3, peso: 1.0 },
];
var NIVEL_NOME = { 1: 'essencial', 2: 'higiene', 3: 'pode esperar' };

var cacheSuplencias_ = null;
var cacheAusencias_ = null;

function prioridadeTarefa_(area) {
  var a = normNome_(area);
  for (var i = 0; i < TAREFA_PRIORIDADE.length; i++) if (a.indexOf(TAREFA_PRIORIDADE[i].trecho) !== -1) return TAREFA_PRIORIDADE[i];
  return { trecho: a, nivel: 2, peso: 1.0 };
}

/** Chave da semana (segunda, AAAA-MM-DD). */
function chaveSemana_(offsetSemana) {
  return Utilities.formatDate(new Date(segundaDaSemana_(offsetSemana || 0) + 12 * 3600000), 'America/Sao_Paulo', 'yyyy-MM-dd');
}

/** AAAA-MM-DD de uma data (ou do valor da planilha, que pode vir como Date). */
function ymd_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'America/Sao_Paulo', 'yyyy-MM-dd');
  var t = String(v || '').trim();
  var m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : '';
}

function msDia_(ymd) { return Date.parse(ymd + 'T12:00:00-03:00'); }
function somaDias_(ymd, n) { return Utilities.formatDate(new Date(msDia_(ymd) + n * 86400000), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function dataBr_(ymd) { return ymd ? ymd.slice(8, 10) + '/' + ymd.slice(5, 7) : ''; }

/** Offset (em semanas, a partir da semana atual) da semana que contém a data. */
function offsetDaData_(ymd) {
  return Math.floor((msDia_(ymd) - segundaDaSemana_(0)) / (7 * 86400000));
}

function abaComCabecalho_(nome, cab) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
  return aba;
}

function lerAusencias_() {
  if (cacheAusencias_) return cacheAusencias_;
  var aba = abaComCabecalho_(ABA_AUSENCIAS, AUSENCIAS_CAB);
  var n = aba.getLastRow() - 1;
  var vals = n > 0 ? aba.getRange(2, 1, n, AUSENCIAS_CAB.length).getValues() : [];
  cacheAusencias_ = vals.map(function (r, i) {
    return {
      linha: i + 2, id: String(r[0] || '').trim(), morador: normNome_(r[1]), saida: ymd_(r[2]), volta: ymd_(r[3]),
      motivo: String(r[4] || '').trim(), registradaEm: r[5], status: normNome_(r[6]) || 'ATIVA', aplicadaComo: String(r[7] || ''),
    };
  }).filter(function (a) { return a.morador && a.saida; });
  return cacheAusencias_;
}

function lerSuplencias_() {
  if (cacheSuplencias_) return cacheSuplencias_;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_SUPLENCIAS);
  var n = aba ? aba.getLastRow() - 1 : 0;
  var vals = n > 0 ? aba.getRange(2, 1, n, SUPLENCIAS_CAB.length).getValues() : [];
  cacheSuplencias_ = vals.map(function (r) {
    return { semana: ymd_(r[0]), tarefa: String(r[1] || ''), titular: normNome_(r[2]), suplente: normNome_(r[3]),
      nivel: Number(r[4]) || 2, peso: Number(r[5]) || 1, ausenciaId: String(r[6] || ''), criadaEm: r[7] };
  }).filter(function (s) { return s.semana && s.titular; });
  return cacheSuplencias_;
}

function suplenciasDaSemana_(chave) {
  try {
    return lerSuplencias_().filter(function (s) { return s.semana === chave; });
  } catch (e) {
    return [];
  }
}

/** Escala da semana COM as ausências: quem está fora sai, o suplente ganha a tarefa, nível 3 fica pausado. */
function getAtribuicoesSemana(offsetSemana) {
  var lista = getAtribuicoesSemanaBase_(offsetSemana);
  var sup = suplenciasDaSemana_(chaveSemana_(offsetSemana)).filter(function (s) { return prioridadeTarefa_(s.tarefa).trecho !== 'BANHEIR'; });
  if (!sup.length) return lista;
  // tarefas de cada pessoa numa lista; só no fim combina (evita "A + B: A: ..." repetido)
  var porPessoa = lista.map(function (a) { return { morador: a.morador, tarefas: [a.tarefa] }; });
  var achar = function (nome) {
    for (var k = 0; k < porPessoa.length; k++) if (normNome_(porPessoa[k].morador.nome) === nome) return porPessoa[k];
    return null;
  };
  sup.forEach(function (s) {
    var dono = achar(s.titular);
    if (!dono) return;
    var tarefa = null;
    dono.tarefas = dono.tarefas.filter(function (t) {
      if (!tarefa && !t.suplenciaDe && t.area === s.tarefa) { tarefa = t; return false; }
      return true;
    });
    if (!tarefa) return;
    if (!s.suplente) return; // pausada (até a volta, ou por casa vazia)
    var coberta = Object.assign({}, tarefa, { desc: '<b>Cobrindo ' + nomeCurto_(s.titular) + ' (ausente).</b><br>' + tarefa.desc, suplenciaDe: s.titular });
    var quem = achar(s.suplente);
    if (quem) quem.tarefas.push(coberta);
    else {
      var m = moradorPorNome_(s.suplente);
      if (m) porPessoa.push({ morador: m, tarefas: [coberta] });
    }
  });
  return porPessoa.filter(function (p) { return p.tarefas.length; })
      .map(function (p) { return { morador: p.morador, tarefa: juntarTarefas_(p.tarefas) }; });
}

/** Banheirão da semana COM as ausências. */
function getBanheiraoSemana(offsetSemana) {
  var m = getBanheiraoSemanaBase_(offsetSemana);
  if (!m) return m;
  var s = suplenciasDaSemana_(chaveSemana_(offsetSemana)).filter(function (x) {
    return prioridadeTarefa_(x.tarefa).trecho === 'BANHEIR' && x.titular === normNome_(m.nome);
  })[0];
  if (!s) return m;
  return s.suplente ? moradorPorNome_(s.suplente) : null;
}

/** Dias (seg a dom) da semana em que a pessoa está fora: fora de [saida, volta). */
function diasForaNaSemana_(aus, offsetSemana) {
  var seg = chaveSemana_(offsetSemana);
  var n = 0;
  for (var d = 0; d < 7; d++) {
    var dia = somaDias_(seg, d);
    if (dia >= aus.saida && (!aus.volta || dia < aus.volta)) n++;
  }
  return n;
}

function ausenciaLonga_(aus) {
  if (!aus.volta) return false;
  return Math.round((msDia_(aus.volta) - msDia_(aus.saida)) / 86400000) >= SUPLENCIA_LONGA_DIAS;
}

/** Tarefas do rodízio (sem suplência) da pessoa na semana: [{area, tarefa}]. */
function tarefasBaseDe_(nome, offsetSemana) {
  var out = [];
  getAtribuicoesSemanaBase_(offsetSemana).forEach(function (a) {
    if (normNome_(a.morador.nome) === nome) out.push(a.tarefa.area);
  });
  var b = getBanheiraoSemanaBase_(offsetSemana);
  if (b && normNome_(b.nome) === nome) out.push(getTarefaBanheirao().area);
  return out;
}

/**
 * Escolhe o suplente da tarefa na semana pela fila de justiça.
 * suplNovas: suplências já decididas nesta rodada (contam para carga e histórico).
 */
function escolherSuplente_(offsetSemana, titular, ausencias, suplExistentes, suplNovas, maxCarga) {
  var chave = chaveSemana_(offsetSemana);
  var segunda = segundaDaSemana_(offsetSemana);
  var todas = suplExistentes.concat(suplNovas);
  var candidatos = getListaMoradores(true).filter(function (m) {
    var n = normNome_(m.nome);
    if (n === titular) return false;
    if (m.inicio && Date.parse(m.inicio + 'T00:00:00-03:00') > segunda) return false;
    return !ausencias.some(function (a) { return a.status === 'ATIVA' && a.morador === n && diasForaNaSemana_(a, offsetSemana) >= SUPLENCIA_DIAS_MIN; });
  }).map(function (m) {
    var n = normNome_(m.nome);
    var carga = tarefasBaseDe_(n, offsetSemana).length + todas.filter(function (s) { return s.semana === chave && s.suplente === n; }).length;
    var peso = 0, ultima = null;
    todas.forEach(function (s) {
      if (s.suplente !== n) return;
      var off = offsetDaData_(s.semana);
      if (off < offsetSemana && off >= offsetSemana - SUPLENCIA_JANELA_SEMANAS) peso += s.peso;
      if (off <= offsetSemana && (ultima === null || off > ultima)) ultima = off;
    });
    var recente = ultima !== null && offsetSemana - ultima < SUPLENCIA_INTERVALO_SEMANAS;
    return { nome: n, carga: carga, peso: peso, ultima: ultima, recente: recente };
  });
  if (maxCarga) candidatos = candidatos.filter(function (c) { return c.carga < maxCarga; });
  candidatos.sort(function (a, b) {
    return ((a.carga >= 2) - (b.carga >= 2)) || (a.recente - b.recente) || (a.peso - b.peso) ||
      ((a.ultima === null ? -999 : a.ultima) - (b.ultima === null ? -999 : b.ultima)) || (a.carga - b.carga) || (a.nome < b.nome ? -1 : 1);
  });
  return candidatos[0] ? candidatos[0].nome : '';
}

/** Ausências cujo suplente (de semana que ainda não passou) também vai estar fora nessa semana. */
function conflitosSuplencia_(ausencias) {
  var atual = chaveSemana_(0);
  var ids = [];
  lerSuplencias_().forEach(function (s) {
    if (!s.suplente || s.semana < atual || ids.indexOf(s.ausenciaId) !== -1) return;
    var off = offsetDaData_(s.semana);
    var fora = ausencias.some(function (a) { return a.status === 'ATIVA' && a.morador === s.suplente && diasForaNaSemana_(a, off) >= SUPLENCIA_DIAS_MIN; });
    if (fora) ids.push(s.ausenciaId);
  });
  return ids;
}

/** Assinatura do que foi aplicado (muda quando a ausência é alterada na aba). */
function assinaturaAusencia_(a) { return [a.morador, a.saida, a.volta, a.status].join('|'); }

/**
 * Aplica ausências novas, alteradas, encerradas ou canceladas: refaz as suplências das semanas que ainda não passaram,
 * manda o e-mail "Escala atualizada" e publica a escala no app.
 */
var processandoAusencias_ = false;

/** Antes de mandar qualquer escala: aplica ausências novas ou alteradas (sem publicar de novo no app). */
function garantirAusenciasAplicadas_() {
  if (processandoAusencias_) return;
  try {
    processarAusencias_({ semPublicar: true });
  } catch (e) {
    registrarLog('ERRO ausências', String(e));
  }
}

/** Só a conta da casa marca a ausência como aplicada e manda o "Escala atualizada" (outra conta só calcula os suplentes). */
function rodandoNaContaDaCasa_() {
  var casa = emailCasa_();
  var conta = contaQueRoda_();
  return !casa || !conta || conta === casa;
}

function processarAusencias_(opts) {
  opts = opts || {};
  if (processandoAusencias_) return { alteradas: 0 };
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return { alteradas: 0 };
  var resultado;
  processandoAusencias_ = true;
  try {
    resultado = aplicarAusencias_();
  } finally {
    processandoAusencias_ = false;
    lock.releaseLock();
  }
  if (resultado.alteradas && !opts.semPublicar) publicarEscalaParaApp();
  return resultado;
}

function aplicarAusencias_() {
  cacheAusencias_ = null; cacheSuplencias_ = null;
  var ausencias = lerAusencias_();
  var pendentes = ausencias.filter(function (a) { return a.aplicadaComo !== assinaturaAusencia_(a); });
  if (!pendentes.length && !conflitosSuplencia_(ausencias).length) return { alteradas: 0 };
  var abaS = abaComCabecalho_(ABA_SUPLENCIAS, SUPLENCIAS_CAB);
  var abaA = abaComCabecalho_(ABA_AUSENCIAS, AUSENCIAS_CAB);
  var semanaAtual = chaveSemana_(0);
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var naCasa = rodandoNaContaDaCasa_();
  pendentes.forEach(function (aus) {
    if (!aus.id) {
      aus.id = 'aus_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      abaA.getRange(aus.linha, 1).setValue(aus.id);
    }
  });

  var todas = lerSuplencias_();
  var historico = todas.filter(function (s) { return s.semana < semanaAtual; });
  var antigasFut = todas.filter(function (s) { return s.semana >= semanaAtual; });
  var plano = planejarSuplencias_(ausencias, historico, antigasFut, agora);

  // grava: histórico + o plano novo das semanas que ainda não passaram
  var final = historico.concat(plano.linhas).sort(function (x, y) { return x.semana < y.semana ? -1 : x.semana > y.semana ? 1 : 0; });
  if (abaS.getLastRow() > 1) abaS.getRange(2, 1, abaS.getLastRow() - 1, SUPLENCIAS_CAB.length).clearContent();
  if (final.length) {
    abaS.getRange(2, 1, final.length, SUPLENCIAS_CAB.length).setNumberFormat('@').setValues(final.map(function (x) {
      return [x.semana, x.tarefa, x.titular, x.suplente, String(x.nivel), String(x.peso), x.ausenciaId,
        x.criadaEm instanceof Date ? Utilities.formatDate(x.criadaEm, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : String(x.criadaEm || '')];
    }));
  }
  cacheSuplencias_ = final;

  // um aviso por ausência nova/alterada, e também para as que tiveram suplente trocado pelo replanejamento
  var assin = function (lista) { return lista.map(function (x) { return x.semana + x.tarefa + '>' + x.suplente; }).sort().join(';'); };
  var relatorios = [];
  ausencias.forEach(function (aus) {
    var novas = plano.linhas.filter(function (x) { return x.ausenciaId === aus.id; });
    var antigas = antigasFut.filter(function (x) { return x.ausenciaId === aus.id; });
    var pendente = pendentes.indexOf(aus) !== -1;
    if (!pendente && assin(novas) === assin(antigas)) return;
    relatorios.push({ aus: aus, novas: novas, antigas: antigas, semFazer: plano.semFazer[aus.id] || [], primeira: !aus.aplicadaComo, reajuste: !pendente });
    if (pendente && naCasa) abaA.getRange(aus.linha, 8).setValue(assinaturaAusencia_(aus));
    registrarLog('Ausência aplicada', nomeCurto_(aus.morador) + ' ' + dataBr_(aus.saida) + ' a ' + dataBr_(aus.volta) + ' · ' + aus.status + ' · ' + novas.length + ' tarefa(s)' + (pendente ? '' : ' · redistribuída'));
  });
  relatorios.forEach(function (r) {
    if (!naCasa) return; // o e-mail para todos sai quando a conta da casa rodar (a cada 5 min)
    if (!r.novas.length && !r.antigas.length && !(r.primeira && r.semFazer.length)) return;
    try { enviarEmailEscalaAtualizada_(r); } catch (e) { registrarLog('ERRO e-mail escala atualizada', String(e)); }
  });
  return { alteradas: relatorios.length };
}

/**
 * Planeja todas as semanas que ainda não passaram, com todas as ausências juntas, dividindo por igual:
 *  1. tarefas essenciais e de higiene de quem está fora (4+ dias na semana) vão para quem está em casa
 *     com MENOS peso de tarefas naquela semana (empate: quem cobriu menos nas últimas 8 semanas, depois quem foi escalado há mais tempo);
 *     o suplente anterior é mantido se a diferença for pequena, para a escala não ficar mudando;
 *  2. "pode esperar" de quem está fora: pausa (numa ausência longa, ganha suplente só se alguém estiver com menos de 2 tarefas);
 *  3. quem ficar com 3 tarefas ou mais tem a própria tarefa "pode esperar" pausada (casa vazia).
 */
function planejarSuplencias_(ausencias, historico, antigasFut, agora) {
  var ativas = ausencias.filter(function (a) { return a.status === 'ATIVA' && a.volta && a.volta > a.saida; });
  var anterior = {};
  antigasFut.forEach(function (x) { if (x.ausenciaId !== 'SOBRECARGA') anterior[x.semana + '|' + x.tarefa + '|' + x.titular] = x.suplente; });
  var linhas = [];
  var semFazer = {};
  var semanas = {};
  ativas.forEach(function (a) {
    var ini = Math.max(0, offsetDaData_(a.saida));
    var fim = offsetDaData_(somaDias_(a.volta, -1));
    for (var w = ini; w <= fim; w++) semanas[w] = true;
  });
  Object.keys(semanas).map(Number).sort(function (x, y) { return x - y; }).forEach(function (w) {
    var chave = chaveSemana_(w);
    var segunda = segundaDaSemana_(w);
    var foraNaSemana = {};
    ativas.forEach(function (a) { if (diasForaNaSemana_(a, w) >= SUPLENCIA_DIAS_MIN) foraNaSemana[a.morador] = a; });
    // tarefas de cada um nesta semana (rodízio + banheirão)
    var carga = {};
    getListaMoradores(true).forEach(function (m) {
      if (m.inicio && Date.parse(m.inicio + 'T00:00:00-03:00') > segunda) return;
      carga[normNome_(m.nome)] = [];
    });
    getAtribuicoesSemanaBase_(w).forEach(function (a) { var n = normNome_(a.morador.nome); if (carga[n]) carga[n].push(a.tarefa.area); });
    var bh = getBanheiraoSemanaBase_(w);
    if (bh && carga[normNome_(bh.nome)]) carga[normNome_(bh.nome)].push(getTarefaBanheirao().area);

    // o que precisa de cobertura nesta semana
    var cobrir = [];
    ativas.forEach(function (a) {
      var dias = diasForaNaSemana_(a, w);
      var tarefas = (carga[a.morador] || []).slice();
      if (!tarefas.length) return;
      if (dias < SUPLENCIA_DIAS_MIN) {
        if (dias > 0) (semFazer[a.id] = semFazer[a.id] || []).push({ offset: w, dias: dias, tarefas: tarefas });
        return;
      }
      tarefas.forEach(function (area) {
        var pr = prioridadeTarefa_(area);
        cobrir.push({ area: area, titular: a.morador, aus: a, nivel: pr.nivel, peso: pr.peso, longa: ausenciaLonga_(a) });
      });
    });
    if (!cobrir.length) return;
    cobrir.sort(function (x, y) { return (x.nivel - y.nivel) || (y.peso - x.peso); });

    var presentes = Object.keys(carga).filter(function (n) { return !foraNaSemana[n]; });
    // suplente tem que estar em casa: quem fica fora 3 dias ou mais na semana não é escalado para cobrir ninguém
    var podeCobrir = presentes.filter(function (n) {
      return !ativas.some(function (a) { return a.morador === n && diasForaNaSemana_(a, w) >= 3; });
    });
    var pesoSemana = {};
    var qtd = {};
    presentes.forEach(function (n) {
      qtd[n] = carga[n].length;
      pesoSemana[n] = carga[n].reduce(function (t, area) { return t + prioridadeTarefa_(area).peso; }, 0);
    });
    var historicoAte = historico.concat(linhas);
    var info = function (n) {
      var peso8 = 0, ultima = null;
      historicoAte.forEach(function (x) {
        if (x.suplente !== n) return;
        var off = offsetDaData_(x.semana);
        if (off < w && off >= w - SUPLENCIA_JANELA_SEMANAS) peso8 += x.peso;
        if (off < w && (ultima === null || off > ultima)) ultima = off;
      });
      return { peso8: peso8, ultima: ultima === null ? -999 : ultima };
    };

    cobrir.forEach(function (c) {
      var sup = '';
      var candidatos = podeCobrir.filter(function (n) { return n !== c.titular; });
      if (c.nivel === 3 && !c.longa) candidatos = [];
      if (c.nivel === 3) candidatos = candidatos.filter(function (n) { return qtd[n] < 2; });
      if (candidatos.length) {
        var ant = anterior[chave + '|' + c.area + '|' + c.titular];
        candidatos.sort(function (x, y) {
          var px = pesoSemana[x] - (x === ant ? 0.6 : 0), py = pesoSemana[y] - (y === ant ? 0.6 : 0);
          var ix = info(x), iy = info(y);
          return (px - py) || (ix.peso8 - iy.peso8) || (ix.ultima - iy.ultima) || (x < y ? -1 : 1);
        });
        sup = candidatos[0];
        qtd[sup] += 1;
        pesoSemana[sup] += c.peso;
      } else if (c.nivel < 3) {
        registrarLog('ERRO suplência', 'Ninguém em casa para ' + nomeBonitoTarefa_(c.area) + ' na semana ' + dataBr_(chave));
      }
      linhas.push({ semana: chave, tarefa: c.area, titular: c.titular, suplente: sup, nivel: c.nivel, peso: c.peso, ausenciaId: c.aus.id, criadaEm: agora });
    });

    // casa vazia: quem ficou com 3+ tarefas tem a própria "pode esperar" pausada
    presentes.forEach(function (n) {
      if (qtd[n] < 3) return;
      carga[n].forEach(function (area) {
        if (qtd[n] < 3 || prioridadeTarefa_(area).nivel !== 3) return;
        linhas.push({ semana: chave, tarefa: area, titular: n, suplente: '', nivel: 3, peso: prioridadeTarefa_(area).peso, ausenciaId: 'SOBRECARGA', criadaEm: agora });
        qtd[n] -= 1;
        pesoSemana[n] -= prioridadeTarefa_(area).peso;
      });
    });
  });
  return { linhas: linhas, semFazer: semFazer };
}

function processarAusenciasComAviso() {
  var r = processarAusencias_();
  try {
    SpreadsheetApp.getUi().alert(r.alteradas ? '✅ ' + r.alteradas + ' ausência(s) aplicada(s). A escala nova foi enviada por e-mail.' : 'Nenhuma mudança nas ausências.');
  } catch (e) {}
}

/** Escala efetiva da semana, tarefa por tarefa, com todas as suplências e pausas (de qualquer ausência). */
function estadoSemana_(offsetSemana) {
  var chave = chaveSemana_(offsetSemana);
  var sup = suplenciasDaSemana_(chave);
  var linhas = getAtribuicoesSemanaBase_(offsetSemana).map(function (a) { return { area: a.tarefa.area, titular: normNome_(a.morador.nome) }; });
  var b = getBanheiraoSemanaBase_(offsetSemana);
  if (b) linhas.push({ area: getTarefaBanheirao().area, titular: normNome_(b.nome) });
  return linhas.map(function (l) {
    var s = sup.filter(function (x) { return x.tarefa === l.area && x.titular === l.titular; })[0];
    return { area: l.area, titular: l.titular, resp: s ? s.suplente : l.titular, pausada: !!(s && !s.suplente), ausenciaId: s ? s.ausenciaId : '', nivel: prioridadeTarefa_(l.area).nivel };
  }).sort(function (x, y) { return x.nivel - y.nivel; });
}

/** E-mail único para todos: o que mudou na escala (visual sóbrio, sem emojis). */
function enviarEmailEscalaAtualizada_(r) {
  var aus = r.aus;
  var ff = 'Helvetica, Arial, sans-serif';
  var K = { tinta: '#1f1d24', sub: '#6e6a78', leve: '#a19dab', fio: '#e7e4ec', acento: '#6A1B9A', acentoMedio: '#a77dc6', acentoSuave: '#f5f0f9',
    escuro: '#FFFFFF', escuroSub: '#6e6a78', escuroFio: '#ece9f0', fundo: '#efeef2', faixa: '#faf9fb' };
  // monogramas em tons sóbrios (um por morador, sempre a mesma cor)
  var MONO = [['#ece6f3', '#4b2a6b'], ['#e4ecf2', '#24465e'], ['#e5efe8', '#275238'], ['#f3e7ea', '#6b2a3a'], ['#f3ece2', '#6a4a1f']];
  var nomes = getListaMoradores(true).map(function (m) { return normNome_(m.nome); });
  var mono = function (n, t) {
    var c = MONO[Math.max(0, nomes.indexOf(normNome_(n))) % MONO.length];
    t = t || 26;
    return '<table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;vertical-align:middle;"><tr><td width="' + t + '" height="' + t + '" align="center" valign="middle" style="width:' + t + 'px;height:' + t +
      'px;border-radius:6px;background-color:' + c[0] + ';color:' + c[1] + ';font-family:' + ff + ';font-size:' + Math.round(t * 0.42) + 'px;font-weight:bold;line-height:' + t + 'px;">' + String(n).charAt(0).toUpperCase() + '</td></tr></table>';
  };
  var nome = nomeCurto_(aus.morador);
  var periodo = dataBr_(aus.saida) + ' a ' + dataBr_(aus.volta);
  var cancelada = aus.status !== 'ATIVA';
  var assin = function (lista, chave) {
    return lista.filter(function (s) { return s.semana === chave; }).map(function (s) { return s.tarefa + '>' + s.suplente; }).sort().join(';');
  };
  var semanas = {};
  r.novas.concat(r.antigas).forEach(function (s) {
    // na primeira vez mostra todas as semanas; nas alterações, só as que mudaram
    if (r.primeira || assin(r.novas, s.semana) !== assin(r.antigas, s.semana)) semanas[s.semana] = true;
  });
  if (r.primeira) r.semFazer.forEach(function (x) { semanas[chaveSemana_(x.offset)] = true; });
  var chaves = Object.keys(semanas).sort();
  if (!chaves.length) return;

  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var INI = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var dow = function (ymd) { return new Date(msDia_(ymd)).getUTCDay(); };
  var faixa = function (ch) { return dataBr_(ch) + ' a ' + dataBr_(somaDias_(ch, 6)); };
  var nomeT = function (area) { return nomeBonitoTarefa_(area).replace(/\s*🐰/, '').replace('Coelha ', ''); };
  var NIVEL_TXT = { 1: 'Essencial', 2: 'Higiene', 3: 'Pode esperar' };
  var NIVEL_COR = { 1: K.acento, 2: K.acentoMedio, 3: '#d9d5de' };
  var rotulo = function (t, cor) { return '<span style="font-size:10px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' + cor + ';">' + t + '</span>'; };
  var th = function (t, dir, w) { return '<td' + (w ? ' width="' + w + '"' : '') + ' style="padding:0 0 8px;border-bottom:1px solid ' + K.tinta + ';font-size:10px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:' + K.sub + ';' + (dir ? 'text-align:right;' : '') + '">' + t + '</td>'; };
  var secao = function (num, t, extra) {
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:34px 0 12px;"><tr>' +
      '<td width="30" style="width:30px;vertical-align:middle;"><div style="width:22px;height:22px;border-radius:50%;background-color:' + K.acentoSuave + ';color:' + K.acento + ';font-size:11px;font-weight:bold;line-height:22px;text-align:center;">' + num + '</div></td>' +
      '<td style="vertical-align:middle;font-size:15px;font-weight:bold;color:' + K.tinta + ';">' + t + '</td>' +
      (extra ? '<td style="vertical-align:middle;text-align:right;font-size:12px;color:' + K.sub + ';">' + extra + '</td>' : '') + '</tr></table>';
  };

  var outros = cancelada ? [] : lerAusencias_().filter(function (o) {
    return o.status === 'ATIVA' && o.id !== aus.id && o.volta && o.saida < aus.volta && o.volta > aus.saida;
  });
  var abertura = cancelada
    ? 'A ausência foi cancelada. As tarefas abaixo voltam ao rodízio normal.'
    : r.reajuste
      ? 'O substituto definido também estará fora no período. A tarefa foi redistribuída pela fila de suplência.'
      : r.primeira
        ? 'As tarefas no período foram redistribuídas pela fila de suplência.'
        : 'O período foi alterado e as tarefas afetadas foram redistribuídas pela fila de suplência.';

  // Calendário: semanas afetadas, dias fora em destaque
  var cal = '';
  if (!cancelada && outros.length) {
    // Mais de uma pessoa fora: linha do tempo com uma linha por pessoa
    var pessoas = [aus].concat(outros.sort(function (x, y) { return x.saida < y.saida ? -1 : 1; }));
    var de = pessoas.reduce(function (m, a) { return a.saida < m ? a.saida : m; }, aus.saida);
    var ate = pessoas.reduce(function (m, a) { return a.volta > m ? a.volta : m; }, aus.volta);
    var nDias = Math.min(21, Math.round((msDia_(ate) - msDia_(de)) / 86400000) + 1);
    var dias = [];
    for (var k = 0; k < nDias; k++) dias.push(somaDias_(de, k));
    var cab = '<tr><td></td>' + dias.map(function (dd) {
      var dom = dow(dd) === 0;
      return '<td align="center" style="padding:0 0 4px;font-size:8px;color:' + K.escuroSub + ';' + (dom ? 'font-weight:bold;' : '') + '">' + Number(dd.slice(8, 10)) + '</td>';
    }).join('') + '</tr>';
    // uma linha por pessoa (quem tem duas ausências aparece numa linha só)
    var nomesLinha = [];
    pessoas.forEach(function (pa) { if (nomesLinha.indexOf(pa.morador) === -1) nomesLinha.push(pa.morador); });
    var lin = nomesLinha.map(function (nm) {
      var periodos = pessoas.filter(function (x) { return x.morador === nm; });
      var pa = { morador: nm, id: periodos.some(function (x) { return x.id === aus.id; }) ? aus.id : '' };
      var principal = pa.id === aus.id;
      return '<tr><td style="padding:3px 10px 3px 0;white-space:nowrap;font-size:12px;' + (principal ? 'font-weight:bold;color:' + K.tinta + ';' : 'color:' + K.escuroSub + ';') + '">' + nomeCurto_(pa.morador) + '</td>' +
        dias.map(function (dd) {
          var f = periodos.some(function (x) { return dd >= x.saida && dd < x.volta; });
          var cor = f ? (principal ? K.acento : K.acentoMedio) : K.escuroFio;
          return '<td style="padding:3px 1px;"><div style="height:14px;border-radius:2px;background-color:' + cor + ';"></div></td>';
        }).join('') + '</tr>';
    }).join('');
    cal = '<div style="margin-top:22px;font-size:10px;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;color:' + K.escuroSub + ';">' + nomesLinha.length + ' pessoas fora no período</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;border-collapse:separate;table-layout:fixed;">' +
      '<colgroup><col width="64">' + dias.map(function () { return '<col>'; }).join('') + '</colgroup>' + cab + lin + '</table>' +
      '<div style="margin-top:8px;font-size:11px;color:' + K.escuroSub + ';">' + dataBr_(de) + ' a ' + dataBr_(somaDias_(de, nDias - 1)) + ' · cada barra é um dia fora de casa</div>';
  } else if (!cancelada) {
    var ini = chaveSemana_(Math.max(0, offsetDaData_(aus.saida)));
    var fim = chaveSemana_(offsetDaData_(somaDias_(aus.volta, -1)));
    var nSem = Math.min(6, Math.round((msDia_(fim) - msDia_(ini)) / (7 * 86400000)) + 1);
    var linhasCal = '';
    for (var w = 0; w < nSem; w++) {
      var seg = somaDias_(ini, w * 7);
      var celulas = '';
      for (var d = 0; d < 7; d++) {
        var dia = somaDias_(seg, d);
        var fora = dia >= aus.saida && dia < aus.volta;
        var volta = dia === aus.volta;
        celulas += '<td align="center" style="padding:2px;">' +
          '<div style="height:30px;line-height:30px;border-radius:4px;font-size:12px;font-weight:' + (fora || volta ? 'bold' : 'normal') + ';' +
          (fora ? 'background-color:' + K.acento + ';color:#ffffff;' : volta ? 'border:1px solid ' + K.acento + ';color:' + K.acento + ';line-height:28px;' : 'background-color:' + K.escuroFio + ';color:' + K.escuroSub + ';') + '">' +
          Number(dia.slice(8, 10)) + '</div></td>';
      }
      linhasCal += '<tr><td style="padding:2px 8px 2px 0;font-size:10px;color:' + K.escuroSub + ';white-space:nowrap;">' + Number(seg.slice(8, 10)) + ' ' + MESES[Number(seg.slice(5, 7)) - 1] + '</td>' + celulas + '</tr>';
    }
    cal = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;border-collapse:separate;">' +
      '<tr><td></td>' + [1, 2, 3, 4, 5, 6, 0].map(function (k) { return '<td align="center" style="padding:0 2px 4px;font-size:10px;font-weight:bold;color:' + K.escuroSub + ';">' + INI[k] + '</td>'; }).join('') + '</tr>' +
      linhasCal + '</table>' +
      '<div style="margin-top:10px;font-size:11px;color:' + K.escuroSub + ';">' +
      '<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background-color:' + K.acentoMedio + ';vertical-align:middle;"></span>&nbsp; fora de casa' +
      '&nbsp;&nbsp;&nbsp;&nbsp;<span style="display:inline-block;width:8px;height:8px;border-radius:2px;border:1px solid ' + K.acentoMedio + ';vertical-align:middle;"></span>&nbsp; retorno</div>';
  }

  // Faixa escura de abertura
  var dur = Math.round((msDia_(aus.volta) - msDia_(aus.saida)) / 86400000);
  var hero = '<tr><td style="background-color:' + K.escuro + ';padding:26px 32px 28px;border-bottom:1px solid ' + K.fio + ';">' +
    '<div style="font-size:11px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;color:' + K.acento + ';">' +
    (cancelada ? 'Ausência cancelada' : r.reajuste ? 'Substituto alterado' : r.primeira ? 'Comunicado de ausência' : 'Ausência alterada') + '</div>' +
    '<div style="margin-top:8px;font-size:26px;line-height:1.2;color:' + K.tinta + ';">' + (cancelada ? 'Ausência cancelada' : 'Escala atualizada') + '</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px;"><tr>' +
    [['Ausente', nome, ''], ['Saída', dataBr_(aus.saida), DIAS[dow(aus.saida)]], ['Retorno', dataBr_(aus.volta), DIAS[dow(aus.volta)]], ['Duração', dur + ' dia' + (dur === 1 ? '' : 's'), cancelada ? 'cancelada' : 'corridos']].map(function (c, k) {
      return '<td style="vertical-align:top;padding:0 ' + (k < 3 ? 12 : 0) + 'px 0 ' + (k ? 12 : 0) + 'px;' + (k ? 'border-left:1px solid ' + K.escuroFio + ';' : '') + '">' +
        '<div style="font-size:10px;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;color:' + K.escuroSub + ';">' + c[0] + '</div>' +
        '<div style="margin-top:3px;font-size:18px;font-weight:bold;color:' + K.tinta + ';white-space:nowrap;">' + c[1] + '</div>' +
        '<div style="font-size:12px;color:' + K.escuroSub + ';">' + c[2] + '</div></td>';
    }).join('') + '</tr></table>' + cal + '</td></tr>';

  var outrosTxt = outros.length ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border:1px solid ' + K.fio + ';background-color:' + K.faixa + ';"><tr><td style="padding:12px 14px;font-size:13px;line-height:1.6;color:' + K.sub + ';">' +
    '<b style="color:' + K.tinta + ';">Também fora no período:</b> ' + outros.map(function (o) { return nomeCurto_(o.morador) + ' (' + dataBr_(o.saida) + ' a ' + dataBr_(o.volta) + ')'; }).join(', ') +
    '. Ninguém que está fora é escalado; com a casa mais vazia, quem fica pode assumir mais de uma tarefa essencial.</td></tr></table>' : '';

  // 1. Alterações: TODAS as trocas e pausas das semanas afetadas (de todas as ausências), as desta primeiro
  var ausPorId = {};
  lerAusencias_().forEach(function (x) { ausPorId[x.id] = x; });
  var mud = [];
  chaves.forEach(function (ch) {
    suplenciasDaSemana_(ch).forEach(function (s) {
      mud.push({ ch: ch, area: s.tarefa, de: s.titular, para: s.suplente, pausada: !s.suplente, desta: s.ausenciaId === aus.id,
        origem: s.ausenciaId === 'SOBRECARGA' ? 'casa vazia' : s.ausenciaId === aus.id ? '' : (ausPorId[s.ausenciaId] ? 'ausência de ' + nomeCurto_(ausPorId[s.ausenciaId].morador) : '') });
    });
    // tarefas que voltaram ao titular (ausência cancelada ou encurtada)
    r.antigas.filter(function (s) { return s.semana === ch; }).forEach(function (s) {
      var aindaCoberta = r.novas.some(function (n) { return n.semana === ch && n.tarefa === s.tarefa && n.titular === s.titular; });
      if (!aindaCoberta) mud.push({ ch: ch, area: s.tarefa, de: s.suplente || s.titular, para: s.titular, volta: true, desta: true, origem: '' });
    });
  });
  mud.sort(function (x, y) { return (x.ch < y.ch ? -1 : x.ch > y.ch ? 1 : 0) || (y.desta - x.desta) || (prioridadeTarefa_(x.area).nivel - prioridadeTarefa_(y.area).nivel); });
  var cardsMud = mud.map(function (m) {
    var pr = prioridadeTarefa_(m.area);
    var status = m.pausada ? rotulo(m.origem === 'casa vazia' ? 'Pausada · casa vazia' : 'Pausada até o retorno', K.leve) : m.volta ? rotulo('Volta para ' + nomeCurto_(m.para), K.acento) : rotulo('Substituída', K.acento);
    var troca = m.pausada
      ? '<td align="right" style="vertical-align:middle;white-space:nowrap;"><span style="opacity:.45;">' + mono(m.de, 30) + '</span></td>'
      : '<td align="right" style="vertical-align:middle;white-space:nowrap;"><span style="opacity:.45;">' + mono(m.de, 30) + '</span>' +
        '<span style="display:inline-block;vertical-align:middle;margin:0 8px;color:' + K.leve + ';font-size:14px;">&rarr;</span>' + mono(m.para, 30) +
        '<div style="margin-top:4px;font-size:12px;color:' + K.sub + ';">' + nomeCurto_(m.de) + ' &rarr; <b style="color:' + K.tinta + ';">' + nomeCurto_(m.para) + '</b></div></td>';
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;border:1px solid ' + K.fio + ';border-left:3px solid ' + NIVEL_COR[pr.nivel] + ';' + (m.desta ? '' : 'background-color:' + K.faixa + ';') + '"><tr>' +
      '<td style="padding:14px 16px;vertical-align:middle;">' +
      '<div style="font-size:11px;color:' + K.sub + ';">Semana de ' + faixa(m.ch) + (m.origem ? ' · ' + m.origem : '') + '</div>' +
      '<div style="margin-top:3px;font-size:16px;font-weight:bold;color:' + K.tinta + ';">' + nomeT(m.area) + '</div>' +
      '<div style="margin-top:4px;">' + status + '<span style="color:' + K.fio + ';">&nbsp;&nbsp;|&nbsp;&nbsp;</span>' + rotulo(NIVEL_TXT[pr.nivel], K.leve) + '</div></td>' +
      troca.replace('<td align="right" style="', '<td align="right" style="padding:14px 16px;') + '</tr></table>';
  }).join('');
  var mantidas = r.semFazer.map(function (x) {
    return 'Na semana de ' + faixa(chaveSemana_(x.offset)) + ', ' + nome + ' estará em casa ' + (7 - x.dias) + ' dias e mantém a própria tarefa.';
  });

  // 2+. Escala completa de cada semana (com todas as ausências)
  var ausAtivas = lerAusencias_().filter(function (a) { return a.status === 'ATIVA' && a.volta; });
  var escalas = chaves.map(function (ch, idx) {
    var off = offsetDaData_(ch);
    var linhas = estadoSemana_(off);
    var fora = ausAtivas.filter(function (a) { return diasForaNaSemana_(a, off) >= SUPLENCIA_DIAS_MIN; }).map(function (a) { return nomeCurto_(a.morador); });
    return secao(idx + 2, 'Escala da semana', faixa(ch)) +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
      '<tr>' + th('Tarefa') + th('Responsável', true) + '</tr>' +
      linhas.map(function (l) {
        var desta = l.ausenciaId === aus.id;
        var borda = 'border-bottom:1px solid ' + K.fio + ';';
        var resp = l.pausada
          ? '<span style="font-size:13px;color:' + K.leve + ';">Pausada</span>'
          : '<table role="presentation" cellpadding="0" cellspacing="0" align="right"><tr><td style="text-align:right;padding-right:10px;font-size:14px;color:' + K.tinta + ';' + (l.ausenciaId ? 'font-weight:bold;' : '') + '">' + nomeCurto_(l.resp) +
            (l.ausenciaId ? '<div style="font-size:11px;font-weight:normal;color:' + K.sub + ';">substituindo ' + nomeCurto_(l.titular) + '</div>' : '') + '</td><td>' + mono(l.resp, 26) + '</td></tr></table>';
        return '<tr style="' + (desta ? 'background-color:' + K.acentoSuave + ';' : '') + '">' +
          '<td style="padding:10px 0 10px ' + (desta ? 10 : 0) + 'px;' + borda + 'vertical-align:middle;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="width:4px;background-color:' + NIVEL_COR[l.nivel] + ';border-radius:2px;"></td>' +
          '<td style="padding-left:10px;"><div style="font-size:14px;color:' + K.tinta + ';">' + nomeT(l.area) + '</div><div style="margin-top:1px;">' + rotulo(NIVEL_TXT[l.nivel], K.leve) + '</div></td></tr></table></td>' +
          '<td style="padding:10px ' + (desta ? 10 : 0) + 'px 10px 0;' + borda + 'vertical-align:middle;text-align:right;">' + resp + '</td></tr>';
      }).join('') + '</table>' +
      (fora.length ? '<div style="margin-top:10px;font-size:12px;color:' + K.sub + ';">Ausentes nesta semana: ' + fora.join(', ') + '</div>' : '');
  }).join('');

  var legenda = '<div style="margin-top:16px;font-size:11px;color:' + K.sub + ';">' + [1, 2, 3].map(function (n) {
    return '<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background-color:' + NIVEL_COR[n] + ';vertical-align:middle;"></span>&nbsp; ' + NIVEL_TXT[n];
  }).join('&nbsp;&nbsp;&nbsp;&nbsp;') + '</div>';

  var criterios = cancelada ? '' :
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:30px;background-color:' + K.faixa + ';border:1px solid ' + K.fio + ';"><tr><td style="padding:18px 20px;">' +
    '<div style="font-size:10px;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;color:' + K.sub + ';">Como a substituição é definida</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;">' +
    [['Fila', 'Assume quem cobriu menos tarefas nas últimas oito semanas, evitando que alguém acumule mais de duas na semana.'],
     ['Responsabilidade', 'O substituto responde como titular: entrega no app, avaliação e multa de R$&nbsp;60,00 em caso de descumprimento.'],
     ['Pausas', 'Tarefas que podem esperar ficam pausadas e são retomadas no retorno.']].map(function (x) {
      return '<tr><td width="120" style="width:120px;padding:5px 0;vertical-align:top;font-size:12px;font-weight:bold;color:' + K.tinta + ';">' + x[0] + '</td>' +
        '<td style="padding:5px 0;vertical-align:top;font-size:13px;line-height:1.55;color:' + K.sub + ';">' + x[1] + '</td></tr>';
    }).join('') + '</table></td></tr></table>';

  var imgs = {};
  var html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background-color:' + K.fundo + ';">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:' + K.fundo + ';"><tr><td align="center" style="padding:28px 12px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#ffffff;font-family:' + ff + ';">' +
    htmlEmailFaixaTopo_() +
    hero +
    '<tr><td style="padding:26px 32px 34px;">' +
    '<p style="margin:0;font-size:14px;line-height:1.65;color:' + K.sub + ';">' + abertura + '</p>' + outrosTxt +
    secao(1, 'Alterações') + (cardsMud || '<p style="margin:0;font-size:14px;line-height:1.6;color:' + K.sub + ';">Nenhuma tarefa muda: ' + nome + ' passa 3 dias ou mais da semana em casa e mantém a própria tarefa.</p>') +
    (mantidas.length ? '<p style="margin:10px 0 0;font-size:13px;line-height:1.6;color:' + K.sub + ';">' + mantidas.join(' ') + '</p>' : '') +
    escalas + legenda + criterios +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:30px;"><tr><td style="background-color:' + K.acento + ';">' +
    '<a href="' + APP_URL + '" style="display:inline-block;padding:13px 26px;font-size:13px;font-weight:bold;letter-spacing:.02em;color:#ffffff;text-decoration:none;">Ver escala no app</a></td></tr></table>' +
    '</td></tr>' +
    '<tr><td style="padding:18px 32px;background-color:' + K.faixa + ';border-top:1px solid ' + K.fio + ';font-size:11px;line-height:1.6;color:' + K.sub + ';">' +
    'Mensagem automática da escala de tarefas da República Tocah do Coelho, Campinas/SP. Em caso de dúvida, responda a este e-mail.</td></tr>' +
    '</table></td></tr></table></body></html>';

  var para = getListaMoradores(true).map(function (m) { return m.email; }).filter(Boolean).join(',');
  var assunto = cancelada ? 'Escala de tarefas atualizada: ausência de ' + nome + ' cancelada'
    : 'Escala de tarefas atualizada: ausência de ' + nome + ' (' + periodo + ')';
  enviarEmail_({ to: para, subject: assunto, htmlBody: html, inlineImages: imgs, push: { abrir: 'Tarefas' } });
  registrarLog('Escala atualizada', assunto);
}

/* ---------- Telas do menu ---------- */

function abrirRegistroAusencia() {
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var opcoes = getListaMoradores(true).map(function (m) { return '<option>' + m.nome + '</option>'; }).join('');
  var html = '<style>body{font-family:Arial,sans-serif;font-size:13px;color:#1C1A26;margin:14px}label{display:block;margin:10px 0 4px;font-weight:bold}' +
    'input,select{width:100%;padding:8px;border:1px solid #D3CCE0;border-radius:8px;font-size:14px;box-sizing:border-box}' +
    '.chips button{margin:0 6px 6px 0;padding:6px 10px;border:1px solid #D3CCE0;border-radius:999px;background:#fff;cursor:pointer}' +
    '.ok{margin-top:16px;width:100%;padding:11px;border:0;border-radius:10px;background:#6A1B9A;color:#fff;font-weight:bold;font-size:14px;cursor:pointer}.c{color:#625D75;font-size:12px}</style>' +
    '<label>Quem vai ficar fora</label><select id="m">' + opcoes + '</select>' +
    '<label>Saída</label><input type="date" id="s" value="' + hoje + '">' +
    '<label>Volta (primeiro dia de volta em casa)</label><input type="date" id="v">' +
    '<div class="chips" style="margin-top:6px"><span class="c">ou duração: </span>' +
    [3, 7, 14, 30].map(function (d) { return '<button onclick="dur(' + d + ')">' + (d === 7 ? '1 semana' : d === 14 ? '2 semanas' : d === 30 ? '1 mês' : d + ' dias') + '</button>'; }).join('') + '</div>' +
    '<button class="ok" id="b" onclick="ok()">Registrar e mandar a escala nova</button><p class="c" id="r"></p>' +
    '<script>function dur(d){var s=document.getElementById("s").value;if(!s)return;var t=new Date(s+"T12:00:00");t.setDate(t.getDate()+d);document.getElementById("v").value=t.toISOString().slice(0,10)}' +
    'function ok(){var b=document.getElementById("b");b.disabled=true;b.textContent="Aplicando...";google.script.run.withSuccessHandler(function(m){document.getElementById("r").textContent=m;b.textContent="Feito";setTimeout(function(){google.script.host.close()},2500)})' +
    '.withFailureHandler(function(e){document.getElementById("r").textContent="Erro: "+e.message;b.disabled=false;b.textContent="Registrar e mandar a escala nova"})' +
    '.registrarAusencia({morador:document.getElementById("m").value,saida:document.getElementById("s").value,volta:document.getElementById("v").value})}</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(360).setHeight(400), '✈️ Registrar ausência');
}

/** Chamado pela tela de registro. */
function registrarAusencia(f) {
  var m = moradorPorNome_(f && f.morador);
  var saida = ymd_(f && f.saida), volta = ymd_(f && f.volta);
  if (!m) throw new Error('Escolha o morador.');
  if (!saida || !volta) throw new Error('Preencha a saída e a volta.');
  if (volta <= saida) throw new Error('A volta tem que ser depois da saída.');
  var aba = abaComCabecalho_(ABA_AUSENCIAS, AUSENCIAS_CAB);
  var id = 'aus_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  aba.appendRow([id, m.nome, saida, volta, '', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), 'ATIVA', '']);
  aba.getRange(aba.getLastRow(), 3, 1, 2).setNumberFormat('@').setValues([[saida, volta]]);
  var r = processarAusencias_();
  return r.alteradas ? 'Ausência registrada. A escala nova foi enviada para todos.' : 'Ausência registrada.';
}

function abrirEncerrarAusencia() {
  var ativas = lerAusencias_().filter(function (a) { return a.status === 'ATIVA' && (!a.volta || a.volta > Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd')); });
  if (!ativas.length) {
    SpreadsheetApp.getUi().alert('Nenhuma ausência ativa.');
    return;
  }
  var opcoes = ativas.map(function (a) { return '<option value="' + a.id + '">' + nomeCurto_(a.morador) + ' · ' + dataBr_(a.saida) + ' a ' + dataBr_(a.volta) + '</option>'; }).join('');
  var html = '<style>body{font-family:Arial,sans-serif;font-size:13px;margin:14px}label{display:block;margin:10px 0 4px;font-weight:bold}select,input{width:100%;padding:8px;border:1px solid #D3CCE0;border-radius:8px;box-sizing:border-box}' +
    'button{margin-top:12px;width:100%;padding:10px;border:0;border-radius:10px;font-weight:bold;cursor:pointer}.p{background:#6A1B9A;color:#fff}.o{background:#F2E7F9;color:#55137E}.d{background:#FBE6E8;color:#951E28}</style>' +
    '<label>Ausência</label><select id="a">' + opcoes + '</select>' +
    '<label>Nova saída (deixe em branco para manter)</label><input type="date" id="s">' +
    '<label>Nova volta (deixe em branco para manter)</label><input type="date" id="v">' +
    '<button class="p" onclick="go(\'volta\')">Salvar alterações</button><button class="o" onclick="go(\'voltou\')">Já voltou (volta hoje)</button><button class="d" onclick="go(\'cancelar\')">Cancelar a ausência</button><p id="r"></p>' +
    '<script>function go(acao){document.getElementById("r").textContent="Aplicando...";google.script.run.withSuccessHandler(function(m){document.getElementById("r").textContent=m;setTimeout(function(){google.script.host.close()},2500)})' +
    '.withFailureHandler(function(e){document.getElementById("r").textContent="Erro: "+e.message}).alterarAusencia({id:document.getElementById("a").value,acao:acao,saida:document.getElementById("s").value,volta:document.getElementById("v").value})}</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(340).setHeight(400), 'Alterar, encerrar ou cancelar ausência');
}

/** Chamado pela tela de encerrar/alterar. */
function alterarAusencia(f) {
  cacheAusencias_ = null;
  var aus = lerAusencias_().filter(function (a) { return a.id === String(f.id); })[0];
  if (!aus) throw new Error('Ausência não encontrada.');
  var aba = abaComCabecalho_(ABA_AUSENCIAS, AUSENCIAS_CAB);
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (f.acao === 'cancelar') {
    aba.getRange(aus.linha, 7).setValue('CANCELADA');
  } else {
    var saida = f.acao === 'voltou' ? aus.saida : (ymd_(f.saida) || aus.saida);
    var volta = f.acao === 'voltou' ? hoje : (ymd_(f.volta) || aus.volta);
    if (saida === aus.saida && volta === aus.volta) return 'Nada mudou.';
    if (volta <= saida) { aba.getRange(aus.linha, 7).setValue('CANCELADA'); }
    else {
      aba.getRange(aus.linha, 3).setNumberFormat('@').setValue(saida);
      aba.getRange(aus.linha, 4).setNumberFormat('@').setValue(volta);
    }
  }
  var r = processarAusencias_();
  return r.alteradas ? 'Pronto. A escala atualizada foi enviada para todos.' : 'Pronto.';
}

/** Painel com a fila de suplência (quem é o próximo e quanto cada um já cobriu). */
function mostrarFilaSuplencia() {
  var sup = lerSuplencias_();
  var linhas = getListaMoradores(true).map(function (m) {
    var n = normNome_(m.nome), peso = 0, ultima = null, vezes = 0;
    sup.forEach(function (s) {
      if (s.suplente !== n) return;
      var off = offsetDaData_(s.semana);
      if (off < 0 && off >= -SUPLENCIA_JANELA_SEMANAS) { peso += s.peso; vezes++; }
      if (ultima === null || s.semana > ultima) ultima = s.semana;
    });
    return { nome: m.nome, peso: peso, vezes: vezes, ultima: ultima };
  }).sort(function (a, b) { return (a.peso - b.peso) || ((a.ultima || '') < (b.ultima || '') ? -1 : 1); });
  var html = '<style>body{font-family:Arial,sans-serif;font-size:13px;margin:14px}table{width:100%;border-collapse:collapse}td,th{padding:8px 4px;border-bottom:1px solid #E7E2EF;text-align:left}th{font-size:11px;color:#625D75}</style>' +
    '<p>Próximo a ser escalado (se estiver em casa e sem 2 tarefas): <b>' + (linhas[0] ? linhas[0].nome : '-') + '</b></p>' +
    '<table><tr><th>#</th><th>Morador</th><th>Peso coberto (8 sem.)</th><th>Última suplência</th></tr>' +
    linhas.map(function (l, i) { return '<tr><td>' + (i + 1) + '</td><td>' + l.nome + '</td><td>' + l.peso.toFixed(1).replace('.', ',') + ' (' + l.vezes + 'x)</td><td>' + (l.ultima ? 'semana de ' + dataBr_(l.ultima) : 'nunca') + '</td></tr>'; }).join('') +
    '</table><p style="color:#625D75;font-size:12px">Regras: vai quem cobriu menos peso nas últimas 8 semanas; no empate, quem foi escalado há mais tempo. Ninguém fica com 3 tarefas e ninguém é escalado de novo em menos de 3 semanas se houver outro disponível. Pesos: Cozinha e Banheirão 1,5; demais 1,0.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(460).setHeight(380), 'Fila de suplência');
}


/* =====================================================================
 * ENVIO IMEDIATO
 * O servidor do app chama este endereço (web app do Apps Script) logo depois de um pagamento confirmado,
 * comprovante emitido ou ausência registrada, e o e-mail sai na hora em vez de esperar o gatilho de 5 minutos.
 * Para ligar: Implantar → Nova implantação → App da Web (Executar como: eu, conta da casa; Quem pode acessar: qualquer pessoa)
 * e depois rodar ligarEnvioImediato (menu Bot Tarefas → Comprovantes do aluguel → Ligar envio imediato).
 * O gatilho de 5 minutos continua como garantia.
 * ===================================================================== */

function doPost(e) {
  var corpo = {};
  try { corpo = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) {}
  var saida = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  var segredo = configValor_('segredoScript', '');
  if (!segredo || String(corpo.segredo || '') !== segredo) return saida({ ok: false, erro: 'segredo inválido' });
  if (!rodandoNaContaDaCasa_()) return saida({ ok: false, erro: 'o app da web precisa rodar na conta da casa' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return saida({ ok: false, erro: 'ocupado, o gatilho de 5 min envia' });
  var feito = [];
  try {
    var acao = String(corpo.acao || '');
    if (acao === 'recibos' || acao === 'tudo') {
      try { enviarRecibosIndividuaisPendentes_(); feito.push('recibos'); } catch (x) { registrarLog('ERRO envio imediato recibos', String(x)); }
    }
    if (acao === 'comprovantes' || acao === 'tudo') {
      try { enviarComprovantesPendentes_(); feito.push('comprovantes'); } catch (x) { registrarLog('ERRO envio imediato comprovantes', String(x)); }
    }
    if (acao === 'ausencias' || acao === 'tudo') {
      try { processarAusencias_(); feito.push('ausencias'); } catch (x) { registrarLog('ERRO envio imediato ausências', String(x)); }
    }
  } finally {
    lock.releaseLock();
  }
  return saida({ ok: true, feito: feito });
}

/** Guarda na aba Config o endereço do app da web, para o servidor chamar na hora. */
function ligarEnvioImediato() {
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  if (!url) {
    alertaSeguro_('Primeiro implante como App da Web: Implantar → Nova implantação → tipo "App da Web" → Executar como: eu (conta da casa) → Quem pode acessar: qualquer pessoa. Depois rode de novo.');
    return;
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('Config') || ss.insertSheet('Config');
  var linhas = aba.getDataRange().getValues();
  var achou = false;
  for (var i = 0; i < linhas.length; i++) {
    if (String(linhas[i][0]).trim() === 'webhookScript') { aba.getRange(i + 1, 2).setValue(url); achou = true; }
  }
  if (!achou) aba.appendRow(['webhookScript', url]);
  segredoPush_();
  alertaSeguro_('✅ Envio imediato ligado. Confirmação de pagamento, comprovante e escala atualizada saem na hora (o gatilho de 5 min continua como garantia).');
}
