// Recomeçar: o dono (ou o admin, para testar) começa um ciclo novo do zero, com nova entrevista,
// novo plano e o time recomeçando pela Aurora. Antes de limpar, o que foi feito fica guardado
// como um ciclo anterior, para consultar. As pesquisas por link continuam (o link já está com
// os clientes e a equipe), e as conversas com os agentes também.
import { pool, q } from "./db.js";
import { exige, exigeAdmin, limita } from "./auth.js";

// O que é do ciclo (e volta a zero). A ordem importa por causa das chaves.
const DO_CICLO = ["passagens", "indicadores", "planos", "entrevistas", "lembretes", "entregas", "rodadas", "ativacoes", "marco_zero", "cerebros"];

// A foto do ciclo, lida dentro da mesma transação que apaga.
async function fotoDoCiclo(c, id) {
  const um = async (sql) => (await c.query(sql, [id])).rows[0] || null;
  const todos = async (sql) => (await c.query(sql, [id])).rows;
  const rodadas = await todos("SELECT id, semana::text AS semana, estado, prioridade, resumo, arvore, fechada_em FROM rodadas WHERE licenca_id = $1 ORDER BY semana");
  const entregas = await todos("SELECT rodada_id, agente, texto, propostas, aprovada_em FROM entregas WHERE licenca_id = $1 ORDER BY criado_em");
  const respostas = await todos("SELECT r.rodada_id, r.agente, r.pergunta, r.texto, r.valor, r.prova, r.nao_sei, r.origem FROM respostas r JOIN rodadas d ON d.id = r.rodada_id WHERE d.licenca_id = $1");
  return {
    cerebro: (await um("SELECT dados FROM cerebros WHERE licenca_id = $1"))?.dados || null,
    marco: await um("SELECT dados, feito_em FROM marco_zero WHERE licenca_id = $1"),
    entrevista: (await um("SELECT mensagens FROM entrevistas WHERE licenca_id = $1"))?.mensagens || null,
    plano: await um("SELECT estado, inicio::text AS inicio, dados, conversa, aprovado_em FROM planos WHERE licenca_id = $1"),
    time: await todos("SELECT agente, ativada_em, engatada_em FROM ativacoes WHERE licenca_id = $1 ORDER BY ativada_em"),
    indicadores: await todos("SELECT id, nome, unidade, meta, direcao, direcao_origem, critico, origem, criado_em FROM indicadores WHERE licenca_id = $1 ORDER BY id"),
    rodadas: rodadas.map(({ id: rid, ...r }) => ({ ...r, entregas: entregas.filter((e) => e.rodada_id === rid).map(({ rodada_id, ...e }) => e), respostas: respostas.filter((x) => x.rodada_id === rid).map(({ rodada_id, ...x }) => x) })),
  };
}

const vazio = (f) => !f.cerebro && !f.marco && !f.entrevista && !f.plano && !f.time.length && !f.rodadas.length;

// Guarda a foto (se houver o que guardar) e limpa o ciclo, tudo numa transação.
export async function recomeca(licencaId) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const foto = await fotoDoCiclo(c, licencaId);
    let ciclo = null;
    if (!vazio(foto)) {
      const { rows: [r] } = await c.query("INSERT INTO ciclos (licenca_id, dados) VALUES ($1, $2) RETURNING id", [licencaId, JSON.stringify(foto)]);
      ciclo = r.id;
    }
    for (const t of DO_CICLO) await c.query(`DELETE FROM ${t} WHERE licenca_id = $1`, [licencaId]);
    await c.query("COMMIT");
    return { ciclo };
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally { c.release(); }
}

// O resumo de um ciclo, para a lista.
function resumoDe(row) {
  const d = row.dados || {};
  const rod = d.rodadas || [];
  return {
    id: row.id, guardado_em: row.criado_em,
    empresa: d.cerebro?.empresa || "",
    dor: d.marco?.dados?.dor || "", dor_numero: d.marco?.dados?.dor_numero || "",
    comecar_em: d.marco?.feito_em || null,
    plano: d.plano?.dados ? { manchete: d.plano.dados.manchete, aprovado: !!d.plano.aprovado_em } : null,
    rodadas: rod.length, rodadas_fechadas: rod.filter((r) => r.estado === "fechada").length,
    time: (d.time || []).map((t) => t.agente),
  };
}

export function rotasDosCiclos(app, { assincrono }) {
  app.post("/api/recomecar", exige, assincrono(async (req, res) => {
    if (req.body?.confirmo !== true) return res.status(400).json({ erro: "Confirme que quer recomeçar." });
    if (limita(`recomecar:${req.licenca.id}`, 5, 60 * 60e3)) return res.status(429).json({ erro: "Você já recomeçou várias vezes nesta hora. Tente mais tarde." });
    res.json({ ok: true, ...(await recomeca(req.licenca.id)) });
  }));

  // O admin recomeça qualquer conta (ou a dele, com "eu"), para testar do zero.
  app.post("/api/admin/licencas/:id/recomecar", exige, exigeAdmin, assincrono(async (req, res) => {
    const id = req.params.id === "eu" ? req.licenca.id : Number(req.params.id) || 0;
    const { rows: [l] } = await q("SELECT id, email FROM licencas WHERE id = $1", [id]);
    if (!l) return res.status(404).json({ erro: "Licença não encontrada." });
    console.log(`Recomeçar pelo admin: licença ${id}`);
    res.json({ ok: true, email: l.email, ...(await recomeca(id)) });
  }));

  app.get("/api/ciclos", exige, assincrono(async (req, res) => {
    const { rows } = await q("SELECT id, criado_em, dados FROM ciclos WHERE licenca_id = $1 ORDER BY criado_em DESC", [req.licenca.id]);
    res.json({ ciclos: rows.map(resumoDe) });
  }));

  app.get("/api/ciclos/:id", exige, assincrono(async (req, res) => {
    const { rows: [r] } = await q("SELECT id, criado_em, dados FROM ciclos WHERE id = $1 AND licenca_id = $2", [Number(req.params.id) || 0, req.licenca.id]);
    if (!r) return res.status(404).json({ erro: "Ciclo não encontrado." });
    res.json({ ...resumoDe(r), dados: r.dados });
  }));
}
