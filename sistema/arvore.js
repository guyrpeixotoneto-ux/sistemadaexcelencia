// A Árvore de Decisão: o último passo da rodada. O Shepherd monta as perguntas e os focos possíveis;
// o dono vai tocando nas opções até o foco da semana. Aqui, só o que é regra: o que a IA devolveu
// vira uma árvore que sempre leva a um foco, sem volta e com no máximo 3 perguntas até ele.
// E a conferência do foco na semana seguinte: o número, a direção, a evolução e a recomendação.
// A IA interpreta; quem decide se o foco funcionou é o servidor, com o que o dono disse.
import { ORDEM } from "./perguntas.js";
import { estadoDaResposta } from "./acoes.js";
import { ENGRENAGENS as DO_METODO } from "./dependencias.js";

// O texto da IA, no tamanho máximo: corta na última palavra inteira, com reticências (nunca no meio da palavra).
const str = (v, max) => {
  if (typeof v !== "string") return "";
  const t = v.trim();
  if (t.length <= max) return t;
  const c = t.slice(0, max - 1), sp = c.lastIndexOf(" ");
  return (sp > max * 0.6 ? c.slice(0, sp) : c).replace(/[\s,;:.\-–—]+$/, "") + "…";
};
const lista = (v) => (Array.isArray(v) ? v : []);
export const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const MAX_PERGUNTAS = 3; // do começo até um foco

// "Dolly" → "dolly-padrao", "Shepherd" → "shepherd".
export const ovelhaDe = (nome) => {
  const t = semAcento(nome).split(/[^a-z]/)[0];
  return (t && ORDEM.find((s) => s === t || s.startsWith(t + "-"))) || null;
};
// Como no plano: só acompanha o foco a ovelha que já entrou no time. Senão, o Shepherd acompanha.
export const soDoTime = (f, ativas) => ({ ...f, ovelha: f.ovelha && ativas.has(f.ovelha) ? f.ovelha : "shepherd" });

// ---------- O Método: as sete engrenagens ----------
// Cada engrenagem do Motor da Excelência tem a sua ovelha, na ordem em que o Método monta.
// (A lista e os nomes são os de dependencias.js, a fonte do Método no portal.)
export const ENGRENAGENS = DO_METODO.filter((e) => e.slug.includes("-")).map((e) => ({ id: e.slug.split("-")[1], slug: e.slug, nome: e.engrenagem }));
export const NOME_ENGRENAGEM = Object.fromEntries(ENGRENAGENS.map((e) => [e.id, e.nome]));
// O nome de cada engrenagem como o dono vê no portal (o Começar, o plano). A IA lê esses nomes no plano e às vezes
// escreve a engrenagem assim: os dois nomes valem.
export const NOME_NO_PORTAL = { rotina: "Tarefas do dia a dia", equipe: "Equipe", cliente: "Cliente", acoes: "Combinados com dono e prazo", padrao: "Passo a passo", auditoria: "Conferência", meta: "Meta" };
// A IA às vezes escreve a engrenagem de outro jeito ("Gestão da Rotina", "Rotina (Aurora)"): vale se uma só aparecer no texto.
export const engrenagemDe = (t) => {
  const k = semAcento(t).replace(/[^a-z]/g, "");
  if (NOME_ENGRENAGEM[k]) return k;
  const nomes = (e) => [e.nome, NOME_NO_PORTAL[e.id]].filter(Boolean).map(semAcento);
  const achou = ENGRENAGENS.filter((e) => nomes(e).some((n) => new RegExp(`\\b${n}\\b`).test(semAcento(t))));
  if (achou.length === 1) return achou[0].id;
  // Mais de uma citada: vale a que está sozinha antes de um separador ("Rotina — passo a passo da abertura").
  const [antes, ...resto] = semAcento(t).split(/\s*[—–:(]\s*|\s+-\s+/);
  const abre = resto.length ? achou.filter((e) => nomes(e).some((n) => new RegExp(`\\b${n}\\b`).test(antes))) : [];
  return abre.length === 1 ? abre[0].id : null;
};
const ovelhaDaEngrenagem = (e) => ENGRENAGENS.find((x) => x.id === e)?.slug || null;
// A etapa da empresa: as engrenagens que já estão no time e a próxima. O Método monta uma de cada vez:
// um foco é de uma engrenagem já montada; a próxima só entra depois que a última montada pegou (o engate da
// ovelha dela), ou quando nenhuma está montada ainda. doFoco: a engrenagem do foco atual, que continua valendo
// para firmar, ajustar ou fazer menor (só para esses focos; a troca segue a etapa).
export function etapaDe(ativas, { engatada = true, doFoco = null } = {}) {
  const montadas = ENGRENAGENS.filter((e) => ativas.has(e.slug)).map((e) => e.id);
  const proxima = ENGRENAGENS.find((e) => !ativas.has(e.slug))?.id || null;
  const liberada = !!proxima && (engatada || !montadas.length);
  return { montadas, proxima, liberada, doFoco, permitidas: new Set([...montadas, ...(liberada ? [proxima] : [])]) };
}
export const etapaMd = (et) => `Engrenagens já montadas: ${et.montadas.map((e) => NOME_ENGRENAGEM[e]).join(", ") || "nenhuma ainda"}. ${!et.proxima ? "Todas as sete estão montadas."
  : et.liberada === false ? `A próxima a montar é ${NOME_ENGRENAGEM[et.proxima]}, mas ainda não está liberada: a engrenagem ${NOME_ENGRENAGEM[et.montadas.at(-1)]} ainda não pegou. Nenhum foco de ${NOME_ENGRENAGEM[et.proxima]} por enquanto.`
  : `A próxima a montar: ${NOME_ENGRENAGEM[et.proxima]} (liberada).`}${et.doFoco && !et.permitidas.has(et.doFoco) && NOME_ENGRENAGEM[et.doFoco]
  ? ` O foco atual é da engrenagem ${NOME_ENGRENAGEM[et.doFoco]}, que agora não está liberada: firmar, ajustar ou fazer menor ainda podem seguir nele, mas os focos de troca são de uma engrenagem já montada.` : ""}`;

// ---------- A direção do número: explícita, nunca suposta ----------
// "menor" (quanto menor, melhor), "maior" ou "faixa" (dentro de min e max). Sem direção, o portal não diz se andou.
export function direcaoDe(d, faixa = null) {
  const t = semAcento(typeof d === "object" ? d?.direcao : d);
  const dir = /^menor/.test(t) ? "menor" : /^maior/.test(t) ? "maior" : /^faixa/.test(t) ? "faixa" : null;
  if (dir !== "faixa") return dir ? { direcao: dir } : null;
  const f = typeof d === "object" && d?.min != null ? d : faixa || {};
  const min = Number(f.min), max = Number(f.max);
  return f.min != null && f.max != null && Number.isFinite(min) && Number.isFinite(max) && min <= max ? { direcao: "faixa", min, max } : null;
}
export const direcaoTexto = (d) => !d ? "" : d.direcao === "menor" ? "quanto menor, melhor" : d.direcao === "maior" ? "quanto maior, melhor" : `melhor entre ${d.min} e ${d.max}`;
// A resposta do dono à pergunta da direção (as opções de DIRECOES) vira a direção.
export const DIRECOES = ["Quanto menor, melhor", "Quanto maior, melhor", "Ficar dentro de uma faixa…"];
export function direcaoDaResposta(texto) {
  const t = semAcento(texto);
  if (/^quanto menor/.test(t)) return { direcao: "menor" };
  if (/^quanto maior/.test(t)) return { direcao: "maior" };
  if (/^ficar dentro/.test(t)) {
    const ns = numerosDe(texto).map((x) => x.n);
    return ns.length === 2 ? direcaoDe({ direcao: "faixa", min: Math.min(...ns), max: Math.max(...ns) }) : null;
  }
  return null;
}

export function normalizaFoco(f) {
  const titulo = str(f?.titulo, 160);
  if (!titulo) return null;
  const n = f.numero && typeof f.numero === "object" ? f.numero : {};
  const engrenagem = engrenagemDe(f.engrenagem);
  const med = n.medicao && typeof n.medicao === "object" ? n.medicao : null;
  const medicao = med && str(med.como, 240) ? { como: str(med.como, 240), quem: str(med.quem, 80), quando: str(med.quando, 80) } : null;
  return {
    titulo,
    engrenagem,
    // A engrenagem diz quem acompanha: a ovelha dela (se ainda não está no time, soDoTime passa para o Shepherd).
    ovelha: ovelhaDaEngrenagem(engrenagem) || ovelhaDe(f.ovelha),
    numero: str(n.nome, 120) ? {
      nome: str(n.nome, 120), hoje: str(n.hoje, 120) || "não é medido", meta: str(n.meta, 120), unidade: str(n.unidade, 20),
      direcao: direcaoDe(n.direcao, n.faixa), indicador: str(String(n.indicador ?? ""), 20), medicao,
    } : null,
    porque: lista(f.porque).map((x) => str(x, 240)).filter(Boolean).slice(0, 3),
    acoes: lista(f.acoes).map((a) => ({ texto: str(a?.texto, 240), quem: str(a?.quem, 80), ate: str(a?.ate, 60) })).filter((a) => a.texto).slice(0, 3),
  };
}

// max: quantas perguntas a árvore da IA pode ter (com a pergunta do portal na frente, uma a menos).
// extras: focos que ficam mesmo sem nenhuma opção da IA levando a eles (o portal liga na pergunta dele).
// etapa: as engrenagens permitidas (etapaDe): um foco de outra engrenagem, ou sem engrenagem, sai.
export function normalizaArvore(j, { max = MAX_PERGUNTAS, extras = [], etapa = null } = {}) {
  if (!j || typeof j !== "object") return null;
  const focos = {};
  for (const f of lista(j.focos)) {
    const id = str(f?.id, 20), n = normalizaFoco(f);
    if (!id || !n || focos[id] || Object.keys(focos).length >= 6 + extras.length) continue;
    // Firmar, ajustar ou fazer menor o foco atual: vale a engrenagem dele, mesmo fora da etapa.
    if (etapa && !etapa.permitidas.has(n.engrenagem) && !(extras.includes(id) && etapa.doFoco && etapa.doFoco === n.engrenagem)) continue;
    focos[id] = { id, ...n };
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
  // Com foco anterior, os focos de firmar, ajustar e fazer menor bastam: a árvore da IA (para quem troca de foco)
  // é a parte que pode faltar. Sem ela, quem quer trocar escreve com as palavras dele.
  const soExtras = () => {
    const ex = Object.fromEntries(extras.filter((id) => focos[id]).map((id) => [id, focos[id]]));
    return Object.keys(ex).length >= 2 ? { contexto: str(j.contexto, 240), raiz: null, perguntas: {}, focos: ex } : null;
  };
  if (!perguntas[raiz]) return soExtras();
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
  if (!vivas[raiz] || vivas[raiz].opcoes.length < 2) return soExtras();
  const usados = new Set(Object.values(vivas).flatMap((p) => p.opcoes.map((o) => o.leva_a)).filter((id) => focos[id]));
  for (const id of extras) usados.add(id);
  return {
    contexto: str(j.contexto, 240), raiz, perguntas: vivas,
    focos: Object.fromEntries(Object.entries(focos).filter(([id]) => usados.has(id))),
  };
}

// Por que a árvore da IA não serviu (para o log): sem isso, "fora do formato" não diz o que corrigir.
export function motivoArvore(j, { etapa = null, extras = [] } = {}) {
  if (!j || typeof j !== "object") return "a resposta não era um JSON de árvore";
  const fs = lista(j.focos), ps = lista(j.perguntas);
  const aceito = (f) => extras.includes(f.id) && etapa?.doFoco === normalizaFoco(f).engrenagem;
  const fora = fs.filter((f) => normalizaFoco(f) && etapa && !etapa.permitidas.has(normalizaFoco(f).engrenagem) && !aceito(f)).map((f) => `${f.id}:${f.engrenagem ?? "sem engrenagem"}`);
  return `${ps.length} perguntas, ${fs.length} focos (ids: ${fs.map((f) => f?.id).join(",") || "-"}); fora da etapa ou sem engrenagem válida: ${fora.join(", ") || "nenhum"}; a primeira pergunta tem ${lista(ps[0]?.opcoes).length} opções`;
}

// O caminho que o dono fez até o foco, como ele mostra: [{pergunta, resposta}].
export const normalizaCaminho = (c) => lista(c).slice(0, MAX_PERGUNTAS + 1)
  .map((x) => ({ pergunta: str(x?.pergunta, 200), resposta: str(x?.resposta, 300) })).filter((x) => x.pergunta && x.resposta);
// O dono seguiu a recomendação em cada pergunta do caminho? (fato para os padrões do dono)
export function seguiuRecomendacao(arvore, caminho) {
  const passos = caminho.map((c) => {
    const p = Object.values(arvore?.perguntas || {}).find((x) => x.pergunta === c.pergunta);
    const rec = p?.opcoes.find((o) => o.recomenda);
    return p && rec ? rec.texto === c.resposta : null;
  }).filter((x) => x !== null);
  return passos.length ? passos.every(Boolean) : null;
}

// O foco em texto, para a IA (na conversa, nas próximas árvores).
export const focoMd = (f) => `${f.titulo}${f.engrenagem ? ` · engrenagem: ${NOME_ENGRENAGEM[f.engrenagem]}` : ""}${f.numero ? ` · número: ${f.numero.nome}, hoje ${f.numero.hoje}${f.numero.meta ? `, meta ${f.numero.meta}` : ""}${f.numero.direcao ? ` (${direcaoTexto(f.numero.direcao)})` : ""}` : ""}${f.acoes?.length ? ` · ações: ${f.acoes.map((a) => `${a.texto}${a.quem ? ` (${a.quem}${a.ate ? `, ${a.ate}` : ""})` : ""}`).join("; ")}` : ""}`;

// ---------- O número que o dono escreveu ----------
// Todos os números de um texto, com a posição: "R$ 1.200,50", "11,5%", "9". Datas (12/11) não contam.
export function numerosDe(t) {
  const s = String(t ?? "").replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, (d) => " ".repeat(d.length));
  const l = [];
  for (const m of s.matchAll(/(R\$\s*)?(-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?)(\s*%)?/g)) {
    let txt = m[2], i = m.index, bruto = m[0].trim();
    // "8-12%", "15 - 20": o hífen depois de um número separa uma faixa, não é sinal de negativo.
    if (txt.startsWith("-") && !m[1] && /[\d%]\s*$/.test(s.slice(0, i))) { txt = txt.slice(1); i += 1; bruto = bruto.replace(/^-\s*/, ""); }
    let n = Number(txt.replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
    let fim = m.index + m[0].length;
    // "2,5 mil", "1,2 milhão": a escala escrita por extenso.
    const esc = m[3] ? null : /^\s*(mil|k|milh(?:ão|ao|ões|oes))\b/i.exec(s.slice(fim));
    if (esc) { n *= /^milh/i.test(esc[1]) ? 1e6 : 1e3; fim += esc[0].length; bruto = s.slice(i, fim).trim(); }
    if (Number.isFinite(n)) l.push({ n, bruto, i, fim });
  }
  return l;
}
// O primeiro número de um texto ou null.
export const numeroDe = (t) => numerosDe(t)[0]?.n ?? null;
// O "hoje" ou a meta que a IA escreveu: "de 15% para 10%" é 10%. Sem como decidir, o primeiro número.
export const valorDoTexto = (t) => interpretaNumero(t).valor ?? numeroDe(t);
// "Não é medido hoje": o "hoje" de um número que ninguém mede.
export const naoMedido = (hoje) => /^não/i.test(String(hoje || "").trim());
// O valor desta semana no que o dono escreveu. "caiu de 15% para 11%" é 11%. Quando não dá para ter certeza
// (dois números soltos, uma faixa), não escolhe: ambiguo, com os candidatos, para o dono confirmar.
const TRANSICAO = /^\s*(?:para|pra|p\/|→|->|=>|até|ate|a)\s*$/i;
// "de 1 manhã para 2 manhãs": até duas palavras de unidade antes do "para" contam, mas só depois de um "de"
// ("15 clientes a 20 minutos", "30 unidades a 15 reais" e "2 devolvidos para 10" continuam pedindo confirmação).
const TRANSICAO_COM_UNIDADE = /^\s*(?:\p{L}+\s+){1,2}(?:para|pra|p\/|→|->|=>)\s*$/iu;
const VERBO = /(?:caiu|baixou|desceu|subiu|aumentou|diminuiu|foi|ficou|fechou|deu|chegou|bateu|terminou|está|esta|estamos|tá|ta)\s+(?:para|pra|em|a|uns|umas|perto de|cerca de)?\s*$/i;
export function interpretaNumero(texto) {
  const s = String(texto ?? "");
  // A meta não é a medida da semana: "meta de 8%" fica de fora.
  const ns = numerosDe(s).filter((x) => !/(?:meta|objetivo|alvo)\s*(?:é|e|de|:|era)?\s*(?:de\s*)?$/i.test(s.slice(Math.max(0, x.i - 20), x.i)));
  const candidatos = [...new Map(ns.map((x) => [x.n, x.bruto])).values()].slice(0, 4);
  if (!ns.length) return { valor: null, ambiguo: false, candidatos: [] };
  if (new Set(ns.map((x) => x.n)).size === 1) return { valor: ns[0].n, texto: ns[0].bruto, ambiguo: false, candidatos };
  // "15% para 11%", "15 → 11": o número depois da seta é o de agora. Só vale se houver uma transição só.
  // "15-20": uma faixa, não a medida. O dono confirma qual é.
  if (ns.slice(1).some((x, k) => /^\s*-\s*$/.test(s.slice(ns[k].fim, x.i)))) return { valor: null, ambiguo: true, candidatos };
  const trans = ns.slice(1).filter((x, k) => TRANSICAO.test(s.slice(ns[k].fim, x.i))
    || (TRANSICAO_COM_UNIDADE.test(s.slice(ns[k].fim, x.i)) && /\bde\s*$/i.test(s.slice(0, ns[k].i))));
  if (trans.length === 1) return { valor: trans[0].n, texto: trans[0].bruto, ambiguo: false, candidatos };
  // "caiu para 11%", "ficou em 11%": um número só depois de um verbo de resultado.
  const verbo = ns.filter((x) => VERBO.test(s.slice(Math.max(0, x.i - 30), x.i)));
  if (verbo.length === 1 && !trans.length) return { valor: verbo[0].n, texto: verbo[0].bruto, ambiguo: false, candidatos };
  return { valor: null, ambiguo: true, candidatos };
}
// O valor de uma resposta guardada: o confirmado pelo dono, ou o lido do texto quando não há dúvida.
export const valorDaResposta = (r) => {
  if (!r || r.nao_sei) return null;
  if (r.valor != null && Number.isFinite(Number(r.valor))) return Number(r.valor);
  const i = interpretaNumero(r.texto);
  return i.ambiguo ? null : i.valor;
};
// Como o valor aparece para o dono: do jeito que ele escreveu ("11%"), se possível.
export const valorTexto = (r) => {
  const x = valorDaResposta(r);
  if (x == null) return null;
  const ns = numerosDe(r.texto);
  // Resposta curta com um número só ("4 encomendas"): do jeito que ele escreveu, com a unidade.
  if (ns.length === 1 && String(r.texto).trim().length <= 30) return String(r.texto).trim();
  return ns.find((c) => c.n === x)?.bruto || String(x);
};

// ---------- A rodada seguinte confere o foco ----------
// As perguntas do Shepherd na abertura: se o combinado foi feito (a tarefa), para que lado o número é melhor
// (só quando ainda não foi combinado) e qual foi o número (o resultado).
// feito: as opções de sempre das ações do plano (Feito, Em parte…, Não feito…). dir: a direção já combinada.
export function perguntasDoFoco(f, feito, dir = f.numero?.direcao) {
  const l = [{ id: "foco", agente: "shepherd", fase: "abre", tipo: "opcoes", opcoes: feito, prova: true, foco: f,
    texto: `O foco da semana passada foi “${f.titulo}”. Você fez o combinado?`,
    pergunte: `Na semana passada, o combinado era: ${f.titulo}. Foi feito?` }];
  const n = f.numero;
  if (n && !dir) l.push({ id: "foco_direcao", agente: "shepherd", fase: "abre", tipo: "opcoes", opcoes: DIRECOES, foco: f,
    texto: `Antes do número: em “${n.nome}”, o que é melhor? Sem isso combinado, eu não digo se o foco funcionou.`,
    pergunte: `Em “${n.nome}”, o que é melhor: quanto menor, quanto maior, ou ficar dentro de uma faixa?`,
    ajuda: "Na faixa, escreva os dois limites. Por exemplo: entre 8% e 12%." });
  if (n) l.push({ id: "foco_numero", agente: "shepherd", fase: "abre", tipo: "texto", foco: f, nao_sei_rotulo: "Não medi",
    texto: `E o número? ${n.nome}: ${naoMedido(n.hoje) ? "antes, não era medido" : `estava em ${n.hoje}`}${n.meta ? `, e a meta é ${n.meta}` : ""}. Quanto deu nesta semana?`,
    pergunte: `Quanto deu nesta semana: ${n.nome}?`,
    ajuda: "Só o número, do jeito que foi medido. Se ninguém mediu, toque em “Não medi”." });
  return l;
}

// Para que lado é melhor, sempre pela direção combinada. faixa: a distância até a faixa.
const distFaixa = (x, d) => (x < d.min ? d.min - x : x > d.max ? x - d.max : 0);
export const melhorQue = (d) => !d ? null : d.direcao === "menor" ? (a, b) => a < b : d.direcao === "maior" ? (a, b) => a > b : (a, b) => distFaixa(a, d) < distFaixa(b, d);
export function naMeta(x, d, meta) {
  if (!d) return false;
  if (d.direcao === "faixa") return distFaixa(x, d) === 0;
  const m = valorDoTexto(meta);
  return m != null && (d.direcao === "menor" ? x <= m : x >= m);
}

// Tarefa × resultado: o servidor compara os números; a IA não decide se o foco funcionou.
// fez: a resposta da primeira pergunta; medido: a do número ({texto, valor, nao_sei}) ou null; dir: a direção combinada.
// antes: a última medida do indicador ({valor, texto}). Compara com ela, e não com o "hoje" que a IA escreveu no foco.
export function leituraDoFoco(f, fez, medido, dir = f.numero?.direcao, antes = null) {
  if (!fez || fez.nao_sei) return null;
  const tarefa = estadoDaResposta(fez.texto) || "nao";
  const comoFoi = tarefa === "feito" ? "feita" : tarefa === "em_parte" ? "feita em parte" : "não feita";
  if (!f.numero) return { tarefa, resultado: null, texto: `Tarefa ${comoFoi}. Este foco não tinha número para conferir.` };
  if (!medido) return null; // ainda falta a pergunta do número
  const x = valorDaResposta(medido), valor = valorTexto(medido);
  const meta = f.numero.meta;
  if (x == null) return { tarefa, resultado: "sem_medida",
    texto: `Tarefa ${comoFoi}, mas sem o número não dá para saber se o foco funcionou. No fim da rodada, a gente combina quem mede, quando e como.` };
  const h = antes?.valor != null ? Number(antes.valor) : naoMedido(f.numero.hoje) ? null : valorDoTexto(f.numero.hoje);
  const hoje = antes?.valor != null ? String(antes.texto || antes.valor) : f.numero.hoje;
  const de = h == null ? null : x === h ? `continua em ${valor}` : `de ${hoje} para ${valor}`;
  // Sem a direção combinada, o portal mostra os números e não conclui.
  if (!dir) return { tarefa, resultado: "sem_direcao", de: hoje, para: valor,
    texto: `Tarefa ${comoFoi}. ${de ? `O número foi ${de}` : `Primeira medida: ${valor}`}, mas ainda não está combinado se, neste número, é melhor maior ou menor. Sem isso, eu não digo se andou.` };
  const bateu = naMeta(x, dir, meta);
  const alvo = dir.direcao === "faixa" ? `a faixa de ${dir.min} a ${dir.max}` : meta;
  if (h == null) return { tarefa, resultado: bateu ? "bateu" : "primeira", de: null, para: valor,
    texto: `Tarefa ${comoFoi}. Primeira medida: ${valor}.${bateu ? " Já está na meta." : alvo ? ` Agora dá para acompanhar até a meta: ${alvo}.` : " Agora dá para acompanhar."}` };
  const melhor = melhorQue(dir);
  const andou = melhor(x, h), piorou = melhor(h, x);
  const resultado = bateu ? "bateu" : andou ? "andou" : piorou ? "piorou" : "parado";
  const parte = tarefa === "em_parte";
  let texto;
  if (tarefa === "feito") texto = bateu && piorou ? `Tarefa feita. O número piorou, mas segue na meta: ${de}.`
    : bateu ? `Tarefa feita, e bateu a meta: ${de}.`
    : andou ? `Tarefa feita, e o número andou: ${de}.${alvo ? ` Falta chegar a ${alvo}.` : ""}`
    : piorou ? `Tarefa feita, mas o número piorou: ${de}. Fazer o combinado não bastou: no fim da rodada, vale olhar a causa de novo.`
    : `Tarefa feita, mas o número não andou: ${de}. Fazer o combinado não bastou: no fim da rodada, vale olhar a causa de novo.`;
  // Na meta sem ter andado ("continua em 2"): não diz que andou.
  else if (bateu && piorou) texto = `O número piorou, mas segue na meta (${de}), ${parte ? "com o combinado feito só em parte" : "sem o combinado feito"}.`;
  else if (bateu && !andou) texto = `O número está na meta (${de}), mesmo ${parte ? "com o combinado feito só em parte" : "sem o combinado feito"}. Vale entender o que segurou o resultado.`;
  else texto = bateu || andou ? `O número andou (${de}), mesmo ${parte ? "com o combinado feito só em parte" : "sem o combinado feito"}. Vale entender o que mudou.`
    : `O combinado ${parte ? "foi feito só em parte" : "não foi feito"}, e o número não andou (${de}). No fim da rodada, vale um foco menor, que caiba na semana.`;
  return { tarefa, resultado, de: hoje, para: valor, texto };
}

// ---------- A evolução do número e o que o portal recomenda ----------
// pontos: o histórico do indicador, da medida mais antiga para a mais nova ({valor, texto}), mesmo de semanas
// em que outro foco estava na frente: o número é da empresa, não do foco.
export function evolucaoDe(nome, pontos, dir, meta) {
  const ps = pontos.filter((p) => p.valor != null && Number.isFinite(Number(p.valor))).map((p) => ({ n: Number(p.valor), v: String(p.texto || p.valor).slice(0, 40) }));
  if (ps.length < 2) return null;
  const melhor = melhorQue(dir) || (() => false);
  // Há quantas medidas o número não bate o melhor que já teve.
  let topo = 0;
  ps.forEach((p, k) => { if (melhor(p.n, ps[topo].n)) topo = k; });
  const ult = ps.length - 1;
  return { nome, meta: dir?.direcao === "faixa" ? `${dir.min} a ${dir.max}` : meta || "", pontos: ps.map((p) => p.v),
    parado: dir ? ult - topo : 0, meta_duas: ult >= 1 && naMeta(ps[ult].n, dir, meta) && naMeta(ps[ult - 1].n, dir, meta) };
}
export const evolucaoMd = (e) => `${e.pontos.join(" → ")}${e.meta ? ` (meta ${e.meta})` : ""}`;

// Firmar, ajustar, fazer menor, medir ou trocar: o servidor decide, com o porquê e a regra do Método.
// Número parado não é motivo para trocar: primeiro se investiga a causa ou se muda a intervenção.
// critico: o número é o problema que mais custa (o do Marco Zero): insistir nele, mudando o jeito.
export const SEMANAS_SEM_ANDAR = 3;
// semMedida: há quantas rodadas seguidas (contando esta) o número não é medido.
export const SEMANAS_SEM_MEDIR = 2;
export function recomendacaoDoFoco(leitura, ev, { critico = false, semMedida = 0 } = {}) {
  if (!leitura) return null;
  const { tarefa, resultado } = leitura;
  const insistir = critico ? " Este é o problema que mais custa (o do Marco Zero): vale insistir nele, mudando o jeito, e não largar." : "";
  if (resultado === "sem_direcao") return { acao: "firmar",
    porque: "porque, sem combinar se o número é melhor maior ou menor, eu não julgo o foco: mais uma semana, com a direção combinada." };
  // Combinar como medir já foi tentado e não saiu: a medida que se combinou não cabe na rotina. Menor: uma coisa só.
  if (resultado === "sem_medida" && semMedida >= SEMANAS_SEM_MEDIR) return { acao: "menor",
    porque: `porque há ${semMedida} rodadas seguidas o número não é medido: o jeito de medir que se combinou não coube na rotina. Antes de qualquer outra coisa, uma medida menor: uma coisa só, que leve 1 minuto, feita por quem já está lá na hora.${insistir}` };
  if (resultado === "sem_medida") return { acao: "medir",
    porque: `porque, sem o número, não dá para julgar o foco: antes de mudar, combine quem mede, quando e como. Eu entrego a folha de medição.${insistir}` };
  if (resultado === "bateu") return ev?.meta_duas
    ? { acao: "trocar", porque: "porque o número ficou na meta duas semanas seguidas: o resultado se segurou. Pelo Método, agora é padronizar o que funcionou e levar a atenção para o próximo problema." }
    : { acao: "firmar", porque: "porque bateu a meta agora: pelo Método, mais uma semana mostra se o resultado se segura antes de virar padrão." };
  if (ev && ev.parado >= SEMANAS_SEM_ANDAR) {
    const ha = `há ${ev.parado} medidas o número não melhora (${evolucaoMd(ev)})`;
    return tarefa === "feito"
      ? { acao: "ajustar", porque: `porque ${ha}, mesmo com o combinado feito: a intervenção não está atacando a causa. Pelo Método, antes de trocar de foco, investigue outra causa.${insistir}` }
      : { acao: "menor", porque: `porque ${ha}, e o combinado não está saindo: a intervenção precisa caber na semana.${insistir}` };
  }
  if (resultado === "andou") return { acao: "firmar", porque: "porque o número andou: pelo Método, constância no mesmo foco até a meta." };
  if (tarefa === "feito" && (resultado === "parado" || resultado === "piorou"))
    return { acao: "ajustar", porque: `porque o combinado foi feito e o número não andou: a causa deve ser outra.${insistir}` };
  if (tarefa !== "feito") return { acao: "menor", porque: `porque o combinado não coube na semana: um passo menor tem mais chance de sair.${insistir}` };
  return { acao: "firmar", porque: "porque esta foi a primeira medida: mais uma semana mostra para que lado o número vai." };
}

// A primeira pergunta da árvore, quando havia foco: é do portal, não da IA. Cada opção leva a um foco que a IA
// escreveu (f_firmar, f_ajustar, f_menor) ou às perguntas dela para trocar de foco. A recomendada vem do servidor.
export const EXTRAS = { firmar: "f_firmar", ajustar: "f_ajustar", menor: "f_menor" };
export function montaQ0(arvore, conf) {
  if (!arvore || !conf?.foco) return arvore;
  const r = conf.leitura?.resultado;
  const bateu = r === "bateu";
  const ops = [
    r === "sem_medida" ? { acao: "medir", texto: "Firmar e combinar como medir", leva_a: EXTRAS.firmar } : { acao: "firmar", texto: "Firmar mais uma semana", leva_a: EXTRAS.firmar },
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
      opcoes: ops.map(({ acao, texto, leva_a }) => ({ acao, texto, evidencia: "", recomenda: rec?.acao === acao ? rec.porque : "", leva_a })),
    }, ...arvore.perguntas },
  };
}
