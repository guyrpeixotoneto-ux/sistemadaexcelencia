// Conteúdo do portal: lido das skills fechadas (../skills), da tabela dos 90
// dias do Shepherd, dos materiais (./materiais) e do pacote (./arquivos).
// Nada aqui é inventado à parte: o que o cliente vê é o que a skill diz.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
export const SKILLS = process.env.SKILLS_DIR || join(AQUI, "..", "skills");
export const MATERIAIS = join(AQUI, "materiais");
export const PACOTE = join(AQUI, "arquivos", "rebanho-shepherd-v1.1");
export const VERSAO = "v1.1";

// A ordem do rebanho e o que não está escrito na skill: cor, imagem, materiais.
const REBANHO = [
  { slug: "shepherd", nome: "Shepherd", engrenagem: "Orquestrador", cor: "#211c63", tom: "#ece8ff",
    imagem: "shepherd.webp", materiais: ["02", "03", "04", "06"], modelos: ["Modelo 04"], semana: "0" },
  { slug: "aurora-rotina", nome: "Aurora", engrenagem: "Rotina", cor: "#6d4bd8", tom: "#efeafd",
    imagem: "aurora-rotina.webp", materiais: ["01"], modelos: [], semana: "1–2" },
  { slug: "mimosa-equipe", nome: "Mimosa", engrenagem: "Equipe", cor: "#2f6fe0", tom: "#e8f0fd",
    imagem: "mimosa-equipe.webp", materiais: ["08"], modelos: ["modelo-08"], semana: "3–4" },
  { slug: "clara-cliente", nome: "Clara", engrenagem: "Cliente", cor: "#d9434f", tom: "#fdecee",
    imagem: "clara-cliente.webp", materiais: ["09"], modelos: ["modelo-09"], semana: "5–6" },
  { slug: "firmina-acoes", nome: "Firmina", engrenagem: "Ações", cor: "#e07a1f", tom: "#fdf1e6",
    imagem: "firmina-acoes.webp", materiais: ["10", "04"], modelos: ["modelo-10"], semana: "7–8" },
  { slug: "dolly-padrao", nome: "Dolly", engrenagem: "Padrão", cor: "#1f9d6b", tom: "#e6f6ef",
    imagem: "dolly-padrao.webp", materiais: ["05", "07"], modelos: ["modelo-05", "modelo-07", "Modelo 07"], semana: "9–10" },
  { slug: "lupita-auditoria", nome: "Lupita", engrenagem: "Auditoria", cor: "#11838f", tom: "#e4f4f5",
    imagem: "lupita-auditoria.webp", materiais: ["11"], modelos: ["modelo-11"], semana: "11–12" },
  { slug: "estrela-meta", nome: "Estrela", engrenagem: "Meta", cor: "#c23a8f", tom: "#fbe9f4",
    imagem: "estrela-meta.webp", materiais: ["12"], modelos: ["modelo-12"], semana: "13+" },
];

// Os materiais do Drive (pasta "Método da Excelência"), na versão em vigor.
export const MATERIAIS_LISTA = [
  { n: "01", arquivo: "material-01-rotinas.pdf", titulo: "Rotinas ilimitadas com o Claude", agente: "aurora-rotina" },
  { n: "02", arquivo: "material-02-semana-do-dono.pdf", titulo: "A semana do dono em 5 ritos", agente: "shepherd" },
  { n: "03", arquivo: "material-03-time-de-gestao.pdf", titulo: "Um time de gestão dentro do Claude", agente: "shepherd" },
  { n: "04", arquivo: "material-04-circuito.pdf", titulo: "5 agentes, 1 circuito.", agente: "shepherd", versao: "v2" },
  { n: "05", arquivo: "material-05-padrao.pdf", titulo: "Grave. Mande. Padronize.", agente: "dolly-padrao", versao: "v2" },
  { n: "06", arquivo: "material-06-motor-90-dias.pdf", titulo: "O Motor em 90 dias com IA", agente: "shepherd" },
  { n: "07", arquivo: "material-07-lugares.pdf", titulo: "Um padrão, todos os lugares.", agente: "dolly-padrao", versao: "v2" },
  { n: "08", arquivo: "material-08-mimosa.pdf", titulo: "Ouça o time. Decida com fato.", agente: "mimosa-equipe" },
  { n: "09", arquivo: "material-09-clara.pdf", titulo: "Escute quem vai embora calado.", agente: "clara-cliente" },
  { n: "10", arquivo: "material-10-firmina.pdf", titulo: "Quem, e até quando?", agente: "firmina-acoes" },
  { n: "11", arquivo: "material-11-lupita.pdf", titulo: "Cadê a prova?", agente: "lupita-auditoria" },
  { n: "12", arquivo: "material-12-estrela.pdf", titulo: "No ritmo de hoje, a gente bate?", agente: "estrela-meta" },
];

// Os prompts do Primeiro Teste: escritos à mão, a partir das funções de cada skill.
const PRIMEIRO_TESTE = {
  "shepherd": [
    ["Montar o cérebro", "Shepherd, vamos começar. Monta o cérebro da empresa comigo."],
    ["Saber onde o Motor está", "Shepherd, em que ponto o Motor está e qual é a próxima ovelha? Me mostra o critério de engate da engrenagem atual."],
    ["Rodar a semana", "Shepherd, roda a semana do circuito. Hoje é segunda: o que entra hoje e quem prepara?"],
  ],
  "aurora-rotina": [
    ["Da lista à rotina", "Aurora, vou te despejar tudo o que eu vivo lembrando a equipe de fazer: [cole a lista, do jeito que vier]. Separa o que é sussurro e o que é grito e transforma os sussurros em rotinas."],
    ["Aderência da semana", "Aurora, estes são os registros das rotinas da semana: [cole a planilha ou o print]. Calcula a aderência com prova e me diz os desvios que vão para a Firmina."],
    ["A reunião diária", "Aurora, prepara a pauta da reunião diária de amanhã (15 minutos) com o que está aberto."],
  ],
  "mimosa-equipe": [
    ["Mapa das cadeiras", "Mimosa, monta o mapa das cadeiras com o que está no cérebro e me diz quais processos críticos estão sem dono."],
    ["A primeira escuta", "Mimosa, prepara a primeira escuta da equipe: as perguntas, como aplicar sem expor ninguém e como devolver o resultado ao time."],
    ["O um a um", "Mimosa, prepara o um a um desta quinzena com o [cargo]. O que eu pergunto e o que eu registro?"],
  ],
  "clara-cliente": [
    ["Quem servimos", "Clara, me ajuda a escrever quem servimos e a promessa que entregamos igual todos os dias."],
    ["A pergunta no ponto", "Clara, onde e como a gente faz a pergunta de recomendação no ponto, para colher pelo menos 30 respostas em duas semanas?"],
    ["O registro da voz", "Clara, estas são as reclamações do mês: [cole]. Agrupa por tema, separa o que é falha de sistema e me diz o que vira ação."],
  ],
  "firmina-acoes": [
    ["O lugar único", "Firmina, junta tudo o que está aberto: [cole o caderno, o grupo e as planilhas]. Monta o lugar único com dono, prazo e prova."],
    ["A ação que não anda", "Firmina, esta ação já foi remarcada três vezes: [cole a ação]. Por que ela não anda?"],
    ["A reunião de gestão", "Firmina, prepara a pauta da reunião de gestão desta semana, começando pelas críticas e atrasadas, e as mensagens de cobrança para cada dono."],
  ],
  "dolly-padrao": [
    ["A fila dos padrões", "Dolly, monta a fila dos padrões pelos Dois Books: o que mais dói e quem sabe fazer hoje."],
    ["A extração", "Dolly, vou te mandar a transcrição de [quem sabe] fazendo [processo] em dois dias diferentes: [cole]. Extrai o padrão no Modelo de Padrão."],
    ["Os dois testes", "Dolly, aplica os dois testes neste padrão antes de eu distribuir: [cole o padrão]."],
  ],
  "lupita-auditoria": [
    ["O checklist 0-1-3", "Lupita, monta o checklist 0-1-3 do [processo] a partir do padrão aprovado: [cole o padrão]."],
    ["A conta sem arredondar", "Lupita, estas são as notas da ronda de hoje, com as provas: [cole]. Faz a conta sem arredondar e me diz o que virou não conformidade."],
    ["O rito do mês", "Lupita, prepara o rito mensal de auditoria (90 minutos) com o placar por unidade e as reverificações vencidas."],
  ],
  "estrela-meta": [
    ["O Teste da Ordem", "Estrela, quero bater [a meta]. Faz o Teste da Ordem antes de eu cobrar alguém."],
    ["O desdobramento", "Estrela, desdobra esta meta até o número de hoje, com uma alavanca ao lado de cada número: [a meta e o prazo]."],
    ["No ritmo de hoje", "Estrela, no ritmo de hoje a gente bate? O realizado até aqui é: [cole os registros]."],
  ],
};

const ler = (p) => readFileSync(p, "utf-8");

// Divide um markdown nas seções de um nível ("## "), sem cair dentro de blocos de código.
function secoes(md, nivel = 2) {
  const marca = "#".repeat(nivel) + " ";
  const out = [];
  let atual = { titulo: null, linhas: [] };
  let codigo = false;
  for (const ln of md.split("\n")) {
    if (ln.startsWith("```")) codigo = !codigo;
    if (!codigo && ln.startsWith(marca)) {
      out.push(atual);
      atual = { titulo: ln.slice(marca.length).trim(), linhas: [] };
    } else atual.linhas.push(ln);
  }
  out.push(atual);
  return out.map((s) => ({ titulo: s.titulo, md: s.linhas.join("\n").trim() }));
}

const itens = (md) =>
  md.split(/\n(?=- )/).filter((l) => l.startsWith("- ")).map((l) => l.slice(2).replace(/\n\s+/g, " ").trim());

function tabela(md, cabecalho) {
  const linhas = md.split("\n");
  const i = linhas.findIndex((l) => l.startsWith("|") && l.includes(cabecalho));
  if (i < 0) return [];
  const out = [];
  for (const l of linhas.slice(i + 2)) {
    if (!l.startsWith("|")) break;
    out.push(l.slice(1, -1).split("|").map((c) => c.trim()));
  }
  return out;
}

const semMd = (s) => s.replace(/\*\*|`|\*/g, "").trim();

function carregaAgente(base, i, shepherdMd) {
  const pasta = join(SKILLS, base.slug);
  const skill = ler(join(pasta, "SKILL.md"));
  const fm = skill.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
  const corpo = skill.slice(fm[0].length);
  const partes = secoes(corpo, 2);
  const topo = partes[0].md;
  const titulo = (topo.match(/^# (.+)$/m) || [, base.nome])[1];
  const intro = topo.replace(/^# .+$/m, "").trim();
  const sec = (re) => partes.find((p) => p.titulo && re.test(p.titulo));

  // Arquitetura: as funções da ovelha; no Shepherd, as seções numeradas.
  const funcoes = partes
    .filter((p) => p.titulo && (/^Função \d/.test(p.titulo) || (base.slug === "shepherd" && /^\d\. /.test(p.titulo))))
    .map((p) => {
      const m = p.titulo.match(/^(?:Função )?(\d+)\.? ?·? ?(.+)$/);
      const nome = m ? m[2].replace(/^· /, "") : p.titulo;
      const sub = nome.match(/\((.+)\)$/);
      const subs = secoes(p.md, 3).filter((s) => s.titulo).map((s) => s.titulo);
      const primeiro = p.md.split(/\n\n/).find((b) => b.trim() && !b.startsWith("#") && !b.startsWith("|") && !b.startsWith("```")) || "";
      return { n: m ? m[1] : "", titulo: nome.replace(/ \(.+\)$/, ""), subtitulo: sub ? sub[1] : "", resumo: primeiro, md: p.md, subs };
    });

  const venenos = sec(/^Os venenos/);
  const regras = sec(/^(Regras|\d\. Regras do rebanho)/);
  const entrega = sec(/^Entrega para o próximo/);
  const antes = sec(/^(Antes de começar|1\. Ao ser chamado)/);
  const conceitos = sec(/^(Os conceitos|Captar, agir|Ouvir, construir|De onde v)/);
  const quando = sec(/^Quando cada função entra/);

  const noventa = tabela(shepherdMd, "Critério de engate").find((r) => semMd(r[2]) === base.nome);
  const rebanho = tabela(shepherdMd, "A pessoa que ela substitui").find((r) => semMd(r[1]).startsWith(base.nome));
  const entregas = tabela(shepherdMd, "O que vai, no formato da ovelha");
  const consome = entregas.filter((r) => r[1].split(" · ").includes(base.nome)).map((r) => ({ de: r[0], o_que: semMd(r[2]) }));
  const entrega_para = entregas.filter((r) => r[0] === base.nome).map((r) => ({ para: r[1], o_que: semMd(r[2]) }));

  const exemploP = join(pasta, "exemplo-padaria-trigo-bom.md");
  const rodape = skill.trim().split("\n").slice(-3).join(" ");
  const fechada = /fechada em (\d\d\/\d\d\/\d{4})/.exec(rodape);

  const desc = fm[2].trim();
  const use = desc.match(/Use quando (.+)$/);
  return {
    ...base,
    numero: String(i).padStart(2, "0"),
    titulo,
    descricao: desc,
    use_quando: use ? "Use quando " + use[1] : "",
    o_que_faz: desc.replace(/ Use quando .+$/, "").replace(/^.*?\)\. /, ""),
    intro,
    antes: antes ? antes.md : "",
    conceitos: conceitos ? { titulo: conceitos.titulo, md: conceitos.md } : null,
    quando: quando ? quando.md : "",
    funcoes,
    venenos: venenos ? itens(venenos.md) : [],
    regras: regras ? itens(regras.md) : [],
    entrega: entrega ? entrega.md : "",
    pessoa: rebanho ? rebanho[3] : "o pastor do rebanho",
    chame_quando: rebanho ? rebanho[4] : "não souber qual ovelha chamar, ou para começar o método",
    rito: rebanho ? rebanho[5] : "Reunião de cadência (semanal)",
    criterio: noventa ? semMd(noventa[3]) : "",
    sinal: noventa ? semMd(noventa[4]) : "",
    consome, entrega_para,
    status_skill: fechada ? `Fechada em ${fechada[1]}` : "Aguardando o “pode fechar”",
    versao: VERSAO,
    skill,
    arquivos_extra: readdirSync(pasta).filter((f) => f.endsWith(".md") && f !== "SKILL.md" && !f.startsWith("exemplo")),
    exemplo: existsSync(exemploP) ? ler(exemploP) : "",
    primeiro_teste: (PRIMEIRO_TESTE[base.slug] || []).map(([titulo, prompt]) => ({ titulo, prompt })),
    zip: `${String(i).padStart(2, "0")}-${base.slug}.zip`,
  };
}

const NOMES_MODELOS = {
  "modelo-05": "Padrão com a régua 0-1-3", "modelo-07": "Checklist do turno", "modelo-08": "Mapa das cadeiras",
  "modelo-09": "Registro da voz do cliente", "modelo-10": "Registro de ações", "modelo-11": "Checklist de auditoria 0-1-3",
  "modelo-12": "Painel da meta",
};

function carregaModelos() {
  const pasta = join(PACOTE, "modelos");
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta).sort().map((f) => {
    const n = (f.match(/odelo[- ](\d\d)/) || [])[1];
    const titulo = NOMES_MODELOS[f.slice(0, 9)] || f.replace(/\.(xlsx|pdf)$/, "").replace(/^Modelo \d\d · /, "");
    return { arquivo: f, n, titulo,
      tipo: f.endsWith(".pdf") ? "PDF para imprimir" : "Planilha", kb: Math.round(statSync(join(pasta, f)).size / 1024) };
  });
}

export function carregaTudo() {
  const shepherdMd = ler(join(SKILLS, "shepherd", "SKILL.md"));
  const agentes = REBANHO.map((b, i) => carregaAgente(b, i, shepherdMd));
  const modelos = carregaModelos();
  const materiais = MATERIAIS_LISTA.filter((m) => existsSync(join(MATERIAIS, m.arquivo))).map((m) => ({
    ...m, paginas: null, kb: Math.round(statSync(join(MATERIAIS, m.arquivo)).size / 1024),
    capa: `/capas/${m.arquivo.replace(".pdf", ".webp")}`,
  }));
  for (const a of agentes) {
    a.materiais_lista = materiais.filter((m) => a.materiais.includes(m.n));
    a.modelos_lista = modelos.filter((m) => a.modelos.some((p) => m.arquivo.startsWith(p)));
  }
  const cerebroGuia = ler(join(SKILLS, "shepherd", "cerebro.md"));
  return { agentes, materiais, modelos, cerebroGuia };
}

// ---------- O cérebro (a Inicialização) ----------
// Os 6 blocos da entrevista do Shepherd (skills/shepherd/cerebro.md), campo a campo.
// Perguntas em linguagem simples. "basico" são as 5 que liberam o Shepherd; os blocos "opcional" dá para pular.
// Os ids não mudam: são as chaves do que já está salvo.
export const CEREBRO_BLOCOS = [
  { id: "negocio", n: "01", titulo: "Negócio", ajuda: "Comece pelo simples: o nome e o que vocês fazem. O resto pode ficar para depois.", campos: [
    { id: "empresa", rotulo: "Como a empresa se chama?", tipo: "linha", basico: true, exemplo: "Padaria Trigo Bom" },
    { id: "o_que_fazemos", rotulo: "O que a empresa faz, em uma frase?", basico: true, exemplo: "Padaria de bairro com café, salão e encomendas." },
    { id: "unidades_turnos", rotulo: "Quantas lojas ou unidades, e em que horários?", tipo: "linha", exemplo: "2 lojas (Centro e Jardim), das 6h às 21h" },
    { id: "faturamento", rotulo: "Quanto a empresa fatura por mês, mais ou menos?", tipo: "linha", exemplo: "R$ 280 mil", dica: "Um valor aproximado já ajuda. Só os seus agentes leem esse número." },
    { id: "diferencial", rotulo: "Por que o cliente escolhe vocês e não o concorrente?", exemplo: "Pão saindo do forno de hora em hora." },
  ]},
  { id: "cliente", n: "02", titulo: "Cliente", ajuda: "Pense no cliente que mais traz resultado, não em “todo mundo”.", campos: [
    { id: "quem_servimos", rotulo: "Quem é o cliente que mais traz resultado?", basico: true, exemplo: "Famílias do bairro que compram no café da manhã." },
    { id: "promessa", rotulo: "O que vocês prometem entregar igual, todo dia?", basico: true, exemplo: "Pão quente e atendimento em até 3 minutos." },
    { id: "como_ouvimos", rotulo: "Como vocês ficam sabendo o que o cliente acha?", exemplo: "Avaliações no Google e mensagens no WhatsApp." },
    { id: "reclamacoes", rotulo: "Do que o cliente mais reclama?", exemplo: "Fila no balcão às 7h; pão acabando no fim da tarde." },
  ]},
  { id: "equipe", n: "03", titulo: "Equipe", ajuda: "Quem trabalha com você e o que cada um garante. Se uma pessoa faz duas coisas, use uma linha para cada.", campos: [
    { id: "cadeiras", rotulo: "Quem trabalha com você e o que cada um faz?", tipo: "lista", basico: true, item: "pessoa", partes: ["Cargo", "Quem ocupa", "O que essa pessoa garante"],
      exemplo: "Gerente da loja · Marina · a loja abre e fecha no padrão",
      sugestoes: [["Gerente", "", "a loja funciona no padrão"], ["Vendedor", "", "o cliente sai atendido"], ["Atendente", "", "atendimento em até 3 minutos"], ["Caixa", "", "o caixa fecha sem diferença"],
        ["Financeiro", "", "as contas pagas em dia"], ["Compras", "", "não falta produto"], ["Produção", "", "o produto sai no ponto"]] },
    { id: "valores", rotulo: "O que não se negocia aqui dentro?", tipo: "lista", item: "valor", partes: ["Valor", "Como isso aparece no dia a dia"],
      exemplo: "Capricho · o balcão é limpo antes de qualquer cliente entrar",
      sugestoes: [["Pontualidade", "a loja abre no horário, todo dia"], ["Capricho", "o balcão é limpo antes de qualquer cliente entrar"], ["Respeito ao cliente", "ninguém fica sem resposta"],
        ["Honestidade", "o erro é contado na hora"], ["Dono do problema", "quem vê o problema resolve ou avisa"]] },
  ]},
  { id: "operacao", n: "04", titulo: "Operação", opcional: true, ajuda: "O que acontece no dia a dia. Se não souber agora, pule: a Aurora e a Dolly perguntam quando chegar a vez delas.", campos: [
    { id: "processos_criticos", rotulo: "O que, se der errado, estraga o dia?", tipo: "lista", item: "processo", partes: ["O que é", "Quem cuida"], exemplo: "Fornada da manhã · Padeiro-chefe",
      sugestoes: [["Abertura da loja", "Gerente"], ["Fechamento do caixa", "Caixa"], ["Compras", "Compras"], ["Entregas", "Entregador"], ["Atendimento", "Atendente"]] },
    { id: "rotinas", rotulo: "O que já é feito todo dia ou toda semana, sem você precisar mandar?", tipo: "lista", item: "rotina", exemplo: "Conferência do caixa no fechamento" },
    { id: "padroes", rotulo: "Tem algo escrito de como fazer? (receita, checklist, manual)", tipo: "lista", item: "padrão", exemplo: "Receita padrão do pão francês" },
    { id: "auditorias", rotulo: "Como você confere se o trabalho foi bem feito?", tipo: "lista", item: "conferência", exemplo: "O gerente olha a vitrine às 10h" },
  ]},
  { id: "numeros", n: "05", titulo: "Números", opcional: true, ajuda: "Os números que você olha para saber se o mês foi bom. Não sabe a meta? Deixe em branco: a Estrela ajuda a definir.", campos: [
    { id: "indicadores", rotulo: "Quais números você olha para saber se o mês foi bom?", tipo: "lista", item: "número", partes: ["Número", "Onde você quer chegar", "Onde você vê esse número"],
      exemplo: "Faturamento · R$ 300 mil por mês · sistema do caixa",
      sugestoes: [["Faturamento", "R$ 300 mil por mês", "sistema do caixa"], ["Ticket médio", "R$ 45 por cliente", "sistema do caixa"], ["Margem", "20% de lucro", "contador ou DRE"],
        ["Despesas", "até R$ 200 mil por mês", "extrato do banco"], ["Inadimplência", "até 2% das vendas", "contas a receber"], ["Clientes novos", "30 por mês", "cadastro de clientes"]] },
  ]},
  { id: "dono", n: "06", titulo: "Dono", opcional: true, ajuda: "O que ainda depende de você. É o que o Shepherd vai tirar das suas costas.", campos: [
    { id: "so_dono", rotulo: "O que hoje só você resolve?", tipo: "lista", item: "item", exemplo: "Aprovar compras acima de R$ 2 mil",
      sugestoes: [["Aprovar compras"], ["Resolver reclamação de cliente"], ["Fazer a escala"], ["Pagar as contas"], ["Contratar e demitir"]] },
    { id: "trinta_dias", rotulo: "Se você sumisse por 30 dias, o que quebraria primeiro?", exemplo: "Ninguém faria as compras e o caixa não fecharia." },
  ]},
];

export const CAMPOS = CEREBRO_BLOCOS.flatMap((b) => b.campos.map((c) => ({ ...c, bloco: b.id })));
export const variavel = (id) => "{{" + id.toUpperCase() + "}}";
// As 5 perguntas básicas que liberam o Shepherd.
export const MINIMO = CAMPOS.filter((c) => c.basico).map((c) => c.id);
// "Não sei ainda": o dono marcou que não sabe. Não é pendência; o agente ajuda a definir.
export const NAO_SEI = "NÃO SEI AINDA";
const NAO_SEI_MD = "NÃO SEI AINDA (o dono ainda não sabe: ajude a definir antes de usar)";

const P = "PREENCHER";
const val = (d, id) => (d && typeof d[id] === "string" && d[id].trim()) || "";
const lista = (d, id) => {
  const v = val(d, id);
  if (v === NAO_SEI) return "- " + NAO_SEI_MD;
  return v ? v.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => "- " + l).join("\n") : "- " + P;
};

// Quem conversa com as ovelhas no portal (o dono logado). Chame-o por este nome: as pessoas citadas
// no cérebro (CEO, sócios, equipe) são outras, mesmo quando o dono não é o CEO.
const quemFala = (d) => {
  const nome = String(d?.__quem || "").trim();
  if (!nome) return "";
  const primeiro = nome.split(/\s+/)[0];
  return `\n**Quem está conversando com você no portal:** ${nome}. Chame pelo nome (${primeiro}). As pessoas citadas abaixo (CEO, sócios, equipe) são outras pessoas: não chame quem fala com você pelo nome delas.\n`;
};

// Escreve o CEREBRO.md no formato da skill do Shepherd (7 seções), com PREENCHER onde faltar.
export function cerebroMd(d, versao = 1, data = new Date()) {
  const v = (id) => (val(d, id) === NAO_SEI ? NAO_SEI_MD : val(d, id) || P);
  const hoje = data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return `# CEREBRO.md · ${v("empresa")}
Versão v${versao} · ${hoje} · montado em Minha empresa, no portal do rebanho
${quemFala(d)}
## 1. Quem somos
- **O que fazemos:** ${v("o_que_fazemos")}
- **Unidades e turnos:** ${v("unidades_turnos")}
- **Faturamento aproximado:** ${v("faturamento")}
- **O que nos diferencia:** ${v("diferencial")}

## 2. Cliente
- **Quem servimos:** ${v("quem_servimos")}
- **Promessa:** ${v("promessa")}
- **Como ouvimos:** ${v("como_ouvimos")}
- **O que o cliente nos ensinou (reclamações que se repetem):** ${v("reclamacoes")}

## 3. Equipe
**Mapa de cadeiras** (cargo · quem ocupa · missão)
${lista(d, "cadeiras")}

**Valores em comportamento**
${lista(d, "valores")}

## 4. Operação
**Processos críticos**
${lista(d, "processos_criticos")}

**Rotinas ativas** (tarefa · cargo · dia e hora · evidência)
${lista(d, "rotinas")}

**Padrões escritos** (processo · versão · data)
${lista(d, "padroes")}

**Auditorias** (o que · frequência · quem audita)
${lista(d, "auditorias")}

## 5. Números
(indicador · meta · fonte · alavanca · dono)
${lista(d, "indicadores")}

## 6. Dependências do dono
${lista(d, "so_dono")}
- **O que quebraria em 30 dias sem o dono:** ${v("trinta_dias")}

## 7. Regras gerais
As regras do rebanho (§8 da skill do Shepherd): uma ovelha por vez, com permissão;
nenhum número inventado (onde falta dado, PREENCHER e pergunta; onde está
NÃO SEI AINDA, ajuda o dono a definir antes de usar); o dono aprova
cada entrega antes de seguir; a entrega de uma ovelha é a entrada da próxima.
`;
}

export const pendentes = (d) => CAMPOS.filter((c) => !val(d, c.id)).map((c) => ({ id: c.id, rotulo: c.rotulo, bloco: c.bloco, variavel: variavel(c.id) }));

// As etapas de "Como Instalar" (Claude.ai), as mesmas para todo agente; o texto muda pelo agente.
export function etapas(a) {
  const ovelha = a.slug !== "shepherd";
  const de = ovelha ? "da " + a.nome : "do Shepherd";
  return [
    { id: "abrir", titulo: "Abra o Claude", texto: "Entre em claude.ai. Em Configurações › Recursos, ligue “Criar e editar arquivos”: é o que deixa o Claude usar as skills. O botão abaixo abre direto nessa tela.",
      dica: "Se já ligou ao instalar outro agente, é só conferir e seguir." },
    { id: "baixar", titulo: `Baixe a skill ${de}`, texto: `Baixe o arquivo ${a.zip} no botão abaixo. Não descompacte: o Claude recebe o .zip como está.`, baixar: true },
    { id: "enviar", titulo: "Envie a skill ao Claude", texto: "As skills ficam em Plugins, no menu da esquerda do Claude (não em Configurações). O botão abaixo abre essa página. Clique em Adicionar (Add), escolha enviar uma skill e selecione o .zip, sem descompactar.",
      confere: `Deu certo se ${ovelha ? "a " + a.nome : "o Shepherd"} aparece em Plugins com o selo “Por você” e o aviso Adicionado.`,
      dica: "Não anexe o .zip numa conversa nem no modo Code (o ícone </>, no alto da barra da esquerda). Anexado, o Claude só lê o arquivo e não instala a skill." },
    { id: "projeto", titulo: ovelha ? "Abra o projeto do Motor" : "Crie o projeto do Motor", texto: ovelha
      ? "Volte ao modo de conversa (o ícone ao lado do </>, no alto da barra da esquerda) e abra o projeto “Motor da Excelência” que você criou ao instalar o Shepherd. Todas as ovelhas trabalham no mesmo projeto."
      : "Volte ao modo de conversa (o ícone ao lado do </>, no alto da barra da esquerda) e crie um Projeto chamado “Motor da Excelência · nome da empresa”. É onde moram o cérebro e as entregas." },
    { id: "cerebro", titulo: "Suba o cérebro", texto: ovelha
      ? "Baixe o CEREBRO.md abaixo (ele sai do que você preencheu em Minha empresa) e troque o arquivo antigo nos arquivos do projeto. Assim todo agente lê a versão mais nova."
      : "Baixe o CEREBRO.md abaixo (ele sai do que você preencheu em Minha empresa) e suba nos arquivos do projeto. Quando Minha empresa mudar, troque o arquivo.", cerebro: true },
    { id: "testar", titulo: "Faça o primeiro teste", texto: "Num chat novo dentro do projeto, cole o prompt abaixo.",
      prompt: ovelha ? `${a.nome}, se apresenta em uma linha e me diz o que você faz pela empresa.` : "Shepherd, em que ponto o Motor está e qual é a próxima ovelha?",
      confere: ovelha ? `Deu certo se a ${a.nome} se apresenta como ${a.nome}, fala da engrenagem dela e pergunta o que você quer.`
        : "Deu certo se ele se apresenta como o Shepherd, lê o cérebro da empresa e diz qual é a próxima ovelha.",
      dica: `Se responder como o Claude comum: confira se ${ovelha ? "a " + a.nome : "o Shepherd"} está como Adicionado em Plugins e se o chat está dentro do projeto do Motor.` },
  ];
}
