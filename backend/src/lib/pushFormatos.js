/**
 * Exemplos de cada formato de notificação (mesmos textos dos avisos de verdade, valores fictícios).
 * Usado pelo botão de teste do admin no app: [categoria, título, corpo, tela].
 */
const TOTAL = 'seu aluguel do mês agora: R$ 1.574,00';
const FECHA = 'Lance todos os gastos, contas e acertos que faltam: depois disso o aluguel fecha.';
const PAGOU = 'Já pagou? Toque em "Já paguei" no app e os lembretes param.';

const FORMATOS = {
  financas: [
    ['gastos', '🛒 Gasto coletivo · mercado', `Allan pagou R$ 150,00 · sua parte R$ 30,00 · ${TOTAL}`, 'Financas'],
    ['gastos', '✏️ Gasto coletivo corrigido · mercado', `Allan pagou R$ 120,00 · antes R$ 150,00 · sua parte R$ 24,00 · ${TOTAL}`, 'Financas'],
    ['gastos', '🤝 Acerto individual · você deve R$ 25,00 para Allan', 'uber · Depois de pagar, toque em Quitar no app.', 'Financas'],
    ['gastos', '💸 Acerto individual · Allan te deve R$ 25,00', 'uber', 'Financas'],
    ['gastos', '💸 Acerto individual · Ramon e Gustavo te devem R$ 40,00', 'pizza · Ramon R$ 20,00, Gustavo R$ 20,00', 'Financas'],
    ['gastos', '✏️ Acerto individual corrigido · você deve R$ 30,00 para Allan', 'uber · antes R$ 25,00 · Depois de pagar, toque em Quitar no app.', 'Financas'],
    ['gastos', '✅ Acerto individual quitado · R$ 25,00', 'Allan → Guilherme · uber · marcado por Allan', 'Financas'],
    ['gastos', '💡 Conta da casa nova · luz', `R$ 651,84 · vence dia 15 · entra no aluguel do mês · ${TOTAL}`, 'Financas'],
    ['aluguel', '💡 Conta da casa paga · luz', 'R$ 651,84 · marcada por Allan', 'Financas'],
    ['caixinha', '🐷 Caixinha · entrada de R$ 50,00', 'multa da louça · por Ramon', 'Financas'],
    ['caixinha', '🐷 Caixinha · saída de R$ 32,90', 'produto de limpeza · por Allan', 'Financas'],
  ],
  aluguel: [
    ['aluguel', '📊 A planilha de dezembro fecha em 3 dias', `${FECHA} · ${TOTAL}`, 'Financas'],
    ['aluguel', '📊 A planilha de dezembro fecha amanhã', `${FECHA} · ${TOTAL}`, 'Financas'],
    ['aluguel', '📊 A planilha de dezembro fecha hoje às 23h59', `${FECHA} · ${TOTAL}`, 'Financas'],
    ['aluguel', '🏠 Aluguel de novembro fechado', 'Seu total: R$ 1.574,00 · dezembro já está aberto no app.', 'Financas'],
    ['aluguel', '🏠 Amanhã é dia de pagar o aluguel', `${TOTAL} · Vence amanhã, dia 12. · ${PAGOU}`, 'Inicio'],
    ['aluguel', '🏠 Hoje é dia de pagar o aluguel', `${TOTAL} · Vence hoje, dia 12 (1/4). · ${PAGOU}`, 'Inicio'],
    ['aluguel', '🏠 Último lembrete: aluguel de dezembro vence hoje', `${TOTAL} · Vence hoje, dia 12 (4/4). · ${PAGOU}`, 'Inicio'],
    ['aluguel', '🏦 Pagar o aluguel da casa', 'Lembrete do dia 14: pagar a Lanza Imóveis. Amanhã, dia 15, tem outro lembrete.', 'Financas'],
    ['aluguel', '🏦 Último lembrete: aluguel da casa', 'Pagar a Lanza Imóveis hoje, dia 15.', 'Financas'],
  ],
  tarefas: [
    ['tarefas', '🍳 Sua tarefa: Cozinha', 'Pia, fogão, micro-ondas e filtro limpos, louça guardada, ralo todo dia e chão até domingo.', 'Tarefas'],
    ['tarefas', '🗑️ Lixo de hoje', 'Tirar o lixo hoje: orgânico na lixeira e recicláveis no portão lateral.', 'Tarefas'],
    ['tarefas', '🗑️ Lixo de hoje · e Quintal na semana', 'Tirar o lixo hoje: orgânico na lixeira e recicláveis no portão lateral.', 'Tarefas'],
    ['maquina', '🧺 Hoje é seu dia de lavar roupa', 'Toque para ver a escala da máquina.', 'Inicio'],
    ['maquina', '🧽 Hoje é dia de lavar os panos da casa', 'Toque para ver a escala da máquina.', 'Inicio'],
    ['tarefas', '📋 Escala Tocah · tarefas da semana', 'Toque para ver no app.', 'Tarefas'],
  ],
  casa: [
    ['nilde', '🐰 A Nilde ainda não comeu de manhã', 'Ninguém marcou o feno da manhã. Quem estiver em casa dá uma força?', 'Nilde'],
    ['nilde', '🐰 Feno da tarde da Nilde', 'Ninguém marcou o feno da tarde ainda.', 'Nilde'],
    ['nilde', '🐰 Ração da noite da Nilde', 'Ninguém marcou a ração da noite ainda.', 'Nilde'],
    ['feed', '🐰 Allan deu feno pra Nilde', 'Manhã', 'Feed'],
    ['feed', '📣 Ramon postou no feed', 'Alguém viu meu carregador?', 'Feed'],
    ['feed', '💬 Gustavo respondeu você', 'tá na sala', 'Feed'],
    ['feed', '❤️ Felipe curtiu seu post', 'Alguém viu meu carregador?', 'Feed'],
  ],
};

function formatosDoGrupo(grupo) {
  if (grupo === 'todos') return [].concat(FORMATOS.financas, FORMATOS.aluguel, FORMATOS.tarefas, FORMATOS.casa);
  return FORMATOS[grupo] || null;
}

module.exports = { FORMATOS, formatosDoGrupo };
