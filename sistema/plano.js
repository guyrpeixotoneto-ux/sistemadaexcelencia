// O Plano da Excelência: os 90 dias, semana a semana, montados pelo Shepherd depois do Começar.
// O Shepherd consulta as sete ovelhas ao mesmo tempo (cada uma escreve a sua parte) e costura
// um plano só. O dono aprova ou ajusta conversando com ele. As datas são previsões: a próxima
// ovelha só entra quando a anterior pegou (o Critério de Engate do livro).
import { franquia, podeRefazer, registraUso } from "./assinatura.js";
import { q } from "./db.js";
import { exige, limita } from "./auth.js";
import { iaLigada, parteDoPlano, planoDoShepherd, tentaDeNovo, titulosCurtos } from "./ia.js";
import { emailLigado, avisaDono } from "./vendas.js";
import { leMarco, marcoMd, segundaDe } from "./motor.js";
import { criterioMd } from "./dependencias.js";
import { comEstado, marcaAcao, hojeSP as hojeAcoes, naData } from "./acoes.js";

export const SEMANAS = 13;
// A ordem do livro (Apêndice III): as sete entram nos 90 dias, uma de cada vez. Quem entrou não sai:
// continua acompanhando o que montou enquanto a próxima monta a dela.
export const FASES = [
  { ovelha: "aurora-rotina", de: 1, ate: 2 },
  { ovelha: "mimosa-equipe", de: 3, ate: 4 },
  { ovelha: "clara-cliente", de: 5, ate: 6 },
  { ovelha: "firmina-acoes", de: 7, ate: 8 },
  { ovelha: "dolly-padrao", de: 9, ate: 10 },
  { ovelha: "lupita-auditoria", de: 11, ate: 12 },
  { ovelha: "estrela-meta", de: 13, ate: 13 },
];
export const faseDa = (n) => FASES.find((f) => n >= f.de && n <= f.ate);
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// A ovelha responsável pela ação: o nome que a IA escreveu, ou a ovelha da fase da semana.
// Só vale uma ovelha que já entrou (não dá para acompanhar o que ainda não foi montado).
const ovelhaDaAcao = (nome, n) => {
  const t = semAcento(nome);
  const f = t && FASES.find((x) => x.ovelha.startsWith(t.split(/[^a-z]/)[0] + "-"));
  return f && f.de <= n ? f.ovelha : faseDa(n).ovelha;
};
const PRESO_MS = 25 * 60e3; // preparando há mais que isso: deu errado no meio (com as novas tentativas, pode levar mais)
const MAX_CONVERSA = 60;

const hojeSP = (agora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const isoDe = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// A semana 1 é a semana de hoje, se ainda dá tempo (segunda a quarta); senão, a próxima.
export function inicioDoPlano(agora = new Date()) {
  const seg = segundaDe(agora);
  const dias = Math.round((Date.parse(hojeSP(agora)) - Date.parse(seg)) / 864e5);
  return dias <= 2 ? seg : somaDias(seg, 7);
}
export const semanaDoPlano = (inicio, agora = new Date()) => Math.floor((Date.parse(hojeSP(agora)) - Date.parse(inicio)) / (7 * 864e5)) + 1;

const calendario = (inicio, de, ate) => {
  const l = [];
  for (let n = de; n <= ate; n++) {
    const s = somaDias(inicio, 7 * (n - 1));
    l.push(`- Semana ${n}: de ${ddmm(s)} a ${ddmm(somaDias(s, 6))} (segunda ${ddmm(s)}, quarta ${ddmm(somaDias(s, 2))}, sexta ${ddmm(somaDias(s, 4))})`);
  }
  return l.join("\n");
};

// O que a IA devolveu vira um plano com as 13 semanas, a ovelha de cada fase e as datas.
export function normalizaPlano(p, inicio) {
  const lista = Array.isArray(p?.semanas) ? p.semanas : [];
  const semanas = [];
  for (let n = 1; n <= SEMANAS; n++) {
    const w = lista.find((x) => Number(x?.semana) === n) || {};
    const acoes = (Array.isArray(w.acoes) ? w.acoes : [])
      .map((a) => ({ ovelha: ovelhaDaAcao(a?.ovelha, n), ...(str(a?.curto, 60) ? { curto: str(a?.curto, 60) } : {}), texto: str(a?.texto, 400), quem: str(a?.quem, 120), ate: str(a?.ate, 80), prova: str(a?.prova, 240) }))
      .filter((a) => a.texto).slice(0, 3)
      .map((a, i) => ({ id: `s${n}a${i + 1}`, ...a }));
    semanas.push({ semana: n, inicio: somaDias(inicio, 7 * (n - 1)), foco: str(w.foco, 160), ovelha: faseDa(n).ovelha, acoes });
  }
  if (semanas.filter((s) => s.acoes.length).length < 7) throw new Error("plano incompleto");
  return { manchete: str(p.manchete, 240) || "O seu caminho dos próximos 90 dias", meta: str(p.meta, 300), semanas };
}

// O plano como o Shepherd lê de volta (sem ids e datas calculadas).
export const planoParaIA = (d, nome = (s) => s) => JSON.stringify({ manchete: d.manchete, meta: d.meta, semanas: d.semanas.map((s) => ({ semana: s.semana, foco: s.foco, acoes: s.acoes.map(({ ovelha, curto, texto, quem, ate, prova }) => ({ ovelha: nome(ovelha), curto, texto, quem, ate, prova })) })) });

// O Shepherd manda só as semanas que mudaram: junta com as que ficaram como estavam.
export function juntaParcial(dados, parcial, inicio) {
  const atual = JSON.parse(planoParaIA(dados));
  const novas = Array.isArray(parcial?.semanas) ? parcial.semanas : [];
  const junto = {
    manchete: parcial?.manchete || atual.manchete, meta: parcial?.meta || atual.meta,
    semanas: atual.semanas.map((s) => novas.find((n) => Number(n?.semana) === s.semana) || s),
  };
  return { dados: normalizaPlano(junto, inicio), mudou: novas.length > 0 || !!parcial?.manchete || !!parcial?.meta };
}

// Aplica no plano aprovado as semanas que o Shepherd propôs (na passagem de ovelha).
export async function aplicaParcial(licencaId, parcial) {
  const p = await lePlano(licencaId);
  if (!p?.dados || !parcial) return false;
  let r;
  try { r = juntaParcial(p.dados, parcial, p.inicio); } catch { return false; }
  if (!r.mudou) return false;
  await q("UPDATE planos SET dados = $2, atualizado_em = now() WHERE licenca_id = $1", [licencaId, JSON.stringify(r.dados)]);
  return true;
}

async function lePlano(licencaId) {
  const { rows } = await q(`SELECT estado, inicio::text AS inicio, dados, partes, conversa, erro, aprovado_em, atualizado_em, marcas FROM planos WHERE licenca_id = $1`, [licencaId]);
  return rows[0] || null;
}
const preso = (p) => p?.estado === "preparando" && Date.now() - new Date(p.atualizado_em).getTime() > PRESO_MS;

export function rotasDoPlano(app, { C, assincrono, leCerebro, cerebroMd, portalDe = () => process.env.PORTAL_URL || "" }) {
  const ag = (slug) => C.agentes.find((a) => a.slug === slug);

  async function contextoDe(licenca) {
    const cer = await leCerebro(licenca);
    const marco = await leMarco(licenca.id);
    return { marco, empresa: cer.dados.empresa || licenca.empresa, contexto: `<cerebro_da_empresa>\n${cerebroMd(cer.dados, cer.versao)}\n\n${marcoMd(marco.dados)}\n</cerebro_da_empresa>` };
  }

  // Monta o plano em segundo plano: as ovelhas ao mesmo tempo, depois o Shepherd costura.
  // geracao: cada montagem tem a sua; uma montagem antiga que termine depois não grava por cima da nova.
  async function monta(licenca, geracao) {
    const { rows: [p] } = await q("SELECT inicio::text AS inicio FROM planos WHERE licenca_id = $1", [licenca.id]);
    const inicio = p.inicio;
    const { empresa, contexto } = await contextoDe(licenca);
    let entrada = 0, saida = 0;
    const marca = (slug, parte) => q("UPDATE planos SET partes = partes || $2::jsonb, atualizado_em = now() WHERE licenca_id = $1 AND geracao = $3", [licenca.id, JSON.stringify({ [slug]: parte }), geracao]);
    // As sete participam ao mesmo tempo: cada uma escreve as suas semanas e o que segue acompanhando.
    const partes = await Promise.all(FASES.map(async (f) => {
      const a = ag(f.ovelha);
      const antes = FASES.filter((x) => x.de < f.de).map((x) => ag(x.ovelha).nome);
      try {
        const r = await tentaDeNovo(async () => {
          const r = await parteDoPlano({
            agente: a, empresa, contexto,
            mensagem: `O Shepherd está montando o Plano da Excelência e pediu a sua parte: ${f.de === f.ate ? `a semana ${f.de}` : `as semanas ${f.de} a ${f.ate}`} dos 90 dias.${antes.length ? ` Antes de você entram ${antes.join(", ")}, que continuam rodando.` : " Você é a primeira."}\n\n## O calendário das suas semanas\n${calendario(inicio, f.de, f.ate)}\n\n## Quando a sua parte pegou (para liberar a próxima ovelha)\n${criterioMd(f.ovelha)}\n\nEscreva agora a sua parte.`,
          });
          entrada += r.entrada; saida += r.saida;
          if (!Array.isArray(r.json?.semanas)) throw new Error("sem json");
          return r;
        }, { rotulo: `plano: ${f.ovelha}` });
        const j = r.json;
        await marca(f.ovelha, { estado: "pronta", foco: str(j.foco, 90), objetivo: str(j.objetivo, 240), acompanha: str(j.acompanha, 240), pega_quando: str(j.pega_quando, 300) });
        return { f, a, json: j };
      } catch (err) {
        console.error("plano:", f.ovelha, err?.status || "", err?.message);
        await marca(f.ovelha, { estado: "erro" });
        return { f, a, json: null };
      }
    }));
    const sh = ag("shepherd");
    // O Shepherd costura. Se a resposta vier sem plano (cortada ou fora do formato) ou der erro, tenta de novo (até três vezes).
    const costura = () => planoDoShepherd({
      agente: sh, empresa, contexto,
      mensagens: [{ role: "user", content: `Monte agora o plano de 90 dias, a partir do que o dono contou no Começar e das partes das ovelhas.

## O calendário
${calendario(inicio, 1, SEMANAS)}

## As partes das ovelhas
${partes.map(({ f, a, json }) => `### ${a.nome} (${a.engrenagem}): ${f.de === f.ate ? `semana ${f.de}` : `semanas ${f.de} a ${f.ate}`}\n${json ? JSON.stringify(json) : "Não respondeu a tempo: monte esta parte você mesmo, pela skill dela."}`).join("\n\n")}` }],
    }).then((r) => {
      entrada += r.entrada; saida += r.saida;
      if (!r.plano) throw new Error(r.cortado ? "resposta cortada" : "sem plano no json");
      return { r, dados: normalizaPlano(r.plano, inicio) };
    });
    const { r, dados } = await tentaDeNovo(costura, { vezes: 3, rotulo: "plano: shepherd" });
    const conversa = [{ papel: "shepherd", texto: r.texto || "Pronto: aqui está o seu plano. Leia com calma e me diga o que quer mudar.", em: new Date().toISOString() }];
    const { rows: gravou } = await q(`UPDATE planos SET estado = 'pronto', dados = $2, conversa = $3, partes = partes || '{"shepherd":{"estado":"pronta"}}'::jsonb, erro = NULL,
             tokens_entrada = tokens_entrada + $4, tokens_saida = tokens_saida + $5, atualizado_em = now() WHERE licenca_id = $1 AND geracao = $6 RETURNING 1`,
      [licenca.id, JSON.stringify(dados), JSON.stringify(conversa), entrada, saida, geracao]);
    return !!gravou[0];
  }

  // Começa (ou recomeça) a montagem. Usado pela rota e pelo fim da entrevista do Começar.
  async function comeca(licenca, portal = process.env.PORTAL_URL || "") {
    if (!iaLigada()) return false;
    const marco = await leMarco(licenca.id);
    if (!marco.feito) return false;
    const atual = await lePlano(licenca.id);
    if (atual?.estado === "preparando" && !preso(atual)) return false;
    const { rows: [g] } = await q(`INSERT INTO planos (licenca_id, estado, inicio) VALUES ($1, 'preparando', $2)
             ON CONFLICT (licenca_id) DO UPDATE SET estado = 'preparando', inicio = $2, dados = NULL, partes = '{}'::jsonb, conversa = '[]'::jsonb, marcas = COALESCE((SELECT jsonb_object_agg(k, v) FROM jsonb_each(planos.marcas) AS e(k, v) WHERE k ~ '^f[0-9]+a[0-9]+$'), '{}'::jsonb),
               erro = NULL, aprovado_em = NULL, geracao = planos.geracao + 1, atualizado_em = now() RETURNING geracao`, [licenca.id, inicioDoPlano()]);
    const link = portal ? `${portal}/plano` : "";
    monta(licenca, g.geracao).then((gravou) => gravou && avisaDono(licenca, {
      assunto: "Seu Plano da Excelência está pronto",
      frase: "O Shepherd e as sete ovelhas montaram o seu plano de 90 dias. Leia com calma, peça o que quiser mudar e aprove: a partir daí, toda segunda a rodada da semana confere o plano.",
      botao: "Ver o plano", link,
    })).catch(async (err) => {
      console.error("plano:", err?.status || "", err?.message);
      const { rows } = await q("UPDATE planos SET estado = 'erro', erro = $2, atualizado_em = now() WHERE licenca_id = $1 AND geracao = $3 RETURNING 1",
        [licenca.id, "O Shepherd não conseguiu montar o plano agora, mesmo tentando de novo. Toque em Tentar de novo daqui a alguns minutos.", g.geracao]).catch(() => ({ rows: [] }));
      if (rows[0]) await avisaDono(licenca, {
        assunto: "Seu plano não ficou pronto",
        frase: "O Shepherd tentou algumas vezes, mas não conseguiu montar o seu Plano da Excelência agora (o serviço de IA está instável). Nada se perdeu: abra a página do plano e toque em Tentar de novo.",
        botao: "Abrir o plano", link,
      });
    });
    return true;
  }

  async function estadoPublico(licenca) {
    const marco = await leMarco(licenca.id);
    const p = await lePlano(licenca.id);
    const base = {
      ia: iaLigada(), comecar_feito: marco.feito, avisa: emailLigado(),
      fases: FASES.map((f) => ({ ...f, nome: ag(f.ovelha).nome, engrenagem: ag(f.ovelha).engrenagem })),
    };
    if (!p) return { ...base, estado: null };
    const estado = preso(p) ? "erro" : p.estado;
    const fim = somaDias(p.inicio, 7 * SEMANAS - 1);
    return {
      ...base, estado,
      erro: preso(p) ? "A montagem do plano demorou demais. Tente de novo." : p.erro,
      inicio: p.inicio, inicio_br: ddmm(p.inicio), fim_br: ddmm(fim), semana_atual: semanaDoPlano(p.inicio),
      partes: p.partes || {},
      fases: base.fases.map((f) => ({ ...f, inicio_br: ddmm(somaDias(p.inicio, 7 * (f.de - 1))), fim_br: ddmm(somaDias(p.inicio, 7 * f.ate - 1)), foco: p.partes?.[f.ovelha]?.foco || "", objetivo: p.partes?.[f.ovelha]?.objetivo || "", acompanha: p.partes?.[f.ovelha]?.acompanha || "", pega_quando: p.partes?.[f.ovelha]?.pega_quando || "" })),
      hoje: hojeAcoes(),
      plano: p.dados ? { ...p.dados, semanas: p.dados.semanas.map((s) => naData(s, p.inicio)).map((s) => ({ ...s, inicio_br: ddmm(s.inicio), acoes: s.acoes.map((a) => ({ ...comEstado(a, s, p.marcas || {}), ovelha: a.ovelha || s.ovelha })) })) } : null,
      conversa: (p.conversa || []).map((m) => ({ papel: m.papel, texto: m.texto, mudou: !!m.mudou })),
      aprovado_em: p.aprovado_em,
    };
  }

  // O plano montado antes do título curto ganha os títulos na primeira vez que é aberto (em segundo
  // plano: a tela mostra o começo do texto até eles chegarem). Uma vez por plano, por processo.
  const curtando = new Set();
  async function completaCurtos(licencaId) {
    const p = await lePlano(licencaId);
    const faltam = (p?.dados?.semanas || []).flatMap((s) => s.acoes).filter((a) => !a.curto);
    const chave = `${licencaId}:${p?.atualizado_em}`;
    if (!faltam.length || !iaLigada() || curtando.has(chave)) return;
    curtando.add(chave);
    try {
      const r = await titulosCurtos(faltam);
      if (!Object.keys(r.curtos).length) return;
      // Relê antes de gravar: só preenche o que ainda está sem título, sem desfazer outra mudança.
      const atual = await lePlano(licencaId);
      if (!atual?.dados) return;
      for (const s of atual.dados.semanas) for (const a of s.acoes) if (!a.curto && typeof r.curtos[a.id] === "string") a.curto = r.curtos[a.id].trim().slice(0, 60);
      await q("UPDATE planos SET dados = $2, tokens_entrada = tokens_entrada + $3, tokens_saida = tokens_saida + $4 WHERE licenca_id = $1",
        [licencaId, JSON.stringify(atual.dados), r.entrada, r.saida]);
    } catch (err) { console.error("plano: títulos curtos falharam:", err?.message); }
  }

  app.get("/api/plano", exige, assincrono(async (req, res) => {
    res.json(await estadoPublico(req.licenca));
    completaCurtos(req.licenca.id);
  }));

  app.post("/api/plano", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "O plano é montado pelo Shepherd com a API do Claude, que não está ligada neste portal." });
    const marco = await leMarco(req.licenca.id);
    if (!marco.feito) return res.status(409).json({ erro: "Primeiro faça o Começar.", comecar: true });
    const atual = await lePlano(req.licenca.id);
    if (atual?.estado === "preparando" && !preso(atual)) return res.status(409).json({ erro: "O plano já está sendo montado." });
    if (limita(`plano:${req.licenca.id}`, 6, 60 * 60e3)) return res.status(429).json({ erro: "Você já pediu muitos planos nesta hora. Tente mais tarde." });
    // Montar de novo conta na franquia do mês (a primeira montagem e a que deu erro não contam).
    const remonta = atual && atual.estado !== "erro" && !preso(atual);
    if (remonta) {
      const f = await franquia(req.licenca);
      if (!podeRefazer(f)) return res.status(429).json({ erro: `Você já montou o plano ${f.refazer} vezes este mês. Para mudar alguma coisa, ajuste conversando com o Shepherd aqui no plano: é mais rápido e não tem limite.` });
    }
    await comeca(req.licenca, portalDe(req));
    if (remonta) await registraUso(req.licenca.id, "plano");
    res.json(await estadoPublico(req.licenca));
  }));

  app.post("/api/plano/aprovar", exige, assincrono(async (req, res) => {
    const { rows } = await q("UPDATE planos SET estado = 'aprovado', aprovado_em = now(), atualizado_em = now() WHERE licenca_id = $1 AND estado = 'pronto' RETURNING 1", [req.licenca.id]);
    if (!rows[0]) return res.status(409).json({ erro: "Não há plano pronto para aprovar." });
    res.json(await estadoPublico(req.licenca));
  }));

  // O dono marca uma ação do plano aprovado como feita (ou desmarca).
  app.post("/api/plano/acao", exige, assincrono(async (req, res) => {
    const p = await lePlano(req.licenca.id);
    const id = String(req.body?.id || "");
    // As ações do foco da semana (escolhido na Árvore) usam as mesmas marcas: id "f<rodada>a<n>".
    // Não dependem do plano estar aprovado (só de ele existir: as marcas ficam nele). A rodada tem que ser desta licença.
    const doFoco = /^f(\d+)a(\d+)$/.exec(id);
    if (doFoco && p) {
      const { rows: [r] } = await q("SELECT id, semana::text AS semana, arvore->'escolha'->'foco' AS foco FROM rodadas WHERE id = $1 AND licenca_id = $2", [Number(doFoco[1]), req.licenca.id]);
      const fa = r?.foco?.acoes?.[Number(doFoco[2]) - 1];
      if (!fa) return res.status(404).json({ erro: "Ação não encontrada." });
      const a = { ...fa, id, ovelha: r.foco.ovelha };
      await marcaAcao(req.licenca.id, a, req.body?.feito === false ? null : "feito");
      const { rows: [n] } = await q("SELECT marcas FROM planos WHERE licenca_id = $1", [req.licenca.id]);
      return res.json({ ...(await estadoPublico(req.licenca)), foco_acao: comEstado(a, { inicio: r.semana }, n?.marcas || {}) });
    }
    if (p?.estado !== "aprovado" || !p.dados) return res.status(409).json({ erro: "Aprove o plano antes de marcar as ações." });
    const a = p.dados.semanas.flatMap((s) => s.acoes).find((x) => x.id === id);
    if (!a) return res.status(404).json({ erro: "Ação não encontrada." });
    await marcaAcao(req.licenca.id, a, req.body?.feito === false ? null : "feito");
    res.json(await estadoPublico(req.licenca));
  }));

  // O dono conversa com o Shepherd para ajustar o plano (antes ou depois de aprovar).
  app.post("/api/plano/ajuste", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "A API do Claude não está ligada neste portal." });
    const texto = typeof req.body?.texto === "string" ? req.body.texto.trim().slice(0, 4000) : "";
    if (!texto) return res.status(400).json({ erro: "Escreva ou fale o que quer mudar." });
    const p = await lePlano(req.licenca.id);
    if (!p || !p.dados || !["pronto", "aprovado"].includes(p.estado)) return res.status(409).json({ erro: "O plano ainda não está pronto." });
    if (limita(`plano-ajuste:${req.licenca.id}`, 12, 60e3)) return res.status(429).json({ erro: "Calma: espere um minuto e tente de novo." });
    const { empresa, contexto } = await contextoDe(req.licenca);
    const conversa = p.conversa || [];
    let r;
    try {
      r = await planoDoShepherd({
        agente: ag("shepherd"), empresa, contexto,
        mensagens: [{ role: "user", content: `## O plano de 90 dias que você montou (como está agora)
${planoParaIA(p.dados, (s) => ag(s)?.nome || s)}

## O calendário
${calendario(p.inicio, 1, SEMANAS)}

## A conversa até aqui
${conversa.slice(-20).map((m) => `${m.papel === "dono" ? "Dono" : "Shepherd"}: ${m.texto}`).join("\n\n") || "(nenhuma)"}

## O que o dono pede agora
${texto}

Responda ao dono. Se for só uma pergunta, responda e use {"plano":null}.
Se ele pediu uma mudança, faça e devolva SÓ o que mudou, para a resposta sair rápida: em "semanas", apenas as semanas alteradas, cada uma inteira (com foco e todas as ações dela); "manchete" e "meta" só se mudarem. As semanas que você não mandar ficam como estão.` }],
      });
    } catch (err) {
      console.error("plano ajuste:", err?.status || "", err?.message);
      return res.status(502).json({ erro: "O Shepherd não conseguiu responder agora. Tente de novo em instantes." });
    }
    let dados = p.dados, mudou = false;
    if (r.plano) {
      try { ({ dados, mudou } = juntaParcial(p.dados, r.plano, p.inicio)); } catch { /* plano incompleto: mantém o de antes */ }
    }
    const em = new Date().toISOString();
    const nova = [...conversa, { papel: "dono", texto, em }, { papel: "shepherd", texto: r.texto || (mudou ? "Pronto, mudei o plano." : "Certo."), mudou, em }].slice(-MAX_CONVERSA);
    await q(`UPDATE planos SET dados = $2, conversa = $3, tokens_entrada = tokens_entrada + $4, tokens_saida = tokens_saida + $5, atualizado_em = now() WHERE licenca_id = $1 AND estado IN ('pronto','aprovado')`,
      [req.licenca.id, JSON.stringify(dados), JSON.stringify(nova), r.entrada, r.saida]);
    res.json(await estadoPublico(req.licenca));
  }));

  return { comeca };
}
