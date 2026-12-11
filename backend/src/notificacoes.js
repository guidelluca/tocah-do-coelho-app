/**
 * Notificações no celular (Web Push) do app da casa.
 *
 * - Cada celular que ativa fica numa linha da aba PushInscricoes (morador, endpoint, chaves, preferências).
 * - O servidor manda na hora o que nasce no app (gasto, acerto, caixinha, feed, Nilde, entrega, avaliação…).
 * - O que alguém digita direto na planilha (gastos/acertos/caixinha) é pego na conferência de 10 em 10 min
 *   (o Apps Script chama tickAvaliacao), comparando com o que já tinha sido visto (aba PushEstado).
 * - O Apps Script também manda pedidos (máquina de lavar, cobranças, escala) pela ação pushEnviar,
 *   com o segredo da aba Config (chave segredoScript).
 */
const crypto = require('crypto');
const webpush = require('./lib/webpush');
const { tituloDoGasto } = require('./lib/finance');
const { formatosDoGrupo } = require('./lib/pushFormatos');

const PUSH_SHEET = 'PushInscricoes';
const PUSH_HEADER = ['id', 'morador', 'endpoint', 'p256dh', 'auth', 'preferencias', 'aparelho', 'criadoEm', 'ultimoEnvio', 'ativo'];
const ESTADO_SHEET = 'PushEstado';
const ESTADO_HEADER = ['chave', 'valor', 'atualizadoEm'];
const APARELHOS_SHEET = 'Aparelhos';
const APARELHOS_HEADER = ['id', 'morador', 'aparelho', 'instalado', 'notificacoes', 'primeiroAcesso', 'ultimoAcesso'];
const LOG_SHEET = 'PushLog';
const LOG_HEADER = ['quando', 'morador', 'aparelho', 'categoria', 'titulo', 'resultado', 'codigo'];

const CATEGORIAS = [
  { id: 'aluguel', label: 'Aluguel, planilha e contas da casa', desc: 'Planilha do mês fechando, dia de pagar o aluguel (4 lembretes no dia), mês fechado, conta nova e conta paga.' },
  { id: 'gastos', label: 'Gastos coletivos e acertos individuais', desc: 'Gasto coletivo novo, acerto individual (quem te deve e o que você deve), correções e quitações.' },
  { id: 'caixinha', label: 'Caixinha', desc: 'Entradas e saídas da caixinha.' },
  { id: 'tarefas', label: 'Tarefas', desc: 'Escala da semana e lembretes da sua tarefa.' },
  { id: 'maquina', label: 'Máquina de lavar', desc: 'Aviso no seu dia de lavar roupa.' },
  { id: 'nilde', label: 'Nilde', desc: 'Lembrete quando a Nilde ainda não comeu no horário.' },
  { id: 'feed', label: 'Feed da casa', desc: 'Posts, respostas, curtidas e quem deu comida pra Nilde.' },
];
const CATEGORIA_IDS = CATEGORIAS.map((c) => c.id);

const NILDE_PRAZOS = [
  { id: 'manha_feno', ate: 11, titulo: '🐰 A Nilde ainda não comeu de manhã', corpo: 'Ninguém marcou o feno da manhã. Quem estiver em casa dá uma força?' },
  { id: 'tarde_feno', ate: 17, titulo: '🐰 Feno da tarde da Nilde', corpo: 'Ninguém marcou o feno da tarde ainda.' },
  { id: 'noite_racao', ate: 22, titulo: '🐰 Ração da noite da Nilde', corpo: 'Ninguém marcou a ração da noite ainda.' },
];

const b64u = (s) => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function createNotificacoes(deps) {
  const {
    readRangeOrEmpty,
    appendRow,
    appendRows,
    writeCells,
    ensureSheetExists,
    readConfig,
    setConfigValues,
    readActiveFinanceSheetRows,
    readFeed,
    fin,
    feedLib,
    norm,
    getCell,
    toNumberLike,
    brl,
    appUrl = 'https://guidelluca.github.io/tocah-do-coelho-app/',
    env = process.env,
    fetchImpl,
    log = console,
  } = deps;

  const nomeCurto = (n) => {
    const s = String(n || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '';
  };
  const morador = (v) => feedLib.canonicalResident(v);
  const moradores = () => (feedLib.RESIDENTS || []).slice();
  const dinheiro = (v) => brl(typeof v === 'number' ? v : toNumberLike(v));
  const numero = (v) => {
    const n = typeof v === 'number' ? v : toNumberLike(v);
    return Number.isFinite(n) ? n : 0;
  };
  const urlDe = (abrir) => (abrir ? `${appUrl}?abrir=${encodeURIComponent(abrir)}` : appUrl);

  /* ---------- chaves VAPID e segredo do Apps Script ---------- */

  let vapidCache = null;
  async function vapid() {
    if (vapidCache) return vapidCache;
    const subject = env.PUSH_SUBJECT || appUrl;
    if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
      vapidCache = { publicKey: env.VAPID_PUBLIC_KEY.trim(), privateKey: env.VAPID_PRIVATE_KEY.trim(), subject };
      return vapidCache;
    }
    const cfg = await readConfig();
    if (cfg.pushVapidPublic && cfg.pushVapidPrivate) {
      vapidCache = { publicKey: cfg.pushVapidPublic, privateKey: cfg.pushVapidPrivate, subject };
      return vapidCache;
    }
    // Primeira vez: cria e guarda na Config (dá para mover para o Render depois: VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY).
    const keys = webpush.gerarChavesVapid();
    await setConfigValues({ pushVapidPublic: keys.publicKey, pushVapidPrivate: keys.privateKey });
    vapidCache = { ...keys, subject };
    return vapidCache;
  }

  async function segredoScript({ criar = false, fresh = false } = {}) {
    const cfg = await readConfig({ fresh });
    if (cfg.segredoScript) return cfg.segredoScript;
    if (!criar) return '';
    const s = b64u(crypto.randomBytes(24));
    await setConfigValues({ segredoScript: s });
    return s;
  }

  /* ---------- inscrições ---------- */

  function parsePrefs(raw) {
    let p = {};
    try {
      p = raw ? JSON.parse(raw) : {};
    } catch {
      p = {};
    }
    const out = {};
    CATEGORIA_IDS.forEach((id) => {
      out[id] = p[id] !== false;
    });
    return out;
  }

  async function lerInscricoes({ fresh = false } = {}) {
    const rows = await readRangeOrEmpty(`${PUSH_SHEET}!A:J`, { fresh });
    return rows.slice(1).map((r, i) => ({
      row: i + 2,
      id: getCell(r, 0),
      morador: morador(getCell(r, 1)) || getCell(r, 1),
      endpoint: getCell(r, 2),
      keys: { p256dh: getCell(r, 3), auth: getCell(r, 4) },
      prefs: parsePrefs(getCell(r, 5)),
      aparelho: getCell(r, 6),
      criadoEm: getCell(r, 7),
      ultimoEnvio: getCell(r, 8),
      ativo: norm(getCell(r, 9)) !== 'NAO' && norm(getCell(r, 9)) !== 'NÃO',
    })).filter((s) => s.endpoint);
  }

  const idDoEndpoint = (endpoint) => crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 16);

  async function inscrever({ usuario, subscription, prefs, aparelho }) {
    const nome = morador(usuario);
    if (!nome) throw Object.assign(new Error('Escolha seu nome no app antes de ativar.'), { status: 400 });
    const endpoint = String(subscription?.endpoint || '').trim();
    const p256dh = String(subscription?.keys?.p256dh || '').trim();
    const auth = String(subscription?.keys?.auth || '').trim();
    if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) throw Object.assign(new Error('Inscrição inválida.'), { status: 400 });
    await ensureSheetExists(PUSH_SHEET, PUSH_HEADER);
    const lista = await lerInscricoes({ fresh: true });
    const atual = lista.find((s) => s.endpoint === endpoint);
    // Sem preferências (sincronização ao abrir o app): mantém as que a pessoa já escolheu.
    const prefsFinal = JSON.stringify(prefs ? parsePrefs(JSON.stringify(prefs)) : atual ? atual.prefs : parsePrefs(''));
    const agora = new Date().toISOString();
    if (atual) {
      await writeCells(PUSH_SHEET, [
        { row: atual.row, col: 1, value: nome },
        { row: atual.row, col: 3, value: p256dh },
        { row: atual.row, col: 4, value: auth },
        { row: atual.row, col: 5, value: prefsFinal },
        { row: atual.row, col: 6, value: String(aparelho || atual.aparelho || '').slice(0, 80) },
        { row: atual.row, col: 9, value: 'SIM' },
      ]);
    } else {
      await appendRow(`${PUSH_SHEET}!A:J`, [idDoEndpoint(endpoint), nome, endpoint, p256dh, auth, prefsFinal, String(aparelho || '').slice(0, 80), agora, '', 'SIM']);
    }
    return { ok: true, id: idDoEndpoint(endpoint), prefs: JSON.parse(prefsFinal) };
  }

  async function acharPorEndpoint(endpoint) {
    const lista = await lerInscricoes({ fresh: true });
    return lista.find((s) => s.endpoint === String(endpoint || '').trim()) || null;
  }

  async function preferencias({ endpoint, prefs }) {
    const s = await acharPorEndpoint(endpoint);
    if (!s) throw Object.assign(new Error('Este celular não está inscrito. Ative de novo.'), { status: 404, code: 'NAO_INSCRITO' });
    const p = parsePrefs(JSON.stringify({ ...s.prefs, ...(prefs || {}) }));
    await writeCells(PUSH_SHEET, [{ row: s.row, col: 5, value: JSON.stringify(p) }]);
    return { ok: true, prefs: p };
  }

  async function cancelar({ endpoint }) {
    const s = await acharPorEndpoint(endpoint);
    if (s) await writeCells(PUSH_SHEET, [{ row: s.row, col: 9, value: 'NÃO' }]);
    return { ok: true };
  }

  async function status({ usuario, endpoint }) {
    const nome = morador(usuario);
    const lista = (await lerInscricoes()).filter((s) => s.ativo);
    const este = endpoint ? lista.find((s) => s.endpoint === endpoint) : null;
    const v = await vapid();
    return {
      ok: true,
      publicKey: v.publicKey,
      categorias: CATEGORIAS,
      inscrito: !!este,
      dono: este ? este.morador : '',
      prefs: este ? este.prefs : parsePrefs(''),
      aparelhos: lista.filter((s) => s.morador === nome).map((s) => ({ id: s.id, aparelho: s.aparelho, criadoEm: s.criadoEm, ultimoEnvio: s.ultimoEnvio, este: s.endpoint === endpoint })),
      moradoresComPush: Array.from(new Set(lista.map((s) => s.morador))).sort(),
      casa: await (async () => {
        const apps = await lerAparelhos().catch(() => []);
        return moradores().map((n) => {
          const meus = lista.filter((s) => s.morador === n);
          const ultimo = meus.map((s) => s.ultimoEnvio).filter(Boolean).sort().pop() || '';
          const seus = apps.filter((a) => a.morador === n).sort((a, b) => String(b.ultimoAcesso).localeCompare(String(a.ultimoAcesso)));
          return { nome: n, aparelhos: meus.map((s) => s.aparelho || 'Aparelho'), ultimoEnvio: ultimo, apps: seus };
        });
      })(),
    };
  }

  /* ---------- envio ---------- */

  const chavesEnviadas = new Map(); // chave -> quando (evita mandar duas vezes a mesma coisa)
  const CHAVE_TTL = 48 * 3600 * 1000;

  /**
   * para: 'todos' | nome | [nomes]. exceto: nome(s) que não recebem (quem fez a ação).
   * Retorna quantos celulares receberam.
   */
  async function notificar({ para = 'todos', exceto = [], categoria = 'feed', titulo, corpo = '', abrir = '', url = '', tag = '', chave = '', ttl } = {}) {
    if (!titulo) return { ok: true, enviados: 0 };
    if (chave) {
      const agora = Date.now();
      for (const [k, t] of chavesEnviadas) if (agora - t > CHAVE_TTL) chavesEnviadas.delete(k);
      if (chavesEnviadas.has(chave)) return { ok: true, enviados: 0, repetido: true };
      chavesEnviadas.set(chave, agora);
    }
    const alvo = para === 'todos' ? null : new Set((Array.isArray(para) ? para : [para]).map(morador).filter(Boolean));
    const fora = new Set((Array.isArray(exceto) ? exceto : [exceto]).map(morador).filter(Boolean));
    let lista;
    try {
      // Leitura fresca: um celular que acabou de ativar já entra no próximo aviso.
      lista = await lerInscricoes({ fresh: true });
    } catch {
      return { ok: true, enviados: 0 };
    }
    const agoraIso = new Date().toISOString();
    const nomesAlvo = alvo ? Array.from(alvo) : moradores();
    const destinos = lista.filter((s) => s.ativo && (!alvo || alvo.has(s.morador)) && !fora.has(s.morador) && s.prefs[categoria] !== false);
    const linhasLog = [];
    // Quem deveria receber mas não tem nenhum celular ativo fica registrado no log.
    nomesAlvo.filter((n) => !fora.has(n) && !destinos.some((s) => s.morador === n)).forEach((n) => {
      const temAtivo = lista.some((s) => s.ativo && s.morador === n);
      linhasLog.push([agoraIso, n, '', categoria, titulo, temAtivo ? 'categoria desligada' : 'sem celular ativo', '']);
    });
    let enviados = 0;
    if (destinos.length) {
      const v = await vapid();
      const payload = { title: titulo, body: corpo, url: url || urlDe(abrir), tag: tag || `${categoria}-${Date.now()}`, categoria };
      const updates = [];
      await Promise.all(destinos.map(async (s) => {
        // urgency high: o iPhone/Android entregam na hora mesmo com a tela bloqueada ou em economia de bateria.
        const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, v, { ttl: ttl || 24 * 3600, fetchImpl, urgency: 'high' });
        if (r.ok) {
          enviados += 1;
          updates.push({ row: s.row, col: 8, value: agoraIso });
        } else if (r.gone) {
          updates.push({ row: s.row, col: 9, value: 'NÃO' });
        } else {
          log.warn?.('[push] falhou', s.morador, r.status, r.error || '');
        }
        linhasLog.push([agoraIso, s.morador, s.aparelho, categoria, titulo, r.ok ? 'entregue ao serviço' : r.gone ? 'inscrição expirada (desativada)' : 'falhou', String(r.status || r.error || '')]);
      }));
      if (updates.length) {
        try {
          await writeCells(PUSH_SHEET, updates);
        } catch (e) {
          log.warn?.('[push] não deu para anotar o envio', e?.message);
        }
      }
    }
    registrarLog(linhasLog);
    return { ok: true, enviados };
  }

  let logPronto = false;
  async function registrarLog(linhas) {
    if (!linhas.length) return;
    try {
      if (!logPronto) {
        await ensureSheetExists(LOG_SHEET, LOG_HEADER);
        logPronto = true;
      }
      const rows = linhas.map((l) => l.map((x) => String(x).slice(0, 120)));
      // Uma chamada só para todas as linhas: não gasta a cota da planilha quando a casa tem muitos aparelhos.
      if (appendRows) await appendRows(`${LOG_SHEET}!A:G`, rows);
      else for (const r of rows) await appendRow(`${LOG_SHEET}!A:G`, r);
    } catch (e) {
      log.warn?.('[push] log', e?.message);
    }
  }

  /** Para os hooks: não segura a resposta do app e nunca derruba a ação. */
  function depois(fn) {
    setTimeout(() => {
      Promise.resolve()
        .then(fn)
        .catch((e) => log.warn?.('[push]', e?.message || e));
    }, 0);
  }

  async function teste({ endpoint }) {
    const s = await acharPorEndpoint(endpoint);
    if (!s || !s.ativo) throw Object.assign(new Error('Este celular não está inscrito. Ative de novo.'), { status: 404, code: 'NAO_INSCRITO' });
    const v = await vapid();
    const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, {
      title: '🐰 Notificações da República Tocah do Coelho ligadas!',
      body: `Tudo certo, ${nomeCurto(s.morador)}. É assim que os avisos da casa vão chegar.`,
      url: appUrl,
      tag: `teste-${Date.now()}`,
    }, v, { fetchImpl, urgency: 'high' });
    if (r.gone) await writeCells(PUSH_SHEET, [{ row: s.row, col: 9, value: 'NÃO' }]);
    if (!r.ok) throw Object.assign(new Error(r.gone ? 'O celular cancelou a inscrição. Ative de novo.' : 'O serviço de notificações não aceitou agora. Tente de novo.'), { status: 502 });
    return { ok: true, message: 'Notificação de teste enviada.' };
  }

  /**
   * Botão de teste do admin: manda cada formato de notificação (com "[teste]") para os aparelhos
   * de quem pediu. Só o admin pode; o envio corre em segundo plano, um a cada ~2,5 s.
   */
  async function testeFormatos({ endpoint, grupo = 'todos', admin = 'GUILHERME', pausaMs = 2500 }) {
    const s = await acharPorEndpoint(endpoint);
    if (!s || !s.ativo) throw Object.assign(new Error('Ative as notificações neste celular primeiro.'), { status: 404, code: 'NAO_INSCRITO' });
    if (morador(s.morador) !== morador(admin)) throw Object.assign(new Error('Os testes de formatos são só do admin.'), { status: 403 });
    const lista = formatosDoGrupo(grupo);
    if (!lista) throw Object.assign(new Error('Grupo de teste desconhecido.'), { status: 400 });
    depois(async () => {
      for (let i = 0; i < lista.length; i += 1) {
        const [categoria, titulo, corpo, abrir] = lista[i];
        await notificar({ para: s.morador, categoria, titulo: `[teste] ${titulo}`, corpo, abrir });
        if (i < lista.length - 1) await new Promise((ok) => setTimeout(ok, pausaMs));
      }
    });
    return { ok: true, total: lista.length, message: `Mandando ${lista.length} notificações de teste, uma a cada 2 s.` };
  }

  /* ---------- aparelhos com o app (aba Aparelhos) ---------- */

  const SITUACOES = { ativo: 'ativadas', pode_ativar: 'não ativou', bloqueado: 'bloqueadas', ios_instalar: 'precisa instalar', sem_suporte: 'sem suporte' };
  let aparelhosPronto = false;
  const ultimoCheckin = new Map();

  /** O app avisa ao abrir: quem, qual aparelho, se está instalado na tela e como estão as notificações. */
  async function registrarAcesso({ usuario, aparelhoId, aparelho, instalado, situacao }) {
    const nome = morador(usuario);
    const id = String(aparelhoId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (!nome || !id) return { ok: true };
    const linha = [id, nome, String(aparelho || '').slice(0, 60), instalado ? 'SIM' : 'NÃO', SITUACOES[situacao] || String(situacao || '').slice(0, 30)];
    const assinatura = linha.join('|');
    const antes = ultimoCheckin.get(id);
    // Mesmo aparelho e nada mudou: grava no máximo 1x por hora (poupa a cota da planilha).
    if (antes && antes.assinatura === assinatura && Date.now() - antes.quando < 3600 * 1000) return { ok: true };
    if (!aparelhosPronto) {
      await ensureSheetExists(APARELHOS_SHEET, APARELHOS_HEADER);
      aparelhosPronto = true;
    }
    const agora = new Date().toISOString();
    const rows = await readRangeOrEmpty(`${APARELHOS_SHEET}!A:G`, { fresh: true });
    const i = rows.findIndex((r, k) => k > 0 && getCell(r, 0) === id);
    if (i > 0) {
      await writeCells(APARELHOS_SHEET, linha.map((value, col) => ({ row: i + 1, col, value })).concat([{ row: i + 1, col: 6, value: agora }]));
    } else {
      await appendRow(`${APARELHOS_SHEET}!A:G`, [...linha, agora, agora]);
    }
    ultimoCheckin.set(id, { assinatura, quando: Date.now() });
    return { ok: true };
  }

  async function lerAparelhos() {
    const rows = await readRangeOrEmpty(`${APARELHOS_SHEET}!A:G`);
    return rows.slice(1).filter((r) => getCell(r, 0)).map((r) => ({
      morador: morador(getCell(r, 1)) || getCell(r, 1),
      aparelho: getCell(r, 2),
      instalado: norm(getCell(r, 3)) === 'SIM',
      notificacoes: getCell(r, 4),
      ultimoAcesso: getCell(r, 6),
    }));
  }

  /* ---------- estado guardado (aba PushEstado) ---------- */

  async function lerEstado() {
    const rows = await readRangeOrEmpty(`${ESTADO_SHEET}!A:C`, { fresh: true });
    const map = {};
    rows.slice(1).forEach((r, i) => {
      if (getCell(r, 0)) map[getCell(r, 0)] = { row: i + 2, valor: getCell(r, 1) };
    });
    return map;
  }

  async function salvarEstado(map, chave, valor) {
    await ensureSheetExists(ESTADO_SHEET, ESTADO_HEADER);
    const agora = new Date().toISOString();
    if (map[chave]) await writeCells(ESTADO_SHEET, [{ row: map[chave].row, col: 1, value: valor }, { row: map[chave].row, col: 2, value: agora }]);
    else await appendRow(`${ESTADO_SHEET}!A:C`, [chave, valor, agora]);
  }

  /* ---------- gastos, acertos e caixinha (diferença com o que já foi visto) ---------- */

  const semAcento = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
  const motivoDe = (obs) => String(obs || '').split(' | ')[0].replace(/\s*#\w+$/, '').trim();

  function itensFinancas(parsed) {
    const itens = [];
    (parsed.gastosColetivos || []).forEach((g) => {
      const valor = numero(g.quanto);
      itens.push({ tipo: 'coletivo', linha: g.rowIndex, quem: g.quem, oQue: g.oQue || '', valor, obs: g.obs || '', id: ['C', semAcento(g.quem), String(g.oQue || '').trim().toLowerCase(), valor.toFixed(2)].join('|') });
    });
    (parsed.contas || []).forEach((c) => {
      const valor = numero(c.valor);
      itens.push({ tipo: 'conta', linha: c.rowIndex, conta: c.conta || 'Conta', valor, vencimento: c.vencimento || '', id: ['K', String(c.conta || '').trim().toLowerCase(), valor.toFixed(2)].join('|') });
    });
    (parsed.acertosIndividuais || []).forEach((a) => {
      const valor = numero(a.deveQuanto);
      itens.push({ tipo: 'acerto', linha: a.rowIndex, quem: a.quem, paraQuem: a.paraQuem || '', valor, obs: a.obs || '', id: ['A', semAcento(a.quem), semAcento(a.paraQuem), valor.toFixed(2), String(a.obs || '').trim().toLowerCase()].join('|') });
    });
    return itens;
  }

  /** Total do mês (aluguel + contas + gastos + acertos) de cada morador, pela linha dele na aba do mês. */
  function totaisDoMes(parsed) {
    const out = {};
    (parsed.residents || []).forEach((r) => {
      const nome = morador(r.nome);
      if (nome) out[nome] = numero(r.total);
    });
    return out;
  }

  const seuTotal = (totais, nome) => (totais[morador(nome)] ? `seu aluguel do mês agora: ${dinheiro(totais[morador(nome)])}` : '');

  /** Manda uma notificação diferente para cada morador (com o total dele). */
  async function paraCadaMorador(nomes, montar, base) {
    for (const nome of nomes) {
      const m = montar(nome);
      if (m) await notificar({ ...base, ...m, para: nome });
    }
  }

  const mesDaAba = (aba) => fin.monthLabel(fin.parseMonthSheetTitle(aba)) || aba;

  let verificando = null;
  /**
   * Confere gastos/acertos/caixinha novos e avisa os envolvidos.
   * origem 'app' = acabou de ser gravado pelo app (manda na hora); 'tick' = conferência periódica.
   * ultimaEdicao = quando alguém editou a planilha à mão (o Apps Script avisa): espera 3 min sem edição.
   */
  async function verificarFinancas({ origem = 'tick', ultimaEdicao = 0, autor = '' } = {}) {
    if (verificando) await verificando.catch(() => {});
    verificando = (async () => {
      if (origem !== 'app' && ultimaEdicao && Date.now() - Number(ultimaEdicao) < 3 * 60 * 1000) return { ok: true, esperando: true };
      const estado = await lerEstado();
      const res = { ok: true, novos: 0 };

      const { activeSheet, rows } = await readActiveFinanceSheetRows({ fresh: true });
      const parsed = fin.parseFinanceSnapshot(rows);
      const itens = itensFinancas(parsed);
      const totais = totaisDoMes(parsed);
      const todosMoradores = Array.from(new Set([...Object.keys(totais), ...(feedLib.RESIDENTS || []).map(morador).filter(Boolean)]));

      // Virou o mês (aba nova): o aluguel do mês anterior fechou.
      const mesAntes = estado['financas:mesAtivo']?.valor || '';
      if (mesAntes && mesAntes !== activeSheet) {
        let totaisAntes = {};
        try {
          totaisAntes = JSON.parse(estado['financas:totais']?.valor || '{}');
        } catch {
          totaisAntes = {};
        }
        await paraCadaMorador(todosMoradores, (nome) => ({
          titulo: `🏠 Aluguel de ${mesDaAba(mesAntes)} fechado`,
          corpo: [totaisAntes[nome] ? `Seu total: ${dinheiro(totaisAntes[nome])}` : '', `${mesDaAba(activeSheet)} já está aberto no app.`].filter(Boolean).join(' · '),
        }), { categoria: 'aluguel', abrir: 'Financas', tag: 'aluguel-mes', chave: '' });
      }
      if (mesAntes !== activeSheet) await salvarEstado(estado, 'financas:mesAtivo', activeSheet);
      const totaisJson = JSON.stringify(totais);
      if ((estado['financas:totais']?.valor || '') !== totaisJson) await salvarEstado(estado, 'financas:totais', totaisJson);
      const chaveMes = `financas:${activeSheet}`;
      const salvar = () => salvarEstado(estado, chaveMes, JSON.stringify(itens.map((it) => [it.id, it.linha])));
      if (!estado[chaveMes]) {
        await salvar();
      } else {
        let vistos = [];
        try {
          vistos = JSON.parse(estado[chaveMes].valor);
        } catch {
          vistos = [];
        }
        const contagem = {};
        vistos.forEach((v) => {
          contagem[v[0]] = (contagem[v[0]] || 0) + 1;
        });
        const novos = [];
        itens.forEach((it) => {
          if (contagem[it.id]) contagem[it.id] -= 1;
          else novos.push(it);
        });
        const sumiram = {};
        vistos.forEach((v) => {
          if (contagem[v[0]] > 0) {
            sumiram[v[1]] = v[0];
            contagem[v[0]] -= 1;
          }
        });
        if (novos.length || Object.keys(sumiram).length) await salvar();
        res.novos = novos.length;
        const nDiv = (parsed.residents || []).length || feedLib.RESIDENTS?.length || 5;
        const grupos = {};
        for (const it of novos) {
          const antes = sumiram[it.linha];
          const letra = { coletivo: 'C', acerto: 'A', conta: 'K' }[it.tipo];
          const corrigido = antes && antes.charAt(0) === letra ? Number(antes.split('|')[letra === 'K' ? 2 : 3]) : null;
          if (it.tipo === 'coletivo') {
            const pagou = morador(it.quem);
            const parte = it.valor / nDiv;
            const fora = new Set((origem === 'app' && pagou && (!autor || morador(autor) === pagou) ? [pagou] : autor ? [morador(autor)] : []).filter(Boolean));
            const chaveBase = `push:${it.id}:${it.linha}`;
            if (chavesEnviadas.has(chaveBase)) continue;
            chavesEnviadas.set(chaveBase, Date.now());
            await paraCadaMorador(todosMoradores.filter((n) => !fora.has(n)), (nome) => ({
              titulo: corrigido != null
                ? `✏️ Gasto coletivo corrigido · ${tituloDoGasto(it.oQue, it.obs) || 'gasto da casa'}`
                : `🛒 Gasto coletivo · ${tituloDoGasto(it.oQue, it.obs) || 'gasto da casa'}`,
              corpo: [
                morador(nome) === pagou ? `Você pagou ${dinheiro(it.valor)}` : `${nomeCurto(it.quem)} pagou ${dinheiro(it.valor)}`,
                corrigido != null ? `antes ${dinheiro(corrigido)}` : '',
                `sua parte ${dinheiro(parte)}`,
                seuTotal(totais, nome),
              ].filter(Boolean).join(' · '),
            }), { categoria: 'gastos', abrir: 'Financas', tag: `gasto-${it.linha}` });
          } else if (it.tipo === 'conta') {
            if (corrigido != null && antes && antes.charAt(0) !== 'K') continue;
            await paraCadaMorador(todosMoradores, (nome) => ({
              titulo: corrigido != null ? `✏️ Conta da casa corrigida · ${it.conta}` : `💡 Conta da casa nova · ${it.conta}`,
              corpo: [dinheiro(it.valor), it.vencimento ? `vence dia ${it.vencimento}` : '', 'entra no aluguel do mês', seuTotal(totais, nome)].filter(Boolean).join(' · '),
            }), { categoria: 'aluguel', abrir: 'Financas', tag: `conta-${it.linha}`, chave: '' });
          } else {
            const g = `${semAcento(it.paraQuem)}|${motivoDe(it.obs).toLowerCase()}`;
            (grupos[g] = grupos[g] || []).push({ ...it, corrigido });
          }
        }
        for (const lista of Object.values(grupos)) {
          const credor = lista[0].paraQuem;
          const motivo = motivoDe(lista[0].obs);
          for (const it of lista) {
            await notificar({
              para: it.quem,
              exceto: autor && morador(autor) === morador(it.quem) ? [autor] : [],
              categoria: 'gastos',
              titulo: it.corrigido != null
                ? `✏️ Acerto individual corrigido · você deve ${dinheiro(it.valor)} para ${nomeCurto(credor)}`
                : `🤝 Acerto individual · você deve ${dinheiro(it.valor)} para ${nomeCurto(credor)}`,
              corpo: [motivo, it.corrigido != null ? `antes ${dinheiro(it.corrigido)}` : '', 'Depois de pagar, toque em Quitar no app.'].filter(Boolean).join(' · '),
              abrir: 'Financas',
              tag: `acerto-${it.linha}`,
              chave: `push:${it.id}:${it.linha}`,
            });
          }
          const nomes = lista.map((x) => nomeCurto(x.quem));
          const quem = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0];
          const total = lista.reduce((a, x) => a + x.valor, 0);
          await notificar({
            para: credor,
            exceto: autor && morador(autor) === morador(credor) ? [autor] : [],
            categoria: 'gastos',
            titulo: `💸 Acerto individual · ${quem} ${nomes.length > 1 ? 'te devem' : 'te deve'} ${dinheiro(total)}`,
            corpo: [motivo, nomes.length > 1 ? lista.map((x) => `${nomeCurto(x.quem)} ${dinheiro(x.valor)}`).join(', ') : ''].filter(Boolean).join(' · ') || 'Acerto novo na planilha',
            abrir: 'Financas',
            tag: `credor-${semAcento(credor)}`,
            chave: `push:credor:${lista.map((x) => `${x.id}:${x.linha}`).join(',')}`,
          });
        }
      }

      // Caixinha: linhas novas no fim da aba.
      try {
        const cx = await readRangeOrEmpty('Caixinha!A:D', { fresh: true });
        const linhas = cx.length;
        const chaveCx = 'caixinha:linhas';
        const antes = estado[chaveCx] ? Number(estado[chaveCx].valor) : null;
        if (antes == null || linhas < antes) {
          await salvarEstado(estado, chaveCx, String(linhas));
        } else if (linhas > antes) {
          await salvarEstado(estado, chaveCx, String(linhas));
          for (let i = antes; i < linhas; i += 1) {
            const r = cx[i] || [];
            const desc = getCell(r, 1);
            const valor = numero(getCell(r, 2));
            if (!desc && !valor) continue;
            const obs = getCell(r, 3);
            const por = (obs.match(/por ([A-Za-zÀ-ú]+)/) || [])[1] || '';
            if (/^Multa tarefa/i.test(desc)) continue; // multa já tem aviso próprio
            await notificar({
              para: 'todos',
              exceto: por ? [por] : autor ? [autor] : [],
              categoria: 'caixinha',
              titulo: valor < 0 ? `🐷 Caixinha · saída de ${dinheiro(Math.abs(valor))}` : `🐷 Caixinha · entrada de ${dinheiro(Math.abs(valor))}`,
              corpo: [desc, por ? `por ${nomeCurto(por)}` : ''].filter(Boolean).join(' · '),
              abrir: 'Inicio',
              tag: `caixinha-${i + 1}`,
              chave: `push:caixinha:${i + 1}:${desc}:${valor}`,
            });
          }
        }
      } catch (e) {
        log.warn?.('[push] caixinha', e?.message);
      }
      return res;
    })();
    return verificando;
  }

  /* ---------- Nilde: lembrete se ninguém marcou no horário ---------- */

  async function lembretesNilde(now = new Date()) {
    const hora = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }).format(now));
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now);
    const vencidos = NILDE_PRAZOS.filter((p) => hora >= p.ate && hora < 24);
    if (!vencidos.length) return { ok: true };
    const items = await readFeed({ fresh: true });
    const log2 = feedLib.buildNildeWeek(items, [dia]);
    const estado = await lerEstado();
    const chave = `nilde:${dia}`;
    const avisados = new Set(String(estado[chave]?.valor || '').split(',').filter(Boolean));
    let mudou = false;
    for (const p of vencidos) {
      if (avisados.has(p.id) || log2[dia]?.[p.id]) continue;
      avisados.add(p.id);
      mudou = true;
      await notificar({ para: 'todos', categoria: 'nilde', titulo: p.titulo, corpo: p.corpo, abrir: 'Nilde', tag: `nilde-${p.id}`, chave: `push:nilde:${dia}:${p.id}`, ttl: 3 * 3600 });
    }
    if (mudou) await salvarEstado(estado, chave, Array.from(avisados).join(','));
    return { ok: true };
  }

  /* ---------- Aluguel: planilha fechando e dia de pagar ----------
   * Config (aba Config): vencimentoAluguel (dia de pagar, padrão 12) e fechamentoPlanilha
   * (dia em que a planilha do mês fecha para lançamentos, padrão 2 dias antes do pagamento).
   * Quem marcar "Já paguei" no app para de receber os lembretes de pagamento daquele mês.
   */
  function agendaAluguel(diaPagar, diaFechar) {
    return [
      { id: 'fecha-3', dia: diaFechar - 3, hora: 10, tipo: 'fecha' },
      { id: 'fecha-1', dia: diaFechar - 1, hora: 19, tipo: 'fecha' },
      { id: 'fecha-0a', dia: diaFechar, hora: 9, tipo: 'fecha' },
      { id: 'fecha-0b', dia: diaFechar, hora: 18, tipo: 'fecha' },
      { id: 'paga-1', dia: diaPagar - 1, hora: 19, tipo: 'paga' },
      { id: 'paga-0a', dia: diaPagar, hora: 8, tipo: 'paga' },
      { id: 'paga-0b', dia: diaPagar, hora: 12, tipo: 'paga' },
      { id: 'paga-0c', dia: diaPagar, hora: 16, tipo: 'paga' },
      { id: 'paga-0d', dia: diaPagar, hora: 20, tipo: 'paga' },
    ].filter((x) => x.dia >= 1);
  }

  async function quemJaPagou(estado, aba) {
    return new Set(String(estado[`aluguelPago:${aba}`]?.valor || '').split(',').filter(Boolean));
  }

  async function marcarAluguelPago({ usuario, pago = true }) {
    const nome = morador(usuario);
    if (!nome) throw Object.assign(new Error('Escolha seu nome no app.'), { status: 400 });
    const { activeSheet } = await readActiveFinanceSheetRows();
    const estado = await lerEstado();
    const lista = await quemJaPagou(estado, activeSheet);
    if (pago) lista.add(nome);
    else lista.delete(nome);
    await salvarEstado(estado, `aluguelPago:${activeSheet}`, Array.from(lista).join(','));
    return { ok: true, mes: activeSheet, pagos: Array.from(lista), message: pago ? 'Anotado: aluguel pago. Os lembretes de pagamento param para você neste mês.' : 'Desmarcado.' };
  }

  async function statusAluguel() {
    const { activeSheet } = await readActiveFinanceSheetRows();
    const estado = await lerEstado();
    return { ok: true, mes: activeSheet, pagos: Array.from(await quemJaPagou(estado, activeSheet)) };
  }

  async function lembretesAluguel(now = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(now).map((x) => [x.type, x.value]));
    const cfg = await readConfig();
    const diaPagar = Math.min(28, Math.max(1, Number(cfg.vencimentoAluguel) || 12));
    const diaFechar = Math.min(diaPagar, Math.max(1, Number(cfg.fechamentoPlanilha) || diaPagar - 2));
    const { activeSheet, rows } = await readActiveFinanceSheetRows({ fresh: true });
    const ref = fin.parseMonthSheetTitle(activeSheet);
    if (!ref || ref.year !== Number(p.year) || ref.monthIdx !== Number(p.month) - 1) return { ok: true };
    const hoje = Number(p.day);
    const hora = Number(p.hour);
    // Só o lembrete mais recente que já passou da hora (se o servidor ficou fora, não manda tudo de uma vez).
    const devidos = agendaAluguel(diaPagar, diaFechar).filter((x) => x.dia === hoje && x.hora <= hora);
    if (!devidos.length) return { ok: true };
    const estado = await lerEstado();
    const ultimo = devidos[devidos.length - 1];
    const chave = `aluguel:${activeSheet}:${ultimo.id}`;
    if (estado[chave]) return { ok: true };
    for (const d of devidos) if (!estado[`aluguel:${activeSheet}:${d.id}`]) await salvarEstado(estado, `aluguel:${activeSheet}:${d.id}`, new Date().toISOString());
    const totais = totaisDoMes(fin.parseFinanceSnapshot(rows));
    const nomes = Array.from(new Set([...Object.keys(totais), ...(feedLib.RESIDENTS || []).map(morador).filter(Boolean)]));
    const mes = (fin.MONTHS_PT_FULL?.[ref.monthIdx] || mesDaAba(activeSheet)).toLowerCase();
    const pagos = await quemJaPagou(estado, activeSheet);
    const totalTxt = (nome) => (totais[nome] ? `Seu total: ${dinheiro(totais[nome])}` : '');
    let montar;
    if (ultimo.tipo === 'fecha') {
      const faltam = diaFechar - hoje;
      const titulo = faltam === 0 ? (ultimo.hora >= 18 ? `📊 A planilha de ${mes} fecha hoje às 23h59` : `📊 A planilha de ${mes} fecha hoje`) : faltam === 1 ? `📊 A planilha de ${mes} fecha amanhã` : `📊 A planilha de ${mes} fecha em ${faltam} dias`;
      montar = (nome) => ({ titulo, corpo: ['Lance todos os gastos, contas e acertos que faltam: depois disso o aluguel fecha.', totalTxt(nome)].filter(Boolean).join(' · ') });
    } else {
      const faltam = diaPagar - hoje;
      const n = { 'paga-0a': '1/4', 'paga-0b': '2/4', 'paga-0c': '3/4', 'paga-0d': '4/4' }[ultimo.id];
      const titulo = faltam === 1 ? `🏠 Amanhã é dia de pagar o aluguel` : ultimo.id === 'paga-0d' ? `🏠 Último lembrete: aluguel de ${mes} vence hoje` : `🏠 Hoje é dia de pagar o aluguel`;
      montar = (nome) => (pagos.has(nome) ? null : {
        titulo,
        corpo: [totalTxt(nome), faltam === 1 ? `Vence amanhã, dia ${diaPagar}.` : `Vence hoje, dia ${diaPagar}${n ? ` (${n})` : ''}.`, cfg.chavePix ? 'Toque para copiar o Pix no app.' : '', 'Já pagou? Toque em "Já paguei" no app e os lembretes param.'].filter(Boolean).join(' · '),
      });
    }
    await paraCadaMorador(nomes, montar, { categoria: 'aluguel', abrir: 'Inicio', tag: ultimo.tipo === 'fecha' ? 'aluguel-fecha' : 'aluguel-paga', ttl: 6 * 3600 });
    return { ok: true, enviado: ultimo.id };
  }

  /**
   * Lembretes só do admin (Guilherme): pagar o aluguel da casa à imobiliária, dias 14 e 15.
   * Dá para trocar na aba Config, chave lembretesAdmin (JSON: [{"dia":14,"hora":10,"titulo":"…","corpo":"…"}]).
   */
  const LEMBRETES_ADMIN_PADRAO = [
    { dia: 14, hora: 10, titulo: '🏦 Pagar o aluguel da casa', corpo: 'Lembrete do dia 14: pagar a Lanza Imóveis. Amanhã, dia 15, tem outro lembrete.' },
    { dia: 14, hora: 19, titulo: '🏦 Já pagou o aluguel da casa?', corpo: 'Se ainda não, dá tempo hoje: Lanza Imóveis.' },
    { dia: 15, hora: 9, titulo: '🏦 Hoje: pagar o aluguel da casa', corpo: 'Dia 15: pagar a Lanza Imóveis.' },
    { dia: 15, hora: 17, titulo: '🏦 Último lembrete: aluguel da casa', corpo: 'Pagar a Lanza Imóveis hoje, dia 15.' },
  ];
  async function lembretesAdmin(now = new Date(), admin = 'GUILHERME') {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(now).map((x) => [x.type, x.value]));
    const cfg = await readConfig();
    let lista = LEMBRETES_ADMIN_PADRAO;
    try {
      if (cfg.lembretesAdmin) lista = JSON.parse(cfg.lembretesAdmin);
    } catch {}
    const hoje = Number(p.day);
    const hora = Number(p.hour);
    const devidos = lista.map((l, i) => ({ ...l, id: `${l.dia}-${l.hora}-${i}` })).filter((l) => Number(l.dia) === hoje && Number(l.hora) <= hora);
    if (!devidos.length) return { ok: true };
    const mesKey = `${p.year}-${p.month}`;
    const estado = await lerEstado();
    const ultimo = devidos[devidos.length - 1];
    // Só o mais recente que já passou da hora (se o servidor ficou fora, não manda tudo junto).
    if (estado[`admin:${mesKey}:${ultimo.id}`]) return { ok: true };
    for (const d of devidos) if (!estado[`admin:${mesKey}:${d.id}`]) await salvarEstado(estado, `admin:${mesKey}:${d.id}`, new Date().toISOString());
    await notificar({ para: admin, categoria: 'aluguel', titulo: String(ultimo.titulo || 'Lembrete'), corpo: String(ultimo.corpo || ''), abrir: 'Financas', ttl: 6 * 3600 });
    return { ok: true, enviado: ultimo.id };
  }

  return {
    CATEGORIAS,
    nome: nomeCurto,
    lembretesAluguel,
    lembretesAdmin,
    marcarAluguelPago,
    statusAluguel,
    vapid,
    segredoScript,
    inscrever,
    preferencias,
    cancelar,
    status,
    teste,
    testeFormatos,
    registrarAcesso,
    notificar,
    depois,
    verificarFinancas,
    lembretesNilde,
    lerInscricoes,
  };
}

module.exports = { createNotificacoes, CATEGORIAS, PUSH_SHEET };
