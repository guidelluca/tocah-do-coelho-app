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

const PUSH_SHEET = 'PushInscricoes';
const PUSH_HEADER = ['id', 'morador', 'endpoint', 'p256dh', 'auth', 'preferencias', 'aparelho', 'criadoEm', 'ultimoEnvio', 'ativo'];
const ESTADO_SHEET = 'PushEstado';
const ESTADO_HEADER = ['chave', 'valor', 'atualizadoEm'];

const CATEGORIAS = [
  { id: 'gastos', label: 'Gastos, acertos e contas', desc: 'Gasto novo da casa, quem te deve, o que você deve, acerto quitado, conta paga.' },
  { id: 'caixinha', label: 'Caixinha', desc: 'Entradas e saídas da caixinha.' },
  { id: 'tarefas', label: 'Tarefas', desc: 'Escala da semana, lembretes de prazo e entregas.' },
  { id: 'avaliacao', label: 'Avaliação e multas', desc: 'Avaliação aberta, lembrete de nota, resultado e multa.' },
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
      prefs: este ? este.prefs : parsePrefs(''),
      aparelhos: lista.filter((s) => s.morador === nome).map((s) => ({ id: s.id, aparelho: s.aparelho, criadoEm: s.criadoEm, ultimoEnvio: s.ultimoEnvio, este: s.endpoint === endpoint })),
      moradoresComPush: Array.from(new Set(lista.map((s) => s.morador))).sort(),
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
      lista = await lerInscricoes();
    } catch {
      return { ok: true, enviados: 0 };
    }
    const destinos = lista.filter((s) => s.ativo && (!alvo || alvo.has(s.morador)) && !fora.has(s.morador) && s.prefs[categoria] !== false);
    if (!destinos.length) return { ok: true, enviados: 0 };
    const v = await vapid();
    const payload = { title: titulo, body: corpo, url: url || urlDe(abrir), tag: tag || categoria, categoria };
    const agoraIso = new Date().toISOString();
    const updates = [];
    let enviados = 0;
    await Promise.all(destinos.map(async (s) => {
      const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, v, { ttl: ttl || 24 * 3600, fetchImpl, topic: tag || categoria });
      if (r.ok) {
        enviados += 1;
        updates.push({ row: s.row, col: 8, value: agoraIso });
      } else if (r.gone) {
        updates.push({ row: s.row, col: 9, value: 'NÃO' });
      } else {
        log.warn?.('[push] falhou', s.morador, r.status, r.error || '');
      }
    }));
    if (updates.length) {
      try {
        await writeCells(PUSH_SHEET, updates);
      } catch (e) {
        log.warn?.('[push] não deu para anotar o envio', e?.message);
      }
    }
    return { ok: true, enviados };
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
      tag: 'teste',
    }, v, { fetchImpl });
    if (r.gone) await writeCells(PUSH_SHEET, [{ row: s.row, col: 9, value: 'NÃO' }]);
    if (!r.ok) throw Object.assign(new Error(r.gone ? 'O celular cancelou a inscrição. Ative de novo.' : 'O serviço de notificações não aceitou agora. Tente de novo.'), { status: 502 });
    return { ok: true, message: 'Notificação de teste enviada.' };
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
    (parsed.acertosIndividuais || []).forEach((a) => {
      const valor = numero(a.deveQuanto);
      itens.push({ tipo: 'acerto', linha: a.rowIndex, quem: a.quem, paraQuem: a.paraQuem || '', valor, obs: a.obs || '', id: ['A', semAcento(a.quem), semAcento(a.paraQuem), valor.toFixed(2), String(a.obs || '').trim().toLowerCase()].join('|') });
    });
    return itens;
  }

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
          const corrigido = antes && antes.charAt(0) === (it.tipo === 'coletivo' ? 'C' : 'A') ? Number(antes.split('|')[3]) : null;
          if (it.tipo === 'coletivo') {
            const pagou = morador(it.quem);
            const parte = it.valor / nDiv;
            await notificar({
              para: 'todos',
              exceto: origem === 'app' && pagou && (!autor || morador(autor) === pagou) ? [pagou] : autor ? [autor] : [],
              categoria: 'gastos',
              titulo: corrigido != null ? `✏️ Gasto corrigido: ${it.oQue || 'gasto da casa'}` : `🛒 ${nomeCurto(it.quem)} · ${it.oQue || 'gasto da casa'}`,
              corpo: corrigido != null ? `Agora ${dinheiro(it.valor)} (antes ${dinheiro(corrigido)}) · sua parte ${dinheiro(parte)}` : `${dinheiro(it.valor)} · sua parte ${dinheiro(parte)}`,
              abrir: 'Financas',
              tag: `gasto-${it.linha}`,
              chave: `push:${it.id}:${it.linha}`,
            });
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
              titulo: it.corrigido != null ? `✏️ Acerto corrigido: você deve ${dinheiro(it.valor)}` : `🤝 Você deve ${dinheiro(it.valor)} para ${nomeCurto(credor)}`,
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
            titulo: `💸 ${quem} ${nomes.length > 1 ? 'te devem' : 'te deve'} ${dinheiro(total)}`,
            corpo: motivo || 'Acerto novo na planilha',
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
              titulo: `🐷 Caixinha: ${valor < 0 ? '−' : '+'}${dinheiro(Math.abs(valor))}`,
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

  return {
    CATEGORIAS,
    nome: nomeCurto,
    vapid,
    segredoScript,
    inscrever,
    preferencias,
    cancelar,
    status,
    teste,
    notificar,
    depois,
    verificarFinancas,
    lembretesNilde,
    lerInscricoes,
  };
}

module.exports = { createNotificacoes, CATEGORIAS, PUSH_SHEET };
