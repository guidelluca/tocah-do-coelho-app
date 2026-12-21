/**
 * LEITOR DE PIX DO NUBANK — roda na SUA conta pessoal (onde chegam os e-mails do Nubank).
 *
 * É um projeto separado do Apps Script (script.google.com → Novo projeto), não precisa encaminhar e-mail.
 * A cada 1 min ele lê "Recebemos sua transferência via Pix", identifica o morador pelo valor exato do mês
 * e confirma no servidor do app. O recibo e o e-mail de confirmação para o morador saem da CONTA DA CASA
 * (com o envio imediato ligado, na hora; senão em até 5 min). Ele não envia e-mail para ninguém além de você.
 *
 * Instalação: cole este arquivo, rode "instalarLeitorPix" uma vez e aceite as permissões.
 * Ele lê a aba Config da planilha da casa (segredo e regras) — sua conta precisa ter acesso à planilha.
 */
var PLANILHA_ID = '12NW-mm4tc9tNVar22aiBjOKxNXcmzIep6sCC5izrLyE';
var BACKEND_URL = 'https://tocah-do-coelho-app.onrender.com/api';
var PIX_LIDOS_KEY = 'pixEmailsLidos';

var CONFIG_CACHE_ = null;
function configValor_(chave, padrao) {
  if (!CONFIG_CACHE_) {
    CONFIG_CACHE_ = {};
    try {
      SpreadsheetApp.openById(PLANILHA_ID).getSheetByName('Config').getDataRange().getValues().forEach(function (l) {
        CONFIG_CACHE_[String(l[0]).trim()] = String(l[1]).trim();
      });
    } catch (e) {}
  }
  return CONFIG_CACHE_[chave] || padrao;
}

function brlRecibo_(v) {
  return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function primeiroNome_(n) { n = String(n || '').trim().split(/\s+/)[0]; return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase(); }

function chamarServidor_(acao, params) {
  var q = Object.keys(params || {}).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
  var r = UrlFetchApp.fetch(BACKEND_URL + '?action=' + acao + '&segredo=' + encodeURIComponent(configValor_('segredoScript', '')) + (q ? '&' + q : ''), { muteHttpExceptions: true, followRedirects: true });
  var j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() >= 300 || j.ok === false) throw new Error(j.message || ('servidor respondeu ' + r.getResponseCode()));
  return j;
}

function lerPixNubank(simular) {
  simular = simular === true;
  if (!simular && /^n[aã]o$/i.test(String(configValor_('pixAutomatico', 'sim')))) return [];
  var busca = configValor_('buscaEmailPix', 'from:todomundo@nubank.com.br subject:"transferência via Pix" newer_than:3d');
  var props = PropertiesService.getScriptProperties();
  var lidos = {};
  try { lidos = JSON.parse(props.getProperty(PIX_LIDOS_KEY) || '{}'); } catch (e) {}
  var candidatos = [];
  GmailApp.search(busca, 0, simular ? 5 : 25).forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (!simular && lidos[m.getId()]) return;
      var texto = (m.getSubject() + '\n' + (m.getPlainBody() || '')).replace(/\u00a0/g, ' ');
      if (!/recebemos sua transfer|transfer[eê]ncia via pix j[aá] chegou|valor recebido/i.test(texto)) { lidos[m.getId()] = 1; return; }
      candidatos.push({ msg: m, texto: texto });
    });
  });
  var res = [];
  if (candidatos.length) {
    var cob = chamarServidor_('getCobrancasScript', {});
    candidatos.sort(function (a, b) { return a.msg.getDate() - b.msg.getDate(); }).forEach(function (c) {
      var r = analisarEmailPix_(c.texto, c.msg, cob.moradores || []);
      r.data = c.msg.getDate();
      if (!simular) {
        try {
          if (r.acao === 'confirmar') {
            var resp = chamarServidor_('confirmarPixScript', { morador: r.morador, valor: r.valor, pagoEm: Utilities.formatDate(r.data, 'America/Sao_Paulo', 'yyyy-MM-dd'), origem: 'Nubank' });
            r.recibo = resp.recibo && resp.recibo.numero;
            if (!resp.jaTinha) cob.moradores.forEach(function (x) { if (x.nome === r.morador) x.pago = true; });
          } else if (r.acao === 'avisar') {
            MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'Pix recebido para conferir · ' + (r.valor != null ? brlRecibo_(r.valor) : ''), body: r.motivo + '\n\nRecebido em ' + Utilities.formatDate(r.data, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + '. Se for aluguel, confirme no app em Recebimentos → Recebi.' });
          }
        } catch (e) {
          r.acao = 'erro'; r.motivo = String(e.message || e);
          res.push(r);
          return; // tenta de novo na próxima volta
        }
        lidos[c.msg.getId()] = 1;
      }
      res.push(r);
    });
  }
  if (!simular) props.setProperty(PIX_LIDOS_KEY, JSON.stringify(podarLidos_(lidos)));
  return res;
}

/** Rode uma vez: liga a leitura a cada 1 minuto (o e-mail de confirmação sai logo depois). */
function instalarLeitorPix() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'lerPixNubank') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('lerPixNubank').timeBased().everyMinutes(1).create();
  // Marca os e-mails antigos como lidos (não confirma Pix de antes da instalação).
  var props = PropertiesService.getScriptProperties();
  var lidos = {};
  GmailApp.search(configValor_('buscaEmailPix', 'from:todomundo@nubank.com.br subject:"transferência via Pix" newer_than:3d'), 0, 50).forEach(function (t) {
    t.getMessages().forEach(function (m) { lidos[m.getId()] = 1; });
  });
  props.setProperty(PIX_LIDOS_KEY, JSON.stringify(lidos));
  Logger.log('Leitor de Pix ligado. Segredo encontrado na planilha: ' + (configValor_('segredoScript', '') ? 'sim' : 'NÃO'));
}

/** Mostra (no registro de execução) o que faria com os últimos e-mails, sem confirmar nada. */
function simularLeitorPix() {
  var res = lerPixNubank(true);
  Logger.log(res.length ? res.map(function (r) { return Utilities.formatDate(r.data, 'America/Sao_Paulo', 'dd/MM HH:mm') + ' · ' + brlRecibo_(r.valor) + ' · ' + r.acao + ' · ' + r.motivo + (r.verificado ? '' : ' [sem assinatura do banco]'); }).join('\n') : 'Nenhum e-mail de Pix recebido encontrado.');
}

function desligarLeitorPix() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'lerPixNubank') ScriptApp.deleteTrigger(t); });
}


/** Lê valor e pagador do e-mail do banco e decide: confirmar, avisar você ou ignorar. */
function analisarEmailPix_(texto, msg, moradores) {
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); };
  var T = norm(texto);
  var m = texto.match(/R\$\s*([\d.]+,\d{2})/);
  var valor = m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null;
  var titular = norm(configValor_('pixTitular', 'GUILHERME'));
  var achados = [];
  moradores.forEach(function (mo) {
    if (norm(mo.nome) === titular) return;
    var nomes = [mo.nome].concat(String(configValor_('pixNomes_' + mo.nome, '')).split(',')).map(norm).map(function (x) { return x.trim(); }).filter(Boolean);
    if (nomes.some(function (n) { return new RegExp('(^|[^A-Z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Z]|$)').test(T); })) achados.push(mo);
  });
  var verificado = emailDoBancoAutentico_(msg);
  var r = { valor: valor, verificado: verificado };
  if (valor == null) return Object.assign(r, { acao: 'avisar', motivo: 'Não achei o valor no e-mail do banco.' });
  var tol = Number(String(configValor_('pixTolerancia', '1')).replace(',', '.')) || 1;
  var mo;
  if (achados.length > 1) return Object.assign(r, { acao: 'avisar', motivo: 'Mais de um morador citado no e-mail (' + achados.map(function (a) { return primeiroNome_(a.nome); }).join(', ') + ').' });
  if (achados.length === 1) {
    mo = achados[0];
    r.como = 'nome';
  } else {
    // O e-mail do Nubank não traz o nome de quem pagou: identifica pelo VALOR do mês de cada um
    // (os valores têm centavos diferentes). Só vale se bater certinho com um único morador que ainda não pagou.
    var abertos = moradores.filter(function (x) { return norm(x.nome) !== titular && !x.pago && x.total > 0; });
    var exatos = abertos.filter(function (x) { return Math.abs(valor - x.total) <= 0.05; });
    if (exatos.length > 1) return Object.assign(r, { acao: 'avisar', motivo: 'Pix de ' + brlRecibo_(valor) + ': o valor bate com mais de um morador (' + exatos.map(function (a) { return primeiroNome_(a.nome); }).join(', ') + '). Confirme no app de quem é.' });
    if (!exatos.length) {
      // Bate com quem já pagou (Pix repetido) ou com o seu próprio valor: não é cobrança em aberto.
      var jaPagos = moradores.filter(function (x) { return (x.pago || norm(x.nome) === titular) && Math.abs(valor - (x.total || 0)) <= 0.05; });
      if (jaPagos.length) return Object.assign(r, { acao: 'ignorar', motivo: 'Pix de ' + brlRecibo_(valor) + ' igual ao valor de ' + primeiroNome_(jaPagos[0].nome) + ', que não está em aberto.' });
      var perto = abertos.filter(function (x) { return Math.abs(valor - x.total) <= Math.max(tol, x.total * 0.15); });
      if (perto.length) return Object.assign(r, { acao: 'avisar', motivo: 'Pix de ' + brlRecibo_(valor) + ' com valor diferente do mês. Pode ser de ' + perto.map(function (a) { return primeiroNome_(a.nome) + ' (' + brlRecibo_(a.total) + ')'; }).join(' ou ') + '.' });
      return Object.assign(r, { acao: 'ignorar', motivo: 'Pix de ' + brlRecibo_(valor) + ' que não bate com o valor de nenhum morador em aberto.' });
    }
    mo = exatos[0];
    r.como = 'valor';
  }
  r.morador = mo.nome;
  r.devido = mo.total;
  if (mo.pago) return Object.assign(r, { acao: 'ignorar', motivo: primeiroNome_(mo.nome) + ' já tem recibo neste mês (nº ' + mo.recibo + ').' });
  if (!verificado) return Object.assign(r, { acao: 'avisar', motivo: 'O e-mail de ' + brlRecibo_(valor) + ' (' + primeiroNome_(mo.nome) + '?) não tem a assinatura digital do banco. Confirme no app se o Pix caiu mesmo.' });
  if (!(mo.total > 0)) return Object.assign(r, { acao: 'avisar', motivo: primeiroNome_(mo.nome) + ' pagou ' + brlRecibo_(valor) + ', mas não tem valor a pagar no mês.' });
  // Pix pequeno de morador costuma ser acerto entre vocês, não o aluguel.
  if (valor < mo.total * 0.5) return Object.assign(r, { acao: 'ignorar', motivo: primeiroNome_(mo.nome) + ' mandou ' + brlRecibo_(valor) + ' (provavelmente um acerto, não o aluguel).' });
  if (Math.abs(valor - mo.total) > tol) return Object.assign(r, { acao: 'avisar', motivo: primeiroNome_(mo.nome) + ' pagou ' + brlRecibo_(valor) + ', mas o valor do mês é ' + brlRecibo_(mo.total) + '.' });
  return Object.assign(r, { acao: 'confirmar', motivo: primeiroNome_(mo.nome) + ' pagou ' + brlRecibo_(valor) + (r.como === 'valor' ? ' (identificado pelo valor exato do mês)' : '') + '.' });
}

/** Só confia no e-mail com assinatura DKIM válida do banco (evita que alguém mande um e-mail falso). */
function emailDoBancoAutentico_(msg) {
  try {
    var raw = msg.getRawContent().slice(0, 30000);
    var dominio = configValor_('dominioBancoPix', 'nubank.com.br').replace(/\./g, '\\.');
    return new RegExp('dkim=pass[^;\\n]*(header\\.(i|d)=@?([\\w-]+\\.)*' + dominio + ')', 'i').test(raw);
  } catch (e) {
    return false;
  }
}

function podarLidos_(lidos) {
  var ids = Object.keys(lidos);
  if (ids.length <= 300) return lidos;
  var novo = {};
  ids.slice(-300).forEach(function (id) { novo[id] = 1; });
  return novo;
}
