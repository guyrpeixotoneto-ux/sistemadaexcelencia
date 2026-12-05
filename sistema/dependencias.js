// O que o método diz de cada engrenagem, com a fonte de cada linha (docs/motor-de-execucao.md, §3 e §5).
// É a única base que o servidor usa para bloquear ou liberar: a IA pode apontar outra relação, mas só como
// recomendação. Os critérios estão com o texto literal do livro; "simples" é o mesmo critério em palavras
// do dia a dia, para o dono, sem tirar nenhuma parte.
//
// Fontes: livro = livro/texto.md (Apêndice III, o Guia dos 90 dias); shepherd = skills/shepherd/SKILL.md;
// <ovelha> = skills/<ovelha>/SKILL.md. "l." é a linha.

// Os tipos de regra do critério (como as semanas contam).
export const TIPOS = {
  evento: "Basta acontecer uma vez, com prova.",
  sequencia: "Precisa valer em semanas seguidas (quantas: `semanas`).",
  janela: "Soma o que aconteceu nas semanas da janela (quantas: `semanas`).",
  contagem: "Precisa acontecer um número mínimo de vezes (quantas: `minimo`).",
  continuo: "Precisa estar acontecendo agora, todo dia.",
};

// Como cada parte é conferida: "dado" quando o servidor confere sem IA (um número, uma resposta, um artefato);
// "ia" quando depende da leitura da ovelha sobre as evidências da semana.
export const ENGRENAGENS = [
  {
    slug: "shepherd", engrenagem: "Marco Zero", ovelha: "Shepherd", semanas: [0, 0],
    tipo: "evento",
    criterio: "as quatro definições e o escopo estão escritos, com o número de hoje anotado, e a primeira reunião foi marcada na agenda de quem participa.",
    fonte: "livro l.3236; shepherd l.184",
    simples: "As quatro definições e o escopo escritos, com o número de hoje anotado, e a primeira reunião marcada na agenda de quem participa.",
    partes: [
      { id: "definicoes", texto: "As quatro definições e o escopo escritos, com o número de hoje anotado", confere: "dado" },
      { id: "reuniao", texto: "A primeira reunião marcada na agenda de quem participa", confere: "dado" },
    ],
    manutencao: null,
  },
  {
    slug: "aurora-rotina", engrenagem: "Rotina", ovelha: "Aurora", semanas: [1, 2],
    tipo: "sequencia", semanasSeguidas: 2,
    criterio: "pelo menos 80% das ocorrências previstas foram cumpridas no prazo e com evidência, sem tolerar falhas nos itens críticos, por duas semanas seguidas sem lembrete seu.",
    fonte: "livro l.3252; shepherd l.185",
    simples: "Pelo menos 8 de cada 10 tarefas previstas feitas no prazo e com prova, sem nenhuma falha nas que não podem falhar, por duas semanas seguidas e sem você precisar lembrar ninguém.",
    partes: [
      { id: "aderencia", texto: "Pelo menos 80% das ocorrências previstas cumpridas no prazo e com evidência", confere: "dado" },
      { id: "criticos", texto: "Nenhuma falha nos itens críticos", confere: "dado" },
      { id: "sem_lembrete", texto: "Sem lembrete do dono", confere: "dado" },
    ],
    manutencao: { sinal: "A aderência da semana, com prova", alarme: "Aderência caindo há três semanas, mesmo que o número ainda pareça bom", fonte: "aurora-rotina l.166-169" },
  },
  {
    slug: "mimosa-equipe", engrenagem: "Equipe", ovelha: "Mimosa", semanas: [3, 4],
    tipo: "evento",
    criterio: "todo processo crítico tem um dono nomeado no mapa das cadeiras; a primeira escuta foi feita (o eNPS ou, em time pequeno, a rodada de conversas um a um com todos), devolvida ao time e com a próxima rodada marcada; e, se ela trouxe um alerta, ele já virou ação com dono e prazo.",
    fonte: "livro l.3273; shepherd l.186",
    simples: "Todo processo crítico com um responsável com nome no mapa das cadeiras; a primeira escuta da equipe feita (a pesquisa ou, em time pequeno, uma conversa a sós com cada um), com a resposta devolvida ao time e a próxima já marcada; e, se ela trouxe um alerta, ele já virou ação com responsável e prazo.",
    partes: [
      { id: "mapa", texto: "Todo processo crítico com um dono nomeado no mapa das cadeiras", confere: "ia" },
      { id: "escuta", texto: "A primeira escuta feita, devolvida ao time e com a próxima rodada marcada", confere: "dado" },
      { id: "alerta", texto: "Se a escuta trouxe um alerta, ele já virou ação com dono e prazo", confere: "ia" },
    ],
    manutencao: { sinal: "A próxima escuta acontece na data marcada", fonte: "livro l.3273" },
  },
  {
    slug: "clara-cliente", engrenagem: "Cliente", ovelha: "Clara", semanas: [5, 6],
    tipo: "janela", semanasJanela: 2, minimoRespostas: 30,
    criterio: "você tem o seu primeiro número honesto de satisfação, colhido no ponto escolhido por duas semanas, com pelo menos trinta respostas e os motivos das notas; as reclamações estão agrupadas por tema; e cada uma que pedia ação tem dono, prazo e retorno a quem reclamou e deixou contato.",
    fonte: "livro l.3293; shepherd l.187",
    simples: "O seu primeiro número honesto de satisfação, colhido no ponto escolhido durante duas semanas, com pelo menos 30 respostas e os motivos das notas; as reclamações juntadas por assunto; e cada uma que pedia conserto com responsável, prazo e resposta a quem reclamou e deixou contato.",
    partes: [
      { id: "respostas", texto: "Pelo menos 30 respostas com os motivos, colhidas no ponto escolhido por duas semanas", confere: "dado" },
      { id: "temas", texto: "As reclamações agrupadas por tema", confere: "ia" },
      { id: "retorno", texto: "Cada reclamação que pedia ação com dono, prazo e retorno a quem reclamou e deixou contato", confere: "ia" },
    ],
    manutencao: { sinal: "A coleta continua e a nota da semana é lida", fonte: "shepherd l.187" },
  },
  {
    slug: "firmina-acoes", engrenagem: "Ações", ovelha: "Firmina", semanas: [7, 8],
    tipo: "janela", semanasJanela: 2,
    criterio: "toda ação aberta está no lugar único, com dono, prazo e causa-raiz; a cobrança semanal aconteceu nas duas semanas, começando pelas críticas e pelas atrasadas; e toda ação dada como concluída tem evidência e data para conferir se a correção pegou.",
    fonte: "livro l.3314; shepherd l.188",
    simples: "Toda ação aberta numa lista só, cada uma com responsável, prazo e a causa do problema; a cobrança feita nas duas semanas, começando pelas críticas e pelas atrasadas; e cada ação dada como feita com prova e uma data para conferir se a correção pegou.",
    partes: [
      { id: "lugar_unico", texto: "Toda ação aberta no lugar único, com dono, prazo e causa-raiz", confere: "ia" },
      { id: "cobranca", texto: "A cobrança semanal aconteceu nas duas semanas, começando pelas críticas e pelas atrasadas", confere: "dado" },
      { id: "evidencia", texto: "Toda ação concluída com evidência e data para conferir se a correção pegou", confere: "ia" },
    ],
    manutencao: { sinal: "Nenhuma ação crítica vencida sem resposta", fonte: "shepherd l.188" },
  },
  {
    slug: "dolly-padrao", engrenagem: "Padrão", ovelha: "Dolly", semanas: [9, 10],
    tipo: "evento",
    criterio: "o padrão virou rotina na mão de quem executa; um novato, seguindo só o padrão escrito, executou o processo (com a supervisão e a habilitação que a segurança exigir), e o que o fez tropeçar já foi corrigido no texto; e duas pessoas, avaliando a mesma execução, deram a mesma nota em todos os itens. (Nivelar com o veterano vem com a repetição; o critério é o padrão sustentar o novato, não o novato virar veterano em duas semanas.)",
    fonte: "livro l.3334; shepherd l.189",
    simples: "O passo a passo virou rotina na mão de quem faz; alguém novo fez o processo seguindo só o passo a passo escrito (com a supervisão que a segurança pedir), e o que o confundiu já foi corrigido no texto; e duas pessoas, avaliando o mesmo trabalho, deram a mesma nota em todos os itens.",
    partes: [
      { id: "em_uso", texto: "O padrão virou rotina na mão de quem executa", confere: "ia" },
      { id: "novato", texto: "Um novato executou só com o padrão escrito, e o que o fez tropeçar foi corrigido no texto", confere: "ia" },
      { id: "mesma_nota", texto: "Duas pessoas, avaliando a mesma execução, deram a mesma nota em todos os itens", confere: "ia" },
    ],
    manutencao: { sinal: "O padrão em uso, na versão vigente, e a nota da auditoria", fonte: "shepherd l.189" },
  },
  {
    slug: "lupita-auditoria", engrenagem: "Auditoria", ovelha: "Lupita", semanas: [11, 12],
    tipo: "contagem", minimoRondas: 2,
    criterio: "pelo menos duas rondas aconteceram nas datas marcadas, com quem audita definido; todo 0 ou 1 da última auditoria já virou ação com dono, prazo e prioridade; e as correções da ronda anterior com prazo vencido foram reverificadas.",
    fonte: "livro l.3355; shepherd l.190",
    simples: "Pelo menos duas conferências feitas nos dias marcados, com quem confere já definido; cada item que tirou 0 ou 1 na última conferência virou ação com responsável, prazo e prioridade; e as correções da conferência anterior com prazo vencido foram conferidas de novo.",
    partes: [
      { id: "rondas", texto: "Pelo menos duas rondas nas datas marcadas, com quem audita definido", confere: "dado" },
      { id: "acoes", texto: "Todo 0 ou 1 da última auditoria virou ação com dono, prazo e prioridade", confere: "ia" },
      { id: "reverificadas", texto: "As correções da ronda anterior com prazo vencido foram reverificadas", confere: "ia" },
    ],
    manutencao: { sinal: "As rondas acontecem nas datas", fonte: "shepherd l.190" },
  },
  {
    slug: "estrela-meta", engrenagem: "Meta", ovelha: "Estrela", semanas: [13, null],
    tipo: "continuo",
    criterio: "o realizado é lançado todo dia a partir dos registros da operação, você sabe, hoje, comparando com a curva esperada do período, se no ritmo atual bate a meta, e tem uma alavanca concreta (rotina, padrão ou ação) escrita ao lado de cada número.",
    fonte: "livro l.3376; shepherd l.191",
    simples: "O realizado anotado todo dia a partir dos registros da operação (caixa, sistema ou planilha); você sabe hoje, comparando com o esperado para o período, se no ritmo atual bate a meta; e cada número tem ao lado uma alavanca concreta escrita (uma rotina, um padrão ou uma ação).",
    partes: [
      { id: "lancamento", texto: "O realizado lançado todo dia a partir dos registros da operação", confere: "dado" },
      { id: "ritmo", texto: "O dono sabe hoje, comparando com a curva esperada do período, se no ritmo atual bate a meta", confere: "ia" },
      { id: "alavanca", texto: "Uma alavanca concreta (rotina, padrão ou ação) escrita ao lado de cada número", confere: "ia" },
    ],
    manutencao: { sinal: "O lançamento diário e a comparação com a curva", fonte: "livro l.3376" },
  },
];

export const ENGRENAGEM = Object.fromEntries(ENGRENAGENS.map((e) => [e.slug, e]));

// Dependências em três classes (docs/motor-de-execucao.md §3).
//  - "comecar": sem ela, a engrenagem não começa (o servidor bloqueia a entrada em execução);
//  - "criterio": a engrenagem começa, mas só conquista o critério quando ela existe;
//  - "desempenho": melhora o resultado, não bloqueia nada (vira pendência entre ovelhas e contexto do Shepherd).
// "precisa" é o que o servidor confere: "cerebro", "marco_zero", "mapa_de_cargos", "padrao_aprovado",
// "auditor_definido" (quem audita definido e diferente de quem executa) ou "criterio:<slug>" (aquela engrenagem
// com o critério conquistado). Na classe "desempenho", "de" é quem entrega e "o_que" é o que entrega.
export const DEPENDENCIAS = [
  // Obrigatórias para começar
  { classe: "comecar", para: "*", precisa: "cerebro", texto: "O cérebro da empresa montado", fonte: "shepherd l.20 (\"Nenhuma ovelha trabalha antes disso\")" },
  { classe: "comecar", para: "*", precisa: "marco_zero", texto: "O Marco Zero feito", fonte: "shepherd l.184 (Semana 0); livro l.3236" },
  { classe: "comecar", para: "aurora-rotina", precisa: "mapa_de_cargos", texto: "O mapa de cargos no cérebro (rotina é sempre amarrada a um cargo, não a um nome)", fonte: "aurora-rotina l.22-24 (\"pare até o dono responder\")" },
  { classe: "comecar", para: "lupita-auditoria", precisa: "padrao_aprovado", texto: "Pelo menos um padrão aprovado da Dolly, com versão e itens", fonte: "lupita-auditoria l.25-26 (\"só audita o que tem critério escrito\"); shepherd l.102 (Dolly → Lupita)" },

  // Obrigatórias para o critério
  ...["aurora-rotina", "mimosa-equipe", "clara-cliente", "firmina-acoes", "dolly-padrao", "lupita-auditoria"].map((s) => ({
    classe: "criterio", para: "estrela-meta", precisa: `criterio:${s}`,
    texto: `${ENGRENAGEM[s].engrenagem} com o critério conquistado (o Teste da Ordem: sem ela, a Estrela escreve a direção, mas não monta meta cobrável)`,
    fonte: "estrela-meta l.22-25 e l.54-77; livro l.2190",
  })),
  { classe: "criterio", para: "lupita-auditoria", precisa: "auditor_definido", texto: "Quem audita definido e diferente de quem executa (do mapa das cadeiras)", fonte: "lupita-auditoria l.20-21 (\"quem executa não audita\"); livro l.3355" },

  // De desempenho: o mapa das entregas entre ovelhas (shepherd §3.1)
  { classe: "desempenho", de: "aurora-rotina", para: "firmina-acoes", o_que: "Os desvios da rotina, os gritos e os impedimentos", fonte: "shepherd l.94" },
  { classe: "desempenho", de: "mimosa-equipe", para: "firmina-acoes", o_que: "Os alertas da escuta, com ação, dono, prazo e prova", fonte: "shepherd l.95" },
  { classe: "desempenho", de: "mimosa-equipe", para: "dolly-padrao", o_que: "O processo que só uma pessoa sabe e o cargo que precisa aprender", fonte: "shepherd l.96" },
  { classe: "desempenho", de: "mimosa-equipe", para: "estrela-meta", o_que: "A cadeira, o indicador, a meta e a fonte", fonte: "shepherd l.97" },
  { classe: "desempenho", de: "clara-cliente", para: "firmina-acoes", o_que: "Os temas das reclamações, com ação, dono, prazo e prova", fonte: "shepherd l.98" },
  { classe: "desempenho", de: "firmina-acoes", para: "dolly-padrao", o_que: "O processo que mudou e a prova de que funcionou", fonte: "shepherd l.100" },
  { classe: "desempenho", de: "dolly-padrao", para: "lupita-auditoria", o_que: "O padrão, a versão, os itens e o que vale 0, 1 e 3", fonte: "shepherd l.102" },
  { classe: "desempenho", de: "lupita-auditoria", para: "firmina-acoes", o_que: "As não conformidades e as reverificadas", fonte: "shepherd l.104" },
  { classe: "desempenho", de: "lupita-auditoria", para: "estrela-meta", o_que: "A nota por unidade e a tendência", fonte: "shepherd l.105" },
  { classe: "desempenho", de: "estrela-meta", para: "aurora-rotina", o_que: "O ajuste da rotina que move a alavanca (o circuito fecha)", fonte: "shepherd l.107" },
];

// As dependências de uma engrenagem, por classe.
export function dependenciasDe(slug, classe) {
  return DEPENDENCIAS.filter((d) => d.para === slug || (d.para === "*" && slug !== "shepherd" && d.classe === "comecar"))
    .filter((d) => !classe || d.classe === classe);
}

// O que falta para começar ou para conquistar o critério, dado o que existe.
// `tem` é um conjunto (ou array) do que o servidor já conferiu: "cerebro", "marco_zero", "mapa_de_cargos",
// "padrao_aprovado", "auditor_definido" e "criterio:<slug>" para cada conquista.
export function faltaPara(slug, classe, tem) {
  const ja = new Set(tem);
  return dependenciasDe(slug, classe).filter((d) => !ja.has(d.precisa));
}

// O critério para a ovelha ler no prompt: o texto do livro e as partes que ela avalia, uma a uma.
export function criterioMd(slug) {
  const e = ENGRENAGEM[slug];
  if (!e) return "";
  return `Do livro (${e.fonte}), literal: "Só avance quando: ${e.criterio}"
As partes, cada uma avaliada com prova:
${e.partes.map((p) => `- ${p.texto}`).join("\n")}
Em palavras simples, para o dono: ${e.simples}`;
}
