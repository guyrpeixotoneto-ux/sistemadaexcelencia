// Onde cada cliente está no caminho (para o admin): ativou, fez o Começar, aprovou o plano, fecha as rodadas.
// E quem parou: a conta que não volta há dias aparece em vermelho, para você ligar.

export const ETAPAS = [
  ["ativou", "Ativou a licença"],
  ["comecar", "Fez o Começar"],
  ["plano", "Aprovou o plano"],
  ["rodada", "Fechou a 1ª rodada"],
  ["habito", "Fechou 2 ou mais"],
];

export const PARADO_DIAS = 10; // sem entrar (ou sem fechar rodada) há tanto tempo: alguém precisa ligar

const dias = (de, hoje) => (de ? Math.floor((hoje - new Date(de)) / 864e5) : null);

// l: ativada, ativa, ultimo_acesso, comecar_em, entrevista_msgs, plano (estado), rodadas (fechadas), ultima_rodada.
export function jornadaDe(l, hoje = new Date()) {
  let etapa = null, texto;
  if (!l.ativada) texto = "Ainda não ativou a licença";
  else if (!l.comecar_em) { etapa = "ativou"; texto = l.entrevista_msgs > 1 ? "No meio do Começar (a conversa com o Shepherd)" : "Ativou, mas não começou o Começar"; }
  else if (l.plano !== "aprovado") {
    etapa = "comecar";
    texto = { preparando: "O plano está sendo montado", pronto: "Plano pronto, esperando a aprovação", erro: "O plano deu erro ao montar" }[l.plano] || "Fez o Começar, mas não montou o plano";
  } else if (!l.rodadas) { etapa = "plano"; texto = "Plano aprovado, nenhuma rodada fechada"; }
  else { etapa = l.rodadas >= 2 ? "habito" : "rodada"; texto = `${l.rodadas} rodada${l.rodadas > 1 ? "s" : ""} fechada${l.rodadas > 1 ? "s" : ""}`; }
  // Parado: com a licença ativa, sem entrar há PARADO_DIAS; ou, já nas rodadas, sem fechar uma há PARADO_DIAS.
  const semEntrar = dias(l.ultimo_acesso, hoje);
  const semRodada = l.rodadas ? dias(l.ultima_rodada, hoje) : null;
  let parado = null;
  if (l.ativa && l.ativada) {
    if (semRodada != null && semRodada >= PARADO_DIAS) parado = `Sem fechar rodada há ${semRodada} dias`;
    else if (semEntrar != null && semEntrar >= PARADO_DIAS) parado = `Sem entrar há ${semEntrar} dias`;
  }
  return { etapa, texto, parado };
}

// Quantas contas chegaram a cada etapa (quem está numa etapa passou por todas as anteriores).
export function funil(js) {
  const ordem = ETAPAS.map(([k]) => k);
  return ETAPAS.map(([k, nome], i) => ({ etapa: k, nome, contas: js.filter((j) => j.etapa && ordem.indexOf(j.etapa) >= i).length }));
}
