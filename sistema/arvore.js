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

// max: quantas perguntas a árvore da IA pode ter (com a pergunta do portal na frente, uma a menos).
// extras: focos que ficam mesmo sem nenhuma opção da IA levando a eles (o portal liga na pergunta dele).
export function normalizaArvore(j, { max = MAX_PERGUNTAS, extras = [] } = {}) {
  if (!j || typeof j !== "object") return null;
  const focos = {};
  for (const f of lista(j.focos)) {
    const id = str(f?.id, 20), n = normalizaFoco(f);
    if (id && n && !focos[id] && Object.keys(focos).length < 6 + extras.length) focos[id] = { id, ...n };
  }
  const perguntas = {};
  for (const p of lista(j.perguntas)) {
    const id = str(p?.id, 20), pergunta = str(p?.pergunta, 200);
    if (!id || !pergunta || perguntas[id] || focos[id] || id === "portal") continue; // "portal": a pergunta do portal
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
      if (perguntas[o.leva_a] && prof[o.leva_a] === undefined && prof[id] < max - 1) { prof[o.leva_a] = prof[id] + 1; fila.push(o.leva_a); }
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
  for (const id of extras) usados.add(id);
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

// ---------- A evolução do foco e o que o portal recomenda ----------
// pares: da semana mais nova para a mais antiga, {foco, medido}: o foco conferido e o que o dono disse do número
// (texto ou null). A sequência segue enquanto o foco medir o mesmo número.
const nomeDoNumero = (f) => semAcento(f?.numero?.nome).replace(/[^a-z0-9]+/g, " ").trim();
export function evolucaoDe(pares) {
  const nome = nomeDoNumero(pares[0]?.foco);
  if (!nome) return null;
  const seq = [];
  for (const p of pares) { if (nomeDoNumero(p.foco) !== nome) break; seq.push(p); }
  seq.reverse(); // da mais antiga para a mais nova
  const pontos = [];
  const h = seq[0].foco.numero.hoje;
  if (!/^não/i.test(h) && numeroDe(h) != null) pontos.push({ v: String(h).trim().slice(0, 40), n: numeroDe(h) });
  for (const p of seq) if (p.medido != null && numeroDe(p.medido) != null) pontos.push({ v: String(p.medido).trim().slice(0, 40), n: numeroDe(p.medido) });
  const meta = pares[0].foco.numero.meta || "";
  if (pontos.length < 2) return null;
  // Para que lado é melhor, como na leitura: da primeira medida para a meta.
  const m = numeroDe(meta), i = pontos[0].n;
  const menor = m != null && m !== i ? m < i : m === 0 ? true : null;
  const melhor = (a, b) => (menor == null ? false : menor ? a < b : a > b);
  const naMeta = (x) => m != null && menor != null && (menor ? x <= m : x >= m);
  // Há quantas semanas o número não bate o melhor que já teve.
  let topo = 0;
  pontos.forEach((p, k) => { if (melhor(p.n, pontos[topo].n)) topo = k; });
  const parado = pontos.length - 1 - topo;
  const ult = pontos.length - 1;
  return { nome: pares[0].foco.numero.nome, meta, semanas: seq.length, pontos: pontos.map((p) => p.v), parado,
    meta_duas: ult >= 1 && naMeta(pontos[ult].n) && naMeta(pontos[ult - 1].n) };
}
export const evolucaoMd = (e) => `${e.pontos.join(" → ")}${e.meta ? ` (meta ${e.meta})` : ""}`;

// Firmar, ajustar, fazer menor ou trocar: o servidor decide, com o porquê. A IA não decide se o foco funcionou.
export const SEMANAS_SEM_ANDAR = 3; // 3 semanas seguidas sem o número melhorar (4 com o foco): trocar
export function recomendacaoDoFoco(leitura, ev) {
  if (!leitura) return null;
  const { tarefa, resultado } = leitura;
  if (resultado === "bateu") return ev?.meta_duas
    ? { acao: "trocar", porque: "porque o número ficou na meta duas semanas seguidas: o foco já cumpriu o papel, e a sua atenção rende mais em outro lugar." }
    : { acao: "firmar", porque: "porque bateu a meta agora: mais uma semana mostra se o resultado se segura." };
  if (ev && ev.parado >= SEMANAS_SEM_ANDAR) return { acao: "trocar",
    porque: `porque já são ${ev.parado + 1} semanas com o número sem melhorar (${evolucaoMd(ev)}): este foco não está mexendo no resultado.` };
  if (resultado === "andou") return { acao: "firmar", porque: "porque o número andou: no mesmo caminho, a meta fica mais perto." };
  if (tarefa === "feito" && (resultado === "parado" || resultado === "piorou"))
    return { acao: "ajustar", porque: "porque o combinado foi feito e o número não andou: a causa deve ser outra." };
  if (tarefa !== "feito") return { acao: "menor", porque: "porque o combinado não coube na semana: um passo menor tem mais chance de sair." };
  return { acao: "firmar", porque: resultado === "sem_medida"
    ? "porque sem o número não dá para julgar o foco: mais uma semana, agora com alguém medindo."
    : "porque esta foi a primeira medida: mais uma semana mostra para que lado o número vai." };
}

// A primeira pergunta da árvore, quando havia foco: é do portal, não da IA. Cada opção leva a um foco que a IA
// escreveu (f_firmar, f_ajustar, f_menor) ou às perguntas dela para trocar de foco. A recomendada vem do servidor.
export const EXTRAS = { firmar: "f_firmar", ajustar: "f_ajustar", menor: "f_menor" };
export function montaQ0(arvore, conf) {
  if (!arvore || !conf?.foco) return arvore;
  const bateu = conf.leitura?.resultado === "bateu";
  const ops = [
    { acao: "firmar", texto: "Firmar mais uma semana", leva_a: EXTRAS.firmar },
    { acao: "ajustar", texto: "Atacar outra causa", leva_a: EXTRAS.ajustar },
    { acao: "menor", texto: "Fazer menor: só o primeiro passo", leva_a: EXTRAS.menor },
    { acao: "trocar", texto: "Trocar de foco", leva_a: arvore.raiz },
  ].filter((o) => (!bateu || o.acao === "firmar" || o.acao === "trocar") && (arvore.focos[o.leva_a] || arvore.perguntas[o.leva_a]));
  // Os focos extras que ficaram sem opção (a meta foi batida) saem da árvore.
  const focos = Object.fromEntries(Object.entries(arvore.focos).filter(([id]) => !Object.values(EXTRAS).includes(id) || ops.some((o) => o.leva_a === id)));
  if (ops.length < 2) return { ...arvore, focos };
  const rec = conf.leitura?.recomendacao;
  return {
    ...arvore, focos, raiz: "portal",
    perguntas: { portal: {
      id: "portal", portal: true, pergunta: `O que fazer com o foco “${conf.foco.titulo}”?`,
      contexto: conf.leitura?.texto || "O dono não disse se o combinado foi feito.",
      evolucao: conf.leitura?.evolucao || null,
      opcoes: ops.map(({ acao, texto, leva_a }) => ({ texto, evidencia: "", recomenda: rec?.acao === acao ? rec.porque : "", leva_a })),
    }, ...arvore.perguntas },
  };
}
