/**
 * Ausências (suplência das tarefas). O app só registra/altera as linhas da aba "Ausencias";
 * quem calcula os suplentes, manda o e-mail "Escala atualizada" e publica a escala é o Apps Script (a cada 5 min).
 */
const AUSENCIAS_HEADER = ['id', 'morador', 'saida', 'volta', 'obs', 'registradaEm', 'status', 'aplicadaComo'];
const SUPLENCIAS_HEADER = ['semana', 'tarefa', 'titular', 'suplente', 'nivel', 'peso', 'ausenciaId', 'criadaEm'];
const MAX_DIAS = 180;

/** "2026-12-23", "23/12/2026" ou "'2026-12-23" → "2026-12-23" (ou ''). */
function ymd(v) {
  const t = String(v ?? '').trim().replace(/^'/, '');
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}

const dia = (s) => Date.parse(`${s}T12:00:00-03:00`);
const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / 86400000);
const somaDias = (s, n) => new Date(dia(s) + n * 86400000).toISOString().slice(0, 10);

function hojeSP(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function assinatura(a) {
  return [a.morador, a.saida, a.volta, a.status].join('|');
}

function parseAusencias(rows = []) {
  return rows.slice(1).map((r, i) => {
    const a = {
      linha: i + 2,
      id: String(r[0] || '').trim(),
      morador: String(r[1] || '').trim().toUpperCase(),
      saida: ymd(r[2]),
      volta: ymd(r[3]),
      registradaEm: String(r[5] || ''),
      status: String(r[6] || 'ATIVA').trim().toUpperCase() || 'ATIVA',
      aplicadaComo: String(r[7] || ''),
    };
    a.aplicada = a.aplicadaComo === assinatura(a);
    a.dias = a.saida && a.volta ? diasEntre(a.saida, a.volta) : 0;
    return a;
  }).filter((a) => a.morador && a.saida);
}

function parseSuplencias(rows = []) {
  return rows.slice(1).map((r) => ({
    semana: ymd(r[0]),
    tarefa: String(r[1] || ''),
    titular: String(r[2] || '').trim().toUpperCase(),
    suplente: String(r[3] || '').trim().toUpperCase(),
    ausenciaId: String(r[6] || ''),
  })).filter((s) => s.semana && s.titular);
}

/** Valida um período novo (ou alterado). Retorna mensagem de erro ou ''. */
function validarPeriodo({ saida, volta, hoje }) {
  if (!saida || !volta) return 'Escolha a saída e a volta.';
  if (volta <= saida) return 'A volta tem que ser depois da saída.';
  if (diasEntre(hoje, volta) < 1) return 'A volta já passou.';
  if (diasEntre(saida, hoje) > 7) return 'A saída não pode ser mais de 7 dias atrás.';
  if (diasEntre(saida, volta) > MAX_DIAS) return `Ausência de no máximo ${MAX_DIAS} dias.`;
  return '';
}

/** Ausência ativa da mesma pessoa que cruza o período (ignora a própria, ao alterar). */
function sobreposta(lista, { morador, saida, volta, ignorarId = '' }) {
  return lista.find((a) => a.status === 'ATIVA' && a.id !== ignorarId && a.morador === morador && a.volta && a.saida < volta && a.volta > saida) || null;
}

/** O que o app mostra: ausências ativas que ainda não acabaram, com quem cobre cada tarefa. */
function visaoAusencias(ausencias, suplencias, hoje) {
  return ausencias
    .filter((a) => a.status === 'ATIVA' && a.volta && a.volta > hoje)
    .sort((x, y) => (x.saida < y.saida ? -1 : 1))
    .map((a) => ({
      id: a.id,
      morador: a.morador,
      saida: a.saida,
      volta: a.volta,
      dias: a.dias,
      emAndamento: a.saida <= hoje,
      aplicada: a.aplicada,
      coberturas: suplencias
        .filter((s) => s.ausenciaId === a.id && somaDias(s.semana, 6) >= hoje)
        .map((s) => ({ semana: s.semana, tarefa: s.tarefa, suplente: s.suplente })),
    }));
}

module.exports = { AUSENCIAS_HEADER, SUPLENCIAS_HEADER, ymd, hojeSP, somaDias, diasEntre, assinatura, parseAusencias, parseSuplencias, validarPeriodo, sobreposta, visaoAusencias };
