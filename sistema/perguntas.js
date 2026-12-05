// As perguntas da rodada da semana, aprovadas pelo dono (prévia "Perguntas de cada ovelha").
// Saem do livro 2.0: a ordem é a da reunião de cadência (Apêndice II), a montagem vem do
// Plano de 90 dias (Apêndice III) e as perguntas de toda semana vêm das afirmações do
// Diagnóstico da Excelência (Apêndice I), viradas em fatos da semana.
//
// tipo: "opcoes" (um clique; a opção que termina em "…" pede um detalhe) ou "texto".
// prova: depois da resposta, pergunta se o dono viu, ouviu contar ou tem prova.

export const ORDEM = ["shepherd", "aurora-rotina", "mimosa-equipe", "clara-cliente", "firmina-acoes", "dolly-padrao", "lupita-auditoria", "estrela-meta"];

// As semanas do Plano de 90 dias: só um ritmo sugerido. Quem manda é o Critério de Engate.
export const SEMANA_SUGERIDA = {
  shepherd: 0, "aurora-rotina": 1, "mimosa-equipe": 3, "clara-cliente": 5, "firmina-acoes": 7, "dolly-padrao": 9, "lupita-auditoria": 11, "estrela-meta": 13,
};

// O que libera a próxima ovelha, em palavras simples (o Critério de Engate do livro).
export const LIBERA = {
  "aurora-rotina": "Pelo menos 8 de cada 10 tarefas feitas no horário e com prova, sem falhar nenhuma das que não podem falhar, por duas semanas seguidas e sem você precisar lembrar ninguém.",
  "mimosa-equipe": "Toda tarefa importante com um responsável com nome; a equipe ouvida, com a resposta devolvida e a próxima escuta marcada; e qualquer problema que apareceu com alguém resolvendo.",
  "clara-cliente": "Pelo menos 30 respostas de clientes em duas semanas, com os motivos; as reclamações juntadas por assunto; e cada reclamação que pedia conserto com responsável, prazo e resposta ao cliente.",
  "firmina-acoes": "Tudo o que foi combinado numa lista só, cada item com responsável, prazo e a causa do problema; a cobrança feita nas duas semanas; e cada item dado como feito com prova e uma data para conferir se resolveu.",
  "dolly-padrao": "O passo a passo sendo usado no dia a dia; alguém novo conseguiu fazer só com ele, e o que confundiu foi corrigido; e duas pessoas, olhando o mesmo trabalho, chegaram à mesma conclusão.",
  "lupita-auditoria": "Pelo menos duas conferências nos dias marcados; cada coisa que tirou 0 ou 1 virou tarefa com responsável e prazo; e o que já foi corrigido foi conferido de novo.",
  "estrela-meta": "O número anotado todo dia a partir do caixa, do sistema ou da planilha; você sabe hoje se, nesse ritmo, bate a meta; e cada meta tem ao lado a tarefa que mais ajuda a movê-la.",
};

const SIM_NAO_QUAL = ["Não", "Sim, qual…"];

export const PERGUNTAS = {
  shepherd: {
    // A abertura de toda rodada, a partir da segunda (a primeira não tem semana passada).
    abre: [
      { id: "prioridade", texto: "Na semana passada, você escolheu uma coisa como a mais importante: “{prioridade}”. Ela andou?", tipo: "opcoes", opcoes: ["Sim", "Em parte…", "Não, travou em…"], prova: true },
      { id: "reuniao", texto: "A reunião semanal ({reuniao}) aconteceu no dia e na hora combinados?", tipo: "opcoes", opcoes: ["Sim", "Mudou de dia, mas aconteceu", "Não"] },
    ],
  },
  "aurora-rotina": {
    montagem: [
      { id: "lembrar", texto: "O que você vive tendo que lembrar a equipe de fazer? Escreva do jeito que vier.", tipo: "texto" },
      { id: "poucas", texto: "Dessa lista, quais 3 a 5 tarefas de cada função mais ajudam no problema que mais te custa, ou evitam um risco? Poucas, para dar conta.", tipo: "texto", ajuda: "Se preferir, deixe a Aurora sugerir: escreva “sugira você”." },
      { id: "modelo", texto: "Para cada tarefa: quem faz, em que dia, a que horas, e como a gente sabe que foi feita (uma foto, uma marcação, um registro)?", tipo: "texto", ajuda: "Pode deixar em branco o que não souber: a Aurora monta o rascunho e você confirma." },
      { id: "onde", texto: "Onde cada pessoa vai ver a sua tarefa do dia sem ninguém lembrar?", tipo: "opcoes", opcoes: ["Num quadro na parede", "Na agenda do celular", "No sistema da empresa", "Outro…"] },
      { id: "diaria", texto: "Que horário para uma conversa de 15 minutos com a equipe, todo dia?", tipo: "texto", ajuda: "Ex.: 7h30, antes de abrir." },
    ],
    semana: [
      { id: "registro", texto: "Cole o que mostra o que foi feito na semana: o resumo do quadro, da planilha ou do grupo. Quantas tarefas eram, e quantas foram feitas no horário, com prova?", tipo: "texto", prova: true },
      { id: "criticas", texto: "Alguma das tarefas que não podem falhar deixou de ser feita?", tipo: "opcoes", opcoes: SIM_NAO_QUAL, prova: true },
      { id: "lembrete", texto: "Você precisou lembrar alguém para alguma tarefa acontecer?", tipo: "opcoes", opcoes: SIM_NAO_QUAL },
      { id: "diaria", texto: "A conversa de 15 minutos com a equipe aconteceu todos os dias, e terminou com algo decidido?", tipo: "opcoes", opcoes: ["Todos os dias", "Na maioria dos dias", "Poucas vezes", "Não aconteceu"] },
    ],
  },
  "mimosa-equipe": {
    montagem: [
      { id: "donos", texto: "Para cada tarefa importante, quem é o responsável hoje?", tipo: "texto", ajuda: "Uma linha por tarefa: tarefa · quem cuida." },
      { id: "doencas", texto: "Tem alguém que faz tudo sozinho? Tem tarefa que ninguém sabe de quem é? Tem duas pessoas fazendo a mesma coisa?", tipo: "opcoes", opcoes: ["Não", "Sim…"] },
      { id: "tamanho", texto: "Quantas pessoas trabalham com você?", tipo: "texto", ajuda: "Com muita gente, a Mimosa usa a pesquisa sem identificação pelo link; com pouca, prepara uma conversa a sós com cada um." },
      { id: "proxima", texto: "Quando vai ser a próxima vez que a equipe será ouvida?", tipo: "texto", ajuda: "Uma data. Ex.: daqui a 30 dias." },
    ],
    semana: [
      { id: "alerta", texto: "Ao ouvir a equipe, apareceu algum problema? Ele já tem alguém resolvendo, com prazo?", tipo: "opcoes", opcoes: ["Não apareceu nada", "Sim, e já tem responsável", "Sim, e ainda não tem…"] },
      { id: "antes", texto: "Alguém da equipe te contou um problema antes de ele virar uma crise?", tipo: "opcoes", opcoes: ["Sim…", "Não"] },
      { id: "carga", texto: "Alguém está sobrecarregado esta semana?", tipo: "opcoes", opcoes: ["Não", "Sim, onde…"] },
      { id: "conversas", texto: "Com quem você conversou a sós nos últimos 15 dias? Cole o que anotou.", tipo: "texto", ajuda: "O que a equipe diz fica só com você." },
    ],
  },
  "clara-cliente": {
    montagem: [
      { id: "momento", texto: "Em que momento vamos perguntar a opinião do cliente?", tipo: "opcoes", opcoes: ["No balcão, na hora de pagar", "Na entrega", "Depois da compra, por mensagem", "Outro…"] },
      { id: "quem", texto: "A Clara prepara duas perguntas para o cliente, uma nota de 0 a 10 e o motivo, com um QR code e um link. Quem vai olhar as respostas, e quando?", tipo: "texto", ajuda: "O link fica pronto na página da Clara." },
      { id: "canais", texto: "Por onde as reclamações chegam hoje?", tipo: "texto", ajuda: "Ex.: balcão, WhatsApp, Google, telefone." },
    ],
    semana: [
      { id: "outras", texto: "As respostas dos clientes chegaram pelo link. Teve alguma reclamação por outro caminho? Anote aqui.", tipo: "texto", prova: true },
      { id: "retorno", texto: "Quem reclamou e deixou contato recebeu uma resposta?", tipo: "opcoes", opcoes: ["Todos", "Alguns…", "Ninguém ainda", "Ninguém deixou contato"] },
      { id: "direto", texto: "Algum cliente reclamou ou elogiou direto para você?", tipo: "opcoes", opcoes: ["Não", "Sim…"] },
    ],
  },
  "firmina-acoes": {
    montagem: [
      { id: "inventario", texto: "Cole tudo o que ficou combinado e ainda não foi feito: anotações de reunião, caderno, conversas de WhatsApp, o que está só na sua cabeça.", tipo: "texto", ajuda: "Tudo vai para uma lista só, aqui no portal." },
      { id: "gestao", texto: "Qual dia e hora para uma reunião semanal com quem lidera cada área, para cobrar o que foi combinado?", tipo: "texto" },
    ],
    semana: [
      { id: "feitas", texto: "Das tarefas combinadas, quais foram feitas? Qual a prova de cada uma?", tipo: "texto", prova: true, ajuda: "Sem prova, ela continua aberta." },
      { id: "atrasadas", texto: "As atrasadas: o que impediu, que ajuda falta e qual o novo prazo?", tipo: "texto" },
      { id: "voltou", texto: "Algum problema que você achava resolvido voltou a aparecer?", tipo: "opcoes", opcoes: SIM_NAO_QUAL },
    ],
  },
  "dolly-padrao": {
    montagem: [
      { id: "melhor", texto: "Quem faz melhor a tarefa mais importante da empresa? Pelo resultado, não pelo tempo de casa.", tipo: "texto" },
      { id: "extracao", texto: "Peça a essa pessoa para contar, passo a passo, como faz (pode gravar um áudio e transcrever). Cole aqui o que ela contou.", tipo: "texto", ajuda: "A Dolly transforma em um passo a passo que dá para conferir com sim ou não." },
      { id: "novato", texto: "Alguém novo conseguiu fazer só lendo o passo a passo? Onde se enrolou?", tipo: "opcoes", opcoes: ["Ainda não testamos", "Conseguiu", "Se enrolou em…"] },
      { id: "duas", texto: "Duas pessoas conferiram o mesmo trabalho usando o passo a passo. Chegaram à mesma conclusão?", tipo: "opcoes", opcoes: ["Ainda não testamos", "Sim", "Não, em…"] },
    ],
    semana: [
      { id: "melhoria", texto: "Alguém fez de um jeito diferente do passo a passo, e deu certo?", tipo: "opcoes", opcoes: ["Não", "Sim, o quê…"] },
      { id: "terceira", texto: "Que decisão você teve que tomar de novo, pela terceira vez, para pessoas diferentes?", tipo: "texto" },
      { id: "uso", texto: "O passo a passo está sendo usado no dia a dia?", tipo: "opcoes", opcoes: ["Sim", "Em parte…", "Não"], prova: true },
    ],
  },
  "lupita-auditoria": {
    montagem: [
      { id: "quem", texto: "Quem vai conferir se o passo a passo está sendo seguido? Não pode ser quem faz a tarefa.", tipo: "texto" },
      { id: "quando", texto: "Em que dias e com que frequência?", tipo: "texto", ajuda: "A Lupita monta a lista de conferência com nota 0 (não fez), 1 (fez em parte) ou 3 (fez completo)." },
    ],
    semana: [
      { id: "notas", texto: "Cole as notas das conferências da semana: item por item, 0, 1 ou 3, e o que a foto mostrou.", tipo: "texto", prova: true },
      { id: "reconferiu", texto: "O que foi corrigido foi conferido de novo, para ver se ficou certo?", tipo: "opcoes", opcoes: ["Sim", "Não", "Não tinha nada para reconferir"] },
      { id: "viu", texto: "Você viu com os próprios olhos alguma coisa fora do combinado?", tipo: "opcoes", opcoes: ["Não", "Sim, o quê…"] },
    ],
  },
  "estrela-meta": {
    montagem: [
      { id: "meta", texto: "Qual é a meta? Só uma: o número que você quer mudar, quanto ele está hoje (tirado de um registro), quem responde por ele e até quando.", tipo: "texto" },
      { id: "certa", texto: "Se a equipe bater essa meta do jeito mais fácil possível, o cliente sai ganhando? Ou dá para bater a meta prejudicando o cliente?", tipo: "texto" },
      { id: "alavanca", texto: "Qual tarefa do dia a dia, passo a passo ou ação mais ajuda a mover esse número?", tipo: "texto" },
      { id: "fonte", texto: "De onde sai o número de cada dia (caixa, sistema ou planilha)? Quem anota, e a que horas?", tipo: "texto" },
    ],
    semana: [
      { id: "lancado", texto: "O número de cada dia foi anotado todos os dias? Cole os números da semana.", tipo: "texto", prova: true },
      { id: "alavanca", texto: "A tarefa que mais ajuda a meta foi feita esta semana?", tipo: "opcoes", opcoes: ["Sim", "Em parte…", "Não"], prova: true },
    ],
  },
};

// "Não sei", de dois jeitos:
// - a pergunta é de quem está no dia a dia: o dono ganha uma mensagem pronta, escrita para quem vai
//   receber (a pergunta da rodada fala com o dono e, copiada, não faria sentido para a equipe);
// - a pergunta é uma decisão do dono: não há a quem perguntar; a ovelha sugere e o dono confirma.
const PARA_QUEM_SABE = {
  "shepherd/prioridade": "Nesta semana, a gente combinou que o mais importante era “{prioridade}”. Andou? O que foi feito e o que travou?",
  "shepherd/reuniao": "A nossa reunião semanal aconteceu nesta semana, no dia e na hora combinados?",
  "aurora-rotina/lembrar": "O que você vê a equipe esquecendo de fazer, que alguém sempre precisa lembrar?",
  "aurora-rotina/modelo": "Nas tarefas principais da sua área: quem faz, em que dia, a que horas, e como dá para saber que foi feita (uma foto, uma marcação, um registro)?",
  "aurora-rotina/registro": "Me manda o resumo da semana do quadro (ou da planilha, ou do grupo): quantas tarefas eram, e quantas foram feitas no horário, com foto ou marcação?",
  "aurora-rotina/criticas": "Nesta semana, alguma das tarefas que não podem falhar deixou de ser feita? Qual?",
  "aurora-rotina/lembrete": "Nesta semana, você precisou lembrar alguém para alguma tarefa acontecer? Qual?",
  "aurora-rotina/diaria": "A conversa de 15 minutos com a equipe aconteceu todos os dias nesta semana? Terminou com alguma coisa decidida?",
  "mimosa-equipe/donos": "Nas tarefas importantes da sua área, quem é o responsável por cada uma hoje? Uma linha por tarefa: a tarefa e quem cuida.",
  "mimosa-equipe/doencas": "Na sua área, tem alguém que faz tudo sozinho? Tem tarefa que ninguém sabe de quem é? Ou duas pessoas fazendo a mesma coisa?",
  "mimosa-equipe/tamanho": "Quantas pessoas trabalham com a gente hoje, contando todo mundo?",
  "mimosa-equipe/alerta": "Apareceu algum problema com a equipe nesta semana? Se apareceu, alguém já está resolvendo, e até quando?",
  "mimosa-equipe/antes": "Alguém da equipe te contou um problema nesta semana, antes de ele virar crise? Qual?",
  "mimosa-equipe/carga": "Tem alguém sobrecarregado nesta semana? Onde?",
  "clara-cliente/canais": "Por onde chegam as reclamações dos clientes hoje? Balcão, WhatsApp, Google, telefone, outro?",
  "clara-cliente/outras": "Nesta semana, chegou alguma reclamação de cliente por outro caminho (balcão, WhatsApp, Google, telefone)? Qual?",
  "clara-cliente/retorno": "Os clientes que reclamaram e deixaram contato receberam uma resposta nossa?",
  "clara-cliente/direto": "Algum cliente reclamou ou elogiou direto para você nesta semana? O que disse?",
  "firmina-acoes/inventario": "O que ficou combinado com você e ainda não foi feito? Pode mandar tudo, do jeito que estiver anotado.",
  "firmina-acoes/feitas": "Das tarefas combinadas com você, quais foram feitas nesta semana? Me manda a prova de cada uma (uma foto, um registro).",
  "firmina-acoes/atrasadas": "Das tarefas combinadas com você que atrasaram: o que impediu, que ajuda falta e qual o novo prazo?",
  "firmina-acoes/voltou": "Algum problema que a gente achava resolvido voltou a aparecer nesta semana? Qual?",
  "dolly-padrao/melhor": "Na sua opinião, quem faz melhor a tarefa mais importante daqui? Pelo resultado, não pelo tempo de casa.",
  "dolly-padrao/extracao": "Você pode me contar, passo a passo, como você faz essa tarefa? Pode ser por áudio.",
  "dolly-padrao/novato": "Você conseguiu fazer a tarefa só lendo o passo a passo? Em que ponto se enrolou?",
  "dolly-padrao/duas": "Vocês conferiram o mesmo trabalho usando o passo a passo. Chegaram à mesma conclusão? Onde deu diferente?",
  "dolly-padrao/melhoria": "Nesta semana, alguém fez de um jeito diferente do passo a passo, e deu certo? O quê?",
  "dolly-padrao/terceira": "O que você precisou me perguntar mais de uma vez nas últimas semanas, que poderia virar uma regra escrita?",
  "dolly-padrao/uso": "O passo a passo está sendo usado no dia a dia? Me manda uma foto ou um registro de quando foi usado.",
  "lupita-auditoria/notas": "Me manda as notas das conferências da semana: item por item, 0 (não fez), 1 (fez em parte) ou 3 (fez completo), com as fotos.",
  "lupita-auditoria/reconferiu": "O que foi corrigido depois da conferência foi conferido de novo, para ver se ficou certo?",
  "lupita-auditoria/viu": "Nas conferências desta semana, você viu alguma coisa fora do combinado? O quê?",
  "estrela-meta/fonte": "De onde sai o número de cada dia (caixa, sistema ou planilha)? Quem anota, e a que horas?",
  "estrela-meta/lancado": "Me manda os números de cada dia desta semana, do jeito que foram anotados.",
  "estrela-meta/alavanca": "A tarefa que mais ajuda na nossa meta foi feita nesta semana? Me manda a prova.",
};
// As decisões do dono: no "Não sei", a ovelha sugere na entrega e o dono confirma.
const A_OVELHA_SUGERE = new Set([
  "aurora-rotina/poucas", "aurora-rotina/modelo", "aurora-rotina/onde", "mimosa-equipe/proxima", "mimosa-equipe/conversas",
  "clara-cliente/momento", "clara-cliente/quem", "firmina-acoes/gestao", "lupita-auditoria/quem", "lupita-auditoria/quando",
  "estrela-meta/meta", "estrela-meta/certa",
]);
// Perguntas de montagem que não são decisão, mas que a ovelha consegue rascunhar para o dono conferir.
const RASCUNHO = new Set(["aurora-rotina/lembrar", "mimosa-equipe/donos", "clara-cliente/canais", "estrela-meta/fonte"]);
// A diária da Aurora existe nas duas fases: na montagem é uma decisão (que horário), toda semana é um fato.
// A alavanca da Estrela também: na montagem é decisão, toda semana é fato.
for (const [agente, fases] of Object.entries(PERGUNTAS))
  for (const [fase, lista] of Object.entries(fases))
    for (const p of lista) {
      const k = `${agente}/${p.id}`;
      const decisao = A_OVELHA_SUGERE.has(k) || (fase === "montagem" && ["aurora-rotina/diaria", "estrela-meta/alavanca"].includes(k));
      if (decisao) p.sugere = true;
      else p.pergunte = PARA_QUEM_SABE[k];
      // A ovelha adianta uma sugestão ao abrir a rodada: nas decisões do dono e nas perguntas
      // de montagem que dá para rascunhar a partir da empresa, do ponto de partida e do Diagnóstico.
      // Os fatos da semana (o que aconteceu, os números) continuam sendo perguntados.
      if (fase === "montagem" && (decisao || RASCUNHO.has(k))) p.rascunho = true;
    }

// A pergunta pronta para o dono mandar a quem sabe. Numa decisão do dono, não há mensagem: a ovelha sugere.
export function paraQuemSabe(p) {
  if (p.sugere) return null;
  const texto = (p.pergunte || p.texto).replace(/\{[^}]+\}/g, "").replace(/“\s*”/g, "o que a gente combinou").replace(/\s+/g, " ").trim();
  return `Oi! Uma ajuda rápida para a nossa reunião da semana: ${texto} Pode me responder até hoje à tarde? Obrigado!`;
}
