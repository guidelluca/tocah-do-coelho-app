/**
 * ORGANIZAR O DRIVE DA CASA — roda na conta da casa.
 *
 * Só mexe no que está SOLTO na raiz do "Meu Drive" e é DESTA conta (arquivos compartilhados com a casa
 * por outras pessoas ficam onde estão). Nada é apagado: só movido, e dá para desfazer arrastando de volta.
 *
 *  República Tocah do Coelho/
 *    01 Financeiro/
 *        Comprovantes Tocah do Coelho/   (comprovantes, recibos e extratos por ano — o sistema continua achando)
 *        Contas da casa/                 (faturas de água, luz, internet, IPTU, boletos)
 *        Planilhas/                      (outras planilhas)
 *    02 Contrato e imóvel/               (contrato, Lanza, vistoria, chaves)
 *    03 Documentos/                      (PDFs, Docs, apresentações)
 *    04 Fotos e vídeos/
 *    05 Sistema (não mexer)/             (planilha TOCAH DO COELHO, scripts, formulários)
 *    06 Outros/                          (o resto, inclusive pastas antigas soltas na raiz)
 *
 * Use primeiro "Organizar o Drive da casa (prévia)": cria a aba "Organização do Drive" com o plano.
 */

var DRIVE_RAIZ_ = 'República Tocah do Coelho';

function planoDrive_() {
  var conta = contaQueRoda_();
  var casa = emailCasa_();
  if (casa && conta && conta !== casa) throw new Error('Rode logado na conta da casa (' + casa + '). Agora está em ' + conta + '.');
  var root = DriveApp.getRootFolder();
  var planilhaId = SpreadsheetApp.getActiveSpreadsheet().getId();
  var plano = [];
  var minha = function (item) {
    try { return String(item.getOwner().getEmail()).toLowerCase() === conta; } catch (e) { return false; }
  };
  var sem = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };

  var fs = root.getFiles();
  while (fs.hasNext()) {
    var f = fs.next();
    if (!minha(f)) continue;
    var nome = f.getName();
    var n = sem(nome);
    var tipo = f.getMimeType();
    var destino;
    if (f.getId() === planilhaId || tipo === 'application/vnd.google-apps.script' || tipo === 'application/vnd.google-apps.form' || tipo === MimeType.GOOGLE_APPS_SCRIPT) destino = '05 Sistema (não mexer)';
    else if (/comprovante-tocah|recibo-tocah|extrato-anual-tocah/.test(n)) destino = '01 Financeiro/Comprovantes Tocah do Coelho/Avulsos';
    else if (/contrato|lanza|vistoria|locac|imobiliar|chave/.test(n)) destino = '02 Contrato e imóvel';
    else if (/sanasa|cpfl|fatura|boleto|iptu|conta de (agua|luz)|internet|vivo|claro|net |condominio/.test(n)) destino = '01 Financeiro/Contas da casa';
    else if (tipo === MimeType.GOOGLE_SHEETS || /spreadsheet|excel|csv/.test(tipo)) destino = '01 Financeiro/Planilhas';
    else if (/^image\/|^video\//.test(tipo)) destino = '04 Fotos e vídeos';
    else if (tipo === MimeType.PDF || tipo === MimeType.GOOGLE_DOCS || tipo === MimeType.GOOGLE_SLIDES || /word|presentation|text\//.test(tipo)) destino = '03 Documentos';
    else destino = '06 Outros';
    plano.push({ tipo: 'arquivo', nome: nome, id: f.getId(), destino: destino });
  }

  var ds = root.getFolders();
  while (ds.hasNext()) {
    var d = ds.next();
    var nomeD = d.getName();
    if (nomeD === DRIVE_RAIZ_ || !minha(d)) continue;
    var destinoD = nomeD === 'Comprovantes Tocah do Coelho' ? '01 Financeiro'
      : /foto|video|imagem|camera/i.test(sem(nomeD)) ? '04 Fotos e vídeos'
      : /contrato|lanza|imovel|vistoria/i.test(sem(nomeD)) ? '02 Contrato e imóvel'
      : '06 Outros';
    plano.push({ tipo: 'pasta', nome: nomeD, id: d.getId(), destino: destinoD });
  }
  return plano;
}

function pastaPorCaminho_(caminho) {
  var it = DriveApp.getRootFolder().getFoldersByName(DRIVE_RAIZ_);
  var atual = it.hasNext() ? it.next() : DriveApp.createFolder(DRIVE_RAIZ_);
  caminho.split('/').forEach(function (parte) {
    var f = atual.getFoldersByName(parte);
    atual = f.hasNext() ? f.next() : atual.createFolder(parte);
  });
  return atual;
}

function escreverPlanoNaAba_(plano, executado) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('Organização do Drive') || ss.insertSheet('Organização do Drive');
  aba.clear();
  aba.appendRow(['Tipo', 'Nome', 'Vai para (' + DRIVE_RAIZ_ + '/...)', executado ? 'Movido em' : 'Situação']);
  plano.forEach(function (p) { aba.appendRow([p.tipo, p.nome, p.destino, executado ? (p.ok ? new Date() : 'ERRO: ' + p.erro) : 'prévia']); });
  aba.setFrozenRows(1);
  aba.autoResizeColumns(1, 4);
}

function resumoPlano_(plano) {
  var cont = {};
  plano.forEach(function (p) { cont[p.destino] = (cont[p.destino] || 0) + 1; });
  return Object.keys(cont).sort().map(function (k) { return '• ' + k + ': ' + cont[k]; }).join('\n');
}

/** Prévia: não move nada, só mostra o plano na aba "Organização do Drive". */
function organizarDriveCasaPrevia() {
  var plano = planoDrive_();
  escreverPlanoNaAba_(plano, false);
  alertaSeguro_(plano.length ? 'Prévia (nada foi movido): ' + plano.length + ' item(ns) soltos na raiz do Drive da casa.\n\n' + resumoPlano_(plano) + '\n\nDetalhes na aba "Organização do Drive". Se estiver bom, rode "Organizar o Drive da casa (executar)".' : 'A raiz do Drive da casa já está organizada.');
}

/** Executa o plano: move os itens soltos para as pastas. Não apaga nada. */
function organizarDriveCasa() {
  var plano = planoDrive_();
  plano.forEach(function (p) {
    try {
      var destino = pastaPorCaminho_(p.destino);
      (p.tipo === 'pasta' ? DriveApp.getFolderById(p.id) : DriveApp.getFileById(p.id)).moveTo(destino);
      p.ok = true;
    } catch (e) {
      p.erro = String(e.message || e);
    }
  });
  escreverPlanoNaAba_(plano, true);
  var erros = plano.filter(function (p) { return !p.ok; }).length;
  registrarLog('Drive organizado', plano.length + ' itens' + (erros ? ', ' + erros + ' com erro' : ''));
  alertaSeguro_('Drive da casa organizado: ' + (plano.length - erros) + ' item(ns) movidos para "' + DRIVE_RAIZ_ + '".' + (erros ? '\n' + erros + ' com erro (veja a aba "Organização do Drive").' : '') + '\n\n' + resumoPlano_(plano));
}
