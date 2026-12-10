// Os planos de assinatura: quantas conversas com as ovelhas cada um tem por mês aqui no portal,
// quantas mensagens cabem numa conversa e quantas vezes dá para montar o plano de novo no mês.
// O Começar, a primeira montagem do plano e a rodada da semana não gastam nada: valem em todos.
// Conversar à vontade é no Claude do próprio cliente (aba Instalar no Claude), sem custo para nós.

import { q } from "./db.js";

const env = (k, padrao = "") => (process.env[k] || padrao).trim();
const num = (k, padrao) => (Number.isFinite(Number(process.env[k])) && process.env[k] !== "" && process.env[k] !== undefined ? Number(process.env[k]) : padrao);

// Os preços dos mensais e do pacote são os padrões: a Administração (Vendas) pode trocar (ver aplica).
export const PLANOS = {
  essencial: { nome: "Essencial", preco: 97, preco_txt: "97", conversas: 20, refazer: 3 },
  crescimento: { nome: "Crescimento", preco: 197, preco_txt: "197", conversas: 50, refazer: 5 },
  rede: { nome: "Rede", preco: 497, preco_txt: "497", conversas: 100, refazer: 9 },
  // O download: os 8 agentes no Claude do próprio cliente, pagos uma vez e para sempre.
  // Aqui no portal: baixar, instalar, Minha empresa (o CEREBRO.md) e os Materiais. A IA do portal fica para os mensais.
  claude: { nome: "No seu Claude", preco: 97, preco_txt: "97,00", conversas: 0, refazer: 0, unico: true }, // o preço vem de precoDoDownload
};
// Só os mensais: os que aparecem na lista "Os planos" e que a ponte leva.
export const MENSAIS = Object.fromEntries(Object.entries(PLANOS).filter(([, p]) => !p.unico));
// Licença sem plano (criada antes dos planos, ou à mão sem escolher): o mesmo do Crescimento.
const SEM_PLANO = { nome: "Sem plano", preco: 0, conversas: 50, refazer: 5 };

export const mensagensPorConversa = () => num("MENSAGENS_POR_CONVERSA", 10);
export const PACOTE_CONVERSAS = { conversas: 10, preco: "39" };
// O link de pagamento do pacote, para o botão do cliente: o de Administração → Vendas, ou o PACOTE_URL antigo.
export const urlDoPacote = () => lancamento().pacote.url || env("PACOTE_URL");
// Quanto vale o dólar na conta do custo da IA, e o preço do modelo por milhão de tokens.
// O custo é um teto: a leitura do cache (bem mais barata) entra pelo preço cheio.
const DOLAR = () => num("DOLAR", 5.5);
const POR_MILHAO = { entrada: 4, saida: 20 };

export const planoDe = (licenca) => PLANOS[licenca?.plano] || SEM_PLANO;

// O plano que vale hoje. Quem comprou o download ("vitalicio") nunca perde o acesso: quando o mês da ponte
// ou a assinatura acabam, a licença volta para o plano No seu Claude em vez de travar. Sem plano, também:
// a licença do download não cai no "Sem plano" (que tem 50 conversas).
export function planoEfetivo({ plano, vitalicio, vencida }) {
  if (!vitalicio) return plano || null;
  if (!plano || !PLANOS[plano] || vencida) return "claude";
  return plano;
}
// Só no Claude: o portal mostra o download e o caminho para a assinatura, e não gasta IA.
export const soNoClaude = (licenca) => !!licenca && !licenca.admin && licenca.plano === "claude";

// ---------- A venda do download (Administração → Download e lançamento, tabela config) ----------
// Nada vale até o admin apertar um botão: "desligado" (padrão), "normal" ou "lancamento".
// Normal: o download pelo link e preço normais. Lançamento: o download pelo link e preço de lançamento,
// até o dia "ate"; depois desse dia, vale o normal sozinho. A ponte (o convite do 1º mês do Essencial com
// desconto, uma vez, para quem tem o download) vale nos dois modos, enquanto tiver link. Os pagamentos dos links configurados valem em qualquer modo
// (quem estava no checkout quando o modo mudou não fica sem a licença).
export const PONTE_PLANO = "essencial";
export const MODOS = ["desligado", "normal", "lancamento"];
let lanc = null;
const PRECO_PADRAO = { essencial: "97", crescimento: "197", rede: "497" };
// O id do link vem do endereço: https://www.asaas.com/c/<id> (aceita o id puro também).
export const idDoLink = (url) => String(url || "").trim().replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() || "";
const precoTxt = (s, padrao) => {
  const t = String(s ?? "").replace(/^R\$\s*/i, "").trim();
  return /^\d{1,5}(,\d{2})?$/.test(t) ? t : padrao;
};
const url = (u) => String(u || "").trim();
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
function aplica(v = {}) {
  const n = v.normal || {}, l = v.lancamento || {};
  const p = v.ponte || { url: l.ponte_url, preco: l.ponte_preco }; // a ponte já ficou dentro do lançamento
  lanc = {
    modo: MODOS.includes(v.modo) ? v.modo : "desligado", ativado_em: v.ativado_em || null,
    normal: { url: url(n.url), preco: precoTxt(n.preco, "97,00") },
    lancamento: { url: url(l.url), preco: precoTxt(l.preco, "37,90"), ate: /^\d{4}-\d{2}-\d{2}$/.test(l.ate || "") ? l.ate : "" },
    ponte: { url: url(p.url), preco: precoTxt(p.preco, "37,90") },
    // As aulas de implementação (para todos os clientes). Sem link, o portal mostra "em breve".
    aulas: { url: url(v.aulas?.url) },
    // As assinaturas mensais e o pacote de +10 conversas: o link de pagamento e o preço que o cliente vê.
    planos: Object.fromEntries(Object.keys(PRECO_PADRAO).map((k) => [k, { url: url(v.planos?.[k]?.url), preco: precoTxt(v.planos?.[k]?.preco, PRECO_PADRAO[k]) }])),
    pacote: { url: url(v.pacote?.url), preco: precoTxt(v.pacote?.preco, "39") },
  };
  // O preço que o portal mostra (e usa na conta do custo da IA) é o daqui.
  for (const [k, p] of Object.entries(lanc.planos)) Object.assign(PLANOS[k], { preco_txt: p.preco, preco: Number(p.preco.replace(",", ".")) || 0 });
  PACOTE_CONVERSAS.preco = lanc.pacote.preco;
  return lanc;
}
export async function carregaLancamento(forcar = false) {
  if (lanc && !forcar) return lanc;
  const { rows: [r] } = await q("SELECT valor FROM config WHERE chave = 'lancamento'");
  return aplica(r?.valor);
}
export async function salvaLancamento(v) {
  const novo = aplica(v);
  await q(`INSERT INTO config (chave, valor) VALUES ('lancamento', $1) ON CONFLICT (chave) DO UPDATE SET valor = $1, atualizado_em = now()`, [novo]);
  return novo;
}
export const lancamento = () => lanc || aplica();
// O modo que vale hoje: o lançamento vencido vira normal.
export function modoAtual() {
  const l = lancamento();
  return l.modo === "lancamento" && l.lancamento.ate && l.lancamento.ate < hoje() ? "normal" : l.modo;
}
// O preço do plano No seu Claude que o cliente vê: o do modo que vale.
export const precoDoDownload = () => (modoAtual() === "lancamento" ? lancamento().lancamento.preco : lancamento().normal.preco);
export const ponteNoAr = () => modoAtual() !== "desligado" && !!lancamento().ponte.url;
// Os ids dos links que o webhook reconhece (os dois do download e o da ponte).
export const linksDoDownload = () => [lancamento().normal.url, lancamento().lancamento.url].map(idDoLink).filter(Boolean);
export const linkDaPonte = () => idDoLink(lancamento().ponte.url);
// Os links de assinatura: os de Administração → Vendas, ou os SITE_LINK_* antigos.
export const urlDoPlano = (slug) => lancamento().planos?.[slug]?.url || env(`SITE_LINK_${String(slug).toUpperCase()}`);
export const ponteDe = (licenca) => (soNoClaude(licenca) && !licenca.ponte_em && ponteNoAr()
  ? { plano: PONTE_PLANO, preco: lancamento().ponte.preco, nome: PLANOS[PONTE_PLANO].nome, cheio: PLANOS[PONTE_PLANO].preco_txt, url: lancamento().ponte.url } : null);
// O plano No seu Claude com o preço do modo que vale (para a conta do cliente e a Administração).
export const planosComPreco = (lista = PLANOS) => Object.fromEntries(Object.entries(lista).map(([k, p]) =>
  [k, k === "claude" ? { ...p, preco_txt: precoDoDownload(), preco: Number(precoDoDownload().replace(",", ".")) || 0 } : p]));
export const planoValido = (slug) => slug === null || slug === "" || Object.hasOwn(PLANOS, slug);

const MES = "date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo')";

// Registra um uso que conta na franquia ("conversa" ou "plano"). Apagar a conversa não devolve o uso.
export const registraUso = (licencaId, tipo) => q("INSERT INTO usos (licenca_id, tipo) VALUES ($1, $2)", [licencaId, tipo]);

async function usosDoMes(licencaId, tipo) {
  const { rows } = await q(`SELECT count(*)::int AS n FROM usos WHERE licenca_id = $1 AND tipo = $2 AND (em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}`, [licencaId, tipo]);
  return rows[0].n;
}

async function extrasDoMes(licencaId) {
  const { rows } = await q(`SELECT COALESCE(sum(conversas), 0)::int AS n FROM extras WHERE licenca_id = $1 AND mes = ${MES}::date`, [licencaId]);
  return rows[0].n;
}

// +N conversas que valem até o fim deste mês (pacote comprado ou cortesia do admin).
export const somaExtras = (licencaId, conversas, origem) =>
  q(`INSERT INTO extras (licenca_id, mes, conversas, origem) VALUES ($1, ${MES}::date, $2, $3)`, [licencaId, conversas, String(origem).slice(0, 120)]);

// A franquia do mês: o plano, quantas conversas já foram abertas e quantas cabem (o plano mais os extras).
// O admin não tem limite (é quem testa).
export async function franquia(licenca) {
  const p = planoDe(licenca);
  const [usadas, extras, refeitos] = await Promise.all([usosDoMes(licenca.id, "conversa"), extrasDoMes(licenca.id), usosDoMes(licenca.id, "plano")]);
  return {
    plano: licenca.plano && PLANOS[licenca.plano] ? licenca.plano : null, nome: p.nome,
    usadas, limite: licenca.admin ? null : p.conversas + extras, extras,
    por_conversa: mensagensPorConversa(),
    refeitos, refazer: licenca.admin ? null : p.refazer,
    pacote: { ...PACOTE_CONVERSAS, url: urlDoPacote() || null },
  };
}

export const acabou = (f) => f.limite !== null && f.usadas >= f.limite;
export const podeRefazer = (f) => f.refazer === null || f.refeitos < f.refazer;

// O custo da IA de uma licença neste mês, em reais (teto: tudo pelo preço cheio de entrada).
export async function custoDoMes(licencaId) {
  const { rows: [t] } = await q(`SELECT
      COALESCE((SELECT sum(m.tokens_entrada) FROM mensagens m JOIN conversas c ON c.id = m.conversa_id WHERE c.licenca_id = $1 AND (m.criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(tokens_entrada) FROM entregas WHERE licenca_id = $1 AND (criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(s.tokens_entrada) FROM sugestoes s JOIN rodadas r ON r.id = s.rodada_id WHERE r.licenca_id = $1 AND (s.criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT tokens_entrada FROM entrevistas WHERE licenca_id = $1 AND (atualizado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT tokens_entrada FROM planos WHERE licenca_id = $1 AND (atualizado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(tokens_entrada) FROM passagens WHERE licenca_id = $1 AND (criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(arvore_tokens_entrada) FROM rodadas WHERE licenca_id = $1 AND (COALESCE(fechada_em, criada_em) AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0) AS entrada,
      COALESCE((SELECT sum(m.tokens_saida) FROM mensagens m JOIN conversas c ON c.id = m.conversa_id WHERE c.licenca_id = $1 AND (m.criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(tokens_saida) FROM entregas WHERE licenca_id = $1 AND (criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(s.tokens_saida) FROM sugestoes s JOIN rodadas r ON r.id = s.rodada_id WHERE r.licenca_id = $1 AND (s.criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT tokens_saida FROM entrevistas WHERE licenca_id = $1 AND (atualizado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT tokens_saida FROM planos WHERE licenca_id = $1 AND (atualizado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(tokens_saida) FROM passagens WHERE licenca_id = $1 AND (criado_em AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0)
    + COALESCE((SELECT sum(arvore_tokens_saida) FROM rodadas WHERE licenca_id = $1 AND (COALESCE(fechada_em, criada_em) AT TIME ZONE 'America/Sao_Paulo') >= ${MES}), 0) AS saida`, [licencaId]);
  const dolares = (Number(t.entrada) * POR_MILHAO.entrada + Number(t.saida) * POR_MILHAO.saida) / 1e6;
  return Math.round(dolares * DOLAR() * 100) / 100;
}

// Asaas: o link de pagamento diz o plano ("lnk_a:essencial,lnk_b:crescimento") e qual é o do pacote.
export function planosDosLinks() {
  const m = {};
  for (const id of linksDoDownload()) m[id] = "claude"; // os links do download, postos em Administração
  for (const [slug, p] of Object.entries(lancamento().planos)) if (idDoLink(p.url)) m[idDoLink(p.url)] = slug; // e os das assinaturas
  for (const par of env("ASAAS_PLANOS").split(",")) {
    const [link, slug] = par.split(":").map((s) => (s || "").trim());
    if (link && PLANOS[slug]) m[link] = slug;
  }
  return m;
}
export const linkDoPacote = () => idDoLink(lancamento().pacote.url) || env("ASAAS_PACOTE");
