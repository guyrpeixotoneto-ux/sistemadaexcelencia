// Lê o resultado do Diagnóstico da Excelência e devolve a porcentagem de cada
// engrenagem, a nota geral e o estágio. Serve para o texto do e-mail do resultado
// ("Rotina 30%", "62/100", "Estágio: Em construção") e para o relatório completo
// salvo em PDF ("Rotina · A Rotina da Gestão está implantada... · 30%", "62 de 100").
// Aceita também os nomes que o portal usa (Tarefas do dia a dia, Conferência...).
// Usado no servidor (ao receber o arquivo e ao salvar) e no navegador.

const NOMES = {
  rotina: ["rotina", "rotinas", "tarefas do dia a dia"],
  equipe: ["equipe"],
  cliente: ["cliente", "clientes"],
  acoes: ["acoes", "combinados com dono e prazo", "combinados"],
  padrao: ["padrao", "padroes", "passo a passo"],
  auditoria: ["auditoria", "conferencia"],
  meta: ["meta", "metas"],
};

const limpa = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ /g, " ");

export function leDiagnostico(texto) {
  const t = limpa(texto);
  const engrenagens = {};
  for (const [k, nomes] of Object.entries(NOMES)) {
    // O nome e, sem nenhum número no meio, a porcentagem logo depois. No relatório
    // completo, entre os dois vem a frase da engrenagem (até 200 letras), por isso
    // o espaço de até 240. Um número no meio interrompe: a porcentagem não é dela.
    // Como o relatório repete cada porcentagem, vale a que mais aparece.
    const conta = new Map();
    for (const n of nomes) {
      const re = new RegExp(`(?:^|[^a-z])${n.replace(/ /g, "\\s+")}(?![a-z])[^0-9%]{0,240}?(\\d{1,3})(?:[.,]\\d+)?\\s*%`, "g");
      for (const m of t.matchAll(re)) {
        const v = Number(m[1]);
        if (v <= 100) conta.set(v, (conta.get(v) || 0) + 1);
      }
    }
    let melhor = null;
    for (const [v, c] of conta) if (melhor === null || c > conta.get(melhor)) melhor = v;
    if (melhor !== null) engrenagens[k] = melhor;
  }
  const tot = t.match(/(?:^|[^0-9])(\d{1,3})\s*(?:\/|de)\s*100(?![0-9])/);
  // O estágio é uma das faixas da régua do Diagnóstico; se vier outro nome, vale a linha.
  const est = t.match(new RegExp(`estagio\\s*:?\\s*(${ESTAGIOS.map(limpa).join("|")})`)) || t.match(/estagio\s*:\s*([^\n\r]{2,40})/);
  const estagio = est ? ESTAGIOS.find((e) => limpa(e) === est[1]) || String(texto).match(/Est[áa]gio\s*:\s*([^\n\r]{2,40})/i)?.[1].trim() || null : null;
  return {
    engrenagens,
    total: tot && Number(tot[1]) <= 100 ? Number(tot[1]) : null,
    estagio,
  };
}

const ESTAGIOS = ["Fundação", "Sincronização", "Tração", "Ritmo", "Excelência", "Referência"];
