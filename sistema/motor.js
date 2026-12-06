// O Motor no portal: o Marco Zero, o time (ovelhas ativas), a rodada da semana,
// as entregas, as pesquisas por link e os lembretes de segunda.
// O dono não instala nada: as ovelhas rodam aqui, pela chave da API do Claude.
import express from "express";
import QRCode from "qrcode";
import { randomBytes } from "node:crypto";
import { q } from "./db.js";
import { exige, limita } from "./auth.js";
import { iaLigada, entregaDaRodada, sugestoesDaRodada, arvoreDaRodada, focoLivre, tentaDeNovo } from "./ia.js";
import { normalizaArvore, normalizaFoco, normalizaCaminho, focoMd, soDoTime, perguntasDoFoco, leituraDoFoco, evolucaoDe, evolucaoMd, recomendacaoDoFoco, montaQ0, EXTRAS,
  etapaDe, etapaMd, NOME_ENGRENAGEM, ENGRENAGENS as ENG_DO_METODO, seguiuRecomendacao, direcaoDaResposta, interpretaNumero, numeroDe, valorDaResposta, MAX_PERGUNTAS, NOME_NO_PORTAL, motivoArvore } from "./arvore.js";
import { indicadorDe, ligaIndicador, defineDirecao, historicos, indicadoresDe, indicadoresMd } from "./indicadores.js";
import { padroesDoDono, padroesMd } from "./padroes.js";
import { emailLigado, enviaEmail, avisaDono } from "./vendas.js";
import { ORDEM, PERGUNTAS, SEMANA_SUGERIDA, LIBERA, paraQuemSabe } from "./perguntas.js";
import { criterioMd, ENGRENAGEM } from "./dependencias.js";
import { leDiagnostico } from "./diagnostico.js";
import { comEstado, marcaAcao, estadoDaResposta, hojeSP, naData, semanaDoDono } from "./acoes.js";
import { textoDoArquivo, arrumaTexto } from "./arquivoDiagnostico.js";

const FUSO = "America/Sao_Paulo";
const PROVAS = { contado: "contado", visto: "visto", prova: "com prova" };

// ---------- Datas ----------
function partesSP(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour % 24, semana: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
// A segunda-feira da semana (no horário de Brasília), como AAAA-MM-DD.
export function segundaDe(d = new Date()) {
  const p = partesSP(d);
  const dt = new Date(Date.UTC(p.ano, p.mes - 1, p.dia));
  dt.setUTCDate(dt.getUTCDate() - ((p.semana + 6) % 7));
  return dt.toISOString().slice(0, 10);
}
const dataBR = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };

// ---------- Marco Zero ----------
export const MARCO = [
  { id: "escopo", rotulo: "Vamos começar pela empresa inteira, por uma loja ou por uma área?", obrigatorio: true, exemplo: "A empresa inteira" },
  { id: "dor", rotulo: "Qual problema mais te custa hoje?", obrigatorio: true, exemplo: "Perda de pão no fim do dia" },
  { id: "dor_numero", rotulo: "Em número, quanto esse problema custa hoje?", obrigatorio: true, exemplo: "uns R$ 3 mil por mês em pão jogado fora" },
  { id: "dor_fonte", rotulo: "De onde você tirou esse número?", exemplo: "Relatório do caixa" },
  { id: "processo", rotulo: "Qual tarefa, quando dá errado, mais piora esse problema?", obrigatorio: true, exemplo: "A fornada da tarde" },
  { id: "reuniao_dia", rotulo: "Dia da reunião semanal", obrigatorio: true, exemplo: "Segunda" },
  { id: "reuniao_hora", rotulo: "Hora", obrigatorio: true, exemplo: "8h30" },
  { id: "reuniao_quem", rotulo: "Quem conduz e quem participa?", exemplo: "Eu conduzo; Marina e Rui participam" },
];
export const ENGRENAGENS = ENG_DO_METODO.map((e) => [e.id, NOME_NO_PORTAL[e.id]]);
export const marcoCompleto = (d) => MARCO.filter((c) => c.obrigatorio).every((c) => String(d?.[c.id] || "").trim());

export function marcoMd(d) {
  if (!d || !Object.keys(d).length) return "## Marco Zero\nAinda não feito.";
  const v = (id) => String(d[id] || "").trim() || "PREENCHER";
  return `## Marco Zero (feito no portal)
- **Escopo:** ${v("escopo")}
- **Diagnóstico da Excelência:** ${diagnosticoMd(d)}
- **O resultado que mais dói:** ${v("dor")} · hoje: ${v("dor_numero")} · fonte: ${v("dor_fonte")}
- **O processo mais crítico:** ${v("processo")}
- **A reunião semanal (cadência):** ${v("reuniao_dia")}, ${v("reuniao_hora")} · ${v("reuniao_quem")}${d.diagnostico_relatorio ? `

### Relatório do Diagnóstico da Excelência (importado pelo dono: o texto do arquivo que ele enviou)
${d.diagnostico_relatorio}` : ""}`;
}

// As porcentagens do Diagnóstico, da mais fraca para a mais forte: a mais fraca é por onde a
// empresa mais perde. Vale o que o dono digitou ou o que veio do relatório importado.
export function diagnosticoMd(d) {
  const g = d?.diagnostico || {};
  const tem = ENGRENAGENS.filter(([k]) => Number.isFinite(g[k]));
  if (!tem.length && !d?.diagnostico_relatorio) return "ainda não feito (link: https://cloone.app/diagnostico-da-excelencia/pesquisa)";
  const partes = [];
  if (d.diagnostico_total != null) partes.push(`nota geral ${d.diagnostico_total}/100${d.diagnostico_estagio ? ` (estágio: ${d.diagnostico_estagio})` : ""}`);
  if (tem.length) partes.push([...tem].sort((a, b) => g[a[0]] - g[b[0]]).map(([k, n]) => `${n} ${g[k]}%`).join(" · ") + " (da mais fraca para a mais forte)");
  const faltam = ENGRENAGENS.filter(([k]) => !Number.isFinite(g[k])).map(([, n]) => n);
  if (tem.length && faltam.length) partes.push(`sem número: ${faltam.join(", ")}`);
  partes.push(d.diagnostico_relatorio ? "relatório completo importado, abaixo" : "digitado pelo dono");
  return partes.join(" · ");
}

// Feito o Começar (pelo formulário ou pela entrevista), o Shepherd e a Aurora entram no time.
export async function ativaComeco(licencaId) {
  await q(`INSERT INTO ativacoes (licenca_id, agente, engatada_em) VALUES ($1, 'shepherd', now()) ON CONFLICT DO NOTHING`, [licencaId]);
  await q(`INSERT INTO ativacoes (licenca_id, agente) VALUES ($1, 'aurora-rotina') ON CONFLICT DO NOTHING`, [licencaId]);
}

export async function leMarco(licencaId) {
  const { rows } = await q("SELECT dados, feito_em FROM marco_zero WHERE licenca_id = $1", [licencaId]);
  return { dados: rows[0]?.dados || {}, feito: !!rows[0]?.feito_em, feito_em: rows[0]?.feito_em || null };
}

// ---------- O time ----------
async function leAtivacoes(licencaId) {
  const { rows } = await q("SELECT agente, ativada_em, antecipada, engatada_em FROM ativacoes WHERE licenca_id = $1", [licencaId]);
  return Object.fromEntries(rows.map((r) => [r.agente, r]));
}
export async function ovelhaAtiva(licencaId, slug) {
  const { rows } = await q("SELECT 1 FROM ativacoes WHERE licenca_id = $1 AND agente = $2", [licencaId, slug]);
  return !!rows[0];
}
// A última entrega de cada ovelha diz se ela já está pronta para liberar a próxima.
async function ultimasEntregas(licencaId) {
  const { rows } = await q(`SELECT DISTINCT ON (agente) agente, engate, criado_em FROM entregas WHERE licenca_id = $1 ORDER BY agente, criado_em DESC`, [licencaId]);
  return Object.fromEntries(rows.map((r) => [r.agente, r]));
}

function montaTime(C, at, ult) {
  const proxima = ORDEM.find((s) => !at[s]) || null;
  return {
    proxima,
    time: ORDEM.map((slug, i) => {
      const a = C.agentes.find((x) => x.slug === slug);
      const antes = i ? ORDEM[i - 1] : null;
      const pronta = slug === "shepherd" ? true : !!(at[slug]?.engatada_em || ult[slug]?.engate?.pronto);
      return {
        slug, nome: a.nome, engrenagem: a.engrenagem, cor: a.cor, tom: a.tom, imagem: a.imagem,
        ativa: !!at[slug], ativada_em: at[slug]?.ativada_em || null, antecipada: !!at[slug]?.antecipada, engatada_em: at[slug]?.engatada_em || null,
        pronta, motivo: ult[slug]?.engate?.motivo || null,
        semana: SEMANA_SUGERIDA[slug], libera: LIBERA[slug] || null,
        depende: antes ? { slug: antes, nome: C.agentes.find((x) => x.slug === antes).nome } : null,
        // A próxima pode ser ativada sem aviso quando a anterior já está pronta.
        recomendada: slug === proxima && !!antes && !!at[antes] && !!(at[antes]?.engatada_em || ult[antes]?.engate?.pronto),
      };
    }),
  };
}

// ---------- A rodada ----------
const COLS = "id, licenca_id, semana::text AS semana, estado, prioridade, resumo, erro, painel, decisoes, arvore";
// As decisões que o dono já respondeu no resumo da rodada, como a árvore as viu.
const decisoesVistas = (rodada) => JSON.stringify((rodada?.decisoes || []).map((d) => d?.resposta || null));
// A árvore foi montada antes de o dono responder (ou mudar) uma decisão do resumo, e o foco ainda não foi escolhido:
// ela é remontada quando o dono abre, para o foco não contrariar o que ele acabou de decidir.
const semResposta = (v) => /^\[(null,?)*\]$/.test(v);
const arvoreDesatualizada = (rodada) => {
  const a = rodada?.arvore, agora = decisoesVistas(rodada), viu = a?.decisoes_vistas ?? "[]";
  return a?.estado === "pronta" && !a.escolha && agora !== viu && !(semResposta(agora) && semResposta(viu));
};

// ---------- O Plano da Excelência na rodada ----------
// Com a API ligada, a rodada parte do plano aprovado: toda segunda, cada ovelha confere as ações
// dela da semana que passou, e a rodada mostra o que o plano pede nesta semana.
// Para a conversa livre com uma ovelha: em que semana o plano está, o que ele pede, o que ficou
// para trás e o que o dono decidiu na última rodada. Sem isso, a ovelha perguntava de novo o que já
// estava decidido (a auditoria com a IA de verdade pegou isso).
export async function contextoDaConversa(licencaId) {
  const nomeDe = (slug) => ENGRENAGEM[slug]?.ovelha || slug;
  const linha = (a) => `- [${nomeDe(a.ovelha)}] ${a.texto}${a.quem ? ` · quem: ${a.quem}` : ""}${a.ate ? ` · ${a.ate}` : ""}${a.estado === "feito" ? " · FEITO" : a.atrasada ? " · ATRASADA" : ""}`;
  const partes = [];
  const pl = await planoAprovado(licencaId);
  const S = pl ? semanaDoDono(pl) : null;
  if (S) {
    partes.push(`## O Plano da Excelência (aprovado pelo dono)
Manchete: ${pl.dados.manchete || ""}
${S.semana < 1 ? `O plano começa em ${S.inicio}. A semana 1:` : S.semana > S.total ? "O plano de 13 semanas terminou." : `Agora: semana ${S.semana} de ${S.total}${S.foco ? ` (${S.foco})` : ""}.`}
${S.acoes.map(linha).join("\n") || "Nenhuma ação nesta semana."}${S.atrasadas.length ? `\nFicaram para trás:\n${S.atrasadas.map(linha).join("\n")}` : ""}
As partes do plano, em ordem: ${(pl.dados.fases || []).map((f) => `${f.nome} (semanas ${f.de} a ${f.ate})`).join(", ") || "Aurora, Mimosa, Clara, Firmina, Dolly, Lupita e Estrela"}.`);
  }
  const { rows: [r] } = await q("SELECT semana::text AS semana, prioridade, painel, decisoes, arvore FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' ORDER BY semana DESC LIMIT 1", [licencaId]);
  const foco = r?.arvore?.escolha?.foco;
  if (r?.painel || foco) {
    const P = r.painel || {};
    const dec = (P.decisoes || []).map((d, i) => `- ${d.pergunta} → ${r.decisoes?.[i]?.resposta || "(sem resposta)"}`).join("\n");
    partes.push(`## A última rodada (${dataBR(isoData(r.semana))})${r.painel ? `
${P.manchete || ""}
Andou: ${P.andou?.detalhe || P.andou?.curto || "-"}
Travou: ${P.travou?.detalhe || P.travou?.curto || "-"}` : ""}${foco ? `\nO foco da semana (o dono escolheu na Árvore de Decisão): ${focoMd(foco)}` : r.prioridade ? `\nA coisa mais importante da semana (escolha do dono): ${r.prioridade}` : ""}${dec ? `\nO que o dono decidiu:\n${dec}` : ""}`);
  }
  return partes.join("\n\n");
}

export async function planoAprovado(licencaId) {
  const { rows } = await q("SELECT inicio::text AS inicio, dados, marcas FROM planos WHERE licenca_id = $1 AND estado = 'aprovado' AND dados IS NOT NULL", [licencaId]);
  return rows[0] || null;
}
async function estadoDoPlano(licencaId) {
  const { rows } = await q("SELECT estado FROM planos WHERE licenca_id = $1", [licencaId]);
  return rows[0]?.estado || null;
}
// A semana do plano em que cai a rodada (a semana 1 é a do início do plano).
const semanaNoPlano = (inicio, semana) => Math.round((Date.parse(semana) - Date.parse(isoData(inicio))) / (7 * 864e5)) + 1;
const semanaDoPlanoEm = (pl, n) => naData(pl?.dados?.semanas?.find((s) => s.semana === n) || null, pl?.inicio);
const donaDaAcao = (a, s) => a.ovelha || s.ovelha;
export const FEITO = ["Feito", "Em parte…", "Não feito…"];
const MARCADA = { texto: "Feito", prova: null, nao_sei: false, origem: "plano" };
async function rodadaAtual(licencaId) {
  const { rows: [ult] } = await q(`SELECT ${COLS} FROM rodadas WHERE licenca_id = $1 ORDER BY semana DESC LIMIT 1`, [licencaId]);
  const hoje = segundaDe();
  // Uma rodada aberta de uma semana passada continua valendo: é a rodada atrasada.
  if (ult && (ult.estado !== "fechada" || ult.semana >= hoje)) return ult;
  const { rows: [nova] } = await q(
    `INSERT INTO rodadas (licenca_id, semana) VALUES ($1, $2) ON CONFLICT (licenca_id, semana) DO UPDATE SET licenca_id = EXCLUDED.licenca_id RETURNING ${COLS}`,
    [licencaId, hoje]);
  return nova;
}
const isoData = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));


// As perguntas desta rodada: a abertura do Shepherd (a partir da segunda rodada) e as de cada ovelha ativa,
// na ordem do Motor. Na primeira rodada depois de ativada, a ovelha faz as perguntas de montagem.
async function perguntasDe(licencaId, rodada, marco, pl = undefined) {
  if (pl === undefined) pl = iaLigada() ? await planoAprovado(licencaId) : null;
  const at = await leAtivacoes(licencaId);
  const { rows: ant } = await q("SELECT id, semana, prioridade, arvore FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' AND semana < $2 ORDER BY semana DESC LIMIT 1", [licencaId, rodada.semana]);
  const { rows: ent } = await q("SELECT DISTINCT agente FROM entregas WHERE licenca_id = $1 AND rodada_id <> $2", [licencaId, rodada.id]);
  const jaEntregou = new Set(ent.map((r) => r.agente));
  const lista = [];
  if (ant[0]) {
    const reuniao = [marco.reuniao_dia, marco.reuniao_hora].filter(Boolean).join(", ") || "a combinada";
    const troca = (s) => s?.replace("{prioridade}", ant[0].prioridade || "a combinada").replace("{reuniao}", reuniao);
    // O foco escolhido na Árvore de Decisão: o Shepherd confere a tarefa (fez?) e o resultado (o número).
    // Sem ele, com o plano, a coisa mais importante vem do plano: o Shepherd só confere a reunião.
    const foco = ant[0].arvore?.escolha?.foco;
    if (foco) {
      // A direção do número é a combinada no indicador. A pergunta da direção só aparece enquanto ela não
      // foi combinada (e fica na rodada em que o dono a respondeu, para ele poder mudar).
      const ind = await indicadorDe(licencaId, foco.numero?.indicador);
      const ps = perguntasDoFoco(foco, FEITO, ind ? (ind.direcao_rodada_id === rodada.id ? null : ind.direcao) : foco.numero?.direcao);
      // As ações do foco marcadas como feitas durante a semana: a rodada já chega respondida.
      const acs = acoesDoFocoCom(ant[0], pl?.marcas || {});
      if (acs.length && acs.every((a) => a.estado === "feito")) ps[0].marcada = true;
      lista.push(...ps);
    }
    for (const p of PERGUNTAS.shepherd.abre.filter((x) => x.id !== "prioridade" || (!pl && !foco)))
      lista.push({ ...p, agente: "shepherd", fase: "abre", texto: troca(p.texto), pergunte: troca(p.pergunte) });
  }
  // As ações do plano da semana que passou: cada uma perguntada pela ovelha que a acompanha
  // (se ela ainda não entrou no time, o Shepherd pergunta por ela).
  if (pl) {
    const n = semanaNoPlano(pl.inicio, rodada.semana);
    const s = semanaDoPlanoEm(pl, n - 1);
    for (const a of s?.acoes || []) {
      const dona = donaDaAcao(a, s);
      lista.push({
        id: a.id, agente: at[dona] ? dona : "shepherd", fase: "plano", tipo: "opcoes", opcoes: FEITO, prova: true,
        texto: `Semana ${s.semana} do plano: “${a.texto}”${a.quem ? ` (${a.quem}${a.ate ? `, ${a.ate}` : ""})` : ""}. Foi feito?`,
        acao: { ...a, ovelha: dona, semana: s.semana },
        // Se o dono já marcou como feita durante a semana, a rodada já vem respondida.
        marcada: comEstado(a, s, pl.marcas || {}).estado === "feito",
      });
    }
  }
  // As perguntas de cada ovelha: a montagem na primeira rodada dela. Com o plano, as de toda semana
  // ficam só com a ovelha que está entrando agora (a última que entrou), que precisa delas para pegar;
  // as outras acompanham pelas ações do plano.
  const ativas = ORDEM.slice(1).filter((x) => at[x]);
  for (const slug of ativas) {
    const fase = jaEntregou.has(slug) ? "semana" : "montagem";
    if (pl && fase === "semana" && slug !== ativas.at(-1)) continue;
    for (const p of PERGUNTAS[slug][fase]) lista.push({ ...p, agente: slug, fase });
  }
  return lista;
}

async function leRodada(licencaId, rodada, marco, md) {
  const pl = iaLigada() ? await planoAprovado(licencaId) : null;
  const perguntas = await perguntasDe(licencaId, rodada, marco, pl);
  const { rows: resp } = await q("SELECT agente, pergunta, texto, prova, nao_sei, origem, valor FROM respostas WHERE rodada_id = $1", [rodada.id]);
  const { rows: ent } = await q("SELECT id, agente, texto, propostas, engate, aprovada_em FROM entregas WHERE rodada_id = $1", [rodada.id]);
  const { rows: sug } = await q("SELECT agente, estado, itens FROM sugestoes WHERE rodada_id = $1", [rodada.id]);
  const chave = (r) => r.agente + "/" + (r.pergunta ?? r.id);
  const respostas = Object.fromEntries(resp.map((r) => [chave(r), r]));
  for (const p of perguntas) if (p.marcada && !respostas[chave(p)]) respostas[chave(p)] = MARCADA;
  const sugestao = (p) => p.rascunho ? sug.find((s) => s.agente === p.agente && s.estado === "pronta")?.itens.find((i) => i.pergunta === p.id) || null : null;
  const faltam = perguntas.filter((p) => !respostas[chave(p)]).length;
  const semana = isoData(rodada.semana);
  // As ovelhas que ainda estão escrevendo as sugestões das perguntas sem resposta.
  const preparando = sug.filter((s) => s.estado === "preparando" && perguntas.some((p) => p.agente === s.agente && p.rascunho && !respostas[chave(p)])).map((s) => s.agente);
  const lf = await conferenciaDoFoco(licencaId, rodada, perguntas, (p) => respostas[chave(p)]);
  const escolhido = rodada.arvore?.escolha?.foco;
  return {
    id: rodada.id, semana, semana_br: dataBR(semana), atrasada: semana < segundaDe(), estado: rodada.estado, prioridade: rodada.prioridade,
    resumo_html: md(rodada.resumo || ""), erro: rodada.erro,
    perguntas: perguntas.map((p) => ({ ...p, resposta: respostas[chave(p)] || null, quem_sabe: respostas[chave(p)]?.nao_sei ? paraQuemSabe(p) : null, sugestao: sugestao(p), leitura: p === lf?.depois ? lf.leitura : null })),
    faltam, preparando,
    plano: pl ? planoDaRodada(pl, semana) : null,
    painel: rodada.painel || null,
    decisoes: rodada.decisoes || [],
    arvore: arvoreDesatualizada(rodada) ? { estado: "desatualizada" } : rodada.arvore || null,
    // As ações do foco desta semana, com a marca (o dono marca como as do plano).
    foco_acoes: escolhido ? acoesDoFocoCom(rodada, pl?.marcas || {}) : [],
    entregas: ORDEM.map((s) => ent.find((e) => e.agente === s)).filter(Boolean).map((e) => ({ ...e, html: md(e.texto) })),
  };
}

// O que a rodada mostra do plano: a semana de agora (o que o plano pede) e a que passou.
function planoDaRodada(pl, semana) {
  const n = semanaNoPlano(pl.inicio, semana);
  const hoje = hojeSP();
  const ver = (s) => s && { semana: s.semana, inicio_br: dataBR(isoData(s.inicio)), foco: s.foco, ovelha: s.ovelha, acoes: s.acoes.map((a) => ({ ...comEstado(a, s, pl.marcas || {}, hoje), ovelha: donaDaAcao(a, s) })) };
  return { semana: n, total: pl.dados.semanas.length, manchete: pl.dados.manchete, agora: ver(semanaDoPlanoEm(pl, Math.max(1, n))), passou: ver(semanaDoPlanoEm(pl, n - 1)) };
}
const acaoMd = (a) => `- [${a.ovelha}] ${a.texto}${a.quem ? ` · quem: ${a.quem}` : ""}${a.ate ? ` · ${a.ate}` : ""}${a.prova ? ` · prova: ${a.prova}` : ""}`;

const ORIGEM = { plano: " [o dono marcou como feito no plano, durante a semana]", aceita: " [sugestão da ovelha, aceita pelo dono]", ajustada: " [sugestão da ovelha, ajustada pelo dono]", recusada: " [o dono recusou a sugestão da ovelha: não se aplica]" };
const linhaResposta = (p, r) => `- ${p.texto}\n  → ${r ? (r.nao_sei ? (p.sugere ? "NÃO SEI: é uma decisão do dono, e ele quer que você sugira. Sugira, deixando claro que é sugestão para ele confirmar" : "NÃO SEI (o dono vai perguntar a quem sabe)") : r.texto || "(em branco)") + (r.prova ? ` [${PROVAS[r.prova] || r.prova}]` : "") + (ORIGEM[r.origem] || "") : "(sem resposta)"}`;

// ---------- As sugestões ao abrir a rodada ----------
// Cada ovelha com perguntas de rascunho ainda sem resposta escreve as suas sugestões, em segundo plano.
// Uma vez por rodada; se deu erro (ou ficou presa), tenta de novo depois de alguns minutos.
export async function preparaSugestoes({ C, licenca, rodada, marco, cerebroMd }) {
  if (!iaLigada() || rodada.estado !== "aberta") return;
  const perguntas = await perguntasDe(licenca.id, rodada, marco);
  const { rows: resp } = await q("SELECT agente, pergunta FROM respostas WHERE rodada_id = $1", [rodada.id]);
  const respondida = (p) => resp.some((r) => r.agente === p.agente && r.pergunta === p.id);
  const slugs = [...new Set(perguntas.filter((p) => p.rascunho && !respondida(p)).map((p) => p.agente))];
  for (const slug of slugs) {
    const { rows: [vez] } = await q(
      `INSERT INTO sugestoes (rodada_id, agente) VALUES ($1, $2)
       ON CONFLICT (rodada_id, agente) DO UPDATE SET estado = 'preparando', itens = '[]'::jsonb, criado_em = now()
         WHERE (sugestoes.estado = 'erro' AND sugestoes.criado_em < now() - interval '10 minutes')
            OR (sugestoes.estado = 'preparando' AND sugestoes.criado_em < now() - interval '5 minutes')
       RETURNING agente`, [rodada.id, slug]);
    if (!vez) continue; // já está pronta ou alguém já está preparando
    const a = C.agentes.find((x) => x.slug === slug);
    const ps = perguntas.filter((p) => p.agente === slug && p.rascunho && !respondida(p));
    const empresa = licenca.cerebro?.empresa || licenca.empresa;
    const contexto = `<cerebro_da_empresa>\n${cerebroMd}\n\n${marcoMd(marco)}\n</cerebro_da_empresa>`;
    const mensagem = `Rodada da semana de ${dataBR(isoData(rodada.semana))}. É a sua primeira rodada no time do dono: a fase de MONTAGEM.

## As perguntas para você sugerir a resposta
${ps.map((p) => `- id "${p.id}": ${p.texto}${p.tipo === "opcoes" ? `\n  Opções: ${p.opcoes.map((o) => `"${o.replace("…", "")}"`).join(", ")}` : ""}${p.ajuda ? `\n  (o que o dono vê de ajuda: ${p.ajuda})` : ""}`).join("\n")}

## O que a sua parte precisa deixar pronto (o critério para liberar a próxima ovelha)
${criterioMd(slug)}

Escreva agora as sugestões. Pule só a pergunta em que você não teria nada concreto a sugerir sem inventar.`;
    sugestoesDaRodada({ agente: a, empresa, contexto, mensagem })
      .then((r) => q("UPDATE sugestoes SET estado = 'pronta', itens = $3, tokens_entrada = $4, tokens_saida = $5 WHERE rodada_id = $1 AND agente = $2",
        [rodada.id, slug, JSON.stringify(r.sugestoes.filter((s) => ps.some((p) => p.id === s.pergunta))), r.entrada, r.saida]))
      .catch(async (err) => {
        console.error("sugestões:", slug, err?.status || "", err?.message);
        await q("UPDATE sugestoes SET estado = 'erro' WHERE rodada_id = $1 AND agente = $2", [rodada.id, slug]).catch(() => {});
      });
  }
}

// O resumo da semana em partes, como o Shepherd mandou, cortado no tamanho da tela.
const curto = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
export function normalizaPainel(p) {
  if (!p || typeof p !== "object" || !curto(p.manchete, 200)) return null;
  const sinal = (x) => (x && typeof x === "object" && curto(x.curto, 200) ? { curto: curto(x.curto, 200), detalhe: curto(x.detalhe, 1500) } : null);
  return {
    manchete: curto(p.manchete, 200),
    decisoes: (Array.isArray(p.decisoes) ? p.decisoes : []).map((d) => ({
      pergunta: curto(d?.pergunta, 300), porque: curto(d?.porque, 300),
      opcoes: (Array.isArray(d?.opcoes) ? d.opcoes : []).map((o) => curto(o, 60)).filter(Boolean).slice(0, 3),
    })).filter((d) => d.pergunta).slice(0, 3),
    andou: sinal(p.andou), travou: sinal(p.travou), nao_pode_falhar: sinal(p.nao_pode_falhar),
  };
}

// ---------- O foco da semana passada, conferido na abertura ----------
// As ações do foco: marcadas como as do plano (planos.marcas), com o id "f<rodada>a<n>". O prazo sem data
// é o domingo da semana do foco.
export const idAcaoDoFoco = (rodadaId, i) => `f${rodadaId}a${i + 1}`;
function acoesDoFocoCom(rodada, marcas) {
  const f = rodada?.arvore?.escolha?.foco;
  return (f?.acoes || []).map((a, i) => comEstado({ ...a, id: idAcaoDoFoco(rodada.id, i), ovelha: f.ovelha }, { inicio: isoData(rodada.semana) }, marcas));
}
// A leitura (tarefa × resultado) aparece depois da última pergunta do foco. A direção é a do indicador;
// a evolução é o histórico do indicador (mesmo de semanas com outro foco); a recomendação, do servidor.
async function conferenciaDoFoco(licencaId, rodada, perguntas, r) {
  const doFoco = perguntas.filter((p) => p.agente === "shepherd" && ["foco", "foco_direcao", "foco_numero"].includes(p.id));
  const pf = doFoco.find((p) => p.id === "foco");
  if (!pf) return null;
  const pn = doFoco.find((p) => p.id === "foco_numero");
  const ind = await indicadorDe(licencaId, pf.foco.numero?.indicador);
  const dir = ind ? ind.direcao : pf.foco.numero?.direcao || null;
  const historico = ind ? (await historicos(licencaId)).get(ind.ref) || [] : [];
  // A medida de antes: a última do indicador antes desta rodada (mesmo de outro foco), não o "hoje" escrito no foco.
  const semana = isoData(rodada.semana);
  const antes = historico.filter((p) => p.valor != null && p.semana < semana).at(-1) || null;
  const leitura = leituraDoFoco(pf.foco, r(pf), pn ? r(pn) : null, dir, antes);
  const lf = { foco: pf.foco, depois: doFoco.at(-1), leitura, indicador: ind };
  if (!leitura) return lf;
  const evolucao = ind ? evolucaoDe(ind.nome, historico, dir, ind.meta || pf.foco.numero.meta) : null;
  // Há quantas rodadas seguidas (até esta) o número não é medido.
  let semMedida = 0;
  for (let k = historico.length - 1; k >= 0 && historico[k].valor == null && !historico[k].base && !historico[k].sem_confirmar; k--) semMedida++;
  return { ...lf, leitura: { ...leitura, evolucao, historico, recomendacao: recomendacaoDoFoco(leitura, evolucao, { critico: !!ind?.critico, semMedida }) } };
}
const ACAO_MD = { firmar: "firmar o mesmo foco mais uma semana", ajustar: "manter o número e atacar outra causa", menor: "fazer um foco menor, só o primeiro passo",
  medir: "firmar o foco e combinar quem mede, quando e como", trocar: "trocar de foco" };
const focoPassadoMd = (lf) => {
  if (!lf) return "";
  const l = lf.leitura;
  return `\n## O foco da semana passada (o dono escolheu na Árvore de Decisão)\n${focoMd(lf.foco)}\n${l ? `A conferência do portal (tarefa × resultado): ${l.texto}` : "O dono não respondeu sobre ele."}${l?.historico?.length ? `\nHistórico do número (cada medida com a origem): ${l.historico.map((p) => `${p.texto} [${p.fonte}]`).join(" → ")}` : ""}${l?.evolucao ? `\nEvolução do número (${l.evolucao.nome}): ${evolucaoMd(l.evolucao)}` : ""}${l?.recomendacao ? `\nO portal recomenda ${ACAO_MD[l.recomendacao.acao]}, ${l.recomendacao.porque}` : ""}\nUse esta conferência: não diga que o foco funcionou se o número não andou.\n`;
};

// ---------- Os padrões do dono: fatos das últimas semanas (padroes.js) ----------
// Uma linha por rodada fechada (e a desta, se estiver fechando): o que o portal registrou, sem interpretação.
async function padroesDe(licencaId, rodada) {
  const { rows } = await q(`SELECT r.id, r.semana::text AS semana, r.fechada_em, r.arvore->'escolha' AS escolha,
      (SELECT count(*) FROM respostas x WHERE x.rodada_id = r.id)::int AS perguntas,
      (SELECT count(*) FROM respostas x WHERE x.rodada_id = r.id AND x.nao_sei)::int AS nao_sei,
      (SELECT texto FROM respostas x WHERE x.rodada_id = r.id AND x.agente = 'shepherd' AND x.pergunta = 'foco' AND NOT x.nao_sei) AS fez,
      (SELECT row_to_json(x) FROM respostas x WHERE x.rodada_id = r.id AND x.agente = 'shepherd' AND x.pergunta = 'foco_numero') AS numero
    FROM rodadas r WHERE r.licenca_id = $1 AND r.semana <= $2 AND (r.estado = 'fechada' OR r.id = $3) ORDER BY r.semana DESC LIMIT 8`, [licencaId, rodada.semana, rodada.id]);
  rows.reverse();
  // A semana em que o dono marcou todas as ações do foco: a rodada chega com "Feito" e não grava resposta.
  const { rows: [pl] } = await q("SELECT marcas FROM planos WHERE licenca_id = $1", [licencaId]);
  const marcas = pl?.marcas || {};
  const tudoMarcado = (ant) => { const ac = ant?.escolha?.foco?.acoes || [];
    return ac.length > 0 && ac.every((a, i) => { const m = marcas[idAcaoDoFoco(ant.id, i)]; return m?.estado === "feito" && m.texto === a.texto; }); };
  return padroesDoDono(rows.map((x, k) => {
    const antes = rows[k - 1]?.escolha?.foco?.numero?.indicador, agora = x.escolha?.foco?.numero?.indicador;
    return {
      semana: x.semana, atrasada: x.fechada_em ? hojeSP(new Date(x.fechada_em)) > somaDiasIso(x.semana, 6) : null,
      tarefa: x.fez ? estadoDaResposta(x.fez) || "nao" : tudoMarcado(rows[k - 1]) ? "feito" : null, mediu: x.numero ? valorDaResposta(x.numero) != null : null,
      trocou: antes && agora ? antes !== agora : null, seguiu: x.escolha?.seguiu ?? null, nao_sei: x.nao_sei, perguntas: x.perguntas,
    };
  }));
}
const somaDiasIso = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// A etapa do Método e os números da empresa, para a IA (a Árvore e o foco escrito pelo dono).
async function metodoMd(licencaId, ativas, marcoDados, doFoco = null) {
  // A próxima engrenagem só entra depois que a última montada pegou (o engate da ovelha dela).
  const at = await leAtivacoes(licencaId), ult = await ultimasEntregas(licencaId);
  const ultima = ENG_DO_METODO.filter((e) => ativas.has(e.slug)).at(-1)?.slug;
  // Uma vez pronta (algum engate dela disse que pegou), a próxima fica liberada: uma semana ruim não volta atrás.
  const { rows: pegou } = ultima && !at[ultima]?.engatada_em && !ult[ultima]?.engate?.pronto
    ? await q("SELECT 1 FROM entregas WHERE licenca_id = $1 AND agente = $2 AND (engate->>'pronto')::boolean IS TRUE LIMIT 1", [licencaId, ultima]) : { rows: [] };
  const engatada = !ultima || !!(at[ultima]?.engatada_em || ult[ultima]?.engate?.pronto || pegou.length);
  const et = etapaDe(ativas, { engatada, doFoco });
  const crit = (id) => ENG_DO_METODO.find((e) => e.id === id);
  const lista = await indicadoresDe(licencaId);
  const h = await historicos(licencaId);
  const mz = !lista.some((i) => i.origem === "marco_zero") && marcoDados?.dor ? `${marcoDados.dor}${marcoDados.dor_numero ? ` — ${marcoDados.dor_numero}` : ""}` : null;
  return { etapa: et, md: `## A etapa da empresa no Método (Motor da Excelência)
${etapaMd(et)}
Um foco só pode ser de uma engrenagem já montada${et.liberada ? " ou da próxima, que já está liberada" : ""}: o Método monta uma engrenagem de cada vez, e um foco fora disso é descartado pelo portal.
${et.montadas.map((id) => `- ${NOME_ENGRENAGEM[id]}: ${criterioMd(crit(id).slug)}`).join("\n")}

## Os números que a empresa acompanha (com o histórico e a origem de cada medida)
${lista.length || mz ? indicadoresMd(lista, h, mz) : "Nenhum ainda."}
Se um foco usar um destes números, ponha o id dele em "numero.indicador" e use o mesmo nome: o histórico continua. Não invente medida que não está aqui.` };
}

// ---------- O que a rodada passa para a IA (as entregas, o resumo e a Árvore usam o mesmo) ----------
const contextoDaRodada = (cerebroMd, marco) => `<cerebro_da_empresa>\n${cerebroMd}\n\n${marcoMd(marco)}\n</cerebro_da_empresa>`;
// As perguntas da rodada e as respostas do dono, ovelha por ovelha.
const todasMd = (C, perguntas, r) => ORDEM.map((s) => {
  const ps = perguntas.filter((p) => p.agente === s);
  return ps.length ? `### ${C.agentes.find((a) => a.slug === s).nome}\n${ps.map((p) => linhaResposta(p, r(p))).join("\n")}` : "";
}).filter(Boolean).join("\n\n");
// As decisões que o dono tomou no resumo da rodada anterior a esta.
async function decididasAntes(licencaId, semana) {
  const { rows: [ant] } = await q("SELECT painel, decisoes FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' AND semana < $2 ORDER BY semana DESC LIMIT 1", [licencaId, semana]);
  return (ant?.painel?.decisoes || []).map((d, i) => `- ${d.pergunta}\n  → ${ant.decisoes?.[i]?.resposta || "(o dono ainda não respondeu)"}`).join("\n");
}
// O plano na rodada: a semana que passou e a de agora (de uma ovelha só, com slug).
function planoMdDe(C, pr, slug = null) {
  if (!pr) return "";
  const nome = (x) => C.agentes.find((a) => a.slug === x)?.nome || x;
  const filtra = (s) => (s?.acoes || []).filter((a) => !slug || a.ovelha === slug).map((a) => ({ ...a, ovelha: nome(a.ovelha) }));
  const agora = filtra(pr.agora), passou = filtra(pr.passou);
  return `\n## O Plano da Excelência (aprovado pelo dono): semana ${pr.semana} de ${pr.total}
Manchete do plano: ${pr.manchete}
${passou.length ? `${slug ? "As suas ações" : "As ações"} da semana ${pr.passou.semana} (a que passou; o dono respondeu se foram feitas, nas perguntas acima):\n${passou.map(acaoMd).join("\n")}` : "Nenhuma ação" + (slug ? " sua" : "") + " na semana que passou."}
${agora.length ? `${slug ? "As suas ações" : "As ações"} desta semana (a ${pr.agora.semana}${pr.agora.foco ? `: ${pr.agora.foco}` : ""}):\n${agora.map(acaoMd).join("\n")}` : "Nenhuma ação" + (slug ? " sua" : "") + " nesta semana."}
`;
}

// Fecha a rodada: cada ovelha ativa faz a sua entrega; o Shepherd junta e sugere a coisa mais importante da semana.
// Cada entrega tenta de novo antes de desistir. soFaltam: refaz só as entregas que faltaram (e o resumo do Shepherd).
export async function processaRodada({ C, licenca, rodadaId, cerebroMd, soFaltam = false, portal = "" }) {
  const { rows: [rodada] } = await q(`SELECT ${COLS} FROM rodadas WHERE id = $1`, [rodadaId]);
  const marco = await leMarco(licenca.id);
  const pl = await planoAprovado(licenca.id);
  const perguntas = await perguntasDe(licenca.id, rodada, marco.dados, pl);
  const { rows: resp } = await q("SELECT agente, pergunta, texto, prova, nao_sei, origem, valor FROM respostas WHERE rodada_id = $1", [rodadaId]);
  const pr = pl ? planoDaRodada(pl, isoData(rodada.semana)) : null;
  const decididas = await decididasAntes(licenca.id, rodada.semana);
  const planoMd = (slug = null) => planoMdDe(C, pr, slug);
  const r = (p) => resp.find((x) => x.agente === p.agente && x.pergunta === p.id) || (p.marcada ? MARCADA : undefined);
  const empresa = licenca.cerebro?.empresa || licenca.empresa;
  const contexto = contextoDaRodada(cerebroMd, marco.dados);
  const todas = todasMd(C, perguntas, r);
  const semana = dataBR(isoData(rodada.semana));
  const erros = [];
  const feitas = [];
  // Refazendo: as entregas que já vieram ficam como estão.
  const { rows: jaFeitas } = soFaltam ? await q("SELECT agente, texto, propostas, engate FROM entregas WHERE rodada_id = $1", [rodadaId]) : { rows: [] };

  // O foco da semana passada e a conferência dele (as ovelhas também precisam saber qual foco o dono confirmou).
  const conf = await conferenciaDoFoco(licenca.id, rodada, perguntas, r);
  // As ovelhas fazem as entregas ao mesmo tempo; o Shepherd espera todas para fechar.
  const prontas = await Promise.all(ORDEM.slice(1).map(async (slug) => {
    const ps = perguntas.filter((p) => p.agente === slug);
    if (!ps.length) return null;
    const a = C.agentes.find((x) => x.slug === slug);
    const ja = jaFeitas.find((e) => e.agente === slug);
    if (ja) return { nome: a.nome, texto: ja.texto, propostas: ja.propostas || [], engate: ja.engate || null };
    const { rows: antes } = await q("SELECT texto, criado_em FROM entregas WHERE licenca_id = $1 AND agente = $2 AND rodada_id <> $3 ORDER BY criado_em DESC LIMIT 2", [licenca.id, slug, rodadaId]);
    const pesquisa = slug === "clara-cliente" ? await resumoPesquisa(licenca.id, "cliente") : slug === "mimosa-equipe" ? await resumoPesquisa(licenca.id, "equipe") : null;
    const mensagem = `Rodada da semana de ${semana}. Fase da sua parte: ${ps[0].fase === "montagem" ? "MONTAGEM (a primeira rodada depois de você ser ativada: monte o que a sua skill manda montar nas semanas de instalação)" : "TODA SEMANA (você já está montada: acompanhe e ajuste)"}.

## As suas perguntas e as respostas do dono
${ps.map((p) => linhaResposta(p, r(p))).join("\n")}

## A rodada inteira (para você ver o que as outras ovelhas ouviram)
${todas}
${pesquisa ? `\n## As respostas do link de pesquisa (últimos 14 dias)\n${pesquisa.texto}\n` : ""}
${planoMd(slug)}${pr ? "Na sua entrega, ajude o dono a fazer as suas ações desta semana do plano (o que mandar para a equipe, o modelo, a lista). Se uma ação da semana passada não foi feita, diga o que fazer com ela.\n" : ""}${decididas ? `\n## O que o dono decidiu na rodada passada\n${decididas}\nSe alguma dessas decisões fala do foco e o foco confirmado na Árvore de Decisão (${conf?.foco?.titulo ? `“${conf.foco.titulo}”` : "o da semana passada"}) é outro, vale o foco confirmado: foi a última palavra do dono. Não diga que o foco mudou se ele não mudou.\n` : ""}
## As suas duas últimas entregas
${antes.length ? antes.map((e) => `--- ${dataBR(isoData(e.criado_em))}\n${e.texto.slice(0, 3000)}`).join("\n\n") : "Nenhuma: esta é a primeira."}

## O critério para liberar a próxima ovelha (o Critério de Engate da sua parte)
${criterioMd(slug)}

Faça agora a sua entrega da semana.`;
    try {
      const e = await tentaDeNovo(() => entregaDaRodada({ agente: a, empresa, contexto, mensagem }), { rotulo: `rodada: ${slug}` });
      await q(`INSERT INTO entregas (rodada_id, licenca_id, agente, texto, propostas, engate, tokens_entrada, tokens_saida) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
               ON CONFLICT (rodada_id, agente) DO UPDATE SET texto = $4, propostas = $5, engate = $6, tokens_entrada = $7, tokens_saida = $8, criado_em = now()`,
        [rodadaId, licenca.id, slug, e.texto, JSON.stringify(e.json?.propostas || []), e.json?.engate ? JSON.stringify(e.json.engate) : null, e.entrada, e.saida]);
      return { nome: a.nome, texto: e.texto, propostas: e.json?.propostas || [], engate: e.json?.engate || null };
    } catch (err) {
      console.error("rodada:", slug, err?.status || "", err?.message);
      erros.push(a.nome);
      return null;
    }
  }));
  feitas.push(...prontas.filter(Boolean));

  // Enquanto o Shepherd escreve o resumo, ele mesmo monta a Árvore de Decisão (o último passo da rodada),
  // com as entregas que acabaram de chegar. Se der errado, a rodada fecha igual: a árvore é montada
  // quando o dono pedir. Refazendo só o que faltou, a árvore que já está pronta fica.
  const arvore = soFaltam && rodada.arvore?.estado === "pronta" ? null : preparaArvore({ C, licenca, rodadaId, cerebroMd });

  // O Shepherd fecha: o resumo da semana e as sugestões para a coisa mais importante.
  try {
    const sh = C.agentes.find((x) => x.slug === "shepherd");
    // O resumo em partes vem no json: se vier sem ele (cortado ou fora do formato), tenta mais uma vez.
    const e = await tentaDeNovo(async (vez) => {
      const e = await entregaDaRodada({
      agente: sh, empresa, contexto,
      mensagem: `Rodada da semana de ${semana}. Você fecha a rodada.

## O que o dono respondeu
${todas || "(só o Shepherd está ativo)"}

## As entregas das ovelhas nesta rodada
${feitas.map((f) => `### ${f.nome}\n${f.texto.slice(0, 2500)}\nPronta para liberar a próxima? ${f.engate ? (f.engate.pronto ? "sim" : "não") + " · " + (f.engate.motivo || "") : "não disse"}`).join("\n\n") || "Nenhuma."}

${planoMd()}${focoPassadoMd(conf)}${decididas ? `\n## O que o dono decidiu na rodada passada\n${decididas}\nSe alguma dessas decisões fala do foco e o foco confirmado na Árvore de Decisão (o da semana passada, acima) é outro, vale o foco confirmado: foi a última palavra do dono. Não diga que o foco mudou se ele não mudou.\n` : ""}
Escreva o resumo da semana para o dono em no máximo 6 linhas: o que andou, o que travou e o que pede decisão dele. Se alguma ovelha está pronta para liberar a próxima, diga qual e por quê.${pr ? " Fale do plano: o que foi feito da semana que passou e o que o plano pede nesta semana." : ""}
No json, "propostas" são de 1 a 3 sugestões para a coisa mais importante desta semana (a prioridade número um), uma frase cada. Em "engate", use {"pronto": false, "motivo": ""}.
No mesmo json, inclua também "painel": o resumo em partes, para a tela do dono, sempre curto:
"painel":{"manchete":"a semana numa frase, no máximo 15 palavras","decisoes":[{"pergunta":"o que só o dono decide, numa pergunta direta","porque":"por que importa, numa frase (ou vazio)","opcoes":["Combinado","Outra regra…"]}],"andou":{"curto":"uma linha","detalhe":"o detalhe, em poucas linhas"},"travou":{"curto":"...","detalhe":"..."},"nao_pode_falhar":{"curto":"...","detalhe":"..."}}
"decisoes": de 0 a 3, só o que trava a semana sem o dono. Cada pergunta se basta: o dono decide só com ela, sem abrir outra tela. Diga o que está sendo decidido com as palavras dele (nunca "a lista da Aurora" ou "as 3 tarefas": escreva quais são, em poucas palavras); se não couber na pergunta, vai no "porque". Cada uma com 1 a 3 opções de resposta de um toque (no máximo 4 palavras cada; a que termina em "…" pede um detalhe). "andou", "travou" e "nao_pode_falhar": use null quando não houver nada.`,
      });
      if (!normalizaPainel(e.json?.painel) && vez < 2) throw new Error("sem o resumo em partes"); // na última vez, fica o resumo em texto
      return e;
    }, { rotulo: "rodada: shepherd" });
    await q(`INSERT INTO entregas (rodada_id, licenca_id, agente, texto, propostas, tokens_entrada, tokens_saida) VALUES ($1,$2,'shepherd',$3,$4,$5,$6)
             ON CONFLICT (rodada_id, agente) DO UPDATE SET texto = $3, propostas = $4, tokens_entrada = $5, tokens_saida = $6, criado_em = now()`,
      [rodadaId, licenca.id, e.texto, JSON.stringify(e.json?.propostas || []), e.entrada, e.saida]);
    await q("UPDATE rodadas SET resumo = $2, painel = $3, decisoes = '[]'::jsonb WHERE id = $1", [rodadaId, e.texto, JSON.stringify(normalizaPainel(e.json?.painel))]);
  } catch (err) {
    console.error("rodada: shepherd", err?.status || "", err?.message);
    erros.push("Shepherd");
  }
  await arvore;
  await q("UPDATE rodadas SET estado = 'fechada', fechada_em = now(), erro = $2 WHERE id = $1",
    [rodadaId, erros.length ? `Não consegui a entrega de: ${erros.join(", ")}, mesmo tentando de novo. As outras estão abaixo. Toque em Tentar de novo para refazer só o que faltou.` : null]);
  if (erros.length) await avisaDono(licenca, {
    assunto: "Faltou uma parte da sua rodada",
    frase: `A rodada da semana fechou, mas não consegui a entrega de: ${erros.join(", ")} (o serviço de IA está instável). As respostas e as outras entregas estão guardadas. Abra a rodada e toque em Tentar de novo: refaz só o que faltou.`,
    botao: "Abrir a rodada", link: portal ? `${portal}/rodada` : "",
  });
}

// ---------- A Árvore de Decisão ----------
// O que o Shepherd lê para montar a árvore (ou um foco a partir do que o dono escreveu): a rodada inteira,
// as entregas, o resumo (se já estiver pronto), o plano e os focos das semanas anteriores.
// O que o dono já decidiu no resumo desta rodada: vale acima das sugestões das ovelhas.
const decisoesDaRodadaMd = (P, rodada) => {
  const l = (P?.decisoes || []).map((d, i) => rodada.decisoes?.[i]?.resposta ? `- ${d.pergunta} → o dono decidiu: ${rodada.decisoes[i].resposta}` : "").filter(Boolean);
  return l.length ? `\n## O que o dono decidiu nesta rodada (no resumo)\n${l.join("\n")}\nVale acima das sugestões das ovelhas: nenhum foco, ação ou medição contraria isso (quem faz, quem mede, como e quando). Se o dono disse "outro dia" ou "não sei", não proponha o contrário como se estivesse combinado.\n` : "";
};
async function materialDaArvore({ C, licenca, rodadaId, cerebroMd }) {
  const { rows: [rodada] } = await q(`SELECT ${COLS} FROM rodadas WHERE id = $1`, [rodadaId]);
  const marco = await leMarco(licenca.id);
  const pl = await planoAprovado(licenca.id);
  const perguntas = await perguntasDe(licenca.id, rodada, marco.dados, pl);
  const { rows: resp } = await q("SELECT agente, pergunta, texto, prova, nao_sei, origem, valor FROM respostas WHERE rodada_id = $1", [rodadaId]);
  const { rows: ent } = await q("SELECT agente, texto FROM entregas WHERE rodada_id = $1 AND agente <> 'shepherd'", [rodadaId]);
  const { rows: antes } = await q("SELECT semana::text AS semana, prioridade, arvore FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' AND semana < $2 ORDER BY semana DESC LIMIT 4", [licenca.id, rodada.semana]);
  const r = (p) => resp.find((x) => x.agente === p.agente && x.pergunta === p.id) || (p.marcada ? MARCADA : undefined);
  const pr = pl ? planoDaRodada(pl, isoData(rodada.semana)) : null;
  const decididas = await decididasAntes(licenca.id, rodada.semana);
  const nome = (slug) => C.agentes.find((a) => a.slug === slug)?.nome || slug;
  const ativas = new Set(["shepherd", ...Object.keys(await leAtivacoes(licenca.id))]);
  const P = rodada.painel;
  const conf = await conferenciaDoFoco(licenca.id, rodada, perguntas, r);
  const metodo = await metodoMd(licenca.id, ativas, marco.dados, conf?.foco?.engrenagem || null);
  const padroes = await padroesDe(licenca.id, rodada);
  const rec = conf?.leitura?.recomendacao;
  const focos = antes.map((a) => {
    const f = a.arvore?.escolha?.foco;
    return f || a.prioridade ? `- Semana de ${dataBR(isoData(a.semana))}: ${f ? focoMd(f) : a.prioridade}` : "";
  }).filter(Boolean);
  const mensagem = `Rodada da semana de ${dataBR(isoData(rodada.semana))}.

## O que o dono respondeu nesta rodada
${todasMd(C, perguntas, r) || "(só o Shepherd está ativo)"}

## As entregas das ovelhas nesta rodada
${ent.map((e) => `### ${nome(e.agente)}\n${e.texto.slice(0, 2000)}`).join("\n\n") || "Nenhuma."}
${P ? `\n## O seu resumo desta rodada\n${P.manchete}\nAndou: ${P.andou?.curto || "-"}\nTravou: ${P.travou?.curto || "-"}\nNão pode falhar: ${P.nao_pode_falhar?.curto || "-"}\n` : ""}${decisoesDaRodadaMd(P, rodada)}
${planoMdDe(C, pr)}${focoPassadoMd(conf)}${decididas ? `\n## O que o dono decidiu na rodada passada\n${decididas}\nSe alguma dessas decisões fala do foco e o foco confirmado na Árvore de Decisão (o da semana passada, acima) é outro, vale o foco confirmado: foi a última palavra do dono. Não diga que o foco mudou se ele não mudou.\n` : ""}
## O time
Já estão no time: ${ORDEM.filter((s) => ativas.has(s)).map(nome).join(", ")}. Só quem já está no time acompanha um foco.

${metodo.md}

## O que os fatos mostram sobre o dono (últimas semanas)
${padroes.length ? `${padroesMd(padroes)}
Use estes fatos para calibrar a recomendação (o tamanho do combinado, quem mede, como explicar), sempre citando o fato; nunca para julgar o dono.` : "Ainda não há semanas suficientes para ver um padrão: não suponha nenhum."}

## Os focos das semanas anteriores
${focos.join("\n") || "Nenhum: este é o primeiro foco."}${conf ? `

## A primeira pergunta é do portal
O portal abre a árvore perguntando ao dono o que fazer com o foco “${conf.foco.titulo}”: firmar mais uma semana, atacar outra causa, fazer menor ou trocar de foco. Você não repete essa pergunta. Inclua em "focos", além dos seus:
- "${EXTRAS.firmar}": o mesmo foco por mais uma semana, com o mesmo número (o mesmo "indicador") e a meta, e as ações desta semana${conf.leitura?.resultado === "sem_medida" || rec?.acao === "medir" ? `. O número não foi medido: este foco tem que trazer "numero.medicao" (como medir, quem mede e quando, do jeito mais simples possível) e a primeira ação é medir` : ""};
- "${EXTRAS.ajustar}": o mesmo número e a mesma meta, atacando outra causa (diga qual, com o dado);
- "${EXTRAS.menor}": o mesmo número, só o primeiro passo, que caiba nesta semana${conf.leitura?.resultado === "sem_medida" ? `. O número não foi medido: aqui o primeiro passo é a medida menor possível (uma coisa só, que leve 1 minuto, feita por quem já está lá na hora), com "numero.medicao", e a meta continua sendo a do número` : ""}.
As suas "perguntas" são para quem decidir trocar de foco: no máximo 2, com no máximo 2 focos de troca, e nenhum deles repete o foco atual.` : ""}`;
  return { rodada, ativas, conf, etapa: metodo.etapa, decisoes_vistas: decisoesVistas(rodada), mensagem, contexto: contextoDaRodada(cerebroMd, marco.dados), empresa: licenca.cerebro?.empresa || licenca.empresa, shepherd: C.agentes.find((a) => a.slug === "shepherd") };
}

const somaTokens = (rodadaId, t) => q("UPDATE rodadas SET arvore_tokens_entrada = arvore_tokens_entrada + $2, arvore_tokens_saida = arvore_tokens_saida + $3 WHERE id = $1", [rodadaId, t.entrada, t.saida]);
const ARVORE_PRESA_MS = 12 * 60e3; // montando há mais que isso: deu errado no meio (cabe em duas tentativas de até 16 mil tokens)

// Monta a árvore e guarda na rodada. Nunca lança: se não der, a rodada guarda o erro e o dono pede de novo.
export async function preparaArvore({ C, licenca, rodadaId, cerebroMd }) {
  const gasto = { entrada: 0, saida: 0 };
  // Se o dono escolheu o foco enquanto o pedido chegava, não remonta. Os focos que ele escreveu ficam.
  const { rows: ok } = await q(`UPDATE rodadas SET arvore = $2::jsonb || jsonb_build_object('livres', COALESCE(arvore->'livres', '[]'::jsonb))
    WHERE id = $1 AND jsonb_typeof(arvore->'escolha') IS DISTINCT FROM 'object' RETURNING id`, [rodadaId, JSON.stringify({ estado: "preparando", em: new Date().toISOString() })]);
  if (!ok.length) return;
  try {
    const m = await materialDaArvore({ C, licenca, rodadaId, cerebroMd });
    const vistas = m.decisoes_vistas;
    let a = await tentaDeNovo(async () => {
      const e = await arvoreDaRodada({ agente: m.shepherd, empresa: m.empresa, contexto: m.contexto, mensagem: m.mensagem });
      gasto.entrada += e.entrada; gasto.saida += e.saida;
      // Com foco anterior, a primeira pergunta é do portal: a da IA desce um nível.
      // E só ficam os focos de engrenagens que a etapa da empresa permite (o Método monta uma de cada vez).
      const n = normalizaArvore(e.json, { ...(m.conf ? { max: MAX_PERGUNTAS - 1, extras: Object.values(EXTRAS) } : {}), etapa: m.etapa });
      if (!n) throw new Error(`árvore fora do formato: ${e.cortada || motivoArvore(e.json, { etapa: m.etapa, extras: m.conf ? Object.values(EXTRAS) : [] })}`);
      // Só os focos de firmar, ajustar e fazer menor (sem a árvore de quem troca): vale se a pergunta do portal se monta.
      if (!n.raiz && !montaQ0(n, m.conf).raiz) throw new Error(`árvore fora do formato: ${e.cortada || motivoArvore(e.json, { etapa: m.etapa, extras: m.conf ? Object.values(EXTRAS) : [] })}`);
      return n;
    }, { rotulo: "rodada: árvore" });
    for (const id of Object.keys(a.focos)) a.focos[id] = soDoTime(a.focos[id], m.ativas);
    a = montaQ0(a, m.conf);
    // Uma montagem atrasada (duas ao mesmo tempo) não apaga o foco que o dono já escolheu na outra.
    await q(`UPDATE rodadas SET arvore = $2::jsonb || jsonb_build_object('livres', COALESCE(arvore->'livres', '[]'::jsonb)) WHERE id = $1 AND jsonb_typeof(arvore->'escolha') IS DISTINCT FROM 'object'`, [rodadaId, JSON.stringify({ estado: "pronta", em: new Date().toISOString(), ...a, escolha: null, decisoes_vistas: vistas })]);
  } catch (err) {
    console.error("rodada: árvore", err?.status || "", err?.message);
    await q(`UPDATE rodadas SET arvore = $2::jsonb || jsonb_build_object('livres', COALESCE(arvore->'livres', '[]'::jsonb)) WHERE id = $1 AND jsonb_typeof(arvore->'escolha') IS DISTINCT FROM 'object'`, [rodadaId, JSON.stringify({ estado: "erro", em: new Date().toISOString() })]).catch(() => {});
  }
  await somaTokens(rodadaId, gasto).catch(() => {});
}

// ---------- Pesquisas por link ----------
const PESQUISA = {
  cliente: { titulo: "Sua opinião", pergunta: "De 0 a 10, o quanto você recomendaria a gente a um amigo ou colega?", motivo: "Qual é o principal motivo da sua nota?", contato: true },
  equipe: { titulo: "Pesquisa da equipe", pergunta: "De 0 a 10, o quanto você recomendaria esta empresa como um bom lugar para trabalhar?", motivo: "Em uma frase: o que mais aumentaria essa nota?", contato: false },
};
// A equipe só vê os comentários quando há respostas suficientes para não identificar ninguém.
export const MINIMO_ANONIMO = 5;

async function tokenDe(licencaId, tipo) {
  const { rows } = await q(
    `INSERT INTO pesquisas (token, licenca_id, tipo) VALUES ($1,$2,$3) ON CONFLICT (licenca_id, tipo) DO UPDATE SET tipo = EXCLUDED.tipo RETURNING token`,
    [randomBytes(9).toString("base64url"), licencaId, tipo]);
  return rows[0].token;
}
export async function resumoPesquisa(licencaId, tipo, dias = 14) {
  const { rows } = await q(`SELECT r.nota, r.motivo, r.contato, r.criado_em FROM pesquisa_respostas r JOIN pesquisas p ON p.token = r.token
    WHERE p.licenca_id = $1 AND p.tipo = $2 AND r.criado_em >= now() - ($3 || ' days')::interval ORDER BY r.criado_em DESC`, [licencaId, tipo, String(dias)]);
  const n = rows.length;
  const prom = rows.filter((r) => r.nota >= 9).length, detr = rows.filter((r) => r.nota <= 6).length;
  const nps = n ? Math.round(((prom - detr) / n) * 100) : null;
  const mostra = tipo === "cliente" || n >= MINIMO_ANONIMO;
  const itens = mostra ? rows.map((r) => ({ nota: r.nota, motivo: r.motivo, contato: tipo === "cliente" ? r.contato : null, data: r.criado_em })) : [];
  const texto = n
    ? `${n} respostas · promotores (9-10): ${prom} · detratores (0-6): ${detr} · saldo (NPS): ${nps}${n < 30 && tipo === "cliente" ? " (menos de 30 respostas: ainda é só uma primeira leitura)" : ""}\n` +
      (mostra ? itens.slice(0, 60).map((r) => `- ${r.nota}: ${r.motivo || "(sem motivo)"}${r.contato ? " · deixou contato" : ""}`).join("\n") : `Os comentários ficam escondidos até ${MINIMO_ANONIMO} respostas, para ninguém ser identificado.`)
    : "Nenhuma resposta ainda.";
  return { n, promotores: prom, detratores: detr, nps, itens, escondido: !mostra && n > 0, texto };
}

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function paginaPesquisa({ empresa, tipo, token, ok, erro }) {
  const P = PESQUISA[tipo];
  const notas = Array.from({ length: 11 }, (_, i) => `<label><input type="radio" name="nota" value="${i}" required><span>${i}</span></label>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${escHtml(P.titulo)} · ${escHtml(empresa)}</title><style>
body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#f6f5fb;color:#211c63}
main{max-width:520px;margin:0 auto;padding:28px 18px 40px}
h1{font-size:24px;margin:0 0 4px}p.sub{color:#5b5975;margin:0 0 22px}
form{background:#fff;border-radius:18px;padding:22px;box-shadow:0 6px 24px rgba(33,28,99,.08)}
.q{font-weight:700;margin:0 0 12px;font-size:17px;line-height:1.35}
.notas{display:grid;grid-template-columns:repeat(11,1fr);gap:4px;margin-bottom:6px}
.notas input{position:absolute;opacity:0}.notas span{display:grid;place-items:center;height:42px;border:1.5px solid #d9d6ee;border-radius:10px;font-weight:700;cursor:pointer}
.notas input:checked+span{background:#3b12de;border-color:#3b12de;color:#fff}.notas input:focus-visible+span{outline:2px solid #3b12de}
.leg{display:flex;justify-content:space-between;font-size:12px;color:#8a889c;margin-bottom:22px}
textarea,input[type=text]{width:100%;box-sizing:border-box;border:1px solid #d9d6ee;border-radius:12px;padding:12px;font:inherit;font-size:16px}
textarea{min-height:90px;margin-bottom:18px}small{display:block;color:#8a889c;margin:6px 0 18px;font-size:13px}
button{width:100%;border:0;border-radius:999px;background:#3b12de;color:#fff;font:inherit;font-weight:700;font-size:16px;padding:14px;cursor:pointer}
.ok{background:#fff;border-radius:18px;padding:28px 22px;text-align:center;box-shadow:0 6px 24px rgba(33,28,99,.08)}.ok b{font-size:22px;display:block;margin-bottom:6px}
.erro{background:#fdecee;color:#a1222f;border-radius:12px;padding:10px 14px;margin-bottom:14px}.hp{position:absolute;left:-9999px}
@media (max-width:420px){.notas{grid-template-columns:repeat(6,1fr)}}
</style></head><body><main>
<h1>${escHtml(empresa)}</h1><p class="sub">${tipo === "equipe" ? "Sem identificação: ninguém sabe quem respondeu. Não escreva o seu nome." : "Leva 30 segundos. Obrigado por ajudar a gente a melhorar."}</p>
${ok ? `<div class="ok"><b>Obrigado!</b>Sua resposta foi recebida.</div>` : `<form method="post" action="/p/${escHtml(token)}">
${erro ? `<div class="erro">${escHtml(erro)}</div>` : ""}
<p class="q">${escHtml(P.pergunta)}</p><div class="notas">${notas}</div><div class="leg"><span>0 · nada provável</span><span>10 · com certeza</span></div>
<p class="q">${escHtml(P.motivo)}</p><textarea name="motivo" maxlength="1000"></textarea>
${P.contato ? `<p class="q" style="font-size:15px">Quer uma resposta nossa? Deixe seu WhatsApp ou e-mail (opcional).</p><input type="text" name="contato" maxlength="120" autocomplete="off"><small>Usamos só para responder a você. Não entra em lista de propaganda.</small>` : ""}
<input class="hp" type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">
<button type="submit">Enviar</button></form>`}
</main></body></html>`;
}

// ---------- Lembretes ----------
// Segunda de manhã: a rodada da semana. Quarta: se a rodada ainda estiver aberta, um lembrete curto.
export async function mandaLembretes(portal, agora = new Date()) {
  if (!emailLigado()) return 0;
  const p = partesSP(agora);
  const tipo = p.semana === 1 && p.hora >= 8 ? "rodada" : p.semana === 3 && p.hora >= 9 ? "atrasada" : null;
  if (!tipo) return 0;
  const semana = segundaDe(agora);
  const { rows } = await q(`SELECT l.id, l.email, l.nome, l.empresa FROM licencas l JOIN marco_zero m ON m.licenca_id = l.id
    WHERE l.ativa AND l.senha_hash IS NOT NULL AND m.feito_em IS NOT NULL AND (l.validade IS NULL OR l.validade >= current_date)
      AND NOT EXISTS (SELECT 1 FROM lembretes x WHERE x.licenca_id = l.id AND x.tipo = $1 AND x.semana = $2)
      AND ($1 = 'rodada' OR NOT EXISTS (SELECT 1 FROM rodadas r WHERE r.licenca_id = l.id AND r.semana = $2 AND r.estado <> 'aberta'))
      AND (NOT $3 OR EXISTS (SELECT 1 FROM planos p WHERE p.licenca_id = l.id AND p.estado = 'aprovado'))`, [tipo, semana, iaLigada()]);
  let n = 0;
  for (const l of rows) {
    const { rows: ok } = await q("INSERT INTO lembretes (licenca_id, tipo, semana) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1", [l.id, tipo, semana]);
    if (!ok[0]) continue;
    const nome = (l.nome || "").split(" ")[0] || "tudo bem";
    const link = `${portal}/rodada`;
    // Na segunda, o que ficou para trás no plano (até cinco, das mais antigas para as mais novas).
    const pl = tipo === "rodada" ? await planoAprovado(l.id) : null;
    const atr = (pl && semanaDoDono(pl, hojeSP(agora))?.atrasadas) || [];
    const lista = atr.slice(0, 5).map((a) => `${a.texto}${a.quem ? ` (${a.quem})` : ""}`);
    const mais = atr.length > 5 ? `e mais ${atr.length - 5}.` : "";
    const atrTitulo = atr.length === 1 ? "Uma ação do plano ficou para trás:" : `${atr.length} ações do plano ficaram para trás:`;
    const atrTexto = atr.length ? `\n\n${atrTitulo}\n${lista.map((x) => `- ${x}`).join("\n")}${mais ? `\n${mais}` : ""}\nNa rodada, diga o que aconteceu com cada uma: a ovelha ajuda a decidir o que fazer.` : "";
    // Semana de troca de ovelha: o Shepherd quer conversar antes de a próxima entrar.
    const { passagemDevida } = await import("./passagem.js");
    const pg = tipo === "rodada" ? await passagemDevida(l.id, agora).catch(() => null) : null;
    const novaNome = pg ? ENGRENAGEM[pg.proxima]?.ovelha || "próxima ovelha" : "";
    const pgFrase = pg ? `Esta semana o Shepherd quer conversar com você antes de a ${novaNome} entrar: umas 3 a 5 perguntas, uns 3 minutos. É o primeiro passo da rodada.` : "";
    const atrHtml = atr.length ? `<p style="margin-top:18px"><b style="color:#c0392b">${escHtml(atrTitulo)}</b></p><ul style="padding-left:18px;margin:6px 0">${lista.map((x) => `<li>${escHtml(x)}</li>`).join("")}</ul>${mais ? `<p style="margin:0">${escHtml(mais)}</p>` : ""}<p>Na rodada, diga o que aconteceu com cada uma: a ovelha ajuda a decidir o que fazer.</p>` : "";
    const [assunto, frase] = tipo === "rodada"
      ? ["Sua rodada da semana está pronta", "As ovelhas têm algumas perguntas sobre a semana que passou. Leva poucos minutos, e dá para responder do celular. Se não souber alguma, é só dizer: elas deixam a pergunta pronta para você mandar a quem sabe."]
      : ["Sua rodada da semana ainda está aberta", "A rodada desta semana ainda não foi fechada. Sem ela, as ovelhas não conseguem preparar o que fazer na semana. Leva poucos minutos."];
    try {
      await enviaEmail({
        para: l.email, assunto,
        texto: `Bom dia, ${nome}!\n\n${pgFrase ? pgFrase + "\n\n" : ""}${frase}${atrTexto}\n\nComeçar a rodada: ${link}\n\nRebanho do Shepherd`,
        html: `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#211c63;max-width:520px"><p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5b4bdb;font-weight:700">Rebanho do Shepherd</p><p><b>Bom dia, ${escHtml(nome)}!</b></p>${pgFrase ? `<p style="background:#efedfb;border-radius:12px;padding:12px 14px"><b>${escHtml(pgFrase)}</b></p>` : ""}<p>${escHtml(frase)}</p>${atrHtml}<p><a href="${escHtml(link)}" style="display:inline-block;background:#3b12de;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">Começar a rodada</a></p></div>`,
      });
      n++;
    } catch (e) {
      console.error("lembrete:", l.id, e?.message);
      await q("DELETE FROM lembretes WHERE licenca_id = $1 AND tipo = $2 AND semana = $3", [l.id, tipo, semana]);
    }
  }
  return n;
}

// ---------- Rotas ----------
export function rotasDoMotor(app, { C, assincrono, md, leCerebro, cerebroMd, portalDe }) {
  const nomeDe = (slug) => C.agentes.find((a) => a.slug === slug)?.nome;

  app.get("/api/motor", exige, assincrono(async (req, res) => {
    const marco = await leMarco(req.licenca.id);
    const at = await leAtivacoes(req.licenca.id);
    const t = montaTime(C, at, await ultimasEntregas(req.licenca.id));
    let rodada = null, sem_plano = false;
    const aprovado = marco.feito ? await planoAprovado(req.licenca.id) : null;
    if (marco.feito && iaLigada() && !aprovado) sem_plano = true;
    else if (marco.feito) {
      const r = await rodadaAtual(req.licenca.id);
      const l = await leRodada(req.licenca.id, r, marco.dados, md);
      rodada = { id: l.id, semana_br: l.semana_br, atrasada: l.atrasada, estado: l.estado, faltam: l.faltam, total: l.perguntas.length, prioridade: l.prioridade || null };
    }
    const { rows: [pl] } = await q("SELECT estado FROM planos WHERE licenca_id = $1", [req.licenca.id]);
    res.json({ marco: { ...marco, campos: MARCO, engrenagens: ENGRENAGENS, completo: marcoCompleto(marco.dados) }, ...t, rodada, sem_plano, plano: pl?.estado || null, ia: iaLigada(), semana_plano: aprovado ? semanaDoDono(aprovado) : null });
  }));

  app.put("/api/marco-zero", exige, assincrono(async (req, res) => {
    const e = req.body?.dados || {};
    const dados = {};
    for (const c of MARCO) if (typeof e[c.id] === "string") dados[c.id] = e[c.id].slice(0, 2000);
    if (e.diagnostico && typeof e.diagnostico === "object") {
      dados.diagnostico = {};
      for (const [k] of ENGRENAGENS) {
        const n = Number(e.diagnostico[k]);
        if (e.diagnostico[k] !== "" && e.diagnostico[k] != null && Number.isFinite(n)) dados.diagnostico[k] = Math.max(0, Math.min(100, Math.round(n)));
      }
    }
    // O relatório do Diagnóstico importado (o texto do e-mail, colado pelo dono). O que o dono
    // digitou nos campos vale; o que ficou em branco vem do relatório.
    const rel = typeof e.diagnostico_relatorio === "string" ? arrumaTexto(e.diagnostico_relatorio) : "";
    if (rel) {
      const lido = leDiagnostico(rel);
      dados.diagnostico_relatorio = rel;
      dados.diagnostico = { ...lido.engrenagens, ...(dados.diagnostico || {}) };
      if (lido.total != null) dados.diagnostico_total = lido.total;
      if (lido.estagio) dados.diagnostico_estagio = lido.estagio.slice(0, 80);
    }
    const completo = marcoCompleto(dados);
    const { rows: [m] } = await q(
      `INSERT INTO marco_zero (licenca_id, dados, feito_em) VALUES ($1, $2, CASE WHEN $3 THEN now() END)
       ON CONFLICT (licenca_id) DO UPDATE SET dados = $2, atualizado_em = now(), feito_em = COALESCE(marco_zero.feito_em, CASE WHEN $3 THEN now() END)
       RETURNING feito_em`, [req.licenca.id, dados, completo]);
    // Feito o Marco Zero, o Shepherd e a Aurora entram: a primeira rodada já pode começar.
    if (m.feito_em) await ativaComeco(req.licenca.id);
    res.json({ ok: true, completo, feito: !!m.feito_em, faltam: MARCO.filter((c) => c.obrigatorio && !String(dados[c.id] || "").trim()).map((c) => c.rotulo) });
  }));

  // O arquivo do Diagnóstico (PDF, e-mail salvo ou página): devolve o texto e o que foi lido.
  // Não guarda nada; quem guarda é o PUT do Marco Zero, quando o dono salva.
  app.post("/api/diagnostico/ler", exige, express.raw({ type: () => true, limit: "8mb" }), assincrono(async (req, res) => {
    if (limita(`diag:${req.licenca.id}`, 20, 60e3)) return res.status(429).json({ erro: "Calma: espere um minuto e tente de novo." });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ erro: "Escolha o arquivo do resultado." });
    let texto;
    try { texto = arrumaTexto(await textoDoArquivo(req.body)); }
    catch { return res.status(400).json({ erro: "Não consegui abrir esse arquivo. Envie o PDF do relatório ou o e-mail do resultado salvo em PDF." }); }
    const lido = leDiagnostico(texto);
    if (!Object.keys(lido.engrenagens).length)
      return res.status(422).json({ erro: "Não achei as porcentagens do Diagnóstico nesse arquivo. Confira se é o relatório ou o e-mail do resultado. Se preferir, digite os números abaixo." });
    res.json({ texto, ...lido });
  }));

  // Ativar a próxima ovelha. Antes da hora, o Shepherd avisa; a decisão é do dono.
  app.post("/api/ovelhas/:slug/ativar", exige, assincrono(async (req, res) => {
    const slug = req.params.slug;
    const i = ORDEM.indexOf(slug);
    if (i < 1) return res.status(404).json({ erro: "Ovelha não encontrada." });
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar: o Shepherd precisa do seu Marco Zero." });
    const at = await leAtivacoes(req.licenca.id);
    if (at[slug]) return res.json({ ok: true, ja: true });
    const t = montaTime(C, at, await ultimasEntregas(req.licenca.id));
    const antes = ORDEM[i - 1];
    if (!at[antes]) return res.status(409).json({ erro: `Primeiro ative ${nomeDe(antes)}: as ovelhas entram uma de cada vez.` });
    const pronta = !!t.time.find((x) => x.slug === antes)?.pronta;
    if (!pronta && !req.body?.antecipar)
      return res.status(409).json({ aviso: true, erro: `Recomendo esperar: a ${nomeDe(antes)} ainda não pegou. Se a equipe receber duas mudanças de uma vez, as duas ficam pela metade. Mas a decisão é sua.` });
    await q("INSERT INTO ativacoes (licenca_id, agente, antecipada) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [req.licenca.id, slug, !pronta]);
    if (pronta) await q("UPDATE ativacoes SET engatada_em = COALESCE(engatada_em, now()) WHERE licenca_id = $1 AND agente = $2", [req.licenca.id, antes]);
    res.json({ ok: true, antecipada: !pronta });
  }));

  app.get("/api/ovelhas/:slug/entregas", exige, assincrono(async (req, res) => {
    const { rows } = await q(`SELECT e.id, e.texto, e.propostas, e.engate, e.aprovada_em, e.criado_em, r.semana::text AS semana FROM entregas e JOIN rodadas r ON r.id = e.rodada_id
      WHERE e.licenca_id = $1 AND e.agente = $2 ORDER BY e.criado_em DESC LIMIT 20`, [req.licenca.id, req.params.slug]);
    const p = PERGUNTAS[req.params.slug];
    res.json({
      entregas: rows.map((e) => ({ ...e, semana_br: dataBR(isoData(e.semana)), html: md(e.texto) })),
      perguntas: p ? { montagem: p.montagem || [], semana: p.semana || p.abre || [] } : null,
      libera: LIBERA[req.params.slug] || null,
    });
  }));

  // Com a API ligada, a rodada parte do Plano da Excelência: sem plano aprovado, ela não abre.
  const semPlano = async (licencaId) => iaLigada() && !(await planoAprovado(licencaId));
  const ERRO_PLANO = { erro: "Primeiro monte e aprove o Plano da Excelência: a rodada confere o plano da semana.", plano: true };

  app.get("/api/rodada", exige, assincrono(async (req, res) => {
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar.", comecar: true });
    if (await semPlano(req.licenca.id)) return res.json({ sem_plano: true, plano: await estadoDoPlano(req.licenca.id), ia: true });
    const r = await rodadaAtual(req.licenca.id);
    // Rodada aberta, com a API ligada: as ovelhas preparam as sugestões (em segundo plano).
    if (r.estado === "aberta" && iaLigada()) {
      const cer = await leCerebro(req.licenca);
      await preparaSugestoes({ C, licenca: { ...req.licenca, cerebro: cer.dados }, rodada: r, marco: marco.dados, cerebroMd: cerebroMd(cer.dados, cer.versao) });
    }
    res.json({ ...(await leRodada(req.licenca.id, r, marco.dados, md)), ia: iaLigada() });
  }));

  app.post("/api/rodada/resposta", exige, assincrono(async (req, res) => {
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar." });
    if (await semPlano(req.licenca.id)) return res.status(409).json(ERRO_PLANO);
    const r = await rodadaAtual(req.licenca.id);
    if (r.estado !== "aberta") return res.status(409).json({ erro: "Esta rodada já foi fechada." });
    const { agente, pergunta } = req.body || {};
    const p = (await perguntasDe(req.licenca.id, r, marco.dados)).find((x) => x.agente === agente && x.id === pergunta);
    if (!p) return res.status(404).json({ erro: "Pergunta não encontrada." });
    const naoSei = req.body?.nao_sei === true;
    // Resposta que veio da sugestão da ovelha: aceita como está, ajustada pelo dono ou recusada.
    const origem = !naoSei && p.rascunho && ["aceita", "ajustada", "recusada"].includes(req.body?.origem) ? req.body.origem : null;
    const texto = naoSei ? "" : origem === "recusada" ? "Não se aplica" : String(req.body?.texto || "").trim().slice(0, 8000);
    if (!naoSei && !texto) return res.status(400).json({ erro: "Escreva a resposta, ou escolha “Não sei”." });
    const prova = naoSei ? null : PROVAS[req.body?.prova] ? req.body.prova : null;
    const doFoco = agente === "shepherd" && !!p.foco;
    // O número do foco: quando o texto tem mais de um número e não dá para saber qual é o desta semana,
    // o portal não escolhe. Pergunta ao dono, e só grava com o número que ele confirmou.
    let valor = null;
    if (doFoco && pergunta === "foco_numero" && !naoSei) {
      const lido = interpretaNumero(texto);
      if (req.body?.valor != null && req.body.valor !== "") {
        valor = Number(req.body.valor);
        if (!lido.candidatos.some((c) => numeroDe(c) === valor)) return res.status(400).json({ erro: "Escolha um dos números do que você escreveu." });
      } else if (lido.ambiguo) return res.json({ ok: false, confirmar: { texto: "Vi mais de um número no que você escreveu. Qual é o desta semana?", candidatos: lido.candidatos.map((c) => ({ texto: c, valor: numeroDe(c) })) } });
    }
    // A direção do número: só a que o dono disse. Faixa sem os dois limites não vale.
    const dir = doFoco && pergunta === "foco_direcao" && !naoSei ? direcaoDaResposta(texto) : null;
    if (doFoco && pergunta === "foco_direcao" && !naoSei && !dir) return res.status(400).json({ erro: "Escreva a faixa com os dois limites. Por exemplo: entre 8% e 12%." });
    await q(`INSERT INTO respostas (rodada_id, agente, pergunta, texto, prova, nao_sei, origem, valor) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
             ON CONFLICT (rodada_id, agente, pergunta) DO UPDATE SET texto = $4, prova = $5, nao_sei = $6, origem = $7, valor = $8, criado_em = now()`,
      [r.id, agente, pergunta, texto, prova, naoSei, origem, valor]);
    if (doFoco && pergunta === "foco_direcao") await defineDirecao(req.licenca.id, p.foco.numero?.indicador, dir, r.id);
    // A resposta de uma ação do plano também marca a ação no plano.
    if (p.fase === "plano") await marcaAcao(req.licenca.id, p.acao, naoSei ? null : estadoDaResposta(texto));
    res.json({ ok: true, quem_sabe: naoSei ? paraQuemSabe(p) : null, sugere: naoSei && !!p.sugere });
  }));

  // "Aceitar todas": cada sugestão pronta, de pergunta ainda sem resposta, vira a resposta do dono.
  app.post("/api/rodada/aceitar-sugestoes", exige, assincrono(async (req, res) => {
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar." });
    if (await semPlano(req.licenca.id)) return res.status(409).json(ERRO_PLANO);
    const r = await rodadaAtual(req.licenca.id);
    if (r.estado !== "aberta") return res.status(409).json({ erro: "Esta rodada já foi fechada." });
    const l = await leRodada(req.licenca.id, r, marco.dados, md);
    const so = req.body?.agente ? String(req.body.agente) : null;
    let n = 0;
    for (const p of l.perguntas) {
      if (p.resposta || !p.sugestao || (so && p.agente !== so)) continue;
      await q(`INSERT INTO respostas (rodada_id, agente, pergunta, texto, origem) VALUES ($1,$2,$3,$4,'aceita') ON CONFLICT DO NOTHING`, [r.id, p.agente, p.id, p.sugestao.texto]);
      n++;
    }
    res.json({ ok: true, aceitas: n });
  }));

  app.post("/api/rodada/fechar", exige, assincrono(async (req, res) => {
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar." });
    if (await semPlano(req.licenca.id)) return res.status(409).json(ERRO_PLANO);
    const atual = await rodadaAtual(req.licenca.id);
    const l = await leRodada(req.licenca.id, atual, marco.dados, md);
    if (l.estado !== "aberta") return res.status(409).json({ erro: "Esta rodada já está sendo fechada." });
    if (l.faltam) return res.status(400).json({ erro: `Faltam ${l.faltam} perguntas. Se não souber, escolha “Não sei”.` });
    if (!iaLigada()) {
      await q("UPDATE rodadas SET estado = 'fechada', fechada_em = now(), erro = $2 WHERE id = $1",
        [atual.id, "As ovelhas ainda não foram ligadas no portal (falta a chave da API do Claude). As respostas ficaram guardadas."]);
      return res.json({ ok: true, estado: "fechada" });
    }
    const { rows } = await q("UPDATE rodadas SET estado = 'processando' WHERE id = $1 AND estado = 'aberta' RETURNING id", [atual.id]);
    if (!rows[0]) return res.status(409).json({ erro: "Esta rodada já está sendo fechada." });
    const cer = await leCerebro(req.licenca);
    const licenca = { ...req.licenca, cerebro: cer.dados };
    processaRodada({ C, licenca, rodadaId: atual.id, cerebroMd: cerebroMd(cer.dados, cer.versao), portal: portalDe(req) }).catch(async (e) => {
      console.error("rodada:", e);
      await q("UPDATE rodadas SET estado = 'fechada', fechada_em = now(), erro = $2 WHERE id = $1", [atual.id, "Não consegui fechar a rodada. Tente de novo."]);
    });
    res.status(202).json({ ok: true, estado: "processando" });
  }));

  // Se faltou alguma entrega, refaz só as que faltaram (e o resumo do Shepherd), sem reabrir a rodada.
  app.post("/api/rodada/refazer", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "A API do Claude não está ligada neste portal." });
    const { rows } = await q(`UPDATE rodadas SET estado = 'processando', erro = NULL
      WHERE id = (SELECT id FROM rodadas WHERE licenca_id = $1 ORDER BY semana DESC LIMIT 1) AND estado = 'fechada' AND erro IS NOT NULL RETURNING id`, [req.licenca.id]);
    if (!rows[0]) return res.status(409).json({ erro: "Não há nada para refazer." });
    const cer = await leCerebro(req.licenca);
    const licenca = { ...req.licenca, cerebro: cer.dados };
    processaRodada({ C, licenca, rodadaId: rows[0].id, cerebroMd: cerebroMd(cer.dados, cer.versao), soFaltam: true, portal: portalDe(req) }).catch(async (e) => {
      console.error("rodada:", e);
      await q("UPDATE rodadas SET estado = 'fechada', fechada_em = now(), erro = $2 WHERE id = $1", [rows[0].id, "Não consegui fechar a rodada. Tente de novo."]);
    });
    res.status(202).json({ ok: true, estado: "processando" });
  }));

  // Se o fechamento deu erro, o dono pode refazer: a rodada volta a ficar aberta, com as respostas.
  app.post("/api/rodada/reabrir", exige, assincrono(async (req, res) => {
    // O foco escolhido na árvore vai embora junto com ela: a prioridade (o título dele) também.
    const { rows } = await q(`UPDATE rodadas SET estado = 'aberta', erro = NULL, fechada_em = NULL, arvore = NULL,
        prioridade = CASE WHEN jsonb_typeof(arvore->'escolha') = 'object' THEN NULL ELSE prioridade END
      WHERE id = (SELECT id FROM rodadas WHERE licenca_id = $1 ORDER BY semana DESC LIMIT 1) AND estado = 'fechada' AND erro IS NOT NULL RETURNING id`, [req.licenca.id]);
    if (!rows[0]) return res.status(409).json({ erro: "Não há rodada para refazer." });
    res.json({ ok: true });
  }));

  // As decisões do resumo da semana: o dono responde com um toque, escrevendo ou falando.
  // resposta vazia desfaz ("mudar").
  app.post("/api/rodada/decisao", exige, assincrono(async (req, res) => {
    const i = Number(req.body?.i);
    const resposta = String(req.body?.resposta ?? "").trim().slice(0, 1000);
    const { rows: [r] } = await q("SELECT id, painel, decisoes FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' ORDER BY semana DESC LIMIT 1", [req.licenca.id]);
    if (!r?.painel?.decisoes?.length) return res.status(409).json({ erro: "Não há decisão para responder." });
    if (!Number.isInteger(i) || i < 0 || i >= r.painel.decisoes.length) return res.status(404).json({ erro: "Decisão não encontrada." });
    const d = Array.from({ length: r.painel.decisoes.length }, (_, k) => r.decisoes?.[k] || null);
    d[i] = resposta ? { resposta, em: new Date().toISOString() } : null;
    await q("UPDATE rodadas SET decisoes = $2 WHERE id = $1", [r.id, JSON.stringify(d)]);
    res.json({ ok: true, decisoes: d });
  }));

  app.post("/api/rodada/prioridade", exige, assincrono(async (req, res) => {
    const texto = String(req.body?.texto || "").trim().slice(0, 300);
    if (!texto) return res.status(400).json({ erro: "Escolha ou escreva a coisa mais importante da semana." });
    const { rows } = await q(`UPDATE rodadas SET prioridade = $2 WHERE id = (SELECT id FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' ORDER BY semana DESC LIMIT 1) RETURNING id`, [req.licenca.id, texto]);
    if (!rows[0]) return res.status(409).json({ erro: "Feche a rodada primeiro." });
    res.json({ ok: true });
  }));

  // ---------- A Árvore de Decisão: o último passo da rodada fechada ----------
  const rodadaFechada = async (licencaId) =>
    (await q(`SELECT ${COLS} FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' ORDER BY semana DESC LIMIT 1`, [licencaId])).rows[0];
  const comCerebro = async (licenca) => { const cer = await leCerebro(licenca); return { licenca: { ...licenca, cerebro: cer.dados }, cerebroMd: cerebroMd(cer.dados, cer.versao) }; };

  // Pede a árvore: se ainda não ficou pronta no fechamento (ou deu erro), o Shepherd monta agora.
  app.post("/api/rodada/arvore", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "A API do Claude não está ligada neste portal." });
    const r = await rodadaFechada(req.licenca.id);
    if (!r) return res.status(409).json({ erro: "Feche a rodada primeiro." });
    const a = r.arvore;
    if ((a?.estado === "pronta" && !arvoreDesatualizada(r)) || (a?.estado === "preparando" && Date.now() - Date.parse(a.em) < ARVORE_PRESA_MS)) return res.json({ arvore: a });
    if (limita(`arvore:${req.licenca.id}`, 6, 60 * 60e3)) return res.status(429).json({ erro: "Muitas tentativas. Espere um pouco e tente de novo." });
    const { licenca, cerebroMd: cmd } = await comCerebro(req.licenca);
    preparaArvore({ C, licenca, rodadaId: r.id, cerebroMd: cmd });
    res.status(202).json({ arvore: { estado: "preparando" } });
  }));

  // O dono escreveu com as palavras dele: o Shepherd transforma num foco (que entra na árvore como opção dele).
  app.post("/api/rodada/foco/livre", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "A API do Claude não está ligada neste portal." });
    const texto = String(req.body?.texto || "").trim().slice(0, 1000);
    if (!texto) return res.status(400).json({ erro: "Escreva o que é mais importante nesta semana." });
    const r = await rodadaFechada(req.licenca.id);
    if (r?.arvore?.estado !== "pronta") return res.status(409).json({ erro: "A árvore desta semana ainda não está pronta." });
    if (limita(`foco:${req.licenca.id}`, 10, 60 * 60e3)) return res.status(429).json({ erro: "Muitas tentativas. Espere um pouco e tente de novo." });
    const { licenca, cerebroMd: cmd } = await comCerebro(req.licenca);
    const m = await materialDaArvore({ C, licenca, rodadaId: r.id, cerebroMd: cmd });
    const caminho = normalizaCaminho(req.body?.caminho);
    const gasto = { entrada: 0, saida: 0 };
    let foco = null;
    try {
      foco = await tentaDeNovo(async () => {
        const e = await focoLivre({ agente: m.shepherd, empresa: m.empresa, contexto: m.contexto,
          mensagem: `${m.mensagem}\n\n## Na Árvore de Decisão\n${caminho.map((c) => `- ${c.pergunta} → ${c.resposta}`).join("\n") || "(ainda na primeira pergunta)"}\n\n## O que o dono escreveu\n${texto}` });
        gasto.entrada += e.entrada; gasto.saida += e.saida;
        const f = normalizaFoco(e.json?.foco || e.json); // às vezes a IA manda o foco sem o envelope
        if (!f) throw new Error(`foco fora do formato: ${e.cortada || JSON.stringify(e.json ?? null).slice(0, 300)}`);
        return soDoTime(f, m.ativas);
      }, { rotulo: "rodada: foco livre" });
    } catch (err) {
      console.error("rodada: foco livre", err?.status || "", err?.message);
    }
    await somaTokens(r.id, gasto);
    if (!foco) return res.status(502).json({ erro: "O Shepherd não conseguiu montar o foco agora. Tente de novo, ou escolha uma das opções." });
    // Guarda junto com a árvore, para o dono poder confirmar (e para não se perder se ele voltar).
    const { rows: [n] } = await q(`UPDATE rodadas SET arvore = jsonb_set(arvore, '{livres}', COALESCE(arvore->'livres', '[]'::jsonb) || $2::jsonb)
      WHERE id = $1 RETURNING jsonb_array_length(arvore->'livres') AS n`, [r.id, JSON.stringify([{ texto, ...foco }])]);
    res.json({ foco: { id: `l${n.n}`, livre: texto, ...foco } });
  }));

  // O dono confirma o foco. O título vai para a prioridade da rodada (o campo de sempre);
  // o foco inteiro, com o número, a meta, as ações e o caminho, fica na árvore. id vazio troca o foco.
  app.post("/api/rodada/foco", exige, assincrono(async (req, res) => {
    const r = await rodadaFechada(req.licenca.id);
    if (r?.arvore?.estado !== "pronta") return res.status(409).json({ erro: "A árvore desta semana ainda não está pronta." });
    const id = String(req.body?.id || "");
    if (id && arvoreDesatualizada(r)) return res.status(409).json({ erro: "Você mudou uma decisão do resumo: o Shepherd vai refazer as perguntas com ela." });
    if (!id) {
      await q("UPDATE rodadas SET prioridade = NULL, arvore = jsonb_set(arvore, '{escolha}', 'null'::jsonb) WHERE id = $1", [r.id]);
      return res.json({ ok: true, escolha: null });
    }
    const livre = /^l(\d+)$/.exec(id);
    const { texto, ...foco } = (livre ? r.arvore.livres?.[Number(livre[1]) - 1] : r.arvore.focos?.[id]) || {};
    if (!foco.titulo) return res.status(404).json({ erro: "Foco não encontrado." });
    const caminho = normalizaCaminho(req.body?.caminho);
    // O número do foco vira (ou reencontra) um indicador da empresa: o histórico fica, mesmo trocando de foco.
    if (foco.numero) foco.numero = await ligaIndicador(req.licenca.id, foco.numero);
    // Fato para os padrões do dono: seguiu as recomendações do caminho? (escrever o próprio foco conta como não)
    const seguiu = livre ? false : seguiuRecomendacao(r.arvore, caminho);
    const escolha = { id, foco: { ...foco, id, ...(livre ? { livre: texto } : {}) }, caminho, seguiu, em: new Date().toISOString() };
    await q("UPDATE rodadas SET prioridade = $2, arvore = jsonb_set(arvore, '{escolha}', $3::jsonb) WHERE id = $1", [r.id, foco.titulo, JSON.stringify(escolha)]);
    res.json({ ok: true, escolha });
  }));

  app.post("/api/entregas/:id/aprovar", exige, assincrono(async (req, res) => {
    const { rows } = await q("UPDATE entregas SET aprovada_em = CASE WHEN $3 THEN COALESCE(aprovada_em, now()) END WHERE id = $1 AND licenca_id = $2 RETURNING aprovada_em",
      [Number(req.params.id) || 0, req.licenca.id, req.body?.aprovada !== false]);
    if (!rows[0]) return res.status(404).json({ erro: "Entrega não encontrada." });
    res.json({ ok: true, aprovada_em: rows[0].aprovada_em });
  }));

  // ---------- Pesquisas ----------
  app.get("/api/pesquisas/:tipo", exige, assincrono(async (req, res) => {
    const tipo = req.params.tipo;
    if (!PESQUISA[tipo]) return res.status(404).json({ erro: "Pesquisa não encontrada." });
    const token = await tokenDe(req.licenca.id, tipo);
    const link = `${portalDe(req)}/p/${token}`;
    res.json({ link, qr: await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#211c63", light: "#ffffff" } }), minimo_anonimo: MINIMO_ANONIMO, ...(await resumoPesquisa(req.licenca.id, tipo)) });
  }));

  const urlenc = express.urlencoded({ extended: false, limit: "8kb" });
  const daPesquisa = async (token) => {
    const { rows } = await q(`SELECT p.token, p.tipo, l.empresa, l.ativa, (SELECT dados->>'empresa' FROM cerebros c WHERE c.licenca_id = l.id) AS nome
      FROM pesquisas p JOIN licencas l ON l.id = p.licenca_id WHERE p.token = $1`, [String(token).slice(0, 40)]);
    return rows[0] && rows[0].ativa ? { ...rows[0], empresa: rows[0].nome || rows[0].empresa || "Pesquisa" } : null;
  };
  app.get("/p/:token", assincrono(async (req, res) => {
    const p = await daPesquisa(req.params.token);
    if (!p) return res.status(404).type("html").send("<!doctype html><meta charset=utf-8><p style='font-family:sans-serif'>Este link de pesquisa não existe mais.</p>");
    res.type("html").set("Cache-Control", "no-store").send(paginaPesquisa({ empresa: p.empresa, tipo: p.tipo, token: p.token, ok: req.query.ok === "1" }));
  }));
  app.post("/p/:token", urlenc, assincrono(async (req, res) => {
    const p = await daPesquisa(req.params.token);
    if (!p) return res.status(404).send("Link não encontrado.");
    if (req.body?.site) return res.redirect(303, `/p/${p.token}?ok=1`);
    const nota = Number(req.body?.nota);
    if (!Number.isInteger(nota) || nota < 0 || nota > 10)
      return res.status(400).type("html").send(paginaPesquisa({ empresa: p.empresa, tipo: p.tipo, token: p.token, erro: "Escolha uma nota de 0 a 10." }));
    if (limita(`pesquisa:${p.token}:${req.ip}`, 5, 60 * 60e3)) return res.redirect(303, `/p/${p.token}?ok=1`);
    const contato = p.tipo === "cliente" ? String(req.body?.contato || "").trim().slice(0, 120) || null : null;
    await q("INSERT INTO pesquisa_respostas (token, nota, motivo, contato) VALUES ($1,$2,$3,$4)", [p.token, nota, String(req.body?.motivo || "").trim().slice(0, 1000), contato]);
    res.redirect(303, `/p/${p.token}?ok=1`);
  }));
}
