// Os números que a empresa acompanha (os indicadores). O número é da empresa, não do foco: quando o dono
// troca de foco e volta ao assunto semanas depois, o histórico continua ali. Cada indicador guarda só
// o que não está em outro lugar: o nome, a direção combinada (e quem combinou), a meta e se é o problema
// que mais custa. As medidas não são copiadas: vêm das respostas da rodada (o que o dono disse) e da
// linha de base do foco que ele escolheu, sempre com a origem, para o Shepherd citar de onde veio.
// Tudo filtrado pela licença: uma empresa nunca vê o número de outra.
import { q } from "./db.js";
import { direcaoDe, valorDoTexto, valorDaResposta, valorTexto, interpretaNumero, naoMedido, semAcento } from "./arvore.js";
export const chaveDe = (nome) => semAcento(nome).replace(/[^a-z0-9]+/g, " ").trim().slice(0, 120);
const ref = (row) => `i${row.id}`;
const br = (d) => { const s = d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10); return `${s.slice(8, 10)}/${s.slice(5, 7)}`; };
const PROVA = { contado: "contado", visto: "visto", prova: "com prova" };
const comoLinha = (r) => r && { ...r, ref: ref(r), direcao: direcaoDe(r.direcao) };

export async function indicadoresDe(licencaId) {
  const { rows } = await q("SELECT * FROM indicadores WHERE licenca_id = $1 ORDER BY id", [licencaId]);
  return rows.map(comoLinha);
}
// "i12" → o indicador 12, só se for desta licença.
export async function indicadorDe(licencaId, r) {
  const m = /^i(\d+)$/.exec(String(r || ""));
  if (!m) return null;
  const { rows: [x] } = await q("SELECT * FROM indicadores WHERE id = $1 AND licenca_id = $2", [Number(m[1]), licencaId]);
  return comoLinha(x);
}

// Quando o dono confirma o foco: o número dele vira (ou reencontra) um indicador da empresa.
// numero.indicador: o que a IA apontou ("i12", ou "mz" para o problema do Marco Zero). Senão, pelo nome.
// A direção que estava escrita no foco que o dono confirmou vale até ele combinar outra na rodada.
export async function ligaIndicador(licencaId, numero) {
  if (!numero?.nome) return numero;
  let ind = await indicadorDe(licencaId, numero.indicador);
  const mz = numero.indicador === "mz";
  if (!ind && mz) ind = comoLinha((await q("SELECT * FROM indicadores WHERE licenca_id = $1 AND origem = 'marco_zero' ORDER BY id LIMIT 1", [licencaId])).rows[0]);
  if (!ind) ind = comoLinha((await q("SELECT * FROM indicadores WHERE licenca_id = $1 AND chave = $2", [licencaId, chaveDe(numero.nome)])).rows[0]);
  if (!ind) ind = comoLinha((await q(`INSERT INTO indicadores (licenca_id, chave, nome, unidade, meta, critico, origem) VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (licenca_id, chave) DO UPDATE SET nome = EXCLUDED.nome RETURNING *`,
    [licencaId, chaveDe(numero.nome), numero.nome, numero.unidade || "", numero.meta || "", mz, mz ? "marco_zero" : "foco"])).rows[0]);
  if (!ind.direcao && numero.direcao) {
    await q("UPDATE indicadores SET direcao = $3, direcao_origem = 'escolha' WHERE id = $1 AND licenca_id = $2", [ind.id, licencaId, JSON.stringify(numero.direcao)]);
    ind.direcao = numero.direcao;
  }
  if (numero.meta && numero.meta !== ind.meta) await q("UPDATE indicadores SET meta = $3 WHERE id = $1 AND licenca_id = $2", [ind.id, licencaId, numero.meta]);
  return { ...numero, indicador: ind.ref, direcao: ind.direcao || null };
}

// O dono combinou a direção na rodada: vale daqui para a frente (e a rodada guarda onde foi combinada).
export async function defineDirecao(licencaId, r, dir, rodadaId) {
  const m = /^i(\d+)$/.exec(String(r || ""));
  if (!m) return;
  await q("UPDATE indicadores SET direcao = $3, direcao_origem = 'dono', direcao_rodada_id = $4 WHERE id = $1 AND licenca_id = $2",
    [Number(m[1]), licencaId, dir ? JSON.stringify(dir) : null, dir ? rodadaId : null]);
}

// O histórico de cada indicador da licença: da medida mais antiga para a mais nova, com a origem de cada uma.
// - a linha de base: o "hoje" do primeiro foco escolhido nele;
// - as medidas: a resposta "Quanto deu nesta semana?" da rodada seguinte à escolha do foco.
export async function historicos(licencaId) {
  const { rows: rods } = await q(`SELECT id, semana::text AS semana, estado, arvore->'escolha'->'foco' AS foco FROM rodadas WHERE licenca_id = $1 ORDER BY semana`, [licencaId]);
  const { rows: resp } = await q(`SELECT x.rodada_id, x.texto, x.valor, x.prova, x.nao_sei FROM respostas x JOIN rodadas r ON r.id = x.rodada_id
    WHERE r.licenca_id = $1 AND x.agente = 'shepherd' AND x.pergunta = 'foco_numero'`, [licencaId]);
  const h = new Map();
  const poe = (k, p) => { if (!h.has(k)) h.set(k, []); h.get(k).push(p); };
  let anterior = null; // a última rodada fechada antes desta: o foco que esta rodada confere
  for (const r of rods) {
    const conferido = anterior?.foco?.numero?.indicador;
    const x = resp.find((y) => y.rodada_id === r.id);
    if (conferido && x) {
      const valor = valorDaResposta(x);
      const confirmou = x.valor != null && interpretaNumero(x.texto).ambiguo;
      poe(conferido, valor == null && !x.nao_sei
        ? { semana: r.semana, valor: null, texto: "sem confirmar", fonte: `rodada de ${br(r.semana)}: o dono respondeu (“${String(x.texto || "").slice(0, 80)}”), mas não confirmou qual é o número desta semana`, sem_confirmar: true }
        : valor == null
        ? { semana: r.semana, valor: null, texto: "não medido", fonte: `rodada de ${br(r.semana)}: o dono disse que não mediu` }
        : { semana: r.semana, valor, texto: valorTexto(x), fonte: `rodada de ${br(r.semana)}: o dono respondeu${PROVA[x.prova] ? ` (${PROVA[x.prova]})` : ""}${confirmou ? `, e confirmou o número no que escreveu (“${x.texto.slice(0, 80)}”)` : ""}` });
    }
    const n = r.foco?.numero;
    if (n?.indicador && !h.get(n.indicador)?.length && !naoMedido(n.hoje) && valorDoTexto(n.hoje) != null)
      poe(n.indicador, { semana: r.semana, valor: valorDoTexto(n.hoje), texto: n.hoje, fonte: `linha de base: o “hoje” do foco que o dono escolheu na rodada de ${br(r.semana)}`, base: true });
    if (r.estado === "fechada") anterior = r;
  }
  return h;
}

// Os indicadores com o histórico, em texto, para o Shepherd: cada medida com a origem.
export function indicadoresMd(lista, h, mz = null) {
  const l = lista.map((i) => {
    const ps = h.get(i.ref) || [];
    return `- ${i.ref}: ${i.nome}${i.critico ? " (o problema que mais custa, do Marco Zero)" : ""} · direção: ${i.direcao ? `${i.direcao.direcao === "faixa" ? `faixa de ${i.direcao.min} a ${i.direcao.max}` : `${i.direcao.direcao} é melhor`} (${i.direcao_origem === "dono" ? "o dono combinou na rodada" : "estava no foco que o dono confirmou"})` : "ainda não combinada"}${i.meta ? ` · meta ${i.meta}` : ""}
  ${ps.length ? ps.map((p) => `${p.texto} [${p.fonte}]`).join(" → ") : "sem medidas ainda"}`;
  });
  if (mz) l.push(`- mz: ${mz} (do Marco Zero, o problema que mais custa; ainda não foi foco)`);
  return l.join("\n");
}
