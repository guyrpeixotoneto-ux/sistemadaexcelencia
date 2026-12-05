// A conversa com os agentes dentro do portal, pela API do Claude.
// Liga só com ANTHROPIC_API_KEY. Sem ela, a aba Conversar explica como usar no Claude do cliente.
import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { SKILLS } from "./conteudo.js";

export const iaLigada = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const MODELO = process.env.CLAUDE_MODEL || "claude-opus-5-5";
export const LIMITE_MES = Number(process.env.LIMITE_MENSAGENS_MES || 300);

let cliente = null;
const claude = () => (cliente ??= new Anthropic());

// O que o agente precisa saber sobre onde está rodando: a skill foi escrita para
// o Claude.ai e o Claude Code, com pasta motor/ e arquivos de projeto.
const AMBIENTE = (a, empresa) => `Você está rodando dentro do Portal do Rebanho do Shepherd, numa conversa com o dono (ou a pessoa que ele indicou) da empresa ${empresa || "do cliente"}.

Como o portal funciona, e como isso muda o que a sua skill pede:
- Não existe pasta motor/ nem arquivos de projeto aqui. O CEREBRO.md da empresa está logo abaixo, montado pelo dono na Inicialização do portal. Leia antes de responder.
- Quando a skill mandar salvar ou atualizar um arquivo (CEREBRO.md, PAINEL.md, entregas), entregue o conteúdo completo num bloco de código markdown, com o nome do arquivo na linha antes, para o dono copiar. Diga onde ele guarda (na Inicialização do portal, se for o cérebro).
- Quando a skill mandar chamar outra ovelha, diga ao dono para abrir aquela ovelha no portal (em "Seu time", no menu) e entregue o texto que ele deve colar lá, no formato da entrega para o próximo. O que é de rotina semanal vai para a Rodada da semana, que o dono faz toda segunda.
- Os campos do cérebro que estão como PREENCHER são lacunas: não invente; pergunte quando precisar deles.
- Você não acessa os sistemas, planilhas nem o WhatsApp da empresa. Peça que o dono cole o registro, a planilha ou o print.
- Escreva sempre em português do Brasil, no tom da skill: direto, concreto, sem jargão.

Você é ${a.nome === "Shepherd" ? "o Shepherd" : "a " + a.nome} (${a.engrenagem}). Siga a skill abaixo à risca.`;

function textoSkill(a) {
  const pasta = join(SKILLS, a.slug);
  let s = `<skill nome="${a.slug}">\n${a.skill}\n</skill>`;
  for (const extra of a.arquivos_extra) s += `\n\n<arquivo nome="${extra}">\n${readFileSync(join(pasta, extra), "utf-8")}\n</arquivo>`;
  const ex = join(pasta, "exemplo-padaria-trigo-bom.md");
  if (existsSync(ex)) s += `\n\n<regua_de_qualidade nome="exemplo-padaria-trigo-bom.md">\n${readFileSync(ex, "utf-8")}\n</regua_de_qualidade>`;
  return s;
}

// ---------- A rodada da semana ----------
// No portal, o circuito da skill (um dia por ovelha) vira uma rodada só, na segunda:
// cada ovelha ativa pergunta, o dono responde, e no fechamento cada uma faz a sua entrega.
const AMBIENTE_RODADA = (a, empresa) => `Você está rodando dentro do Portal do Rebanho do Shepherd, para a empresa ${empresa || "do cliente"}.

No portal, o dono faz uma RODADA DA SEMANA toda segunda: cada ovelha ativa faz as suas perguntas, ele responde em poucos minutos, e no fechamento cada ovelha devolve a sua entrega da semana. Ela substitui o circuito da sua skill (um dia por ovelha): tudo o que a skill pede ao longo da semana chega aqui, de uma vez, nas respostas da rodada.

Regras desta entrega:
- O dono não leu o livro. Escreva em português do Brasil simples, sem jargão do método (nada de "engrenagem", "cadência", "5W2H", "régua 0-1-3" sem explicar em palavras comuns). Frases curtas.
- Use só o que está nas respostas, no cérebro e no Marco Zero. Nunca invente número, nome, prazo ou prova: onde faltar, escreva PREENCHER e diga o que perguntar.
- Se o Marco Zero tiver o Diagnóstico da Excelência (as porcentagens digitadas pelo dono e/ou o relatório importado do e-mail), use: a parte com a porcentagem mais baixa é onde a empresa mais perde, e o que você propõe deve atacar primeiro o que é seu e está fraco ali. Cite o número quando ajudar o dono a entender. Se não houver Diagnóstico, siga sem ele.
- Cada resposta vem marcada: "contado" (alguém contou), "visto" (o dono viu), "com prova" (foto, registro, planilha) ou "não sei". Só o que tem prova conta para o critério de engate.
- Algumas respostas vieram de uma sugestão sua que o dono aceitou, ajustou ou recusou ("não se aplica"). Aceita ou ajustada vale como decisão dele. Recusada: não insista na mesma coisa; proponha outro caminho ou pergunte o que ele prefere.
- Você não acessa os sistemas, planilhas nem o WhatsApp da empresa.
- Entregue o que a sua skill manda entregar nesta fase, pronto para usar: o que for para a equipe já vem como mensagem de WhatsApp, curta. No máximo umas 400 palavras no total.
- Termine SEMPRE com um bloco de código \`\`\`json exatamente neste formato:
{"propostas":[{"titulo":"...","detalhe":"quem · até quando · prova"}],"engate":{"pronto":false,"motivo":"..."}}
  "propostas": de 1 a 3 ações para esta semana, cada uma com dono e prazo quando der.
  "engate": "pronto" só é true se o critério de engate (abaixo) estiver cumprido nas respostas, com prova. "motivo" diz, em uma frase simples, o que falta ou por que já está pronto.

Você é ${a.nome === "Shepherd" ? "o Shepherd" : "a " + a.nome} (${a.engrenagem}). Siga a skill abaixo.`;

async function chamaClaude({ system, mensagem, max = 6000 }) {
  const stream = claude().messages.stream({ model: MODELO, max_tokens: max, system, messages: [{ role: "user", content: mensagem }] });
  const final = await stream.finalMessage();
  const texto = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return {
    texto,
    entrada: (final.usage.input_tokens || 0) + (final.usage.cache_read_input_tokens || 0) + (final.usage.cache_creation_input_tokens || 0),
    saida: final.usage.output_tokens || 0,
  };
}

// Separa o texto da entrega do bloco json do fim. Se o json não vier, a entrega fica sem propostas.
export function separaJson(texto) {
  const m = [...String(texto).matchAll(/```json\s*([\s\S]*?)```/g)].pop();
  if (!m) return { texto: String(texto).trim(), json: null };
  let json = null;
  try { json = JSON.parse(m[1]); } catch { json = null; }
  return { texto: String(texto).replace(m[0], "").trim(), json };
}

export async function entregaDaRodada({ agente, empresa, contexto, mensagem }) {
  const r = await chamaClaude({
    system: [
      { type: "text", text: AMBIENTE_RODADA(agente, empresa) + "\n\n" + textoSkill(agente), cache_control: { type: "ephemeral" } },
      { type: "text", text: contexto },
    ],
    mensagem,
  });
  return { ...r, ...separaJson(r.texto) };
}

// ---------- As sugestões da rodada ----------
// Ao abrir a rodada, a ovelha já responde por conta própria o que dá para rascunhar
// (as decisões do dono e a montagem), para ele só confirmar, ajustar ou recusar.
const AMBIENTE_SUGESTOES = (a, empresa) => `Você está rodando dentro do Portal do Rebanho do Shepherd, para a empresa ${empresa || "do cliente"}.

Toda segunda, o dono faz a RODADA DA SEMANA. Para ele escrever o mínimo, antes de ele abrir, você deixa pronta a SUA SUGESTÃO de resposta para algumas das suas perguntas. Ele vai ler cada sugestão e tocar em "Isso mesmo", "Ajustar" ou "Não se aplica".

Regras das sugestões:
- Use o cérebro da empresa, o Marco Zero (o problema que mais custa, a tarefa que mais piora o problema, a reunião semanal) e o Diagnóstico da Excelência, se houver. A parte do Diagnóstico com a porcentagem mais baixa é onde a empresa mais perde: puxe as sugestões para lá quando fizer sentido.
- Seja concreto e do tamanho certo para o dono confirmar sem pensar muito: nomes de cargos e pessoas que estão no cérebro, dias, horários, a prova (foto, marcação, registro). No máximo umas 80 palavras por sugestão. Listas curtas, uma linha por item.
- Nunca invente número da empresa (venda, perda, quantidade) nem nome de pessoa que não esteja no cérebro. Quando faltar o nome, use o cargo ("quem abre a loja"). Quando faltar o número, não sugira: deixe a pergunta de fora.
- Nas perguntas com opções, a sugestão é uma das opções, escrita igual.
- "porque" explica em uma frase simples de onde veio a sugestão, citando o dado ("porque a perda de pão é o que mais custa", "porque Padrão está em 22% no seu Diagnóstico").
- Português do Brasil simples, sem jargão do método.
- Responda SÓ com um bloco \`\`\`json neste formato, sem texto antes ou depois:
{"sugestoes":[{"pergunta":"<id da pergunta>","texto":"<a resposta sugerida, como se fosse o dono respondendo>","porque":"<uma frase>"}]}

Você é ${a.nome === "Shepherd" ? "o Shepherd" : "a " + a.nome} (${a.engrenagem}). A sua skill está abaixo, para você saber o que precisa montar.`;

export async function sugestoesDaRodada({ agente, empresa, contexto, mensagem }) {
  const r = await chamaClaude({
    system: [
      { type: "text", text: AMBIENTE_SUGESTOES(agente, empresa) + "\n\n" + textoSkill(agente), cache_control: { type: "ephemeral" } },
      { type: "text", text: contexto },
    ],
    mensagem, max: 3000,
  });
  const { json } = separaJson(r.texto);
  const lista = Array.isArray(json?.sugestoes) ? json.sugestoes : [];
  return {
    ...r,
    sugestoes: lista.filter((s) => s && typeof s.pergunta === "string" && typeof s.texto === "string" && s.texto.trim())
      .map((s) => ({ pergunta: s.pergunta, texto: s.texto.trim().slice(0, 2000), porque: String(s.porque || "").trim().slice(0, 300) })),
  };
}

// Responde em streaming. aoTexto recebe cada pedaço; devolve o texto final e o uso.
export async function responde({ agente, empresa, cerebro, historico, aoTexto, sinal }) {
  const stream = claude().messages.stream({
    model: MODELO,
    max_tokens: 16000,
    system: [
      { type: "text", text: AMBIENTE(agente, empresa) + "\n\n" + textoSkill(agente), cache_control: { type: "ephemeral" } },
      { type: "text", text: `<cerebro_da_empresa>\n${cerebro}\n</cerebro_da_empresa>`, cache_control: { type: "ephemeral" } },
    ],
    messages: historico.map((m) => ({ role: m.papel, content: m.texto })),
  }, { signal: sinal });

  stream.on("text", (t) => aoTexto(t));
  const final = await stream.finalMessage();
  const texto = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return {
    texto: final.stop_reason === "refusal" && !texto ? "Não consigo ajudar com esse pedido. Tente reformular." : texto,
    parou: final.stop_reason,
    entrada: (final.usage.input_tokens || 0) + (final.usage.cache_read_input_tokens || 0) + (final.usage.cache_creation_input_tokens || 0),
    saida: final.usage.output_tokens || 0,
  };
}
