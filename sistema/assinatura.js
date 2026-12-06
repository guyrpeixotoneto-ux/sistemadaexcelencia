// Os planos de assinatura: quantas conversas com as ovelhas cada um tem por mês aqui no portal,
// quantas mensagens cabem numa conversa e quantas vezes dá para montar o plano de novo no mês.
// O Começar, a primeira montagem do plano e a rodada da semana não gastam nada: valem em todos.
// Conversar à vontade é no Claude do próprio cliente (aba Instalar no Claude), sem custo para nós.

import { q } from "./db.js";

const env = (k, padrao = "") => (process.env[k] || padrao).trim();
const num = (k, padrao) => (Number.isFinite(Number(process.env[k])) && process.env[k] !== "" && process.env[k] !== undefined ? Number(process.env[k]) : padrao);

export const PLANOS = {
  essencial: { nome: "Essencial", preco: 97, conversas: 20, refazer: 3 },
  crescimento: { nome: "Crescimento", preco: 197, conversas: 50, refazer: 5 },
  rede: { nome: "Rede", preco: 497, conversas: 100, refazer: 9 },
};
// Licença sem plano (criada antes dos planos, ou à mão sem escolher): o mesmo do Crescimento.
const SEM_PLANO = { nome: "Sem plano", preco: 0, conversas: 50, refazer: 5 };

export const mensagensPorConversa = () => num("MENSAGENS_POR_CONVERSA", 10);
export const PACOTE_CONVERSAS = { conversas: 10, preco: 19 };
// O link de pagamento do pacote, para o botão do cliente (o mesmo link cujo id vai em ASAAS_PACOTE).
export const urlDoPacote = () => env("PACOTE_URL");
// Quanto vale o dólar na conta do custo da IA, e o preço do modelo por milhão de tokens.
// O custo é um teto: a leitura do cache (bem mais barata) entra pelo preço cheio.
const DOLAR = () => num("DOLAR", 5.5);
const POR_MILHAO = { entrada: 4, saida: 20 };

export const planoDe = (licenca) => PLANOS[licenca?.plano] || SEM_PLANO;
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
  for (const par of env("ASAAS_PLANOS").split(",")) {
    const [link, slug] = par.split(":").map((s) => (s || "").trim());
    if (link && PLANOS[slug]) m[link] = slug;
  }
  return m;
}
export const linkDoPacote = () => env("ASAAS_PACOTE");
