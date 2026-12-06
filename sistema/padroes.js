// Os padrões do dono ao longo das semanas: só fatos que o portal registrou, com as semanas que mostram cada um.
// Nada de traço de personalidade: o que se repete (cumpre o combinado? mede? segue a recomendação? troca de foco?
// fecha a rodada no dia?). O Shepherd usa isso para calibrar a recomendação; nunca para julgar o dono.
// Um padrão só aparece com pelo menos MINIMO semanas de dado sobre ele.
export const MINIMO = 3;
const br = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

// semanas: da mais antiga para a mais nova, uma por rodada fechada:
// { semana: "2026-11-16", atrasada, tarefa: "feito"|"em_parte"|"nao"|null, mediu: true|false|null,
//   trocou: true|false|null, seguiu: true|false|null, nao_sei: n, perguntas: n }
export function padroesDoDono(semanas) {
  const ult = semanas.slice(-6); // as últimas seis semanas: o que é de agora
  const l = [];
  const conta = (campo, valor) => {
    const com = ult.filter((s) => s[campo] !== null && s[campo] !== undefined);
    return { n: com.length, sim: com.filter((s) => s[campo] === valor), com };
  };
  const quais = (xs) => xs.map((s) => br(s.semana)).join(", ");

  const t = conta("tarefa", "feito");
  if (t.n >= MINIMO) {
    const nao = t.com.filter((s) => s.tarefa !== "feito");
    if (t.sim.length / t.n >= 0.75) l.push({ id: "cumpre", texto: `Cumpriu o combinado do foco em ${t.sim.length} de ${t.n} semanas.`, semanas: t.sim.map((s) => s.semana) });
    else if (nao.length / t.n >= 0.5) l.push({ id: "nao_cumpre", texto: `O combinado do foco não saiu inteiro em ${nao.length} de ${t.n} semanas (${quais(nao)}): o combinado pode estar maior do que cabe na semana.`, semanas: nao.map((s) => s.semana) });
  }
  const m = conta("mediu", false);
  if (m.n >= MINIMO && m.sim.length / m.n >= 0.5) l.push({ id: "nao_mede", texto: `Não mediu o número do foco em ${m.sim.length} de ${m.n} semanas (${quais(m.sim)}).`, semanas: m.sim.map((s) => s.semana) });
  const tr = conta("trocou", true);
  if (tr.n >= MINIMO && tr.sim.length / tr.n >= 0.5) l.push({ id: "troca", texto: `Trocou o número do foco em ${tr.sim.length} de ${tr.n} escolhas (${quais(tr.sim)}): pouco tempo para um foco mostrar resultado.`, semanas: tr.sim.map((s) => s.semana) });
  const sg = conta("seguiu", true);
  if (sg.n >= MINIMO) {
    const nao = sg.com.filter((s) => s.seguiu === false);
    if (nao.length / sg.n >= 0.5) l.push({ id: "decide_diferente", texto: `Escolheu um caminho diferente do recomendado em ${nao.length} de ${sg.n} árvores (${quais(nao)}): vale entender o que ele vê que a recomendação não viu.`, semanas: nao.map((s) => s.semana) });
    else if (sg.sim.length === sg.n) l.push({ id: "segue", texto: `Seguiu a recomendação nas ${sg.n} últimas árvores.`, semanas: sg.sim.map((s) => s.semana) });
  }
  const at = conta("atrasada", true);
  if (at.n >= MINIMO && at.sim.length / at.n >= 0.5) l.push({ id: "atrasa", texto: `Fechou a rodada depois da semana dela em ${at.sim.length} de ${at.n} semanas (${quais(at.sim)}).`, semanas: at.sim.map((s) => s.semana) });
  const ns = ult.filter((s) => s.perguntas > 0);
  const muitos = ns.filter((s) => s.nao_sei / s.perguntas >= 0.3);
  if (ns.length >= MINIMO && muitos.length / ns.length >= 0.5) l.push({ id: "nao_sabe", texto: `Respondeu “Não sei” em pelo menos 30% das perguntas em ${muitos.length} de ${ns.length} rodadas (${quais(muitos)}): a informação está com outras pessoas.`, semanas: muitos.map((s) => s.semana) });
  return l;
}

export const padroesMd = (l) => l.map((p) => `- ${p.texto}`).join("\n");
