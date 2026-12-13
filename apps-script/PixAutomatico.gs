/**
 * PIX AUTOMÁTICO — confirma o aluguel sozinho quando o Pix cai no banco.
 *
 * Como funciona:
 *  1. O banco (Nubank) manda um e-mail a cada Pix recebido ("Recebemos sua transferência via Pix": só valor e hora,
 *     sem o nome de quem pagou — por isso a identificação é pelo valor exato do mês de cada morador).
 *     Antes: Esse e-mail precisa chegar nesta conta do Google
 *     (a que roda o script). Se chega no seu Gmail pessoal, crie lá um filtro "from:nubank.com.br → encaminhar"
 *     para esta conta.
 *  2. A cada 5 minutos (junto com o "servidor acordado") o script lê os e-mails novos do banco, acha o valor e
 *     o nome de quem pagou, confere com o que cada morador deve no mês e, se bater, confirma no servidor.
 *  3. O servidor gera o recibo e avisa o morador no celular; na mesma execução o script manda o e-mail de
 *     confirmação de pagamento (recibo em PDF) para ele.
 *  4. Se o Pix não bater (valor diferente, nome não reconhecido, e-mail sem assinatura do banco), nada é
 *     confirmado: você recebe um e-mail para confirmar à mão no app.
 *
 * Config (aba Config, todas opcionais):
 *  pixAutomatico        sim | não            (padrão: sim)
 *  buscaEmailPix        busca do Gmail        (padrão: from:nubank.com.br newer_than:3d)
 *  pixTolerancia        diferença aceita, R$  (padrão: 1,00)
 *  pixTitular           quem recebe o Pix     (padrão: GUILHERME — o nome dele no e-mail é ignorado)
 *  pixNomes_ALLAN       outros nomes que podem pagar pelo Allan (ex.: "MARIA SOUZA, JOAO SOUZA")
 */

var PIX_LIDOS_KEY = 'pixEmailsLidos';

function verificarPixRecebidos_(simular) {
  if (!simular && /^n[aã]o$/i.test(String(configValor_('pixAutomatico', 'sim')).trim())) return [];
  var busca = configValor_('buscaEmailPix', 'from:nubank.com.br newer_than:3d');
  var props = PropertiesService.getScriptProperties();
  var lidos = {};
  try { lidos = JSON.parse(props.getProperty(PIX_LIDOS_KEY) || '{}'); } catch (e) {}
  var threads = GmailApp.search(busca, 0, simular ? 5 : 25);
  var candidatos = [];
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (!simular && lidos[m.getId()]) return;
      var texto = (m.getSubject() + '\n' + (m.getPlainBody() || '')).replace(/ /g, ' ');
      // Só avisos de dinheiro ENTRANDO (não confunde com Pix enviado, fatura etc.).
      if (!/recebemos sua transfer|transfer[eê]ncia via pix j[aá] chegou|valor recebido|voc[eê] recebeu|recebeu (um|uma|o) (pix|transfer)|transfer[eê]ncia recebida|pix recebido|recebimento de pix/i.test(texto)) { lidos[m.getId()] = 1; return; }
      candidatos.push({ msg: m, texto: texto });
    });
  });
  if (!candidatos.length) { props.setProperty(PIX_LIDOS_KEY, JSON.stringify(podarLidos_(lidos))); return []; }

  var cob = chamarServidor_('getCobrancasScript', {});
  var tol = Number(String(configValor_('pixTolerancia', '1')).replace(',', '.')) || 1;
  var resultados = [];
  var confirmou = false;
  candidatos.sort(function (a, b) { return a.msg.getDate() - b.msg.getDate(); }).forEach(function (c) {
    var r = analisarEmailPix_(c.texto, c.msg, cob.moradores || []);
    r.assunto = c.msg.getSubject();
    r.data = c.msg.getDate();
    if (!simular) {
      try {
        if (r.acao === 'confirmar') {
          var resp = chamarServidor_('confirmarPixScript', { morador: r.morador, valor: r.valor, pagoEm: Utilities.formatDate(r.data, 'America/Sao_Paulo', 'yyyy-MM-dd'), origem: 'Nubank' });
          r.recibo = resp.recibo && resp.recibo.numero;
          if (!resp.jaTinha) confirmou = true;
          registrarLog('Pix automático', 'Confirmado ' + r.morador + ' — ' + brlRecibo_(r.valor) + ' (recibo ' + r.recibo + ')');
        } else if (r.acao === 'avisar') {
          avisarPixParaConferir_(r);
          registrarLog('Pix automático', 'Para conferir: ' + r.motivo);
        }
      } catch (e) {
        r.acao = 'erro';
        r.motivo = String(e.message || e);
        registrarLog('ERRO Pix automático', r.motivo);
        return; // não marca como lido: tenta de novo na próxima volta
      }
      lidos[c.msg.getId()] = 1;
    }
    resultados.push(r);
  });
  if (!simular) {
    props.setProperty(PIX_LIDOS_KEY, JSON.stringify(podarLidos_(lidos)));
    if (confirmou) enviarRecibosIndividuaisPendentes_(); // e-mail de confirmação sai na mesma hora
  }
  return resultados;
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

function avisarPixParaConferir_(r) {
  var admin = emailDe_('GUILHERME');
  if (!admin) return;
  var imgs = {};
  enviarEmail_({
    to: admin,
    subject: 'Pix recebido para conferir · ' + (r.valor != null ? brlRecibo_(r.valor) : 'valor não identificado'),
    htmlBody: emailInstitucional_({
      tipo: 'Conferência de Pix',
      conteudo: emailTitulo_('Pix recebido para conferir', 'Não foi possível confirmar automaticamente') +
        emailDados_([
          ['Valor', r.valor != null ? '<b>' + brlRecibo_(r.valor) + '</b>' : '—'],
          ['Morador identificado', r.morador ? escRecibo_(primeiroNome_(r.morador)) : '—'],
          ['Valor do mês', r.devido != null ? brlRecibo_(r.devido) : '—'],
          ['Recebido em', Utilities.formatDate(r.data || new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm')],
          ['E-mail do banco', escRecibo_(r.assunto || '')],
        ]) +
        '<p style="margin:14px 0 18px;font-size:13px">' + escRecibo_(r.motivo) + ' Se estiver certo, confirme em <b>Recebimentos → Recebi</b> no app: o morador recebe o e-mail de confirmação na hora.</p>',
    }, imgs),
    inlineImages: imgs,
    name: 'República Tocah do Coelho',
    push: false,
  });
}

function podarLidos_(lidos) {
  var ids = Object.keys(lidos);
  if (ids.length <= 300) return lidos;
  var novo = {};
  ids.slice(-300).forEach(function (id) { novo[id] = 1; });
  return novo;
}

/* ---------- Menu ---------- */

/** Mostra o que o sistema faria com os últimos e-mails do banco, sem confirmar nada. */
function testePixAutomatico() {
  var res = verificarPixRecebidos_(true);
  if (!res.length) {
    alertaSeguro_('Nenhum e-mail de Pix recebido encontrado com a busca "' + configValor_('buscaEmailPix', 'from:nubank.com.br newer_than:3d') + '".\n\nConfira se os e-mails do Nubank chegam nesta conta (ou se estão sendo encaminhados para ela).');
    return;
  }
  var rot = { confirmar: '✅ confirmaria', avisar: '✉️ pediria sua conferência', ignorar: '— ignoraria' };
  alertaSeguro_('Simulação (nada foi confirmado):\n\n' + res.map(function (r) {
    return Utilities.formatDate(r.data, 'America/Sao_Paulo', 'dd/MM HH:mm') + ' · ' + (r.valor != null ? brlRecibo_(r.valor) : '?') + ' · ' + (rot[r.acao] || r.acao) + '\n   ' + r.motivo + (r.verificado ? '' : ' [sem assinatura do banco]');
  }).join('\n\n'));
}

function verificarPixAgora() {
  var res = verificarPixRecebidos_(false);
  var conf = res.filter(function (r) { return r.acao === 'confirmar'; }).length;
  var av = res.filter(function (r) { return r.acao === 'avisar'; }).length;
  alertaSeguro_(res.length ? 'Pix verificados: ' + res.length + '. Confirmados: ' + conf + '. Para conferir: ' + av + '.' : 'Nenhum Pix novo nos e-mails do banco.');
}
