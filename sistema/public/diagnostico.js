// Lê o e-mail do resultado do Diagnóstico da Excelência, colado pelo dono.
// O e-mail traz a nota geral ("62/100"), o estágio e a tabela
// "Engrenagem · Maturidade" (Rotina 42%, Equipe 55%...). Aceita também os
// nomes que o portal usa (Tarefas do dia a dia, Combinados com dono e prazo...).
// Usado no navegador (para preencher os campos) e no servidor (para guardar).

const NOMES = {
  rotina: ["rotina", "rotinas", "tarefas do dia a dia"],
  equipe: ["equipe"],
  cliente: ["cliente", "clientes"],
  acoes: ["acoes", "combinados com dono e prazo", "combinados"],
  padrao: ["padrao", "passo a passo"],
  auditoria: ["auditoria", "conferencia"],
  meta: ["meta", "metas"],
};

const limpa = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ /g, " ");

export function leDiagnostico(texto) {
  const t = limpa(texto);
  const engrenagens = {};
  for (const [k, nomes] of Object.entries(NOMES)) {
    for (const n of nomes) {
      // O nome, até 40 caracteres sem número no meio, e logo depois o número com %.
      const re = new RegExp(`(?:^|[^a-z])${n.replace(/ /g, "\\s+")}(?![a-z])[^0-9%]{0,40}?(\\d{1,3})(?:[.,]\\d+)?\\s*%`);
      const m = t.match(re);
      if (m && Number(m[1]) <= 100) { engrenagens[k] = Number(m[1]); break; }
    }
  }
  const tot = t.match(/(\d{1,3})\s*\/\s*100/);
  const est = String(texto || "").match(/Est[áa]gio\s*:?\s*([^\n\r]{2,60})/i);
  return {
    engrenagens,
    total: tot && Number(tot[1]) <= 100 ? Number(tot[1]) : null,
    estagio: est ? est[1].trim() : null,
  };
}
