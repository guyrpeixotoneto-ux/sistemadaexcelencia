// Portal do Rebanho do Shepherd: o cliente entra com a licença e usa os agentes aqui mesmo,
// na rodada da semana. Instalar no próprio Claude é opcional.
import express from "express";
import { Marked } from "marked";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { q, criaSchema, pool } from "./db.js";
import {
  COOKIE, hashSenha, confereSenha, sha, normalizaEmail, normalizaCodigo, novoCodigo, senhaFraca,
  criaSessao, lerCookie, sessao, exige, exigeAdmin, limita, zeraLimite, ehAdmin,
} from "./auth.js";
import {
  carregaTudo, CEREBRO_BLOCOS, CAMPOS, MINIMO, NAO_SEI, cerebroMd, pendentes, etapas, variavel, MATERIAIS, PACOTE, VERSAO,
} from "./conteudo.js";
import { iaLigada, responde, MODELO } from "./ia.js";
import {
  franquia, acabou, registraUso, mensagensPorConversa, somaExtras, custoDoMes, planoDe, planoValido, planoEfetivo, PLANOS, MENSAIS, PACOTE_CONVERSAS,
  planosDosLinks, linkDoPacote, soNoClaude, ponteDe, linkDaPonte, PONTE_PLANO, urlDoPlano, carregaLancamento, salvaLancamento, lancamento, idDoLink, modoAtual, planosComPreco, MODOS, linksDoDownload,
} from "./assinatura.js";
import {
  molduraEmail, emailP, emailBotao, emailDestaque,
  asaasLigado, emailLigado, asaas, enviaEmail, emailDoCodigo, validadeDoPagamento, linksDoRebanho, RECEBIDO, ESTORNO, ESTORNO_DESFEITO,
  caktoLigado, produtosDaCakto, cupomDaPonte, validadeDaCakto, CAKTO_PAGO, CAKTO_ESTORNO, CAKTO_SO_REGISTRA,
} from "./vendas.js";
import { timingSafeEqual } from "node:crypto";
import { rotasDoMotor, ovelhaAtiva, mandaLembretes, marcoMd, contextoDaConversa } from "./motor.js";
import { rotasDaEntrevista } from "./entrevista.js";
import { rotasDoPlano } from "./plano.js";
import { rotasDaPassagem, passagemDevida } from "./passagem.js";
import { rotasDosCiclos } from "./ciclos.js";
import { rotasDoSite } from "./site.js";
import { estanteDe, estanteLigada } from "./estante.js";
import { jornadaDe, funil } from "./jornada.js";

const AQUI = dirname(fileURLToPath(import.meta.url));
const PRODUCAO = process.env.NODE_ENV === "production";
let C = carregaTudo();
const agente = (slug) => C.agentes.find((a) => a.slug === slug);

// ---------- Markdown ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Markdown seguro: HTML cru vira texto e só passam links http(s) e âncoras.
const mdSeguro = new Marked({ gfm: true, breaks: false });
mdSeguro.use({
  renderer: {
    html: ({ text }) => esc(text),
    link({ href, tokens }) {
      const t = this.parser.parseInline(tokens);
      return /^(https?:|#)/i.test(href || "") ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${t}</a>` : t;
    },
    image: ({ text }) => esc(text || ""),
  },
});
const md = (s) => (s ? mdSeguro.parse(s) : "");
const mdInline = (s) => (s ? mdSeguro.parseInline(s) : "");

// ---------- App ----------
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data: https://cloone.app; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-src 'self'; media-src 'self' https://cloone.app; object-src 'self'; base-uri 'none'; form-action 'self'",
  });
  next();
});
app.use(express.json({ limit: "200kb" }));

// Pedidos que mudam algo precisam vir do próprio site (o cookie já é SameSite=Lax).
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origem = req.get("origin");
  if (origem && new URL(origem).host !== req.get("host")) return res.status(403).json({ erro: "Origem não permitida." });
  if (!req.is("application/json") && req.get("content-length") !== "0" && req.body && Object.keys(req.body).length)
    return res.status(415).json({ erro: "Envie JSON." });
  next();
});

const assincrono = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
app.use(assincrono(sessao));
// O lançamento (links e preços do download e do 1º mês) vem do banco: lido uma vez, e de novo quando o admin salva.
app.use(assincrono(async (_req, _res, next) => { await carregaLancamento(); next(); }));

// Só no Claude (o plano do download): o portal serve o download, a instalação, Minha empresa, os Materiais,
// a Loja e a assinatura. O resto (Começar, plano, rodada, conversas) usa a IA do portal e é dos planos mensais.
const SO_CLAUDE_LIBERA = [
  ["GET", /^\/api\/(eu|conta|loja|estante|rebanho|motor|cerebro)$/], ["POST", /^\/api\/(sair|loja\/lista)$/], ["PUT", /^\/api\/cerebro$/],
  ["GET", /^\/api\/agentes\/[a-z-]+(\/conversas)?$/], ["POST", /^\/api\/agentes\/[a-z-]+\/etapas\/[a-z0-9-]+$/],
];
const SO_CLAUDE_AVISO = "Isso é dos planos mensais: aqui no portal, o Shepherd e as ovelhas trabalham por você, sem instalar nada. O seu download continua no seu Claude, para sempre. Veja em Minha assinatura.";
app.use("/api", (req, res, next) => {
  if (!soNoClaude(req.licenca)) return next();
  const caminho = "/api" + req.path.replace(/\/$/, "");
  if (SO_CLAUDE_LIBERA.some(([m, r]) => m === req.method && r.test(caminho))) return next();
  res.status(402).json({ erro: SO_CLAUDE_AVISO, so_claude: true, ponte: ponteDe(req.licenca) });
});

const cookieSessao = (res, token, maxAge) =>
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: PRODUCAO, maxAge, path: "/" });

// Endereço do portal para os links dos e-mails.
const portalDe = (req) => (process.env.PORTAL_URL || `${req.protocol}://${req.get("host")}`).trim().replace(/\/$/, "");

// Manda o código por e-mail. Devolve o que aconteceu, sem derrubar quem chamou.
async function mandaCodigo(l, codigo, portal, motivo) {
  if (!emailLigado()) return "e-mail desligado";
  try {
    const validade = motivo === "senha" ? "24 horas" : "14 dias";
    await enviaEmail(emailDoCodigo({ nome: l.nome, email: l.email, codigo, portal, motivo, validade }));
    return "e-mail enviado";
  } catch (e) {
    console.error("Resend:", e.message);
    return "e-mail falhou: " + e.message;
  }
}

// ---------- Entrar, ativar, sair ----------
app.post("/api/entrar", assincrono(async (req, res) => {
  const email = normalizaEmail(req.body?.email);
  const chave = `entrar:${req.ip}:${email}`;
  if (limita(chave)) return res.status(429).json({ erro: "Muitas tentativas. Espere 15 minutos e tente de novo." });
  const { rows } = await q("SELECT id, senha_hash, ativa, validade, vitalicio FROM licencas WHERE email = $1", [email]);
  const l = rows[0];
  const ok = l && (await confereSenha(String(req.body?.senha || ""), l.senha_hash));
  if (!ok) return res.status(401).json({ erro: l && !l.senha_hash ? "Esta licença ainda não foi ativada. Clique em “Primeiro acesso”." : "E-mail ou senha não conferem." });
  if (!l.ativa) return res.status(403).json({ erro: "Esta licença está suspensa. Fale com o suporte." });
  if (!l.vitalicio && l.validade && new Date(l.validade) < new Date(new Date().toDateString())) return res.status(403).json({ erro: "Esta licença venceu. Fale com o suporte para renovar." });
  zeraLimite(chave);
  const s = await criaSessao(l.id);
  cookieSessao(res, s.token, s.maxAge);
  res.json({ ok: true });
}));

// Primeiro acesso e troca de senha: e-mail da compra + código de ativação.
app.post("/api/ativar", assincrono(async (req, res) => {
  const email = normalizaEmail(req.body?.email);
  const chave = `ativar:${req.ip}`;
  if (limita(chave, 10)) return res.status(429).json({ erro: "Muitas tentativas. Espere 15 minutos e tente de novo." });
  const fraca = senhaFraca(req.body?.senha);
  if (fraca) return res.status(400).json({ erro: fraca });
  const { rows } = await q("SELECT id, codigo_hash, codigo_expira, ativa FROM licencas WHERE email = $1", [email]);
  const l = rows[0];
  const codigo = normalizaCodigo(req.body?.codigo);
  if (!l || !l.codigo_hash || l.codigo_hash !== sha(codigo) || new Date(l.codigo_expira) < new Date())
    return res.status(400).json({ erro: "E-mail ou código de ativação não conferem (ou o código venceu)." });
  if (!l.ativa) return res.status(403).json({ erro: "Esta licença está suspensa. Fale com o suporte." });
  await q("UPDATE licencas SET senha_hash = $1, codigo_hash = NULL, codigo_expira = NULL WHERE id = $2", [await hashSenha(req.body.senha), l.id]);
  await q("DELETE FROM sessoes WHERE licenca_id = $1", [l.id]);
  const s = await criaSessao(l.id);
  cookieSessao(res, s.token, s.maxAge);
  res.json({ ok: true });
}));

// Esqueceu a senha: com o e-mail ligado, o código novo vai direto para o cliente.
// A resposta é a mesma exista ou não a licença, para não revelar quem é cliente.
app.post("/api/esqueci", assincrono(async (req, res) => {
  if (!emailLigado()) return res.status(503).json({ erro: "Peça um código novo ao suporte, informando o e-mail da compra." });
  const email = normalizaEmail(req.body?.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ erro: "Digite o e-mail da compra." });
  if (limita(`esqueci:${req.ip}`, 5)) return res.status(429).json({ erro: "Muitos pedidos. Espere 15 minutos e tente de novo." });
  const resposta = { ok: true, mensagem: "Se este e-mail tiver uma licença, o código chega em alguns minutos. Olhe também a caixa de spam." };
  if (limita(`esqueci:${email}`, 3, 60 * 60e3)) return res.json(resposta);
  const { rows } = await q(`SELECT id, email, nome, senha_hash IS NOT NULL AS ativada FROM licencas
    WHERE email = $1 AND ativa AND (vitalicio OR validade IS NULL OR validade >= current_date)`, [email]);
  if (rows[0]) {
    const codigo = novoCodigo();
    await q("UPDATE licencas SET codigo_hash=$1, codigo_expira=now() + $2::interval WHERE id=$3",
      [sha(normalizaCodigo(codigo)), rows[0].ativada ? VALIDADE_TROCA : VALIDADE_CODIGO, rows[0].id]);
    await mandaCodigo(rows[0], codigo, portalDe(req), rows[0].ativada ? "senha" : "compra");
  }
  res.json(resposta);
}));

app.post("/api/sair", assincrono(async (req, res) => {
  const t = lerCookie(req, COOKIE);
  if (t) await q("DELETE FROM sessoes WHERE token_hash = $1", [sha(t)]);
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
}));

app.get("/api/eu", (req, res) => {
  if (!req.licenca) return res.status(401).json({ erro: "Sem sessão." });
  const { email, nome, empresa, admin } = req.licenca;
  res.json({ email, nome, empresa, admin, ia: iaLigada(), versao: VERSAO, suporte: process.env.SUPORTE || "",
    so_claude: soNoClaude(req.licenca), ponte: ponteDe(req.licenca), aulas: lancamento().aulas.url || null });
});

// A assinatura do próprio cliente: o plano, o uso do mês e para onde ir para mudar ou comprar mais.
// O custo da IA não vai para o cliente: fica só na Administração.
app.get("/api/conta", exige, assincrono(async (req, res) => {
  const l = req.licenca, f = await franquia(l), p = l.plano && PLANOS[l.plano];
  res.json({
    email: l.email, nome: l.nome, empresa: l.empresa, validade: l.validade, admin: l.admin,
    plano: p ? { slug: l.plano, ...planosComPreco()[l.plano] } : null, franquia: f, planos: MENSAIS,
    // O download: comprado uma vez, fica mesmo quando a assinatura acaba. A ponte: o 1º mês do Essencial com desconto.
    vitalicio: !!l.vitalicio, so_claude: soNoClaude(l), ponte: ponteDe(l),
    assinar: Object.fromEntries(Object.keys(MENSAIS).map((k) => [k, urlDoPlano(k) || null])),
    contato: (process.env.SITE_CONTATO || process.env.SUPORTE || "").trim() || null,
  });
}));

// ---------- Progresso e cérebro ----------
async function progresso(licencaId) {
  const { rows } = await q("SELECT agente, etapa FROM etapas WHERE licenca_id = $1", [licencaId]);
  const feitas = {};
  for (const r of rows) (feitas[r.agente] ||= new Set()).add(r.etapa);
  const out = {};
  for (const a of C.agentes) {
    const total = etapas(a).length;
    const n = etapas(a).filter((e) => feitas[a.slug]?.has(e.id)).length;
    out[a.slug] = { feitas: [...(feitas[a.slug] || [])], n, total, pct: Math.round((n / total) * 100),
      status: n === 0 ? "Não instalado" : n === total ? "Instalado" : "Em instalação" };
  }
  return out;
}

async function leCerebro(licenca) {
  const { rows } = await q("SELECT dados, versao, atualizado_em FROM cerebros WHERE licenca_id = $1", [licenca.id]);
  const dados = rows[0]?.dados || { empresa: licenca.empresa };
  if (!dados.empresa && licenca.empresa) dados.empresa = licenca.empresa;
  // Quem está logado: vai para o CEREBRO.md que as ovelhas leem, para chamarem a pessoa pelo nome
  // certo (e não pelo nome do CEO ou de alguém da equipe). Não enumerável: nunca é gravado no cérebro.
  if (String(licenca.nome || "").trim()) Object.defineProperty(dados, "__quem", { value: String(licenca.nome).trim(), enumerable: false, configurable: true });
  return { dados, versao: rows[0]?.versao || 1, atualizado_em: rows[0]?.atualizado_em || null };
}

// Liberado = a ovelha está ativa no time (o Motor decide quem entra, uma de cada vez).
// Quem já tinha começado a instalar pela jornada antiga mantém o acesso àquele agente.
function jornada(p, dados, ativas, todas = false) {
  const minimo = MINIMO.map((id) => ({ id, rotulo: CAMPOS.find((c) => c.id === id).rotulo, feito: !!String(dados?.[id] || "").trim() && String(dados[id]).trim() !== NAO_SEI }));
  const empresaOk = minimo.every((m) => m.feito);
  const lib = {};
  C.agentes.forEach((a, i) => {
    const antes = i ? C.agentes[i - 1] : null;
    lib[a.slug] = {
      liberado: todas || ativas.has(a.slug) || p[a.slug].n > 0, passo: i + 2,
      depende: antes
        ? { slug: antes.slug, nome: antes.nome, falta: p[antes.slug].total - p[antes.slug].n }
        : { slug: "minha-empresa", nome: "Minha empresa", falta: minimo.filter((m) => !m.feito).length },
    };
  });
  return { empresa: { ok: empresaOk, minimo }, lib };
}
const ativasDe = async (licencaId) =>
  new Set((await q("SELECT agente FROM ativacoes WHERE licenca_id = $1", [licencaId])).rows.map((r) => r.agente));
async function liberado(licenca, slug) {
  if (soNoClaude(licenca)) return true; // o download é dos oito de uma vez
  if (await ovelhaAtiva(licenca.id, slug)) return true;
  const p = await progresso(licenca.id);
  return p[slug]?.n > 0;
}
const TRAVADO = "Essa ovelha ainda não está no seu time. Ela entra pela página dela, em Seu time.";

const resumo = (a, p, j) => ({
  slug: a.slug, numero: a.numero, nome: a.nome, engrenagem: a.engrenagem, cor: a.cor, tom: a.tom, imagem: a.imagem,
  semana: a.semana, pessoa: a.pessoa, rito: a.rito, o_que_faz: a.o_que_faz, status_skill: a.status_skill,
  progresso: p?.[a.slug], ...(j ? j.lib[a.slug] : {}),
});

// A vitrine da Loja: lida de loja.json a cada pedido, para trocar produtos sem reiniciar.
const leLoja = () => { try { return JSON.parse(readFileSync(join(AQUI, "loja.json"), "utf8")); } catch { return { categorias: [], produtos: [] }; } };
app.get("/api/loja", exige, assincrono(async (req, res) => {
  const contato = (process.env.SITE_CONTATO || process.env.SUPORTE || "").trim() || null;
  const { rows } = await q("SELECT produto FROM lista_espera WHERE licenca_id = $1", [req.licenca.id]);
  res.json({ ...leLoja(), contato, naLista: rows.map((r) => r.produto) });
}));

// A lista de espera da oferta (loja.json → oferta): o cliente entra com um toque, e o WhatsApp é opcional.
// O dono vê a lista em Administração e recebe um aviso por e-mail (SUPORTE) a cada pedido novo.
app.post("/api/loja/lista", exige, assincrono(async (req, res) => {
  const of = leLoja().oferta;
  const produto = String(req.body?.produto || "");
  if (!of?.produto || produto !== of.produto) return res.status(400).json({ erro: "Essa oferta não está mais na Loja." });
  const zap = String(req.body?.whatsapp || "").replace(/\D/g, "");
  if (zap && (zap.length < 10 || zap.length > 13)) return res.status(400).json({ erro: "Confira o WhatsApp: DDD e número, só os dígitos." });
  const { rows } = await q(`INSERT INTO lista_espera (licenca_id, produto, whatsapp) VALUES ($1, $2, $3)
    ON CONFLICT (licenca_id, produto) DO UPDATE SET whatsapp = COALESCE(NULLIF($3, ''), lista_espera.whatsapp)
    RETURNING (xmax = 0) AS novo`, [req.licenca.id, produto, zap]);
  const para = (process.env.SUPORTE || "").trim();
  if (rows[0].novo && emailLigado() && /@/.test(para)) {
    const l = req.licenca, quem = [l.nome, l.empresa].filter(Boolean).join(" · ") || l.email;
    enviaEmail({ para, assunto: `Lista de espera: ${produto}`,
      texto: `${quem} entrou na lista do ${produto} (oferta de cliente do Rebanho: ${of.por || ""}).\n\nE-mail: ${l.email}${zap ? `\nWhatsApp: ${zap}` : ""}\n\nA lista inteira está em Administração, no portal.` })
      .catch((e) => console.error("aviso da lista:", e?.message));
  }
  res.json({ ok: true });
}));

app.get("/api/admin/lista", exige, exigeAdmin, assincrono(async (_req, res) => {
  const { rows } = await q(`SELECT s.produto, s.whatsapp, s.criado_em, l.nome, l.email, l.empresa FROM lista_espera s
    JOIN licencas l ON l.id = s.licenca_id ORDER BY s.criado_em DESC`);
  res.json({ lista: rows });
}));

// Minha estante: o que o e-mail da licença já comprou no cloone.app (ver estante.js).
app.get("/api/estante", exige, assincrono(async (req, res) => {
  if (!estanteLigada()) return res.json({ ligada: false, itens: [] });
  const itens = await estanteDe(req.licenca.email);
  res.set("Cache-Control", "no-store");
  res.json({ ligada: true, itens: itens || [], falhou: itens === null });
}));

app.get("/api/rebanho", exige, assincrono(async (req, res) => {
  const p = await progresso(req.licenca.id);
  const cer = await leCerebro(req.licenca);
  const instalados = C.agentes.filter((a) => p[a.slug].status === "Instalado").length;
  const j = jornada(p, cer.dados, await ativasDe(req.licenca.id), soNoClaude(req.licenca));
  const proximo = j.empresa.ok ? C.agentes.find((a) => p[a.slug].status !== "Instalado") : { slug: "minha-empresa" };
  const { rows: [u] } = await q(
    `SELECT GREATEST((SELECT max(feito_em) FROM etapas WHERE licenca_id = $1),
                     (SELECT atualizado_em FROM cerebros WHERE licenca_id = $1)) AS ultima`, [req.licenca.id]);
  res.json({
    agentes: C.agentes.map((a) => resumo(a, p, j)), empresa: j.empresa,
    instalados, total: C.agentes.length, proximo: proximo?.slug || null, ultima: u?.ultima || null,
    cerebro: { pendentes: pendentes(cer.dados).length, total: CAMPOS.length, versao: cer.versao },
    materiais: C.materiais, modelos: C.modelos,
  });
}));

app.get("/api/agentes/:slug", exige, assincrono(async (req, res) => {
  const a = agente(req.params.slug);
  if (!a) return res.status(404).json({ erro: "Agente não encontrado." });
  const p = await progresso(req.licenca.id);
  const cer = await leCerebro(req.licenca);
  const i = C.agentes.indexOf(a);
  const proximo = C.agentes.slice(i + 1).find((x) => p[x.slug].status !== "Instalado") || C.agentes[i + 1] || null;
  const core = cerebroMd(cer.dados, cer.versao);
  const j = jornada(p, cer.dados, await ativasDe(req.licenca.id), soNoClaude(req.licenca));
  res.json({
    ...resumo(a, p, j), empresa: j.empresa,
    titulo: a.titulo, use_quando: a.use_quando, chame_quando: a.chame_quando, versao: a.versao,
    intro_html: md(a.intro),
    antes_html: md(a.antes),
    conceitos: a.conceitos ? { titulo: a.conceitos.titulo, html: md(a.conceitos.md) } : null,
    quando_html: md(a.quando),
    funcoes: a.funcoes.map((f) => ({ n: f.n, titulo: f.titulo, subtitulo: f.subtitulo, resumo_html: mdInline(f.resumo), html: md(f.md), subs: f.subs })),
    venenos: a.venenos.map(mdInline), regras: a.regras.map(mdInline), entrega_html: md(a.entrega),
    criterio: a.criterio, sinal: a.sinal, consome: a.consome, entrega_para: a.entrega_para,
    exemplo_html: md(a.exemplo),
    primeiro_teste: a.primeiro_teste,
    etapas: etapas(a),
    materiais: a.materiais_lista, modelos: a.modelos_lista, zip: a.zip,
    core: {
      skill: a.skill, cerebro: core,
      caracteres: a.skill.length + core.length, linhas: (a.skill + "\n" + core).split("\n").length,
      funcoes: a.funcoes.length, regras: a.regras.length, venenos: a.venenos.length,
      pendentes: pendentes(cer.dados),
      especializacoes: a.funcoes.map((f) => f.titulo),
    },
    fluxo: C.agentes.map((x) => ({ slug: x.slug, numero: x.numero, nome: x.nome, engrenagem: x.engrenagem, cor: x.cor })),
    proximo: proximo ? { slug: proximo.slug, numero: proximo.numero, nome: proximo.nome, engrenagem: proximo.engrenagem } : null,
  });
}));

app.post("/api/agentes/:slug/etapas/:etapa", exige, assincrono(async (req, res) => {
  const a = agente(req.params.slug);
  if (!a || !etapas(a).some((e) => e.id === req.params.etapa)) return res.status(404).json({ erro: "Etapa não encontrada." });
  if (req.body?.feito !== false && !(await liberado(req.licenca, a.slug))) return res.status(403).json({ erro: TRAVADO });
  if (req.body?.feito === false) await q("DELETE FROM etapas WHERE licenca_id=$1 AND agente=$2 AND etapa=$3", [req.licenca.id, a.slug, req.params.etapa]);
  else await q("INSERT INTO etapas (licenca_id, agente, etapa) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [req.licenca.id, a.slug, req.params.etapa]);
  res.json((await progresso(req.licenca.id))[a.slug]);
}));

app.get("/api/cerebro", exige, assincrono(async (req, res) => {
  const c = await leCerebro(req.licenca);
  // { ...c.dados }: a cópia perde a linha de quem está logado, que é só para as ovelhas lerem.
  res.json({ blocos: CEREBRO_BLOCOS.map((b) => ({ ...b, campos: b.campos.map((x) => ({ ...x, variavel: variavel(x.id) })) })),
    ...c, pendentes: pendentes(c.dados), md: cerebroMd({ ...c.dados }, c.versao), guia_html: md(C.cerebroGuia) });
}));

app.put("/api/cerebro", exige, assincrono(async (req, res) => {
  const entrada = req.body?.dados || {};
  const dados = {};
  for (const c of CAMPOS) if (typeof entrada[c.id] === "string") dados[c.id] = entrada[c.id].slice(0, 8000);
  const { rows } = await q(
    `INSERT INTO cerebros (licenca_id, dados) VALUES ($1, $2)
     ON CONFLICT (licenca_id) DO UPDATE SET dados = $2, atualizado_em = now(),
       versao = cerebros.versao + CASE WHEN cerebros.atualizado_em < now() - interval '1 hour' THEN 1 ELSE 0 END
     RETURNING versao, atualizado_em`, [req.licenca.id, dados]);
  res.json({ ok: true, versao: rows[0].versao, pendentes: pendentes(dados), md: cerebroMd(dados, rows[0].versao) });
}));

app.get("/baixar/cerebro", exige, assincrono(async (req, res) => {
  const c = await leCerebro(req.licenca);
  // Para quem usa as ovelhas no próprio Claude: o ponto de partida e o Diagnóstico vão junto.
  const { rows: [mz] } = await q("SELECT dados FROM marco_zero WHERE licenca_id = $1", [req.licenca.id]);
  res.attachment("CEREBRO.md").type("text/markdown; charset=utf-8").send(cerebroMd({ ...c.dados }, c.versao) + (mz ? "\n\n" + marcoMd(mz.dados) + "\n" : ""));
}));

// ---------- Downloads (só com sessão) ----------
const envia = (res, caminho, nome, inline = false) => {
  if (!existsSync(caminho)) return res.status(404).send("Arquivo não encontrado. Rode npm run arquivos.");
  if (inline) { res.type(caminho.endsWith(".pdf") ? "application/pdf" : "application/octet-stream"); return res.sendFile(caminho); }
  res.download(caminho, nome);
};
app.get("/baixar/skill/:slug", exige, (req, res) => {
  const a = agente(req.params.slug);
  if (!a) return res.sendStatus(404);
  envia(res, join(PACOTE, "claude-ai", a.zip), a.zip);
});
app.get("/baixar/modelo/:arquivo", exige, (req, res) => {
  const m = C.modelos.find((x) => x.arquivo === req.params.arquivo);
  if (!m) return res.sendStatus(404);
  envia(res, join(PACOTE, "modelos", m.arquivo), m.arquivo, req.query.ver === "1" && m.arquivo.endsWith(".pdf"));
});
app.get("/baixar/material/:n", exige, (req, res) => {
  const m = C.materiais.find((x) => x.n === req.params.n);
  if (!m) return res.sendStatus(404);
  envia(res, join(MATERIAIS, m.arquivo), `Material ${m.n} · ${m.titulo.replace(/[?/\\]/g, "")}.pdf`, req.query.ver === "1");
});
app.get("/baixar/pacote", exige, (_req, res) => envia(res, join(dirname(PACOTE), basename(PACOTE) + ".zip"), basename(PACOTE) + ".zip"));
app.get("/baixar/guia", exige, (req, res) => envia(res, join(PACOTE, "LEIA-ME.pdf"), "Rebanho do Shepherd · Guia de instalação.pdf", req.query.ver === "1"));

// ---------- Conversar com os agentes ----------
// A franquia (assinatura.js): cada conversa nova conta 1 no mês, e uma conversa tem até N mensagens do dono.
// No limite, o portal oferece o Claude do cliente (sem custo para nós) ou o pacote de +10 conversas.
const LIMITE_CONVERSA = (n) => `Esta conversa chegou ao limite de ${n} mensagens. Abra uma nova (ela já leva o que vocês falaram) ou continue no seu Claude, sem limite.`;
const LIMITE_MES = (f) => `Você usou as ${f.limite} conversas deste mês. Elas voltam no dia 1º. Continue no seu Claude, sem custo extra${f.pacote.url ? `, ou compre +${PACOTE_CONVERSAS.conversas} conversas por R$ ${PACOTE_CONVERSAS.preco}` : ""}. A rodada da semana continua funcionando normalmente.`;

app.get("/api/agentes/:slug/conversas", exige, assincrono(async (req, res) => {
  const { rows } = await q(`SELECT c.id, c.titulo, c.atualizado_em, (SELECT count(*)::int FROM mensagens m WHERE m.conversa_id = c.id AND m.papel = 'user') AS mensagens
    FROM conversas c WHERE c.licenca_id=$1 AND c.agente=$2 ORDER BY c.atualizado_em DESC LIMIT 50`, [req.licenca.id, req.params.slug]);
  res.json({ conversas: rows, ia: iaLigada(), modelo: MODELO, franquia: await franquia(req.licenca) });
}));

app.get("/api/conversas/:id", exige, assincrono(async (req, res) => {
  const { rows: c } = await q("SELECT id, agente, titulo FROM conversas WHERE id=$1 AND licenca_id=$2", [Number(req.params.id) || 0, req.licenca.id]);
  if (!c[0]) return res.status(404).json({ erro: "Conversa não encontrada." });
  const { rows } = await q("SELECT id, papel, texto, criado_em FROM mensagens WHERE conversa_id=$1 ORDER BY id", [c[0].id]);
  res.json({ ...c[0], mensagens: rows.map((m) => ({ ...m, html: m.papel === "assistant" ? md(m.texto) : null })), por_conversa: mensagensPorConversa() });
}));

app.delete("/api/conversas/:id", exige, assincrono(async (req, res) => {
  await q("DELETE FROM conversas WHERE id=$1 AND licenca_id=$2", [Number(req.params.id) || 0, req.licenca.id]);
  res.json({ ok: true });
}));

// Envia uma mensagem e devolve a resposta em streaming (Server-Sent Events).
app.post("/api/agentes/:slug/conversar", exige, assincrono(async (req, res) => {
  const a = agente(req.params.slug);
  if (!a) return res.status(404).json({ erro: "Agente não encontrado." });
  if (!iaLigada()) return res.status(503).json({ erro: "A conversa no portal ainda não foi ligada. A rodada da semana funciona normalmente; para conversar à vontade, use a ovelha no seu Claude (aba Instalar no Claude)." });
  if (!(await liberado(req.licenca, a.slug))) return res.status(403).json({ erro: TRAVADO });
  const texto = String(req.body?.texto || "").trim().slice(0, 30000);
  if (!texto) return res.status(400).json({ erro: "Escreva a mensagem." });
  if (limita(`conversar:${req.licenca.id}`, 20, 60e3)) return res.status(429).json({ erro: "Calma: espere um minuto antes da próxima mensagem." });

  let conversaId = Number(req.body?.conversa) || 0;
  let contexto = null;
  const porConversa = mensagensPorConversa();
  if (conversaId) {
    const { rows } = await q(`SELECT c.id, c.contexto, (SELECT count(*)::int FROM mensagens m WHERE m.conversa_id = c.id AND m.papel = 'user') AS n
      FROM conversas c WHERE c.id=$1 AND c.licenca_id=$2 AND c.agente=$3`, [conversaId, req.licenca.id, a.slug]);
    if (!rows[0]) return res.status(404).json({ erro: "Conversa não encontrada." });
    if (!req.licenca.admin && rows[0].n >= porConversa) return res.status(429).json({ erro: LIMITE_CONVERSA(porConversa), franquia: "conversa" });
    contexto = rows[0].contexto;
  } else {
    const f = await franquia(req.licenca);
    if (acabou(f)) return res.status(429).json({ erro: LIMITE_MES(f), franquia: "mes", pacote: f.pacote });
    // "Abrir uma nova" a partir de uma conversa que chegou ao limite: a nova leva o fim da anterior.
    const de = Number(req.body?.continua) || 0;
    if (de) {
      const { rows: ant } = await q(`SELECT m.papel, m.texto FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
        WHERE c.id = $1 AND c.licenca_id = $2 AND c.agente = $3 ORDER BY m.id DESC LIMIT 4`, [de, req.licenca.id, a.slug]);
      if (ant.length) contexto = ant.reverse().map((m) => `${m.papel === "user" ? "Dono" : a.nome}: ${m.texto.slice(0, 4000)}`).join("\n\n");
    }
    const { rows } = await q("INSERT INTO conversas (licenca_id, agente, titulo, contexto) VALUES ($1,$2,$3,$4) RETURNING id",
      [req.licenca.id, a.slug, texto.replace(/\s+/g, " ").slice(0, 70), contexto]);
    conversaId = rows[0].id;
    await registraUso(req.licenca.id, "conversa");
  }
  await q("INSERT INTO mensagens (conversa_id, papel, texto) VALUES ($1,'user',$2)", [conversaId, texto]);
  const { rows: hist } = await q("SELECT papel, texto FROM (SELECT id, papel, texto FROM mensagens WHERE conversa_id=$1 ORDER BY id DESC LIMIT 40) t ORDER BY id", [conversaId]);
  while (hist.length && hist[0].papel !== "user") hist.shift();
  if (contexto && hist[0]) hist[0] = { ...hist[0], texto: `(Continuação de uma conversa anterior com você. O fim dela foi:\n\n${contexto}\n\nAgora, a mensagem nova do dono.)\n\n${hist[0].texto}` };
  const cer = await leCerebro(req.licenca);
  // O ponto de partida (com o Diagnóstico, digitado ou importado) vai junto do cérebro,
  // e também onde o plano está e o que o dono decidiu na última rodada.
  const { rows: [mz] } = await q("SELECT dados FROM marco_zero WHERE licenca_id = $1", [req.licenca.id]);
  const doPlano = await contextoDaConversa(req.licenca.id);

  res.set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  const evento = (tipo, dados) => res.write(`event: ${tipo}\ndata: ${JSON.stringify(dados)}\n\n`);
  evento("conversa", { id: conversaId });
  const corte = new AbortController();
  res.on("close", () => { if (!res.writableFinished) corte.abort(); });
  try {
    const r = await responde({
      agente: a, empresa: cer.dados.empresa || req.licenca.empresa, cerebro: cerebroMd(cer.dados, cer.versao) + (mz ? "\n\n" + marcoMd(mz.dados) : "") + (doPlano ? "\n\n" + doPlano : ""),
      historico: hist, aoTexto: (t) => evento("texto", { t }), sinal: corte.signal,
    });
    await q("INSERT INTO mensagens (conversa_id, papel, texto, tokens_entrada, tokens_saida) VALUES ($1,'assistant',$2,$3,$4)",
      [conversaId, r.texto, r.entrada, r.saida]);
    await q("UPDATE conversas SET atualizado_em = now() WHERE id = $1", [conversaId]);
    evento("fim", { html: md(r.texto), parou: r.parou });
  } catch (e) {
    if (!corte.signal.aborted) {
      console.error("conversar:", e?.status || "", e?.message);
      evento("erro", { erro: e?.status === 429 || e?.status === 529 ? "O Claude está sobrecarregado agora. Tente de novo em instantes." : "Não consegui responder agora. Tente de novo." });
    }
  }
  res.end();
}));

// ---------- Admin de licenças ----------
// O código de ativação (compra) vale 14 dias; o de troca de senha, de quem já ativou, 24 horas.
// Os textos dos e-mails seguem esses prazos (ver mandaCodigo).
const VALIDADE_CODIGO = "14 days";
const VALIDADE_TROCA = "24 hours";
// A venda do download: os links e preços (normal e lançamento) e o modo, que só muda pelo botão.
app.get("/api/admin/lancamento", exige, exigeAdmin, (_req, res) => res.json({ ...lancamento(), modo_atual: modoAtual() }));
app.put("/api/admin/lancamento", exige, exigeAdmin, assincrono(async (req, res) => {
  const b = req.body || {}, antes = lancamento();
  const n = { ...antes.normal, ...(b.normal || {}) }, l = { ...antes.lancamento, ...(b.lancamento || {}) }, pt = { ...antes.ponte, ...(b.ponte || {}) };
  const aulas = { ...antes.aulas, ...(b.aulas || {}) }, pacote = { ...antes.pacote, ...(b.pacote || {}) };
  const planos = Object.fromEntries(Object.entries(antes.planos).map(([k, p]) => [k, { ...p, ...(b.planos?.[k] || {}) }]));
  if (aulas.url && !/^https:\/\/\S+$/i.test(String(aulas.url).trim())) return res.status(400).json({ erro: "O link das aulas precisa começar com https://." });
  const modo = b.modo === undefined ? antes.modo : b.modo;
  if (!MODOS.includes(modo)) return res.status(400).json({ erro: "Modo inválido." });
  const urls = [n.url, l.url, pt.url, pacote.url, ...Object.values(planos).map((p) => p.url)].map((u) => String(u || "").trim());
  if (urls.some((u) => u && !/^https:\/\/\S+$/i.test(u))) return res.status(400).json({ erro: "Cole o endereço completo do link de pagamento do Asaas (começa com https://)." });
  const ids = urls.filter(Boolean).map(idDoLink);
  if (new Set(ids).size !== ids.length) return res.status(400).json({ erro: "Cada link precisa ser um link diferente no Asaas." });
  if (modo === "normal" && !urls[0]) return res.status(400).json({ erro: "Para ativar o normal, cole o link do download pelo preço normal." });
  if (modo === "lancamento" && !urls[1]) return res.status(400).json({ erro: "Para ativar o lançamento, cole o link do download de lançamento." });
  const ativado_em = modo !== antes.modo ? new Date().toISOString() : antes.ativado_em;
  await salvaLancamento({ modo, ativado_em, normal: n, lancamento: l, ponte: pt, aulas, planos, pacote });
  res.json({ ...lancamento(), modo_atual: modoAtual() });
}));

app.get("/api/admin/licencas", exige, exigeAdmin, assincrono(async (_req, res) => {
  const { rows } = await q(`SELECT l.id, l.email, l.nome, l.empresa, l.ativa, l.validade, l.plano AS assinatura, l.vitalicio, l.ponte_em,
      (l.validade IS NOT NULL AND l.validade < current_date) AS vencida, l.criado_em, l.ultimo_acesso, (l.asaas_cliente IS NOT NULL) AS asaas,
      (l.senha_hash IS NOT NULL) AS ativada, (l.codigo_hash IS NOT NULL AND l.codigo_expira > now()) AS codigo_pendente,
      (SELECT count(*)::int FROM etapas e WHERE e.licenca_id = l.id) AS etapas,
      (SELECT feito_em FROM marco_zero m WHERE m.licenca_id = l.id) AS comecar_em,
      (SELECT jsonb_array_length(mensagens) FROM entrevistas x WHERE x.licenca_id = l.id) AS entrevista_msgs,
      (SELECT estado FROM planos p WHERE p.licenca_id = l.id) AS plano,
      (SELECT count(*)::int FROM rodadas r WHERE r.licenca_id = l.id AND r.estado = 'fechada') AS rodadas,
      (SELECT max(fechada_em) FROM rodadas r WHERE r.licenca_id = l.id AND r.estado = 'fechada') AS ultima_rodada
    FROM licencas l ORDER BY l.criado_em DESC`);
  for (const l of rows) {
    l.jornada = jornadaDe(l);
    // Parado na troca de ovelha: a conversa com o Shepherd está pendente há uma semana ou mais.
    const pg = l.ativa && l.plano === "aprovado" ? await passagemDevida(l.id) : null;
    if (pg && pg.dias >= 7 && !l.jornada.parado) l.jornada.parado = `Parado na troca para a ${C.agentes.find((a) => a.slug === pg.proxima)?.nome} há ${pg.dias} dias`;
    l.plano_efetivo = planoEfetivo({ plano: l.assinatura, vitalicio: l.vitalicio, vencida: l.vencida });
    l.franquia = await franquia({ id: l.id, plano: l.plano_efetivo, admin: false });
    l.custo_mes = await custoDoMes(l.id);
    const preco = planoDe({ plano: l.plano_efetivo }).preco;
    l.custo_pct = preco ? Math.round((l.custo_mes / preco) * 100) : null;
  }
  const { rows: eventos } = await q(`SELECT e.evento, e.resultado, e.criado_em, l.email FROM
    (SELECT evento, resultado, criado_em, licenca_id FROM asaas_eventos UNION ALL SELECT 'cakto: ' || evento, resultado, criado_em, licenca_id FROM cakto_eventos) e
    LEFT JOIN licencas l ON l.id = e.licenca_id ORDER BY e.criado_em DESC LIMIT 15`);
  res.json({ licencas: rows, funil: funil(rows.filter((l) => l.ativa && !ehAdmin(l.email)).map((l) => l.jornada)), total_etapas: C.agentes.reduce((s, a) => s + etapas(a).length, 0),
    vendas: { asaas: asaasLigado(), cakto: caktoLigado(), email: emailLigado(), eventos }, planos: planosComPreco(), pacote: PACOTE_CONVERSAS });
}));

export async function criaLicenca({ email, nome = "", empresa = "", validade = null, plano = null }) {
  email = normalizaEmail(email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Object.assign(new Error("E-mail inválido."), { status: 400 });
  const codigo = novoCodigo();
  const { rows } = await q(
    `INSERT INTO licencas (email, nome, empresa, validade, codigo_hash, codigo_expira) VALUES ($1,$2,$3,$4,$5, now() + $6::interval)
     ON CONFLICT (email) DO UPDATE SET nome = COALESCE(NULLIF($2,''), licencas.nome), empresa = COALESCE(NULLIF($3,''), licencas.empresa),
       validade = COALESCE($4, licencas.validade), codigo_hash = $5, codigo_expira = now() + $6::interval, ativa = TRUE
     RETURNING id, email`,
    [email, String(nome).slice(0, 120), String(empresa).slice(0, 120), validade || null, sha(normalizaCodigo(codigo)), VALIDADE_CODIGO]);
  if (plano && planoValido(plano)) await q("UPDATE licencas SET plano = $1, vitalicio = vitalicio OR $1 = 'claude' WHERE id = $2", [plano, rows[0].id]);
  return { ...rows[0], codigo };
}

app.post("/api/admin/licencas", exige, exigeAdmin, assincrono(async (req, res) => {
  let l;
  try { l = await criaLicenca(req.body || {}); }
  catch (e) { return res.status(e.status || 500).json({ erro: e.message }); }
  const envio = await mandaCodigo({ ...l, nome: req.body?.nome || "" }, l.codigo, portalDe(req), "compra");
  res.json({ ...l, envio });
}));

app.post("/api/admin/licencas/:id/codigo", exige, exigeAdmin, assincrono(async (req, res) => {
  const codigo = novoCodigo();
  const { rows } = await q(`UPDATE licencas SET codigo_hash=$1,
      codigo_expira=now() + (CASE WHEN senha_hash IS NULL THEN $2 ELSE $4 END)::interval WHERE id=$3
    RETURNING email, nome, senha_hash IS NOT NULL AS ativada`, [sha(normalizaCodigo(codigo)), VALIDADE_CODIGO, Number(req.params.id) || 0, VALIDADE_TROCA]);
  if (!rows[0]) return res.status(404).json({ erro: "Licença não encontrada." });
  const envio = await mandaCodigo(rows[0], codigo, portalDe(req), rows[0].ativada ? "senha" : "compra");
  res.json({ email: rows[0].email, codigo, envio });
}));

app.patch("/api/admin/licencas/:id", exige, exigeAdmin, assincrono(async (req, res) => {
  const id = Number(req.params.id) || 0;
  if (typeof req.body?.ativa === "boolean") {
    await q("UPDATE licencas SET ativa=$1 WHERE id=$2", [req.body.ativa, id]);
    if (!req.body.ativa) await q("DELETE FROM sessoes WHERE licenca_id=$1", [id]);
  }
  for (const campo of ["nome", "empresa"])
    if (typeof req.body?.[campo] === "string") await q(`UPDATE licencas SET ${campo}=$1 WHERE id=$2`, [req.body[campo].trim().slice(0, 120), id]);
  if ("validade" in (req.body || {})) await q("UPDATE licencas SET validade=$1 WHERE id=$2", [req.body.validade || null, id]);
  if ("plano" in (req.body || {})) {
    if (!planoValido(req.body.plano)) return res.status(400).json({ erro: "Plano inválido." });
    // Dar o download à mão também o torna para sempre.
    await q("UPDATE licencas SET plano=$1, vitalicio = vitalicio OR $1 = 'claude' WHERE id=$2", [req.body.plano || null, id]);
  }
  res.json({ ok: true });
}));

// +10 conversas neste mês: cortesia, ou uma venda feita por fora do Asaas.
app.post("/api/admin/licencas/:id/extras", exige, exigeAdmin, assincrono(async (req, res) => {
  const id = Number(req.params.id) || 0;
  if (!(await q("SELECT 1 FROM licencas WHERE id = $1", [id])).rows[0]) return res.status(404).json({ erro: "Licença não encontrada." });
  await somaExtras(id, PACOTE_CONVERSAS.conversas, `admin: ${req.licenca.email}`);
  res.json({ ok: true });
}));

// ---------- Venda pelo Asaas ----------
// O Asaas chama esta rota a cada evento de cobrança, com o token do webhook no
// cabeçalho asaas-access-token. Pagamento confirmado: cria (ou renova) a
// licença e manda o código por e-mail. Estorno ou contestação: suspende.
const iguais = (a, b) => {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && timingSafeEqual(x, y);
};

async function registraEvento(ev, resultado, licencaId = null) {
  await q(`INSERT INTO asaas_eventos (id, evento, pagamento, licenca_id, resultado) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
    [String(ev.id), String(ev.event), ev.payment?.id || null, licencaId, String(resultado).slice(0, 300)]);
}

// Cria a licença da venda ou renova a que já existe (mesmo e-mail).
// Devolve o código quando o cliente ainda precisa ativar.
// vitalicio: a venda é o download (plano No seu Claude), que vale para sempre e não mexe no prazo de uma assinatura.
export async function liberaPelaVenda({ email, nome = "", empresa = "", cliente, assinatura = null, validade = null, vitalicio = false }) {
  nome = String(nome || "").slice(0, 120);
  empresa = String(empresa || "").slice(0, 120);
  const { rows: [antes] } = await q("SELECT id, validade::text AS validade, vitalicio, senha_hash IS NOT NULL AS ativada FROM licencas WHERE email = $1", [email]);
  if (!antes) {
    const l = await criaLicenca({ email, nome, empresa, validade: vitalicio ? null : validade });
    await q("UPDATE licencas SET asaas_cliente=$1, asaas_assinatura=$2, vitalicio=$3 WHERE id=$4", [cliente || null, assinatura, vitalicio, l.id]);
    return { ...l, nome, nova: true };
  }
  // Sem validade é acesso para sempre: uma venda nunca encurta o prazo. Na licença do download, a validade é só
  // a da assinatura (o download já é para sempre): uma assinatura nova põe o prazo dela.
  const nova = vitalicio ? antes.validade
    : antes.vitalicio ? (validade === null ? null : antes.validade && antes.validade > validade ? antes.validade : validade)
    : antes.validade === null || validade === null ? null : (validade > antes.validade ? validade : antes.validade);
  const { rows: [l] } = await q(`UPDATE licencas SET ativa=TRUE, validade=$1, asaas_cliente=COALESCE($2, asaas_cliente), asaas_assinatura=COALESCE($3, asaas_assinatura),
      nome=COALESCE(NULLIF(nome,''), $4), empresa=COALESCE(NULLIF(empresa,''), $5), vitalicio = vitalicio OR $7 WHERE id=$6 RETURNING id, email, nome`,
    [nova, cliente || null, assinatura, nome, empresa, antes.id, vitalicio]);
  if (antes.ativada) return { ...l, nova: false };
  const codigo = novoCodigo();
  await q("UPDATE licencas SET codigo_hash=$1, codigo_expira=now() + $2::interval WHERE id=$3", [sha(normalizaCodigo(codigo)), VALIDADE_CODIGO, l.id]);
  return { ...l, codigo, nova: false };
}

app.post("/api/asaas/webhook", assincrono(async (req, res) => {
  if (!asaasLigado()) return res.status(404).json({ erro: "Rota não encontrada." });
  if (!iguais(req.get("asaas-access-token"), process.env.ASAAS_WEBHOOK_TOKEN.trim())) return res.status(401).json({ erro: "Token inválido." });
  const ev = req.body || {};
  const p = ev.payment;
  if (!ev.id || !ev.event) return res.status(400).json({ erro: "Evento inválido." });
  if ((await q("SELECT 1 FROM asaas_eventos WHERE id = $1", [String(ev.id)])).rows[0]) return res.json({ ok: true, repetido: true });
  if (!p?.id) { await registraEvento(ev, "ignorado"); return res.json({ ok: true }); }

  if (RECEBIDO.includes(ev.event)) {
    // No cartão chegam CONFIRMED e depois RECEIVED do mesmo pagamento: vale o primeiro.
    if ((await q("SELECT 1 FROM asaas_eventos WHERE pagamento = $1 AND evento = ANY($2) AND licenca_id IS NOT NULL", [p.id, RECEBIDO])).rows[0]) {
      await registraEvento(ev, "pagamento já tratado");
      return res.json({ ok: true });
    }
    // O pacote de +10 conversas: soma no mês de quem comprou (o cliente do Asaas, ou o e-mail dele).
    if (linkDoPacote() && p.paymentLink === linkDoPacote()) {
      let { rows: [l] } = await q("SELECT id FROM licencas WHERE asaas_cliente = $1 ORDER BY id DESC LIMIT 1", [p.customer]);
      if (!l) {
        const cli = await asaas(`/customers/${encodeURIComponent(p.customer)}`);
        ({ rows: [l] } = await q("SELECT id FROM licencas WHERE email = $1", [normalizaEmail(cli.email)]));
      }
      if (!l) { await registraEvento(ev, "pacote pago, mas não achei a licença deste cliente: some à mão em Licenças"); return res.json({ ok: true }); }
      await somaExtras(l.id, PACOTE_CONVERSAS.conversas, `Asaas ${p.id}`);
      await registraEvento(ev, `+${PACOTE_CONVERSAS.conversas} conversas neste mês`, l.id);
      return res.json({ ok: true });
    }
    // A ponte: o 1º mês do Essencial com desconto, para quem tem o download. Um mês a partir do pagamento, uma vez.
    // Quando o mês acaba, a licença volta sozinha para o No seu Claude (planoEfetivo); para seguir, o cliente assina.
    if (linkDaPonte() && p.paymentLink === linkDaPonte()) {
      let { rows: [l] } = await q("SELECT id FROM licencas WHERE asaas_cliente = $1 ORDER BY id DESC LIMIT 1", [p.customer]);
      if (!l) {
        const cli = await asaas(`/customers/${encodeURIComponent(p.customer)}`);
        ({ rows: [l] } = await q("SELECT id FROM licencas WHERE email = $1", [normalizaEmail(cli.email)]));
      }
      if (!l) { await registraEvento(ev, "1º mês pago, mas não achei a licença deste cliente: ponha o plano à mão em Licenças"); return res.json({ ok: true }); }
      const { rows: [r] } = await q(`UPDATE licencas SET plano = $1, ponte_em = now(), vitalicio = TRUE,
          validade = GREATEST(COALESCE(validade, current_date), ($2::date + interval '1 month')::date) WHERE id = $3 RETURNING validade::text AS validade`,
        [PONTE_PLANO, p.paymentDate || p.dueDate || new Date().toISOString().slice(0, 10), l.id]);
      await registraEvento(ev, `1º mês do ${PLANOS[PONTE_PLANO].nome} até ${r.validade.split("-").reverse().join("/")}`, l.id);
      return res.json({ ok: true });
    }
    const planoDoLink = planosDosLinks()[p.paymentLink] || null;
    const download = planoDoLink === "claude";
    const links = [...linksDoRebanho(), ...Object.keys(planosDosLinks())];
    const renovacao = p.subscription && (await q("SELECT 1 FROM licencas WHERE asaas_assinatura = $1", [p.subscription])).rows[0];
    if (links.length && !links.includes(p.paymentLink) && !renovacao) {
      await registraEvento(ev, "ignorado: venda de outro produto");
      return res.json({ ok: true });
    }
    const cliente = await asaas(`/customers/${encodeURIComponent(p.customer)}`);
    const email = normalizaEmail(cliente.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      await registraEvento(ev, "cliente sem e-mail no Asaas: crie a licença à mão");
      return res.json({ ok: true });
    }
    const assinatura = p.subscription ? await asaas(`/subscriptions/${encodeURIComponent(p.subscription)}`) : null;
    const v = validadeDoPagamento(p, assinatura);
    const validade = v ? (await q("SELECT ($1::date + $2::interval + $3::interval)::date::text AS d", [v.base, v.mais, v.tolerancia])).rows[0].d : null;
    const l = await liberaPelaVenda({ email, nome: cliente.name, empresa: cliente.company, cliente: p.customer, assinatura: p.subscription || null, validade, vitalicio: download });
    // O download não troca o plano de quem já assina: só vale quando a assinatura acabar (planoEfetivo).
    if (download) await q("UPDATE licencas SET plano = 'claude' WHERE id = $1 AND (plano IS NULL OR (validade IS NOT NULL AND validade < current_date))", [l.id]);
    else if (planoDoLink) await q("UPDATE licencas SET plano = $1 WHERE id = $2", [planoDoLink, l.id]);
    const envio = l.codigo ? await mandaCodigo(l, l.codigo, portalDe(req), "compra") : "acesso renovado";
    await registraEvento(ev, `${l.nova ? "licença criada" : "licença atualizada"}${planoDoLink ? ` no plano ${PLANOS[planoDoLink].nome}` : ""}${validade && !download ? " até " + validade.split("-").reverse().join("/") : ""}${download ? ", para sempre" : ""}; ${envio}`, l.id);
    return res.json({ ok: true });
  }

  if (ESTORNO.includes(ev.event) || ESTORNO_DESFEITO.includes(ev.event)) {
    const ativa = ESTORNO_DESFEITO.includes(ev.event);
    // O estorno do 1º mês tira só o mês: a licença volta para o No seu Claude, e o download continua.
    if (linkDaPonte() && p.paymentLink === linkDaPonte()) {
      const { rows } = ativa
        ? await q(`UPDATE licencas SET plano = $1, validade = GREATEST(COALESCE(validade, current_date), (ponte_em::date + interval '1 month')::date)
            WHERE asaas_cliente = $2 AND ponte_em IS NOT NULL RETURNING id`, [PONTE_PLANO, p.customer])
        : await q(`UPDATE licencas SET plano = 'claude', validade = NULL
            WHERE asaas_cliente = $1 AND vitalicio AND ponte_em IS NOT NULL AND plano = $2 AND (validade IS NULL OR validade <= (ponte_em::date + interval '1 month')::date) RETURNING id`, [p.customer, PONTE_PLANO]);
      await registraEvento(ev, rows[0] ? (ativa ? "1º mês devolvido ao cliente" : "1º mês estornado: a licença voltou para o No seu Claude, com o download") : "estorno do 1º mês: nada a mudar (já assina, ou a licença não foi achada)", rows[0]?.id);
      return res.json({ ok: true });
    }
    // O estorno do download: quem também assina continua com a assinatura e perde só o "para sempre".
    if (linksDoDownload().includes(p.paymentLink)) {
      const { rows } = await q(`UPDATE licencas SET vitalicio = $1, ativa = CASE WHEN $1 THEN TRUE
          WHEN plano IS NULL OR plano = 'claude' OR (validade IS NOT NULL AND validade < current_date) THEN FALSE ELSE ativa END
        WHERE asaas_cliente = $2 RETURNING id, ativa`, [ativa, p.customer]);
      for (const l of rows) if (!l.ativa) await q("DELETE FROM sessoes WHERE licenca_id = $1", [l.id]);
      await registraEvento(ev, rows[0] ? (ativa ? "download devolvido ao cliente" : rows[0].ativa ? "download estornado: a assinatura continua, sem o download para sempre" : "download estornado: licença suspensa") : "nenhuma licença deste cliente", rows[0]?.id);
      return res.json({ ok: true });
    }
    const { rows } = await q("UPDATE licencas SET ativa = $1 WHERE asaas_cliente = $2 RETURNING id", [ativa, p.customer]);
    if (!ativa) for (const l of rows) await q("DELETE FROM sessoes WHERE licenca_id = $1", [l.id]);
    await registraEvento(ev, rows[0] ? (ativa ? "licença reativada" : "licença suspensa") : "nenhuma licença deste cliente", rows[0]?.id);
    return res.json({ ok: true });
  }

  await registraEvento(ev, "ignorado");
  res.json({ ok: true });
}));

// ---------- Venda pela Cakto ----------
// A Cakto chama esta rota a cada evento (um por item vendido), com a chave secreta no campo "secret" do corpo.
// O produto diz o que foi comprado (produtosDaCakto): o download, uma assinatura ou o pacote de +10 conversas.
// A licença é a do e-mail do comprador. Compra aprovada e renovação: cria ou renova a licença e manda o código.
// Reembolso e chargeback: tira o que foi pago. Cancelada e atrasada: só registra (o acesso vai até a validade).
// O "Testar" da Cakto manda um produto de exemplo, que não é do Rebanho: é registrado e ignorado.
async function registraEventoCakto(evento, d, resultado, licencaId = null) {
  const assinatura = d.subscription && typeof d.subscription === "object" ? String(d.subscription.id || "") || null : null;
  await q(`INSERT INTO cakto_eventos (id, evento, pedido, licenca_id, resultado, assinatura) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
    [`${evento}:${d.id}`, evento, String(d.id), licencaId, String(resultado).slice(0, 300), assinatura]);
}

app.post("/api/cakto/webhook", assincrono(async (req, res) => {
  if (!caktoLigado()) return res.status(404).json({ erro: "Rota não encontrada." });
  const ev = req.body || {};
  if (!iguais(ev.secret, process.env.CAKTO_WEBHOOK_SECRET.trim())) return res.status(401).json({ erro: "Chave inválida." });
  const evento = String(ev.event || "");
  const d = ev.data;
  if (!evento || !d || typeof d !== "object" || !d.id) return res.status(400).json({ erro: "Evento inválido." });
  if ((await q("SELECT 1 FROM cakto_eventos WHERE id = $1", [`${evento}:${d.id}`])).rows[0]) return res.json({ ok: true, repetido: true });

  const slug = produtosDaCakto()[d.product?.id] || null;
  const oQue = slug === "pacote" || PLANOS[slug] ? slug : null;
  if (!oQue) { await registraEventoCakto(evento, d, "ignorado: produto fora do Rebanho"); return res.json({ ok: true }); }
  let email = normalizaEmail(d.customer?.email);
  const assinaturaId = d.subscription && typeof d.subscription === "object" ? String(d.subscription.id || "") || null : null;
  const ponte = oQue === PONTE_PLANO && !!cupomDaPonte() && String(d.couponCode || "").toUpperCase() === cupomDaPonte();
  const achaLicenca = async () => {
    if (assinaturaId) {
      const { rows: [l] } = await q("SELECT id FROM licencas WHERE cakto_assinatura = $1 ORDER BY id DESC LIMIT 1", [assinaturaId]);
      if (l) return l;
    }
    const { rows: [l] } = await q("SELECT id FROM licencas WHERE email = $1", [email]);
    return l || null;
  };

  // A assinatura antiga. Trocar de plano na Cakto abre uma assinatura nova e não cancela a anterior: a licença
  // segue só a assinatura atual (cakto_assinatura). Os eventos da antiga são registrados e não mudam nada; a
  // renovação dela avisa na Administração que o cliente está pagando duas, para cancelar a antiga na Cakto.
  // Uma compra aprovada só é da antiga se essa assinatura já passou por aqui (a primeira compra é o próprio upgrade).
  if (assinaturaId && MENSAIS[oQue]) {
    const { rows: [dona] } = await q("SELECT id, cakto_assinatura FROM licencas WHERE email = $1", [email]);
    const outra = dona?.cakto_assinatura && dona.cakto_assinatura !== assinaturaId;
    const jaVista = outra && evento === "purchase_approved"
      ? !!(await q("SELECT 1 FROM cakto_eventos WHERE assinatura = $1 LIMIT 1", [assinaturaId])).rows[0] : true;
    if (outra && jaVista) {
      const nome = PLANOS[oQue].nome;
      const resultado = CAKTO_PAGO.includes(evento) ? `ATENÇÃO: pagando duas assinaturas. Cancele a antiga (${nome}, ${assinaturaId}) na Cakto; a licença segue a atual`
        : CAKTO_ESTORNO.includes(evento) ? `estorno da assinatura antiga (${nome}): nada a mudar na licença`
        : `assinatura antiga (${nome}) ${evento === "subscription_late" ? "atrasada" : "cancelada"}: nada a mudar na licença`;
      await registraEventoCakto(evento, d, resultado, dona.id);
      return res.json({ ok: true });
    }
  }

  if (CAKTO_PAGO.includes(evento)) {
    // O mesmo pedido pode chegar como compra aprovada e como renovação: vale o primeiro.
    if ((await q("SELECT 1 FROM cakto_eventos WHERE pedido = $1 AND evento = ANY($2) AND licenca_id IS NOT NULL", [String(d.id), CAKTO_PAGO])).rows[0]) {
      await registraEventoCakto(evento, d, "pagamento já tratado");
      return res.json({ ok: true });
    }
    if (oQue === "pacote") {
      const l = await achaLicenca();
      if (!l) { await registraEventoCakto(evento, d, "pacote pago, mas não achei a licença deste e-mail: some à mão em Licenças"); return res.json({ ok: true }); }
      await somaExtras(l.id, PACOTE_CONVERSAS.conversas, `Cakto ${d.id}`);
      await registraEventoCakto(evento, d, `+${PACOTE_CONVERSAS.conversas} conversas neste mês`, l.id);
      return res.json({ ok: true });
    }
    // A renovação é da licença que já tem esta assinatura, mesmo que o e-mail do comprador tenha mudado na Cakto.
    if (assinaturaId) {
      const { rows: [dona] } = await q("SELECT email FROM licencas WHERE cakto_assinatura = $1 ORDER BY id DESC LIMIT 1", [assinaturaId]);
      if (dona) email = dona.email;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      await registraEventoCakto(evento, d, "comprador sem e-mail na Cakto: crie a licença à mão");
      return res.json({ ok: true });
    }
    const download = oQue === "claude";
    let antes = null;
    if (ponte) ({ rows: [antes] } = await q("SELECT plano, ponte_em FROM licencas WHERE email = $1", [email]));
    const v = validadeDaCakto(d);
    const validade = v && !download ? (await q("SELECT ($1::date + $2::interval + $3::interval)::date::text AS d", [v.base, v.mais, v.tolerancia])).rows[0].d : null;
    const l = await liberaPelaVenda({ email, nome: d.customer?.name, cliente: null, assinatura: null, validade, vitalicio: download });
    if (assinaturaId) await q("UPDATE licencas SET cakto_assinatura = $1 WHERE id = $2", [assinaturaId, l.id]);
    // O download não troca o plano de quem já assina: só vale quando a assinatura acabar (planoEfetivo).
    if (download) await q("UPDATE licencas SET plano = 'claude' WHERE id = $1 AND (plano IS NULL OR (validade IS NOT NULL AND validade < current_date))", [l.id]);
    else await q("UPDATE licencas SET plano = $1 WHERE id = $2", [oQue, l.id]);
    // O 1º mês com o cupom é uma assinatura do Essencial: depois dele, a Cakto cobra o preço cheio e a renovação
    // estende a licença. A Cakto não limita o uso do cupom: o portal marca a ponte e avisa quando não era de direito.
    let nota = "";
    if (ponte) {
      await q("UPDATE licencas SET ponte_em = COALESCE(ponte_em, now()) WHERE id = $1", [l.id]);
      nota = antes?.ponte_em ? " (cupom do 1º mês usado de novo)" : antes?.plano !== "claude" ? " (cupom do 1º mês usado por quem não tinha o download)" : " (1º mês com o cupom)";
    }
    const envio = l.codigo ? await mandaCodigo(l, l.codigo, portalDe(req), "compra") : "acesso renovado";
    await registraEventoCakto(evento, d, `${l.nova ? "licença criada" : "licença atualizada"} no plano ${PLANOS[oQue]?.nome || oQue}${validade ? " até " + validade.split("-").reverse().join("/") : ""}${download ? ", para sempre" : ""}${nota}; ${envio}`, l.id);
    return res.json({ ok: true });
  }

  if (CAKTO_ESTORNO.includes(evento)) {
    const l = await achaLicenca();
    if (!l) { await registraEventoCakto(evento, d, "nenhuma licença deste comprador"); return res.json({ ok: true }); }
    if (oQue === "pacote") { await registraEventoCakto(evento, d, "pacote estornado: tire as conversas à mão, se quiser", l.id); return res.json({ ok: true }); }
    if (oQue === "claude") {
      // O estorno do download: quem também assina continua com a assinatura e perde só o "para sempre".
      const { rows: [r] } = await q(`UPDATE licencas SET vitalicio = FALSE, ativa = CASE
          WHEN plano IS NULL OR plano = 'claude' OR (validade IS NOT NULL AND validade < current_date) THEN FALSE ELSE ativa END
        WHERE id = $1 RETURNING id, ativa`, [l.id]);
      if (!r.ativa) await q("DELETE FROM sessoes WHERE licenca_id = $1", [l.id]);
      await registraEventoCakto(evento, d, r.ativa ? "download estornado: a assinatura continua, sem o download para sempre" : "download estornado: licença suspensa", l.id);
      return res.json({ ok: true });
    }
    // O estorno da assinatura: quem tem o download volta para o No seu Claude; os outros são suspensos.
    const { rows: [r] } = await q(`UPDATE licencas SET plano = CASE WHEN vitalicio THEN 'claude' ELSE plano END,
        validade = CASE WHEN vitalicio THEN NULL ELSE validade END, ativa = vitalicio WHERE id = $1 RETURNING ativa`, [l.id]);
    if (!r.ativa) await q("DELETE FROM sessoes WHERE licenca_id = $1", [l.id]);
    await registraEventoCakto(evento, d, r.ativa ? "assinatura estornada: a licença voltou para o No seu Claude, com o download" : "assinatura estornada: licença suspensa", l.id);
    return res.json({ ok: true });
  }

  if (CAKTO_SO_REGISTRA.includes(evento)) {
    const l = await achaLicenca();
    await registraEventoCakto(evento, d, `${evento === "subscription_late" ? "assinatura atrasada" : "assinatura cancelada"}: o acesso vai até a validade`, l?.id || null);
    return res.json({ ok: true });
  }

  await registraEventoCakto(evento, d, "ignorado");
  res.json({ ok: true });
}));

// ---------- O Motor no portal (Começar, o time, a rodada, as pesquisas) ----------
rotasDoMotor(app, { C, assincrono, md, leCerebro, cerebroMd, portalDe });
const plano = rotasDoPlano(app, { C, assincrono, leCerebro, cerebroMd, portalDe });
rotasDaPassagem(app, { C, assincrono, leCerebro, cerebroMd });
rotasDaEntrevista(app, { assincrono, aoTerminar: (licenca, req) => plano.comeca(licenca, portalDe(req)) });
rotasDosCiclos(app, { assincrono });

// ---------- Páginas ----------
app.use(express.static(join(AQUI, "public"), { index: false, maxAge: PRODUCAO ? "1h" : 0 }));
app.get("/saude", (_req, res) => res.json({ ok: true }));
rotasDoSite(app);
app.use("/api", (_req, res) => res.status(404).json({ erro: "Rota não encontrada." }));
app.get(/^\/(?!baixar\/).*/, (_req, res) => res.sendFile(join(AQUI, "public", "index.html")));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (res.headersSent) return res.end();
  res.status(err.status || 500).json({ erro: err.status === 400 ? "Pedido inválido." : "Erro no servidor. Tente de novo." });
});

export { app };

// Primeiro acesso do dono num banco novo (ex.: o do app publicado), sem precisar
// rodar o script nesse banco: com CODIGO_ADMIN nos Segredos, cada e-mail de
// ADMIN_EMAILS que ainda não criou senha ganha esse código para ativar em /ativar.
// Depois que a senha é criada, o código deixa de valer e pode sair dos Segredos.
// O 1º mês do Essencial (a ponte) acaba em até 3 dias: um e-mail, uma vez, com o botão de assinar.
// Só para quem ainda está no mês da ponte (uma assinatura já teria empurrado a validade para depois dele).
export async function avisaFimDaPonte(portal = "") {
  if (!emailLigado()) return 0;
  await carregaLancamento();
  const { rows } = await q(`SELECT id, email, nome, validade::text AS validade FROM licencas
    WHERE ativa AND vitalicio AND ponte_em IS NOT NULL AND aviso_ponte_em IS NULL AND plano = $1
      AND validade BETWEEN current_date AND current_date + 3 AND validade <= (ponte_em::date + interval '1 month')::date`, [PONTE_PLANO]);
  const essencial = PLANOS[PONTE_PLANO];
  let n = 0;
  for (const l of rows) {
    const { rows: ok } = await q("UPDATE licencas SET aviso_ponte_em = now() WHERE id = $1 AND aviso_ponte_em IS NULL RETURNING 1", [l.id]);
    if (!ok[0]) continue;
    const nome = (l.nome || "").split(" ")[0] || "tudo bem";
    const dia = l.validade.split("-").reverse().slice(0, 2).join("/");
    const link = urlDoPlano(PONTE_PLANO) || (portal ? `${portal}/conta` : "");
    const assunto = `Seu 1º mês do ${essencial.nome} acaba em ${dia}`;
    const frase = `O seu 1º mês do ${essencial.nome} acaba em ${dia}. Para o Shepherd e as ovelhas continuarem trabalhando por você no portal (o plano, a rodada da semana e as conversas), assine o ${essencial.nome} por R$ ${essencial.preco_txt}/mês.`;
    const fica = "Se preferir não assinar, tudo bem: a conta volta para o plano No seu Claude, e o download continua seu, para sempre.";
    try {
      await enviaEmail({
        para: l.email, assunto,
        texto: `Oi, ${nome}!\n\n${frase}${link ? `\n\nAssinar o ${essencial.nome}: ${link}` : ""}\n\n${fica}\n\nRebanho do Shepherd`,
        html: molduraEmail({ portal, previa: frase, titulo: assunto,
          corpo: emailP(`Oi, ${esc(nome)}!`) + emailP(esc(frase)) + (link ? emailBotao(`Assinar o ${essencial.nome}`, link) : "") + emailDestaque(esc(fica)) }),
      });
      n++;
    } catch (e) {
      console.error("aviso da ponte:", e.message);
      await q("UPDATE licencas SET aviso_ponte_em = NULL WHERE id = $1", [l.id]); // tenta de novo na próxima volta
    }
  }
  return n;
}

export async function primeiroAcessoAdmin() {
  const codigo = normalizaCodigo(process.env.CODIGO_ADMIN);
  if (!codigo) return [];
  if (codigo.length < 8) { console.warn("CODIGO_ADMIN ignorado: precisa ter pelo menos 8 letras ou números."); return []; }
  const emails = (process.env.ADMIN_EMAILS || "").split(",").map(normalizaEmail).filter(Boolean);
  const prontos = [];
  for (const email of emails) {
    const { rows } = await q(
      `INSERT INTO licencas (email, nome, empresa, codigo_hash, codigo_expira) VALUES ($1, '', '', $2, now() + $3::interval)
       ON CONFLICT (email) DO UPDATE SET codigo_hash = $2, codigo_expira = now() + $3::interval, ativa = TRUE
         WHERE licencas.senha_hash IS NULL
       RETURNING email`, [email, sha(codigo), VALIDADE_CODIGO]);
    if (rows[0]) prontos.push(rows[0].email);
  }
  if (prontos.length) console.log(`Primeiro acesso de admin pronto para ${prontos.join(", ")}: ative em /ativar com o CODIGO_ADMIN.`);
  return prontos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await criaSchema();
  await primeiroAcessoAdmin();
  const porta = Number(process.env.PORT || 3000);
  // No Express 5, o erro de listen (ex.: porta ocupada) chega no callback: sem tratar, o processo sai calado.
  app.listen(porta, "0.0.0.0", (erro) => {
    if (erro) {
      console.error(erro.code === "EADDRINUSE"
        ? `A porta ${porta} já está em uso: o portal já está rodando em outro terminal. Pare o outro (Ctrl+C ou pkill -f "node servidor.js") e rode de novo.`
        : `Não deu para abrir a porta ${porta}: ${erro.message}`);
      process.exit(1);
    }
    console.log(`Rebanho do Shepherd em http://localhost:${porta} · IA ${iaLigada() ? "ligada (" + MODELO + ")" : "desligada"}`);
  });
  // Os lembretes de segunda (e de quarta, se a rodada ainda estiver aberta). Confere a cada 15 minutos.
  const portal = (process.env.PORTAL_URL || "").trim().replace(/\/$/, "");
  if (portal) setInterval(() => mandaLembretes(portal).catch((e) => console.error("lembretes:", e.message)), 15 * 60e3).unref();
  else console.warn("Sem PORTAL_URL nos Segredos: os lembretes da rodada por e-mail ficam desligados.");
  // O aviso do fim do 1º mês do Essencial: confere a cada hora (o botão leva ao link de assinatura).
  setInterval(() => avisaFimDaPonte(portal).catch((e) => console.error("aviso da ponte:", e.message)), 60 * 60e3).unref();
  process.on("SIGTERM", () => pool.end().then(() => process.exit(0)));
}
