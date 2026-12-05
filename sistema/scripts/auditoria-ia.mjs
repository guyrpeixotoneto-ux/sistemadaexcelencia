// Auditoria com a IA de verdade: passa uma empresa fictícia por todas as etapas do portal e grava tudo
// o que a IA respondeu, com o tempo e os tokens de cada etapa, para auditar a qualidade.
//
// Rodar no Shell do Replit (de desenvolvimento), dentro de sistema/:
//   node scripts/auditoria-ia.mjs              -> só a pequena (a padaria): meça o custo antes de rodar as outras
//   node scripts/auditoria-ia.mjs media grande -> a média (auto center, 3 unidades) e a grande (rede de 8 supermercados)
//
// Segurança:
// - O portal roda dentro deste processo, num schema separado do banco ("auditoria_ia"), criado no começo
//   e apagado no fim. As tabelas do portal (as contas, os planos, as rodadas) não são tocadas.
// - Nenhum e-mail sai: o envio é desligado neste processo. Nada é publicado.
// - Usa a ANTHROPIC_API_KEY dos Segredos. O dono é simulado por um modelo menor (DONO_MODEL).
//
// Saída: auditoria-ia/<empresa>-<data>.md (para ler) e .json (tudo), na pasta sistema/.

import pg from "pg";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, "..");
const SCHEMA = "auditoria_ia";
const DONO_MODEL = process.env.DONO_MODEL || "claude-haiku-5-5";

if (!process.env.ANTHROPIC_API_KEY) { console.error("Falta a ANTHROPIC_API_KEY nos Segredos."); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error("Falta a DATABASE_URL (o banco do Replit)."); process.exit(1); }

// ---------- As empresas fictícias ----------
const diag = (nome, empresa, total, estagio, p) => `Diagnóstico da Excelência
Resultado da avaliação — ${empresa}
Olá, ${nome}! Aqui está o resultado da sua avaliação.
${total}/100
Diagnóstico da Excelência
Estágio: ${estagio}
Engrenagem\tMaturidade
Rotina\t${p[0]}%
Equipe\t${p[1]}%
Cliente\t${p[2]}%
Ações\t${p[3]}%
Padrão\t${p[4]}%
Auditoria\t${p[5]}%
Meta\t${p[6]}%
Conhecer o livro No Ritmo da Excelência
Você recebeu este e-mail porque solicitou o resultado do Diagnóstico da Excelência.`;

const EMPRESAS = {
  pequena: {
    nome: "Roberto Lima", empresa: "Padaria Trigo Bom",
    persona: `Você é Roberto Lima, 52 anos, dono da Padaria Trigo Bom, uma loja só num bairro residencial de Belo Horizonte, aberta das 6h às 20h, com 9 funcionários: Rui (padeiro-chefe, 20 anos de casa, faz tudo de cabeça), Tião (padeiro do turno da tarde), Marina (gerente da loja e do caixa), três atendentes (Cida, Paula e Júnior), Dona Lourdes (confeiteira) e dois ajudantes. Fatura uns R$ 180 mil por mês. A maior dor: sobra muito pão no fim do dia, uns R$ 1.800 por mês no lixo (você estima pelo caderno da Marina, que anota às vezes). A fornada da tarde é decidida no olho pelo Tião. Clientes reclamam de pão frio às 6h quando o Rui atrasa. Você não mede satisfação de cliente. Não existe reunião fixa; você resolve tudo no corredor e no WhatsApp. Você pode fazer reunião segunda às 8h com o Rui e a Marina. Fala de um jeito simples e direto, às vezes desconfiado de "consultoria". Não sabe números que não estão acima: quando não sabe, diz que não sabe.`,
    diagnostico: diag("Roberto", "Padaria Trigo Bom", 41, "Sobrevivência", [30, 45, 38, 25, 22, 10, 35]),
    ajuste: "A Marina sai de férias de 11 a 25 de janeiro. E eu não quero começar pela equipe, ela já está cansada de mudança.",
    pergunta_ovelha: ["aurora-rotina", "Aurora, o Rui diz que não precisa de lista porque faz isso há 20 anos. Como eu convenço ele sem brigar?"],
  },
  media: {
    nome: "Joana Prado", empresa: "Prado Auto Center",
    persona: `Você é Joana Prado, 41 anos, sócia-diretora do Prado Auto Center em Campinas: 3 unidades (Centro, Taquaral e Barão), mecânica, funilaria e pintura de carros de passeio, 62 funcionários, uns 650 carros por mês e faturamento de R$ 1,4 milhão por mês. Cada unidade tem um gerente: Valdir (Centro, 61 anos, o mais antigo, era braço direito do seu pai), Renata (Taquaral) e Diego (Barão). No escritório central: Kelly (financeiro), Bruno (compras e estoque de peças) e uma pessoa de RH, a Sônia. Maior dor: retrabalho, carro que volta com o mesmo defeito, uns 6% dos serviços, muito pior no Centro; e a nota no Google caiu para 3,9 nas três unidades. Cada unidade trabalha de um jeito: o Valdir não aceita checklist, a Renata tem um checklist próprio no papel. Orçamento demora 2 dias. Rotatividade alta de mecânicos júnior. Você quer resolver nas três unidades ao mesmo tempo, mas tem pouca gente para acompanhar. Reunião possível: terça às 7h30 com os três gerentes e a Kelly. Responde de forma objetiva, gosta de número. Quando não sabe um número, diz que não sabe.`,
    diagnostico: diag("Joana", "Prado Auto Center", 46, "Sobrevivência", [40, 35, 30, 42, 25, 18, 55]),
    ajuste: "Dezembro é o mês mais cheio, com carro de viagem de fim de ano: não dá para mexer pesado com os mecânicos até dia 23. E quero começar pela unidade Centro, que é a pior.",
    pergunta_ovelha: ["aurora-rotina", "Aurora, o Valdir diz que checklist é coisa de quem não sabe trabalhar. Como eu começo a rotina na unidade dele sem desautorizar ele na frente da equipe?"],
  },
  grande: {
    nome: "Lia Fontes", empresa: "Supermercados Fontes",
    persona: `Você é Lia Fontes, 47 anos, diretora-geral dos Supermercados Fontes, rede regional familiar no interior do Paraná (segunda geração): 8 lojas e um centro de distribuição, 620 funcionários, faturamento de R$ 18 milhões por mês. Estrutura: um diretor de operações (Marcos), uma gerente de RH (Patrícia), um gerente de compras (Otávio), um controller (Fernando), 8 gerentes de loja e, em cada loja, encarregados de setor (frente de caixa, padaria, açougue, hortifrúti, mercearia). Maiores dores: a quebra (perdas) chega a 2,8% do faturamento, puxada por hortifrúti e padaria; ruptura de gôndola (falta produto na prateleira) nas lojas 3 e 6; e rotatividade de 45% ao ano na frente de caixa. Cada loja faz do seu jeito; o que funciona na loja 1 (a mais antiga, com o gerente Sérgio) não chega nas outras. Tem um ERP com os números de venda e de quebra por loja e setor, mas ninguém olha todo dia. Você quer implantar nas 8 lojas de uma vez, porque a pressão do conselho familiar é grande, mas aceita ouvir outro caminho. Reunião possível: segunda às 7h com o Marcos, a Patrícia, o Fernando e os gerentes de loja (por vídeo). Fala como executiva, com cuidado com a equipe. Quando não sabe um número, diz que não sabe.`,
    diagnostico: diag("Lia", "Supermercados Fontes", 55, "Sincronização", [50, 45, 40, 48, 35, 30, 62]),
    ajuste: "O conselho familiar quer ver resultado nas 8 lojas até março. Dá para acelerar e fazer as engrenagens em paralelo nas lojas?",
    pergunta_ovelha: ["aurora-rotina", "Aurora, como eu faço a rotina de abertura da loja ser igual nas 8 lojas, se cada gerente acha que o jeito dele é o certo?"],
  },
};

// ---------- O dono simulado ----------
const claude = new Anthropic();
const donoTokens = { entrada: 0, saida: 0 };
async function dono(persona, pedido, { json = false } = {}) {
  const r = await claude.messages.create({
    model: DONO_MODEL, max_tokens: 700,
    system: `${persona}\n\nVocê está usando um portal de gestão no celular. Responda como esse dono responderia de verdade: em português do Brasil, curto (1 a 3 frases), com os fatos que você conhece. Não invente números nem nomes além dos que estão aqui. ${json ? "Responda SÓ com o JSON pedido, sem nada antes nem depois." : "Responda só com a resposta do dono, sem aspas e sem explicar."}`,
    messages: [{ role: "user", content: pedido }],
  });
  donoTokens.entrada += r.usage.input_tokens; donoTokens.saida += r.usage.output_tokens;
  const t = r.content.filter((c) => c.type === "text").map((c) => c.text).join("").trim();
  if (!json) return t;
  try { return JSON.parse(t.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { return null; }
}

// ---------- O portal, num schema separado ----------
const URL_ORIGINAL = process.env.DATABASE_URL;
const ssl = process.env.DATABASE_SSL === "1" || /sslmode=require/.test(URL_ORIGINAL) ? { rejectUnauthorized: false } : undefined;
async function noBanco(sql) {
  const c = new pg.Client({ connectionString: URL_ORIGINAL, ssl });
  await c.connect();
  try { await c.query(sql); } finally { await c.end(); }
}
await noBanco(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}`);
process.env.DATABASE_URL = URL_ORIGINAL + (URL_ORIGINAL.includes("?") ? "&" : "?") + `options=${encodeURIComponent(`-c search_path=${SCHEMA}`)}`;
for (const k of ["RESEND_API_KEY", "ASAAS_API_KEY", "ASAAS_WEBHOOK_TOKEN", "ADMIN_EMAILS", "CODIGO_ADMIN"]) delete process.env[k];
process.env.PORTAL_URL = "";

const db = await import(join(RAIZ, "db.js"));
const { rows: [sp] } = await db.pool.query("SHOW search_path");
if (!sp.search_path.includes(SCHEMA)) { console.error("O schema separado não pegou; parando para não tocar nas tabelas do portal."); process.exit(1); }
await db.criaSchema();
const s = await import(join(RAIZ, "servidor.js"));
const srv = await new Promise((ok) => { const x = s.app.listen(0, "127.0.0.1", () => ok(x)); });
const BASE = `http://127.0.0.1:${srv.address().port}`;

// Um cliente HTTP com o cookie da sessão.
function navegador() {
  let cookie = "";
  return async (metodo, url, corpo) => {
    const r = await fetch(BASE + url, { method: metodo, headers: { "Content-Type": "application/json", Origin: BASE, ...(cookie ? { Cookie: cookie } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    const sc = r.headers.get("set-cookie");
    if (sc) cookie = sc.split(";")[0];
    const tipo = r.headers.get("content-type") || "";
    return { status: r.status, corpo: tipo.includes("json") ? await r.json() : await r.text() };
  };
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const segundos = (t0) => Math.round((Date.now() - t0) / 100) / 10;

// ---------- Uma empresa, do começo ao fim ----------
async function audita(chave) {
  const E = EMPRESAS[chave];
  const R = { empresa: E.empresa, chave, etapas: [] };
  const etapa = (nome, dados) => { R.etapas.push({ nome, ...dados }); console.log(`  ${nome}: ${dados.segundos ?? "-"} s${dados.erro ? " · ERRO: " + dados.erro : ""}`); };
  const api = navegador();
  const email = `auditoria-${chave}@exemplo.invalid`;
  const { codigo } = await s.criaLicenca({ email, nome: E.nome, empresa: E.empresa });
  const at = await api("POST", "/api/ativar", { email, codigo, senha: "auditoria-senha-123" });
  if (at.status !== 200) throw new Error("não ativou: " + JSON.stringify(at.corpo));
  const { rows: [lic] } = await db.q("SELECT id FROM licencas WHERE email = $1", [email]);

  // 1. O Começar: a conversa com o Shepherd.
  let t0 = Date.now();
  let en = (await api("GET", "/api/entrevista")).corpo;
  const tempos = [];
  for (let vez = 0; vez < 24 && !en.feito; vez++) {
    const ult = en.mensagens.at(-1);
    let corpo;
    if (ult.pede_diagnostico && !en.mensagens.some((m) => m.diagnostico)) corpo = { diagnostico_relatorio: E.diagnostico };
    else corpo = { texto: await dono(E.persona, `O Shepherd (o assistente do portal) te perguntou:\n\n"${ult.texto}"\n\nResponda.`) };
    const t = Date.now();
    const r = await api("POST", "/api/entrevista", corpo);
    tempos.push(segundos(t));
    if (r.status !== 200) { etapa("comecar", { erro: `${r.status} ${JSON.stringify(r.corpo)}` }); break; }
    en = r.corpo;
  }
  etapa("comecar", { segundos: segundos(t0), turnos: en.mensagens.filter((m) => m.papel === "dono").length, espera_por_resposta: tempos, terminou: en.feito, conversa: en.mensagens.map((m) => ({ papel: m.papel, texto: m.texto })) });
  if (!en.feito) return R;
  const { rows: [mz] } = await db.q("SELECT dados FROM marco_zero WHERE licenca_id = $1", [lic.id]);
  const { rows: [cer] } = await db.q("SELECT dados FROM cerebros WHERE licenca_id = $1", [lic.id]).catch(() => ({ rows: [] }));
  R.marco_zero = mz?.dados; R.cerebro = cer?.dados;

  // 2. O plano: montado sozinho ao terminar o Começar.
  t0 = Date.now();
  let P = (await api("GET", "/api/plano")).corpo;
  for (let i = 0; i < 160 && !["pronto", "erro"].includes(P.estado); i++) { await espera(3000); P = (await api("GET", "/api/plano")).corpo; }
  etapa("plano", { segundos: segundos(t0), estado: P.estado, erro: P.erro || undefined, partes: P.partes, fases: P.fases, plano: P.plano });
  if (P.estado !== "pronto") return R;

  // 3. Um pedido de ajuste, e a aprovação.
  t0 = Date.now();
  const aj = await api("POST", "/api/plano/ajuste", { texto: E.ajuste });
  etapa("ajuste", { segundos: segundos(t0), status: aj.status, pedido: E.ajuste, resposta: aj.corpo.conversa?.at(-1), plano_depois: aj.corpo.plano });
  await api("POST", "/api/plano/aprovar", {});

  // 4. A 1ª rodada (antes de o plano começar, se aprovado no fim de semana).
  await rodada(api, E, lic, "rodada-1", etapa);

  // 5. Uma semana depois (o plano andou 2 semanas): a Mimosa entra (o dono antecipa), algumas ações feitas.
  await db.q("UPDATE rodadas SET semana = semana - 14 WHERE licenca_id = $1", [lic.id]);
  await db.q("UPDATE planos SET inicio = inicio - 14 WHERE licenca_id = $1", [lic.id]);
  const ativ = await api("POST", "/api/ovelhas/mimosa-equipe/ativar", { antecipar: true });
  P = (await api("GET", "/api/plano")).corpo;
  const sem1 = P.plano.semanas.find((x) => x.semana === 1)?.acoes || [];
  for (const a of sem1.slice(0, Math.ceil(sem1.length / 2))) await api("POST", "/api/plano/acao", { id: a.id, feito: true });
  R.semana_2 = { mimosa: ativ.corpo, marcadas_como_feitas: sem1.slice(0, Math.ceil(sem1.length / 2)).map((a) => a.texto) };
  await rodada(api, E, lic, "rodada-2", etapa);

  // 6. Uma conversa com uma ovelha (a aba Usar).
  t0 = Date.now();
  const [slug, pergunta] = E.pergunta_ovelha;
  const cv = await api("POST", `/api/agentes/${slug}/conversar`, { texto: pergunta });
  const texto = String(cv.corpo).split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6))).filter((d) => d.t).map((d) => d.t).join("");
  etapa("conversa", { segundos: segundos(t0), ovelha: slug, pergunta, resposta: texto });

  // Os tokens de cada parte, do banco.
  const soma = async (sql) => (await db.q(sql, [lic.id])).rows[0];
  R.tokens = {
    comecar: await soma("SELECT tokens_entrada AS entrada, tokens_saida AS saida FROM entrevistas WHERE licenca_id = $1"),
    plano: await soma("SELECT tokens_entrada AS entrada, tokens_saida AS saida FROM planos WHERE licenca_id = $1"),
    sugestoes: await soma("SELECT coalesce(sum(s.tokens_entrada),0)::int AS entrada, coalesce(sum(s.tokens_saida),0)::int AS saida FROM sugestoes s JOIN rodadas r ON r.id = s.rodada_id WHERE r.licenca_id = $1"),
    entregas: await soma("SELECT coalesce(sum(tokens_entrada),0)::int AS entrada, coalesce(sum(tokens_saida),0)::int AS saida FROM entregas WHERE licenca_id = $1"),
    conversa: await soma("SELECT coalesce(sum(m.tokens_entrada),0)::int AS entrada, coalesce(sum(m.tokens_saida),0)::int AS saida FROM mensagens m JOIN conversas c ON c.id = m.conversa_id WHERE c.licenca_id = $1"),
  };
  return R;
}

// Uma rodada inteira: espera as sugestões, o dono responde cada pergunta, fecha, decide e escolhe a prioridade.
async function rodada(api, E, lic, nome, etapa) {
  let t0 = Date.now();
  let r = (await api("GET", "/api/rodada")).corpo;
  for (let i = 0; i < 60 && r.preparando?.length; i++) { await espera(3000); r = (await api("GET", "/api/rodada")).corpo; }
  const espera_sugestoes = segundos(t0);
  const respostas = [];
  // O dono simulado lembra do que já combinou no Começar (na 1ª auditoria ele negou a própria reunião).
  const mz = (await api("GET", "/api/motor")).corpo.marco?.dados || {};
  const combinado = `O que você já combinou no portal, e é verdade (não contradiga): a reunião semanal é ${mz.reuniao_dia || "?"} às ${mz.reuniao_hora || "?"}, com ${mz.reuniao_quem || "a equipe"}; começamos por: ${mz.escopo || "?"}.\n\n`;
  for (const p of r.perguntas.filter((x) => !x.resposta)) {
    const pedido = `${combinado}Pergunta da ${p.agente === "shepherd" ? "Shepherd" : p.agente.split("-")[0]} na rodada da semana:\n"${p.texto}"${p.ajuda ? `\n(ajuda: ${p.ajuda})` : ""}${p.opcoes ? `\nOpções: ${p.opcoes.join(" | ")}` : ""}${p.sugestao ? `\nA ovelha sugeriu esta resposta: "${p.sugestao.texto}" (porque: ${p.sugestao.porque})` : ""}${p.acao ? `\nÉ uma ação do plano: "${p.acao.texto}" (quem: ${p.acao.quem || "-"}, até: ${p.acao.ate || "-"}).` : ""}

Responda com JSON: {"acao": "${p.sugestao ? "aceitar|ajustar|" : ""}responder|nao_sei", "texto": "a sua resposta${p.opcoes ? " (uma das opções; se terminar em …, troque o … por um detalhe curto)" : ""}", "prova": "${p.prova ? "viu|contaram|prova" : ""}"}. Use "nao_sei" só se você de fato não saberia. ${p.fase === "plano" ? "Seja realista: nem tudo do plano foi feito." : ""}`;
    const d = (await dono(E.persona, pedido, { json: true })) || { acao: "nao_sei" };
    let corpo = { agente: p.agente, pergunta: p.id };
    if (d.acao === "nao_sei") corpo.nao_sei = true;
    else if (d.acao === "aceitar" && p.sugestao) Object.assign(corpo, { texto: p.sugestao.texto, origem: "aceita" });
    else Object.assign(corpo, { texto: d.texto || "Não sei dizer", ...(p.sugestao ? { origem: "ajustada" } : {}) });
    if (p.prova && !corpo.nao_sei) corpo.prova = ["viu", "contaram", "prova"].includes(d.prova) ? d.prova : "contaram";
    const res = await api("POST", "/api/rodada/resposta", corpo);
    respostas.push({ agente: p.agente, id: p.id, fase: p.fase, pergunta: p.texto, sugestao: p.sugestao, decisao_do_dono: d.acao, resposta: corpo.nao_sei ? "(não sei)" : corpo.texto, prova: corpo.prova, quem_sabe: res.corpo.quem_sabe || undefined, status: res.status });
  }
  t0 = Date.now();
  const f = await api("POST", "/api/rodada/fechar", {});
  if (f.status !== 202) { etapa(nome, { erro: `fechar: ${f.status} ${JSON.stringify(f.corpo)}`, respostas }); return; }
  for (let i = 0; i < 120; i++) { await espera(3000); r = (await api("GET", "/api/rodada")).corpo; if (r.estado === "fechada") break; }
  const espera_fechar = segundos(t0);
  // As decisões do resumo e a coisa mais importante da semana.
  const decisoes = [];
  for (const [i, d] of (r.painel?.decisoes || []).entries()) {
    const resp = await dono(E.persona, `O resumo da semana pede uma decisão sua:\n"${d.pergunta}"\nPor quê: ${d.porque}\nOpções: ${(d.opcoes || []).join(" | ")}\n\nResponda só com a sua decisão, em poucas palavras.`);
    await api("POST", "/api/rodada/decisao", { i, resposta: resp });
    decisoes.push({ pergunta: d.pergunta, resposta: resp });
  }
  const propostas = (r.entregas.find((e) => e.agente === "shepherd")?.propostas || []).map((x) => x.titulo || x);
  let prioridade = null;
  if (propostas.length) {
    prioridade = await dono(E.persona, `O Shepherd sugere, para a coisa mais importante da semana:\n${propostas.map((p, k) => `${k + 1}. ${p}`).join("\n")}\n\nResponda só com o texto da que você escolhe (copie igual).`);
    await api("POST", "/api/rodada/prioridade", { texto: prioridade.slice(0, 300) });
  }
  etapa(nome, {
    segundos: espera_fechar, espera_sugestoes, semana: r.semana_br, plano_semana: r.plano?.semana, erro: r.erro || undefined,
    perguntas: r.perguntas.length, respostas, entregas: r.entregas.map((e) => ({ agente: e.agente, texto: e.texto, propostas: e.propostas, engate: e.engate })),
    painel: r.painel, decisoes, prioridade,
  });
}

// ---------- O relatório ----------
function relatorio(R) {
  const L = [`# Auditoria com a IA de verdade · ${R.empresa}`, "", `Modelo das ovelhas: ${process.env.CLAUDE_MODEL || "claude-opus-5-5"} · dono simulado: ${DONO_MODEL} · ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`, ""];
  const bloco = (t) => t ? t.split("\n").map((l) => "> " + l).join("\n") : "> (vazio)";
  for (const e of R.etapas) {
    L.push(`## ${e.nome}${e.segundos != null ? ` · ${e.segundos} s` : ""}`, "");
    if (e.erro) L.push(`**ERRO:** ${e.erro}`, "");
    if (e.nome === "comecar") {
      L.push(`Turnos do dono: ${e.turnos} · espera por resposta (s): ${(e.espera_por_resposta || []).join(", ")}`, "");
      for (const m of e.conversa || []) L.push(`**${m.papel === "dono" ? "Dono" : "Shepherd"}:**`, bloco(m.texto), "");
      L.push("### O que ficou salvo (Marco Zero)", "```json", JSON.stringify(R.marco_zero, (k, v) => (k === "diagnostico_relatorio" ? "(relatório)" : v), 2), "```", "");
    }
    if (e.nome === "plano" && e.plano) {
      L.push(`**${e.plano.manchete || ""}**`, "", e.plano.meta ? `Meta: ${e.plano.meta}` : "", "");
      for (const f of e.fases || []) L.push(`- **${f.nome}** (semanas ${f.de} a ${f.ate}): ${f.foco || ""}${f.pega_quando ? ` · pega quando: ${f.pega_quando}` : ""}`);
      L.push("");
      for (const sm of e.plano.semanas) {
        L.push(`### Semana ${sm.semana} · ${sm.inicio_br}${sm.foco ? ` · ${sm.foco}` : ""}`);
        for (const a of sm.acoes) L.push(`- [${a.ovelha}] ${a.texto} · quem: ${a.quem || "-"} · ${a.ate || "-"} · prova: ${a.prova || "-"}`);
        L.push("");
      }
    }
    if (e.nome === "ajuste") L.push(`**Dono:** ${e.pedido}`, "", "**Shepherd:**", bloco(e.resposta?.texto), "", `Mudou o plano: ${e.resposta?.mudou ? "sim" : "não"}`, "");
    if (e.nome.startsWith("rodada")) {
      L.push(`Semana ${e.semana} · semana do plano: ${e.plano_semana} · ${e.perguntas} perguntas · sugestões em ${e.espera_sugestoes} s · fechamento em ${e.segundos} s`, "", "### Perguntas e respostas", "");
      for (const x of e.respostas || []) {
        L.push(`- **[${x.agente}] ${x.pergunta}**`);
        if (x.sugestao) L.push(`  - sugestão da ovelha: ${x.sugestao.texto} _(porque: ${x.sugestao.porque})_`);
        L.push(`  - dono (${x.decisao_do_dono}): ${x.resposta}${x.prova ? ` [${x.prova}]` : ""}`);
        if (x.quem_sabe) L.push(`  - mensagem para quem sabe: ${JSON.stringify(x.quem_sabe)}`);
      }
      L.push("");
      for (const en of e.entregas || []) {
        L.push(`### Entrega · ${en.agente}`, "", en.texto, "");
        if (en.propostas?.length) L.push(`Propostas: ${en.propostas.map((p) => p.titulo || p).join(" · ")}`, "");
        if (en.engate) L.push(`Engate: ${JSON.stringify(en.engate)}`, "");
      }
      if (e.painel) L.push("### O resumo do Shepherd (painel)", "```json", JSON.stringify(e.painel, null, 2), "```", "");
      if (e.decisoes?.length) L.push("### Decisões do dono", ...e.decisoes.map((d) => `- ${d.pergunta} → ${d.resposta}`), "");
      if (e.prioridade) L.push(`A coisa mais importante da semana (escolha do dono): ${e.prioridade}`, "");
    }
    if (e.nome === "conversa") L.push(`**Dono → ${e.ovelha}:** ${e.pergunta}`, "", bloco(e.resposta), "");
  }
  if (R.semana_2) L.push("## Entre as rodadas", "", `Mimosa: ${JSON.stringify(R.semana_2.mimosa)}`, "", "Marcadas como feitas na semana 1:", ...R.semana_2.marcadas_como_feitas.map((t) => `- ${t}`), "");
  if (R.tokens) {
    L.push("## Tokens (ovelhas)", "", "| Parte | Entrada | Saída |", "|---|---|---|");
    for (const [k, v] of Object.entries(R.tokens)) L.push(`| ${k} | ${v?.entrada ?? 0} | ${v?.saida ?? 0} |`);
    const tot = Object.values(R.tokens).reduce((a, v) => [a[0] + (v?.entrada || 0), a[1] + (v?.saida || 0)], [0, 0]);
    L.push(`| **total** | **${tot[0]}** | **${tot[1]}** |`, "", `Dono simulado (${DONO_MODEL}): ${donoTokens.entrada} de entrada, ${donoTokens.saida} de saída.`, "");
  }
  return L.join("\n");
}

// ---------- Rodar ----------
const quais = process.argv.slice(2).length ? process.argv.slice(2) : ["pequena"];
const pasta = join(RAIZ, "auditoria-ia");
mkdirSync(pasta, { recursive: true });
const dia = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
try {
  for (const k of quais) {
    if (!EMPRESAS[k]) { console.error(`Empresa desconhecida: ${k} (use: ${Object.keys(EMPRESAS).join(", ")})`); continue; }
    console.log(`\n${EMPRESAS[k].empresa}`);
    donoTokens.entrada = donoTokens.saida = 0;
    let R;
    try { R = await audita(k); } catch (e) { console.error("  parou:", e.message); R = { empresa: EMPRESAS[k].empresa, etapas: [{ nome: "falha", erro: e.stack }] }; }
    R.dono_tokens = { ...donoTokens };
    const base = join(pasta, `${k}-${dia}`);
    writeFileSync(base + ".json", JSON.stringify(R, null, 2));
    writeFileSync(base + ".md", relatorio(R));
    console.log(`  pronto: auditoria-ia/${k}-${dia}.md`);
  }
} finally {
  srv.close();
  await db.pool.end().catch(() => {});
  await noBanco(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`).catch((e) => console.error("Não apaguei o schema auditoria_ia:", e.message));
  console.log("\nO schema separado foi apagado. Mande os arquivos .md (e .json) da pasta sistema/auditoria-ia.");
}
