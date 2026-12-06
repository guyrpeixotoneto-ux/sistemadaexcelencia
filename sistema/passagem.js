// A passagem de uma ovelha para a próxima: a cada troca do plano (semanas 3, 5, 7, 9, 11 e 13),
// o Shepherd conversa com o dono antes de a próxima ovelha entrar. Ele confere se a parte da
// anterior pegou e faz poucas perguntas para a próxima (o que ele não precisou perguntar no Começar).
// No fim, o dono decide: seguir (a próxima entra) ou ficar mais uma semana com a anterior.
// A conversa é o primeiro passo da rodada, mas não trava a rodada: as ovelhas que já entraram
// continuam acompanhando as ações delas. Não conta na franquia de conversas.
import { q } from "./db.js";
import { exige, limita } from "./auth.js";
import { iaLigada, passagemResponde } from "./ia.js";
import { ORDEM } from "./perguntas.js";
import { FASES, semanaDoPlano, aplicaParcial, SEMANAS } from "./plano.js";
import { comEstado, naData } from "./acoes.js";
import { planoAprovado, segundaDe, marcoMd, leMarco, contextoDaConversa } from "./motor.js";
import { guardaCampos } from "./entrevista.js";

const MAX_RESPOSTAS = 5; // depois disso, o Shepherd encerra com a recomendação
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

// A passagem que está para acontecer: a próxima ovelha a entrar, se a semana dela no plano já chegou.
// Devolve null se não há passagem esta semana (sem plano aprovado, sem IA, todas já entraram, ainda
// não é a hora, ou o dono já decidiu esperar nesta semana).
export async function passagemDevida(licencaId, agora = new Date()) {
  if (!iaLigada()) return null;
  const pl = await planoAprovado(licencaId);
  if (!pl) return null;
  const { rows: at } = await q("SELECT agente FROM ativacoes WHERE licenca_id = $1", [licencaId]);
  const ativas = new Set(at.map((r) => r.agente));
  const proxima = ORDEM.slice(1).find((s) => !ativas.has(s));
  const fase = proxima && FASES.find((f) => f.ovelha === proxima);
  if (!fase) return null;
  const n = semanaDoPlano(pl.inicio, agora);
  if (n < fase.de) return null;
  const anterior = ORDEM[ORDEM.indexOf(proxima) - 1];
  const semana = segundaDe(agora);
  const { rows: [row] } = await q("SELECT * FROM passagens WHERE licenca_id = $1 AND ovelha = $2 AND semana = $3", [licencaId, proxima, semana]);
  if (row && row.estado !== "aberta") return null;
  const { rows: [{ esperou }] } = await q("SELECT count(*)::int AS esperou FROM passagens WHERE licenca_id = $1 AND ovelha = $2 AND estado = 'esperou'", [licencaId, proxima]);
  const desde = somaDias(iso(pl.inicio), 7 * (fase.de - 1));
  return { proxima, anterior, de: fase.de, n, semana, row: row || null, pl, esperou, dias: Math.floor((Date.parse(semana) - Date.parse(desde)) / 864e5) };
}

// O que o plano diz da parte da anterior: as ações dela até a semana passada, e quantas foram feitas.
function numerosDa(pl, slug, ate) {
  const acoes = [];
  for (const s0 of pl.dados.semanas.filter((s) => s.semana < ate)) {
    const s = naData(s0, pl.inicio);
    for (const a of s.acoes) if ((a.ovelha || s.ovelha) === slug) acoes.push({ ...comEstado(a, s, pl.marcas || {}), semana: s.semana });
  }
  return { acoes, total: acoes.length, feitas: acoes.filter((a) => a.estado === "feito").length, atrasadas: acoes.filter((a) => a.atrasada).length };
}

const linhaAcao = (a) => `- Semana ${a.semana}: ${a.texto}${a.quem ? ` · quem: ${a.quem}` : ""}${a.ate ? ` · ${a.ate}` : ""}${a.prova ? ` · prova: ${a.prova}` : ""} · ${a.estado === "feito" ? "FEITO" : a.estado === "em_parte" ? "EM PARTE" : a.atrasada ? "ATRASADA" : "em aberto"}`;

export function rotasDaPassagem(app, { C, assincrono, leCerebro, cerebroMd }) {
  const ag = (slug) => C.agentes.find((a) => a.slug === slug);

  const abertura = (licenca, d, nums) => {
    const nome = String(licenca.nome || "").trim().split(/\s+/)[0];
    const A = ag(d.anterior).nome, B = ag(d.proxima).nome;
    const conta = nums.total ? ` No plano, ${nums.feitas} de ${nums.total} ações dela estão marcadas como feitas.` : "";
    if (d.esperou) return `Oi${nome ? ", " + nome : ""}! Na última conversa, a gente decidiu ficar mais uma semana com a ${A} antes de a ${B} entrar.${conta}\n\nComo foi esta semana? O que a ${A} deixou rodando sozinho, e o que ainda depende de você lembrar?`;
    return `Oi${nome ? ", " + nome : ""}! A ${A} teve as semanas dela, e agora é a vez da ${B} (${ag(d.proxima).engrenagem.toLowerCase()}). Antes de ela entrar, quero conferir com você como foi e entender o que ela vai precisar. São umas 3 a 5 perguntas, uns 3 minutos.${conta}\n\nPara começar: como foram essas semanas com a ${A}? O que pegou de verdade, e o que ainda depende de você lembrar?`;
  };

  async function contextoDe(licenca, d) {
    const cer = await leCerebro(licenca);
    const marco = await leMarco(licenca.id);
    const nums = numerosDa(d.pl, d.anterior, d.n);
    const { rows: [ult] } = await q("SELECT engate FROM entregas WHERE licenca_id = $1 AND agente = $2 ORDER BY criado_em DESC LIMIT 1", [licenca.id, d.anterior]);
    const proximas = [];
    for (let k = d.n; k <= Math.min(SEMANAS, d.n + 1); k++) {
      const s = naData(d.pl.dados.semanas.find((x) => x.semana === k), d.pl.inicio);
      if (!s) continue;
      proximas.push(`### Semana ${k} (de ${ddmm(s.inicio)} a ${ddmm(somaDias(s.inicio, 6))})${s.foco ? `: ${s.foco}` : ""}\n${s.acoes.map((a) => `- [${ag(a.ovelha || s.ovelha)?.nome || ""}] ${a.texto}${a.quem ? ` · quem: ${a.quem}` : ""}${a.ate ? ` · ${a.ate}` : ""}${a.prova ? ` · prova: ${a.prova}` : ""}`).join("\n") || "- (sem ação)"}`);
    }
    const contexto = `<cerebro_da_empresa>\n${cerebroMd(cer.dados, cer.versao)}\n\n${marcoMd(marco.dados)}\n</cerebro_da_empresa>

## A parte da ${ag(d.anterior).nome} no plano (até a semana passada)
${nums.acoes.map(linhaAcao).join("\n") || "- Nenhuma ação dela no plano."}
Resumo: ${nums.feitas} de ${nums.total} feitas${nums.atrasadas ? `, ${nums.atrasadas} atrasada(s)` : ""}.
Pela conferência das rodadas, a ${ag(d.anterior).nome} ${ult?.engate?.pronto ? "já pegou" : "ainda não pegou"}${ult?.engate?.motivo ? ` (${ult.engate.motivo})` : ""}.

## O que o plano pede agora (a partir da semana ${d.n}, a de hoje)
${proximas.join("\n\n")}

${await contextoDaConversa(licenca.id)}`;
    return { contexto, nums, empresa: cer.dados.empresa || licenca.empresa };
  }

  const publico = (d, row) => !d ? { devida: false } : {
    devida: true,
    ovelha: { slug: d.proxima, nome: ag(d.proxima).nome, engrenagem: ag(d.proxima).engrenagem },
    anterior: { slug: d.anterior, nome: ag(d.anterior).nome, engrenagem: ag(d.anterior).engrenagem },
    semana_plano: d.n, esperou: d.esperou,
    mensagens: (row?.mensagens || []).map((m) => ({ papel: m.papel, texto: m.texto })),
    fim: !!row?.fim, recomenda: row?.recomenda || null, muda_plano: !!row?.proposta,
    numeros: (({ feitas, total, atrasadas }) => ({ feitas, total, atrasadas }))(numerosDa(d.pl, d.anterior, d.n)),
  };

  app.get("/api/passagem", exige, assincrono(async (req, res) => {
    const d = await passagemDevida(req.licenca.id);
    if (!d) return res.json({ devida: false });
    let row = d.row;
    if (!row) {
      const nums = numerosDa(d.pl, d.anterior, d.n);
      const msgs = [{ papel: "shepherd", texto: abertura(req.licenca, d, nums), em: new Date().toISOString() }];
      ({ rows: [row] } = await q(`INSERT INTO passagens (licenca_id, ovelha, semana, mensagens) VALUES ($1,$2,$3,$4)
        ON CONFLICT (licenca_id, ovelha, semana) DO UPDATE SET licenca_id = EXCLUDED.licenca_id RETURNING *`, [req.licenca.id, d.proxima, d.semana, JSON.stringify(msgs)]));
    }
    res.json(publico(d, row));
  }));

  app.post("/api/passagem", exige, assincrono(async (req, res) => {
    const texto = String(req.body?.texto || "").trim().slice(0, 4000);
    if (!texto) return res.status(400).json({ erro: "Escreva ou fale a sua resposta." });
    const d = await passagemDevida(req.licenca.id);
    if (!d?.row) return res.status(409).json({ erro: "Não há conversa com o Shepherd aberta nesta semana." });
    if (d.row.fim) return res.status(409).json({ erro: "A conversa já terminou: escolha uma das opções." });
    if (limita(`passagem:${req.licenca.id}`, 15, 60e3)) return res.status(429).json({ erro: "Calma: espere um minuto e tente de novo." });
    const mensagens = [...d.row.mensagens, { papel: "dono", texto, em: new Date().toISOString() }];
    const respostas = mensagens.filter((m) => m.papel === "dono").length;
    const { contexto, empresa } = await contextoDe(req.licenca, d);
    let r;
    try {
      r = await passagemResponde({
        empresa, contexto, semana: d.n, esperou: d.esperou,
        anterior: ag(d.anterior), proxima: ag(d.proxima),
        mensagens: mensagens.map((m) => ({ papel: m.papel, texto: m.texto })), encerrar: respostas >= MAX_RESPOSTAS,
      });
    } catch (err) {
      console.error("passagem:", err?.status || "", err?.message);
      await q("UPDATE passagens SET mensagens = $2 WHERE id = $1", [d.row.id, JSON.stringify(mensagens)]);
      return res.status(502).json({ erro: "O Shepherd não conseguiu responder agora. A sua resposta ficou guardada: tente de novo em instantes." });
    }
    if (Object.keys(r.campos).length) await guardaCampos(req.licenca, r.campos).catch((e) => console.error("passagem campos:", e?.message));
    mensagens.push({ papel: "shepherd", texto: r.texto, em: new Date().toISOString() });
    const { rows: [row] } = await q(`UPDATE passagens SET mensagens = $2, fim = $3, recomenda = $4, proposta = COALESCE($5, proposta),
        tokens_entrada = tokens_entrada + $6, tokens_saida = tokens_saida + $7 WHERE id = $1 RETURNING *`,
      [d.row.id, JSON.stringify(mensagens), r.fim, r.recomenda, r.plano ? JSON.stringify(r.plano) : null, r.entrada, r.saida]);
    res.json(publico(d, row));
  }));

  // A decisão do dono: seguir (a próxima ovelha entra) ou ficar mais uma semana com a anterior.
  app.post("/api/passagem/decidir", exige, assincrono(async (req, res) => {
    const decisao = req.body?.decisao;
    if (!["seguir", "esperar"].includes(decisao)) return res.status(400).json({ erro: "Escolha seguir ou esperar." });
    const d = await passagemDevida(req.licenca.id);
    if (!d?.row) return res.status(409).json({ erro: "Não há conversa com o Shepherd aberta nesta semana." });
    // O que o Shepherd propôs no plano vale para a decisão que ele recomendou.
    const mudou = d.row.proposta && d.row.recomenda === decisao ? await aplicaParcial(req.licenca.id, d.row.proposta) : false;
    if (decisao === "seguir") {
      const pegou = d.row.recomenda === "seguir";
      await q("INSERT INTO ativacoes (licenca_id, agente, antecipada) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [req.licenca.id, d.proxima, !pegou]);
      if (pegou) await q("UPDATE ativacoes SET engatada_em = COALESCE(engatada_em, now()) WHERE licenca_id = $1 AND agente = $2", [req.licenca.id, d.anterior]);
    }
    await q("UPDATE passagens SET estado = $2, fechada_em = now() WHERE id = $1", [d.row.id, decisao === "seguir" ? "seguiu" : "esperou"]);
    res.json({ ok: true, decisao, plano_mudou: mudou, ovelha: ag(d.proxima).nome, anterior: ag(d.anterior).nome });
  }));
}
