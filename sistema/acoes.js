// As ações do Plano da Excelência no dia a dia: o prazo de cada uma, se foi feita e se atrasou.
// O dono marca a ação como feita (no plano, na página da ovelha ou na rodada); a rodada da semana
// também marca, pela resposta. A marca guarda o texto da ação: se o plano mudar e a ação daquele
// lugar for outra, a marca antiga não vale para ela.

import { q } from "./db.js";

export const hojeSP = (agora = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isoDe = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

// O prazo: a última data (dd/mm) escrita em "até quando"; sem data, o domingo da semana da ação.
export function prazoDe(a, inicioSemana) {
  const ini = isoDe(inicioSemana);
  const datas = [...String(a.ate || "").matchAll(/\b(\d{1,2})\/(\d{1,2})\b/g)];
  const ult = datas.at(-1);
  if (ult) {
    const dia = +ult[1], mes = +ult[2];
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) {
      let ano = +ini.slice(0, 4);
      // O plano pode virar o ano: uma data de janeiro numa semana de dezembro é do ano seguinte.
      if (mes < +ini.slice(5, 7) - 6) ano++;
      else if (mes > +ini.slice(5, 7) + 6) ano--;
      return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    }
  }
  return somaDias(ini, 6);
}

// A semana com a data de começo tirada do começo do plano (a gravada nas semanas pode ter ficado
// para trás se o começo do plano mudou): prazos e "atrasada" sempre batem com a semana do plano.
export const naData = (s, inicioPlano) => (s && inicioPlano ? { ...s, inicio: somaDias(isoDe(inicioPlano), 7 * (s.semana - 1)) } : s);

export const ESTADOS = { feito: "Feito", em_parte: "Em parte", nao: "Não feito" };
// A resposta da rodada ("Feito", "Em parte: ...", "Não feito: ...") vira a marca da ação.
export const estadoDaResposta = (texto) => (/^Feito/i.test(texto) ? "feito" : /^Em parte/i.test(texto) ? "em_parte" : /^Não feito/i.test(texto) ? "nao" : null);

// A ação com o prazo, a marca (se ainda vale) e se atrasou.
export function comEstado(a, s, marcas = {}, hoje = hojeSP()) {
  const m = marcas[a.id];
  const estado = m && m.texto === a.texto ? m.estado : null;
  const prazo = prazoDe(a, s.inicio);
  return { ...a, prazo, estado, marcada_em: estado ? m.em : null, atrasada: estado !== "feito" && prazo < hoje };
}

// A semana do dono, para o Painel e o e-mail de segunda: o foco e as ações desta semana do plano,
// e as que ficaram para trás (de semanas anteriores, sem a marca de feito e com o prazo vencido).
export function semanaDoDono(pl, hoje = hojeSP()) {
  const semanas = (pl?.dados?.semanas || []).map((s) => naData(s, pl.inicio));
  if (!semanas.length) return null;
  const n = Math.floor((Date.parse(hoje) - Date.parse(isoDe(pl.inicio))) / (7 * 864e5)) + 1;
  const com = (s) => s.acoes.map((a) => ({ ...comEstado(a, s, pl.marcas || {}, hoje), ovelha: a.ovelha || s.ovelha, semana: s.semana }));
  // Antes de o plano começar (aprovado no meio da semana, começa na segunda), mostra a semana 1.
  const agora = semanas.find((s) => s.semana === (n < 1 ? 1 : n));
  return {
    semana: n, total: semanas.length, inicio: isoDe(pl.inicio), antes: n < 1, foco: agora?.foco || null,
    acoes: agora ? com(agora) : [],
    atrasadas: semanas.filter((s) => s.semana < n).flatMap(com).filter((a) => a.atrasada),
    por_ovelha: porOvelha(semanas.flatMap(com), semanas, n),
  };
}

// O plano, ovelha por ovelha: as semanas de cada uma (as da parte dela no plano), quantas ações
// dela já foram feitas e em que pé ela está: "pronta", "agora", "atras" (tem ação vencida sem
// a marca de feito), "depois" (as semanas dela ainda não chegaram) ou "em_dia".
export function porOvelha(todas, semanas, n) {
  const fases = {};
  const poe = (slug, sem) => { if (!slug) return; const f = (fases[slug] ||= { de: sem, ate: sem }); f.de = Math.min(f.de, sem); f.ate = Math.max(f.ate, sem); };
  semanas.forEach((s) => poe(s.ovelha, s.semana));
  todas.forEach((a) => { if (!fases[a.ovelha]) poe(a.ovelha, a.semana); });
  const inicioDe = (sem) => semanas.find((s) => s.semana === sem)?.inicio || null;
  return Object.entries(fases).sort((a, b) => a[1].de - b[1].de || a[1].ate - b[1].ate).map(([ovelha, f]) => {
    const minhas = todas.filter((a) => a.ovelha === ovelha);
    const feitas = minhas.filter((a) => a.estado === "feito").length;
    const atrasadas = minhas.filter((a) => a.atrasada).length;
    const estado = atrasadas ? "atras" : n < f.de ? "depois" : n <= f.ate ? "agora" : feitas === minhas.length ? "pronta" : "em_dia";
    return { ovelha, de: f.de, ate: f.ate, inicio: inicioDe(f.de), total: minhas.length, feitas, atrasadas, estado };
  });
}

// Marca (ou desmarca, com estado null) uma ação do plano. Usada pelo plano e pela rodada.
export async function marcaAcao(licencaId, a, estado) {
  if (estado) await q("UPDATE planos SET marcas = marcas || $2::jsonb WHERE licenca_id = $1", [licencaId, JSON.stringify({ [a.id]: { estado, em: new Date().toISOString(), texto: a.texto } })]);
  else await q("UPDATE planos SET marcas = marcas - $2::text WHERE licenca_id = $1", [licencaId, a.id]);
}
