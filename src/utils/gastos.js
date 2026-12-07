import { norm, userObs } from './text';

/**
 * Categorias do quadro "Total gastos coletivos" da planilha (coluna O da aba do mês).
 * Precisam ser iguais às de lá: o quadro soma pelo texto da coluna L ("O QUE").
 */
export const CATEGORIAS_GASTO = ['Produto de limpeza', 'Gás', 'Conserto', 'Papel Hig', 'Comida', 'Outros'];

/** Categoria da linha, ou '' quando a coluna L tem texto livre (lançamentos antigos). */
export function categoriaDoGasto(g) {
  return CATEGORIAS_GASTO.find((c) => norm(c) === norm(g?.oQue)) || '';
}

/** Separa a linha em categoria (coluna L), produto e observação (coluna M: "produto · observação"). */
export function lerGasto(g) {
  const categoria = categoriaDoGasto(g);
  const texto = userObs(g?.obs);
  if (!categoria) return { categoria: '', produto: String(g?.oQue || '').trim(), obs: texto };
  const [produto = '', ...resto] = texto.split(' · ');
  return { categoria, produto: produto.trim(), obs: resto.join(' · ').trim() };
}

/** Nome para mostrar: o produto; sem produto, a categoria. */
export function tituloDoGasto(g) {
  return lerGasto(g).produto || String(g?.oQue || '').trim() || 'Gasto';
}

/** Texto da coluna M. */
export function obsDoGasto(produto, obs) {
  return [produto, obs].map((s) => String(s || '').trim()).filter(Boolean).join(' · ');
}
