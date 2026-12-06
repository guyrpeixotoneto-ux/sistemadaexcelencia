// A Árvore de Decisão: o último passo da rodada. O Shepherd monta as perguntas e os focos possíveis;
// o dono vai tocando nas opções até o foco da semana. Aqui, só o que é regra: o que a IA devolveu
// vira uma árvore que sempre leva a um foco, sem volta e com no máximo 3 perguntas até ele.
import { ORDEM } from "./perguntas.js";

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v) => (Array.isArray(v) ? v : []);
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const MAX_PERGUNTAS = 3; // do começo até um foco

// "Dolly" → "dolly-padrao", "Shepherd" → "shepherd".
export const ovelhaDe = (nome) => {
  const t = semAcento(nome).split(/[^a-z]/)[0];
  return (t && ORDEM.find((s) => s === t || s.startsWith(t + "-"))) || null;
};
// Como no plano: só acompanha o foco a ovelha que já entrou no time. Senão, o Shepherd acompanha.
export const soDoTime = (f, ativas) => ({ ...f, ovelha: f.ovelha && ativas.has(f.ovelha) ? f.ovelha : "shepherd" });

export function normalizaFoco(f) {
  const titulo = str(f?.titulo, 160);
  if (!titulo) return null;
  const n = f.numero && typeof f.numero === "object" ? f.numero : {};
  return {
    titulo,
    ovelha: ovelhaDe(f.ovelha),
    numero: str(n.nome, 120) ? { nome: str(n.nome, 120), hoje: str(n.hoje, 60) || "não é medido", meta: str(n.meta, 60) } : null,
    porque: lista(f.porque).map((x) => str(x, 240)).filter(Boolean).slice(0, 3),
    acoes: lista(f.acoes).map((a) => ({ texto: str(a?.texto, 240), quem: str(a?.quem, 80), ate: str(a?.ate, 60) })).filter((a) => a.texto).slice(0, 3),
  };
}

export function normalizaArvore(j) {
  if (!j || typeof j !== "object") return null;
  const focos = {};
  for (const f of lista(j.focos)) {
    const id = str(f?.id, 20), n = normalizaFoco(f);
    if (id && n && !focos[id] && Object.keys(focos).length < 6) focos[id] = { id, ...n };
  }
  const perguntas = {};
  for (const p of lista(j.perguntas)) {
    const id = str(p?.id, 20), pergunta = str(p?.pergunta, 200);
    if (!id || !pergunta || perguntas[id] || focos[id]) continue;
    const opcoes = lista(p.opcoes)
      .map((o) => ({ texto: str(o?.texto, 120), evidencia: str(o?.evidencia, 240), recomenda: str(o?.recomenda, 200), leva_a: str(o?.leva_a, 20) }))
      .filter((o) => o.texto && o.leva_a && o.leva_a !== id).slice(0, 3);
    perguntas[id] = { id, pergunta, contexto: str(p.contexto, 240), opcoes };
  }
  const raiz = str(lista(j.perguntas)[0]?.id, 20);
  if (!perguntas[raiz]) return null;
  // A profundidade de cada pergunta a partir da primeira. Uma opção só pode descer um nível:
  // assim não há volta, e nenhum caminho passa de MAX_PERGUNTAS.
  const prof = { [raiz]: 0 };
  const fila = [raiz];
  while (fila.length) {
    const id = fila.shift();
    for (const o of perguntas[id].opcoes)
      if (perguntas[o.leva_a] && prof[o.leva_a] === undefined && prof[id] < MAX_PERGUNTAS - 1) { prof[o.leva_a] = prof[id] + 1; fila.push(o.leva_a); }
  }
  // Das mais fundas para a primeira: fica só a opção que leva a um foco por um caminho válido.
  const vivas = {};
  for (const id of Object.keys(prof).sort((a, b) => prof[b] - prof[a])) {
    const p = perguntas[id];
    p.opcoes = p.opcoes.filter((o) => focos[o.leva_a] || (prof[o.leva_a] === prof[id] + 1 && vivas[o.leva_a]));
    let rec = false; // uma recomendação por pergunta
    for (const o of p.opcoes) { if (o.recomenda && !rec) rec = true; else o.recomenda = ""; }
    if (p.opcoes.length) vivas[id] = p;
  }
  if (!vivas[raiz] || vivas[raiz].opcoes.length < 2) return null;
  const usados = new Set(Object.values(vivas).flatMap((p) => p.opcoes.map((o) => o.leva_a)).filter((id) => focos[id]));
  return {
    contexto: str(j.contexto, 240), raiz, perguntas: vivas,
    focos: Object.fromEntries(Object.entries(focos).filter(([id]) => usados.has(id))),
  };
}

// O caminho que o dono fez até o foco, como ele mostra: [{pergunta, resposta}].
export const normalizaCaminho = (c) => lista(c).slice(0, MAX_PERGUNTAS + 1)
  .map((x) => ({ pergunta: str(x?.pergunta, 200), resposta: str(x?.resposta, 300) })).filter((x) => x.pergunta && x.resposta);

// O foco em texto, para a IA (na conversa, nas próximas árvores).
export const focoMd = (f) => `${f.titulo}${f.numero ? ` · número: ${f.numero.nome}, hoje ${f.numero.hoje}${f.numero.meta ? `, meta ${f.numero.meta}` : ""}` : ""}${f.acoes?.length ? ` · ações: ${f.acoes.map((a) => `${a.texto}${a.quem ? ` (${a.quem}${a.ate ? `, ${a.ate}` : ""})` : ""}`).join("; ")}` : ""}`;
