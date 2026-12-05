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
- Quando a skill mandar chamar outra ovelha, diga ao dono para abrir aquela ovelha no portal (menu Agentes, aba Conversar) e entregue o texto que ele deve colar lá, no formato da entrega para o próximo.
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
