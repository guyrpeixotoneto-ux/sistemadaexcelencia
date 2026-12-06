// A entrevista do Shepherd: o Começar em forma de conversa.
// O dono responde escrevendo ou falando; o Shepherd pergunta uma coisa por vez e, por trás,
// preenche o mesmo cérebro e o mesmo Marco Zero do formulário. Sem a chave da API, vale o formulário.
import { q } from "./db.js";
import { exige, limita } from "./auth.js";
import { iaLigada, entrevistaResponde } from "./ia.js";
import { CAMPOS, MINIMO, NAO_SEI } from "./conteudo.js";
import { MARCO, ENGRENAGENS, marcoCompleto, leMarco, ativaComeco } from "./motor.js";
import { leDiagnostico } from "./diagnostico.js";
import { arrumaTexto } from "./arquivoDiagnostico.js";

const DO_CEREBRO = new Set(CAMPOS.map((c) => c.id));
const DO_MARCO = new Set(MARCO.map((c) => c.id));
const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const MAX_MENSAGENS = 80;

// Os assuntos que o dono vê se completando ao lado da conversa.
export const ASSUNTOS = [
  { id: "empresa", titulo: "A empresa", campos: ["empresa", "o_que_fazemos"] },
  { id: "cliente", titulo: "O cliente e a promessa", campos: ["quem_servimos", "promessa"] },
  { id: "equipe", titulo: "A sua equipe", campos: ["cadeiras"] },
  { id: "escopo", titulo: "Por onde começar", campos: ["escopo"] },
  { id: "dor", titulo: "O problema que mais custa", campos: ["dor", "dor_numero"] },
  { id: "diagnostico", titulo: "O Diagnóstico da Excelência", opcional: true },
  { id: "processo", titulo: "A tarefa que mais piora o problema", campos: ["processo"] },
  { id: "reuniao", titulo: "A reunião semanal", campos: ["reuniao_dia", "reuniao_hora"] },
];

const tem = (v) => typeof v === "string" && v.trim() !== "";
const rotulo = (id) => CAMPOS.find((c) => c.id === id)?.rotulo || MARCO.find((c) => c.id === id)?.rotulo || id;

async function leTudo(licenca) {
  const [{ rows: [cer] }, marco, { rows: [ent] }] = await Promise.all([
    q("SELECT dados FROM cerebros WHERE licenca_id = $1", [licenca.id]),
    leMarco(licenca.id),
    q("SELECT mensagens FROM entrevistas WHERE licenca_id = $1", [licenca.id]),
  ]);
  const cerebro = cer?.dados || {};
  if (!tem(cerebro.empresa) && licenca.empresa) cerebro.empresa = licenca.empresa;
  return { cerebro, marco, mensagens: ent?.mensagens || [] };
}

// O que ainda falta para o Começar ficar feito: o básico do cérebro e o obrigatório do Marco Zero.
// "Não sei ainda" conta como respondido: a ovelha ajuda a definir depois.
const faltaDe = (cerebro, marco) => [
  ...MINIMO.filter((id) => !tem(cerebro[id])).map(rotulo),
  ...MARCO.filter((c) => c.obrigatorio && !tem(marco[c.id])).map((c) => c.rotulo),
];

function sabeDe(cerebro, marco) {
  const linhas = [];
  for (const [id, v] of Object.entries(cerebro)) if (tem(v)) linhas.push(`- ${rotulo(id)} (${id}): ${v.replace(/\n/g, " / ")}`);
  for (const c of MARCO) if (tem(marco[c.id])) linhas.push(`- ${c.rotulo} (${c.id}): ${marco[c.id]}`);
  if (marco.diagnostico_relatorio || Object.keys(marco.diagnostico || {}).length) {
    const pct = ENGRENAGENS.filter(([k]) => marco.diagnostico?.[k] != null).map(([k, n]) => `${n} ${marco.diagnostico[k]}%`).join(", ");
    linhas.push(`- Diagnóstico da Excelência: já enviado${marco.diagnostico_total != null ? ` (nota ${marco.diagnostico_total}/100)` : ""}${pct ? ` · ${pct}` : ""}. Não peça de novo.`);
  }
  return linhas.join("\n");
}

function assuntosDe(cerebro, marco) {
  return ASSUNTOS.map((a) => {
    if (a.id === "diagnostico") {
      const feito = !!(marco.diagnostico_relatorio || Object.keys(marco.diagnostico || {}).length);
      return { id: a.id, titulo: a.titulo, opcional: true, feito, resumo: feito ? (marco.diagnostico_total != null ? `Nota ${marco.diagnostico_total}/100${marco.diagnostico_estagio ? " · " + marco.diagnostico_estagio : ""}` : "Enviado") : "" };
    }
    const vals = a.campos.map((id) => (DO_MARCO.has(id) ? marco[id] : cerebro[id]));
    const feito = vals.every(tem);
    const primeiro = vals.find(tem) || "";
    const resumo = a.id === "equipe" ? (primeiro ? `${primeiro.split("\n").filter(Boolean).length} pessoa(s)` : "")
      : a.id === "reuniao" ? [marco.reuniao_dia, marco.reuniao_hora].filter(tem).join(", ")
      : a.id === "dor" ? [marco.dor, marco.dor_numero].filter(tem).join(" · ")
      : primeiro;
    return { id: a.id, titulo: a.titulo, feito, resumo: String(resumo).slice(0, 90) };
  });
}

const abertura = (licenca, cerebro) => {
  const nome = String(licenca.nome || "").trim().split(/\s+/)[0];
  const emp = tem(cerebro.empresa) ? cerebro.empresa.trim() : "";
  return `Oi${nome ? ", " + nome : ""}! Eu sou o Shepherd. Vou te fazer umas perguntas para entender ${emp ? "a " + emp : "a sua empresa"} e, com isso, montar com você o caminho até a excelência.

Leva poucos minutos: só o essencial. A cada duas semanas eu volto para conhecer melhor a empresa. Responda do jeito que vier, escrevendo ou falando. Dá para parar e continuar depois.

Para começar: ${emp ? `o que a ${emp} faz?` : "como a empresa se chama, e o que ela faz?"}`;
};

function estadoPublico(cerebro, marco, mensagens) {
  const falta = faltaDe(cerebro, marco.dados);
  return {
    ia: iaLigada(),
    mensagens: mensagens.map((m) => ({ papel: m.papel, texto: m.texto, pede_diagnostico: !!m.pede_diagnostico, diagnostico: !!m.diagnostico })),
    assuntos: assuntosDe(cerebro, marco.dados),
    falta: falta.length,
    feito: marco.feito,
  };
}

// Guarda o que o Shepherd entendeu nesta resposta, juntando com o que já havia.
function separaCampos(campos) {
  const cer = {}, mz = {};
  for (const [id, v] of Object.entries(campos || {})) {
    if (typeof v !== "string" || !v.trim()) continue;
    let val = v.trim();
    if (val.toUpperCase().startsWith("NÃO SEI")) val = NAO_SEI;
    if (id === "reuniao_dia") val = DIAS.find((d) => d.toLowerCase() === val.toLowerCase().replace("-feira", "").trim()) || val;
    if (DO_CEREBRO.has(id)) cer[id] = val.slice(0, 8000);
    else if (DO_MARCO.has(id)) mz[id] = val.slice(0, 2000);
  }
  return { cer, mz };
}

async function salvaCerebro(licencaId, dados) {
  await q(`INSERT INTO cerebros (licenca_id, dados) VALUES ($1, $2)
           ON CONFLICT (licenca_id) DO UPDATE SET dados = $2, atualizado_em = now()`, [licencaId, dados]);
}

async function salvaMarco(licencaId, dados, feito) {
  const { rows: [m] } = await q(
    `INSERT INTO marco_zero (licenca_id, dados, feito_em) VALUES ($1, $2, CASE WHEN $3 THEN now() END)
     ON CONFLICT (licenca_id) DO UPDATE SET dados = $2, atualizado_em = now(), feito_em = COALESCE(marco_zero.feito_em, CASE WHEN $3 THEN now() END)
     RETURNING feito_em`, [licencaId, dados, feito]);
  return m.feito_em;
}

const salvaConversa = (licencaId, mensagens, entrada = 0, saida = 0) => q(
  `INSERT INTO entrevistas (licenca_id, mensagens, tokens_entrada, tokens_saida) VALUES ($1, $2, $3, $4)
   ON CONFLICT (licenca_id) DO UPDATE SET mensagens = $2, tokens_entrada = entrevistas.tokens_entrada + $3,
     tokens_saida = entrevistas.tokens_saida + $4, atualizado_em = now()`,
  [licencaId, JSON.stringify(mensagens.slice(-MAX_MENSAGENS)), entrada, saida]);

// Guarda no cérebro e no Marco Zero o que o dono contou fora da entrevista (na passagem de ovelha).
export async function guardaCampos(licenca, campos) {
  const { cerebro, marco } = await leTudo(licenca);
  const { cer, mz } = separaCampos(campos);
  if (Object.keys(cer).length) await salvaCerebro(licenca.id, { ...cerebro, ...cer });
  if (Object.keys(mz).length) await salvaMarco(licenca.id, { ...marco.dados, ...mz }, false);
  return Object.keys(cer).length + Object.keys(mz).length;
}

export function rotasDaEntrevista(app, { assincrono, aoTerminar }) {
  app.get("/api/entrevista", exige, assincrono(async (req, res) => {
    const { cerebro, marco, mensagens } = await leTudo(req.licenca);
    // A primeira mensagem do Shepherd é fixa: abre a conversa na hora, sem esperar a IA.
    if (!mensagens.length && !marco.feito && iaLigada()) {
      mensagens.push({ papel: "shepherd", texto: abertura(req.licenca, cerebro), em: new Date().toISOString() });
      await salvaConversa(req.licenca.id, mensagens);
    }
    res.json(estadoPublico(cerebro, marco, mensagens));
  }));

  app.post("/api/entrevista", exige, assincrono(async (req, res) => {
    if (!iaLigada()) return res.status(503).json({ erro: "A conversa com o Shepherd ainda não está ligada. Use o formulário." });
    if (limita(`entrevista:${req.licenca.id}`, 20, 60e3)) return res.status(429).json({ erro: "Calma: espere um minuto e tente de novo." });
    const { cerebro, marco, mensagens } = await leTudo(req.licenca);
    if (marco.feito) return res.status(409).json({ erro: "A entrevista já terminou. Para corrigir algo, use Minha empresa." });
    const dados = { ...marco.dados };

    // O relatório do Diagnóstico, enviado no meio da conversa: guarda e conta ao Shepherd o que foi lido.
    const rel = typeof req.body?.diagnostico_relatorio === "string" ? arrumaTexto(req.body.diagnostico_relatorio) : "";
    let texto = String(req.body?.texto || "").trim().slice(0, 6000);
    let extra = "";
    if (rel) {
      const lido = leDiagnostico(rel);
      if (!Object.keys(lido.engrenagens).length) return res.status(422).json({ erro: "Não encontrei as porcentagens do Diagnóstico nesse arquivo." });
      dados.diagnostico_relatorio = rel;
      dados.diagnostico = { ...(dados.diagnostico || {}), ...lido.engrenagens };
      if (lido.total != null) dados.diagnostico_total = lido.total;
      if (lido.estagio) dados.diagnostico_estagio = lido.estagio.slice(0, 80);
      const pct = ENGRENAGENS.filter(([k]) => lido.engrenagens[k] != null).map(([k, n]) => `${n} ${lido.engrenagens[k]}%`).join(", ");
      texto = `Enviei o relatório do Diagnóstico${lido.total != null ? ` (nota ${lido.total}/100${lido.estagio ? " · " + lido.estagio : ""})` : ""}.`;
      extra = `[O portal leu o relatório: ${pct}. Comente em uma frase o ponto mais fraco e siga a entrevista.]`;
    }
    if (!texto) return res.status(400).json({ erro: "Escreva ou fale a sua resposta." });

    mensagens.push({ papel: "dono", texto, ...(extra ? { extra, diagnostico: true } : {}), em: new Date().toISOString() });
    const conversa = () => mensagens.slice(-40).map((m) => ({ papel: m.papel, texto: m.extra ? `${m.texto}\n${m.extra}` : m.texto }));
    const empresa = cerebro.empresa || req.licenca.empresa;

    let r;
    try {
      r = await entrevistaResponde({ empresa, sabe: sabeDe(cerebro, dados), falta: faltaDe(cerebro, dados), mensagens: conversa() });
    } catch (err) {
      console.error("entrevista:", err?.status || "", err?.message);
      if (rel) await salvaMarco(req.licenca.id, dados, false);
      await salvaConversa(req.licenca.id, mensagens);
      return res.status(502).json({ erro: "O Shepherd não conseguiu responder agora. A sua resposta ficou guardada: tente de novo em instantes." });
    }
    const { cer, mz } = separaCampos(r.campos);
    const novoCer = { ...cerebro, ...cer };
    Object.assign(dados, mz);
    let entrada = r.entrada, saida = r.saida, resposta = r;

    // Completou o que faltava, mas o Shepherd ainda perguntou algo? Pede o encerramento.
    const completo = !faltaDe(novoCer, dados).length && marcoCompleto(dados);
    if (completo && /\?|me diga|me conta/i.test(r.texto)) {
      try {
        const fim = await entrevistaResponde({ empresa, sabe: sabeDe(novoCer, dados), falta: [], mensagens: [...conversa(), { papel: "shepherd", texto: r.texto }, { papel: "dono", texto: "(Já tenho tudo o que é obrigatório. Encerre agora, sem perguntar mais nada.)" }] });
        resposta = fim; entrada += fim.entrada; saida += fim.saida;
      } catch { /* fica com a primeira resposta */ }
    }
    mensagens.push({ papel: "shepherd", texto: resposta.texto, ...(r.pedirDiagnostico && !dados.diagnostico_relatorio ? { pede_diagnostico: true } : {}), em: new Date().toISOString() });

    if (Object.keys(cer).length) await salvaCerebro(req.licenca.id, novoCer);
    const feitoEm = await salvaMarco(req.licenca.id, dados, completo);
    if (feitoEm) {
      await ativaComeco(req.licenca.id);
      // Terminada a entrevista, o Shepherd já começa a montar o Plano da Excelência.
      if (aoTerminar) await aoTerminar(req.licenca, req).catch((e) => console.error("plano:", e?.message));
    }
    await salvaConversa(req.licenca.id, mensagens, entrada, saida);
    res.json(estadoPublico(novoCer, { dados, feito: !!feitoEm }, mensagens));
  }));
}
