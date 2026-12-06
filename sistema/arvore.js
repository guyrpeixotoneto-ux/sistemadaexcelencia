// A Árvore de Decisão: o último passo da rodada. O Shepherd monta as perguntas e os focos possíveis;
// o dono vai tocando nas opções até o foco da semana. Aqui, só o que é regra: o que a IA devolveu
// vira uma árvore que sempre leva a um foco, sem volta e com no máximo 3 perguntas até ele.
import { ORDEM } from "./perguntas.js";
import { estadoDaResposta } from "./acoes.js";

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

// ---------- A rodada seguinte confere o foco ----------
// Duas perguntas do Shepherd na abertura: se o combinado foi feito (a tarefa) e qual foi o número (o resultado).
// feito: as opções de sempre das ações do plano (Feito, Em parte…, Não feito…).
export function perguntasDoFoco(f, feito) {
  const l = [{ id: "foco", agente: "shepherd", fase: "abre", tipo: "opcoes", opcoes: feito, prova: true, foco: f,
    texto: `O foco da semana passada foi “${f.titulo}”. Você fez o combinado?`,
    pergunte: `Na semana passada, o combinado era: ${f.titulo}. Foi feito?` }];
  const n = f.numero;
  if (n) l.push({ id: "foco_numero", agente: "shepherd", fase: "abre", tipo: "texto", foco: f, nao_sei_rotulo: "Não medi",
    texto: `E o número? ${n.nome}: ${/^não/i.test(n.hoje) ? "antes, não era medido" : `estava em ${n.hoje}`}${n.meta ? `, e a meta é ${n.meta}` : ""}. Quanto deu nesta semana?`,
    pergunte: `Quanto deu nesta semana: ${n.nome}?`,
    ajuda: "Só o número, do jeito que foi medido. Se ninguém mediu, toque em “Não medi”." });
  return l;
}

// O primeiro número de um texto ("15%", "R$ 1.200", "11,5") ou null.
export const numeroDe = (t) => {
  const m = String(t ?? "").replace(/(\d)\.(?=\d{3}\b)/g, "$1").match(/-?\d+(?:,\d+|\.\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : null;
};

// Tarefa × resultado: o servidor compara os números; a IA não decide se o foco funcionou.
// fez: a resposta da primeira pergunta; medido: a da segunda ({texto, nao_sei}) ou null.
export function leituraDoFoco(f, fez, medido) {
  if (!fez || fez.nao_sei) return null;
  const tarefa = estadoDaResposta(fez.texto) || "nao";
  const comoFoi = tarefa === "feito" ? "feita" : tarefa === "em_parte" ? "feita em parte" : "não feita";
  if (!f.numero) return { tarefa, resultado: null, texto: `Tarefa ${comoFoi}. Este foco não tinha número para conferir.` };
  if (!medido) return null; // ainda falta a segunda pergunta
  const x = medido.nao_sei ? null : numeroDe(medido.texto);
  const valor = String(medido.texto || "").trim().slice(0, 40);
  const meta = f.numero.meta;
  if (x == null) return { tarefa, resultado: "sem_medida",
    texto: `Tarefa ${comoFoi}, mas sem o número não dá para saber se o foco funcionou. Na próxima semana, vale combinar quem mede e quando.` };
  const h = /^não/i.test(f.numero.hoje) ? null : numeroDe(f.numero.hoje), m = numeroDe(f.numero.meta);
  // Para que lado é melhor: da medida de antes para a meta (meta 0 é sempre "menos é melhor").
  const menor = h != null && m != null && m !== h ? m < h : m === 0 ? true : null;
  const bateu = m != null && menor != null && (menor ? x <= m : x >= m);
  if (h == null) return { tarefa, resultado: bateu ? "bateu" : "primeira", de: null, para: valor,
    texto: `Tarefa ${comoFoi}. Primeira medida: ${valor}.${bateu ? " Já está na meta." : meta ? ` Agora dá para acompanhar até a meta: ${meta}.` : " Agora dá para acompanhar."}` };
  const andou = menor == null ? null : menor ? x < h : x > h;
  const piorou = menor == null ? null : menor ? x > h : x < h;
  const resultado = bateu ? "bateu" : andou ? "andou" : piorou ? "piorou" : "parado";
  const de = x === h ? `continua em ${valor}` : `de ${f.numero.hoje} para ${valor}`;
  const parte = tarefa === "em_parte";
  let texto;
  if (tarefa === "feito") texto = bateu ? `Tarefa feita, e bateu a meta: ${de}.`
    : andou ? `Tarefa feita, e o número andou: ${de}.${meta ? ` Falta chegar a ${meta}.` : ""}`
    : piorou ? `Tarefa feita, mas o número piorou: ${de}. Fazer o combinado não bastou: no fim da rodada, vale olhar a causa de novo.`
    : `Tarefa feita, mas o número não andou: ${de}. Fazer o combinado não bastou: no fim da rodada, vale olhar a causa de novo.`;
  else texto = bateu || andou ? `O número andou (${de}), mesmo ${parte ? "com o combinado feito só em parte" : "sem o combinado feito"}. Vale entender o que mudou.`
    : `O combinado ${parte ? "foi feito só em parte" : "não foi feito"}, e o número não andou (${de}). No fim da rodada, vale um foco menor, que caiba na semana.`;
  return { tarefa, resultado, de: f.numero.hoje, para: valor, texto };
}
