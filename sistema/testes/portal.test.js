// Testes do portal. Os de conteúdo rodam sempre; os de API pedem um Postgres
// de teste em DATABASE_URL (o banco é limpo no começo).
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
// O e-mail do resultado do Diagnóstico da Excelência (enviado pelo Cloone), como fica ao copiar o texto.
const EMAIL_DIAGNOSTICO = `Diagnóstico da Excelência
Resultado da avaliação — Padaria Trigo
Olá, Rita! Aqui está o resultado da sua avaliação.
62/100
Diagnóstico da Excelência
Estágio: Sincronização
Engrenagem\tMaturidade
Rotina\t30%
Equipe\t55%
Cliente\t71%
Ações\t48%
Padrão\t22%
Auditoria\t35%
Meta\t60%
Conhecer o livro No Ritmo da Excelência
Você recebeu este e-mail porque solicitou o resultado do Diagnóstico da Excelência.`;

// O relatório completo do Diagnóstico salvo em PDF (feito com o mesmo texto da página do Cloone).
const pdfDoRelatorio = () => import("node:fs/promises").then((fs) => fs.readFile(new URL("./relatorio-diagnostico.pdf", import.meta.url)));

// A árvore que a IA simulada devolve: com uma opção quebrada, uma que volta, duas recomendações
// na mesma pergunta e um foco solto. O portal tem que limpar tudo isso.
const ARVORE_DA_IA = {
  contexto: "A perda de pão travou.",
  perguntas: [
    { id: "p1", pergunta: "Qual é a sua maior prioridade nesta semana?", opcoes: [
      { texto: "Perda de pão", evidencia: "4,1% (Minha empresa)", recomenda: "porque é o que mais custa", leva_a: "p2" },
      { texto: "Equipe", evidencia: "", recomenda: "porque também", leva_a: "f2" },
      { texto: "Quebrada", leva_a: "p9" }] },
    { id: "p2", pergunta: "Onde sobra?", opcoes: [{ texto: "Tarde", leva_a: "f1" }, { texto: "Volta", leva_a: "p1" }] },
  ],
  focos: [
    { id: "f1", titulo: "Cortar a sobra da tarde", engrenagem: "Cliente", numero: { nome: "Sobra", hoje: "4,1%", meta: "3%", direcao: "menor" }, porque: ["a"], acoes: [{ texto: "Anotar", quem: "Rita", ate: "segunda" }] },
    { id: "f2", titulo: "Montar a escala", engrenagem: "Equipe" },
    { id: "f3", titulo: "Solto" },
  ],
};

process.env.IA_ESPERA_MS = "5"; // as novas tentativas da IA, sem esperar
import { normalizaArvore, normalizaFoco, ovelhaDe, soDoTime, MAX_PERGUNTAS, perguntasDoFoco, leituraDoFoco, numeroDe, evolucaoDe, recomendacaoDoFoco, montaQ0, EXTRAS,
  interpretaNumero, direcaoDaResposta, etapaDe, seguiuRecomendacao, engrenagemDe, naMeta } from "../arvore.js";
import { padroesDoDono } from "../padroes.js";
import { separaJson } from "../ia.js";
import { carregaTudo, cerebroMd, pendentes, etapas, CAMPOS, PACOTE, MATERIAIS, MINIMO, NAO_SEI } from "../conteudo.js";

describe("a Árvore de Decisão", () => {
  test("o que a IA manda vira uma árvore que sempre chega a um foco", () => {
    const a = normalizaArvore(structuredClone(ARVORE_DA_IA));
    assert.equal(a.raiz, "p1");
    assert.deepEqual(a.perguntas.p1.opcoes.map((o) => o.leva_a), ["p2", "f2"]); // a quebrada sai
    assert.deepEqual(a.perguntas.p2.opcoes.map((o) => o.leva_a), ["f1"]); // a que volta sai
    assert.equal(a.perguntas.p1.opcoes.filter((o) => o.recomenda).length, 1); // uma recomendação por pergunta
    assert.deepEqual(Object.keys(a.focos).sort(), ["f1", "f2"]); // o foco solto sai
    assert.equal(a.focos.f2.numero, null);
    assert.equal(ovelhaDe("Estrela"), "estrela-meta");
    assert.equal(ovelhaDe("Shepherd"), "shepherd");
    assert.equal(ovelhaDe("Fulana"), null);
    assert.equal(soDoTime({ titulo: "x", ovelha: "dolly-padrao" }, new Set(["shepherd", "aurora-rotina"])).ovelha, "shepherd");
  });
  test("no máximo 3 perguntas até o foco, e a primeira com pelo menos 2 opções", () => {
    const fundo = { perguntas: [1, 2, 3, 4].map((n) => ({ id: `p${n}`, pergunta: `P${n}`, opcoes: [{ texto: "a", leva_a: n < 4 ? `p${n + 1}` : "f1" }, { texto: "b", leva_a: "f2" }] })),
      focos: [{ id: "f1", titulo: "Fundo" }, { id: "f2", titulo: "Raso" }] };
    const a = normalizaArvore(fundo);
    assert.equal(MAX_PERGUNTAS, 3);
    assert.deepEqual(Object.keys(a.perguntas).sort(), ["p1", "p2", "p3"]);
    assert.deepEqual(a.perguntas.p3.opcoes.map((o) => o.leva_a), ["f2"]);
    assert.equal(a.focos.f1, undefined);
    assert.equal(normalizaArvore({ perguntas: [{ id: "p1", pergunta: "?", opcoes: [{ texto: "a", leva_a: "f1" }] }], focos: [{ id: "f1", titulo: "x" }] }), null);
    assert.equal(normalizaArvore(null), null);
  });
});

describe("a rodada seguinte confere o foco", () => {
  const MENOR = { direcao: "menor" };
  const foco = { titulo: "Cortar a sobra da tarde", numero: { nome: "Sobra do pão às 19h", hoje: "15%", meta: "8%", direcao: MENOR } };
  const lei = (fez, medido, f = foco, dir = f.numero.direcao) => leituraDoFoco(f, { texto: fez }, medido === null ? { nao_sei: true } : typeof medido === "object" ? medido : { texto: medido }, dir);
  test("o bloco json da entrevista nunca aparece para o dono, mesmo sem a cerca de fechamento", () => {
    const f = "```";
    assert.deepEqual(separaJson("Oi, tudo bem?\n\n" + f + "json\n{\"campos\":{\"escopo\":\"pão\"}}"), { texto: "Oi, tudo bem?", json: { campos: { escopo: "pão" } } });
    assert.deepEqual(separaJson("Oi.\n" + f + "json\n{\"a\":1}\n" + f), { texto: "Oi.", json: { a: 1 } });
    const cortado = separaJson("Oi.\n" + f + "json\n{\"campos\":{\"esc");
    assert.equal(cortado.texto, "Oi."); assert.equal(cortado.json, null);
  });

  test("as perguntas da abertura: a tarefa, a direção (só se não foi combinada) e o número", () => {
    const ps = perguntasDoFoco(foco, ["Feito", "Em parte…", "Não feito…"]);
    assert.deepEqual(ps.map((p) => [p.id, p.agente, p.fase, p.tipo]), [["foco", "shepherd", "abre", "opcoes"], ["foco_numero", "shepherd", "abre", "texto"]]);
    assert.equal(ps[0].texto, "O foco da semana passada foi “Cortar a sobra da tarde”. Você fez o combinado?");
    assert.equal(ps[0].prova, true);
    assert.equal(ps[1].texto, "E o número? Sobra do pão às 19h: estava em 15%, e a meta é 8%. Quanto deu nesta semana?");
    assert.equal(ps[1].nao_sei_rotulo, "Não medi");
    assert.equal(perguntasDoFoco({ titulo: "Sem número", numero: null }, []).length, 1);
    // Sem a direção combinada, o Shepherd pergunta antes do número.
    const sem = perguntasDoFoco(foco, [], null);
    assert.deepEqual(sem.map((p) => p.id), ["foco", "foco_direcao", "foco_numero"]);
    assert.deepEqual(sem[1].opcoes, ["Quanto menor, melhor", "Quanto maior, melhor", "Ficar dentro de uma faixa…"]);
    assert.deepEqual(direcaoDaResposta("Ficar dentro de uma faixa: entre 8% e 12%"), { direcao: "faixa", min: 8, max: 12 });
    assert.equal(direcaoDaResposta("Ficar dentro de uma faixa: uns 10"), null); // faixa sem os dois limites não vale
    assert.deepEqual(direcaoDaResposta("Quanto maior, melhor"), { direcao: "maior" });
  });
  test("o número desta semana no que o dono escreveu, e a dúvida vira pergunta", () => {
    const v = (t) => interpretaNumero(t);
    assert.equal(v("caiu de 15% para 11%").valor, 11);
    assert.equal(v("de 15% pra 11%, a meta é 8%").valor, 11);
    assert.equal(v("15% → 11%").valor, 11);
    assert.equal(v("subiu de 1 manhã para 2 manhãs").valor, 2); // a unidade entre o número e o "para"
    assert.equal(v("eram 3 dias e agora 2").ambiguo, true);
    // Unidade antes do "para" só vale depois de um "de": preço, hora e contagens soltas continuam perguntando.
    for (const t of ["15 clientes a 20 minutos", "vendi 30 unidades a 15 reais", "atendi 20 pessoas até 10h", "8 pedidos e 2 devolvidos para 10"]) assert.equal(v(t).ambiguo, true, t);
    assert.equal(v("ficou em 11%").valor, 11);
    assert.equal(v("caiu para 11% (era 15%)").valor, 11);
    assert.equal(v("dia 12/11 deu 11%").valor, 11); // a data não é número
    assert.equal(v("R$ 1.200,50").valor, 1200.5);
    assert.deepEqual([v("15 e 11").ambiguo, v("15 e 11").candidatos], [true, ["15", "11"]]);
    assert.equal(v("semana 2: 11%").ambiguo, true);
    assert.equal(v("entre 10 e 12").ambiguo, true);
    assert.equal(v("não medi").valor, null);
    // Faixa com hífen não é número negativo; "mil" e "milhão" são a escala.
    assert.deepEqual([v("deu 15-20 pedidos").ambiguo, v("deu 15-20 pedidos").candidatos], [true, ["15", "20"]]);
    assert.deepEqual(direcaoDaResposta("Ficar dentro de uma faixa…: 8-12%"), { direcao: "faixa", min: 8, max: 12 });
    assert.equal(v("margem de -2% para 1%").valor, 1);
    assert.equal(v("-3%").valor, -3);
    assert.deepEqual([v("2,5 mil").valor, v("1,2 milhão").valor, v("R$ 2.500").valor], [2500, 1200000, 2500]);
    // A leitura usa o número de agora (11%), não o de antes (15%); e o número que o dono confirmou.
    assert.equal(lei("Feito", "caiu de 15% para 11%").texto, "Tarefa feita, e o número andou: de 15% para 11%. Falta chegar a 8%.");
    assert.equal(lei("Feito", "15 e 11").resultado, "sem_medida"); // sem confirmar, não conclui
    assert.equal(lei("Feito", { texto: "15 e 11", valor: "11" }).texto, "Tarefa feita, e o número andou: de 15% para 11. Falta chegar a 8%.");
  });
  test("tarefa × resultado, sempre pela direção combinada", () => {
    assert.deepEqual([numeroDe("R$ 1.200,50"), numeroDe("11,5%"), numeroDe("uns 9 itens"), numeroDe("não sei")], [1200.5, 11.5, 9, null]);
    assert.equal(lei("Feito", "11%").texto, "Tarefa feita, e o número andou: de 15% para 11%. Falta chegar a 8%.");
    assert.equal(lei("Feito", "7%").resultado, "bateu");
    assert.equal(lei("Feito", "15%").texto, "Tarefa feita, mas o número não andou: continua em 15%. Fazer o combinado não bastou: no fim da rodada, vale olhar a causa de novo.");
    assert.equal(lei("Feito", "18%").resultado, "piorou");
    { // na meta, mas piorou: avisa
      const f3 = { ...foco, numero: { ...foco.numero, hoje: "3", meta: "1", direcao: { direcao: "maior" } } };
      assert.equal(lei("Feito", "2", f3).texto, "Tarefa feita. O número piorou, mas segue na meta: de 3 para 2.");
    }
    { // já na meta e parado, com o combinado feito em parte: não diz que andou
      const f2 = { ...foco, numero: { ...foco.numero, hoje: "2", meta: "1", direcao: { direcao: "maior" } } };
      assert.equal(lei("Em parte: faltou a foto", "2", f2).texto, "O número está na meta (continua em 2), mesmo com o combinado feito só em parte. Vale entender o que segurou o resultado.");
    }
    assert.equal(lei("Não feito: faltou gente", "11%").texto, "O número andou (de 15% para 11%), mesmo sem o combinado feito. Vale entender o que mudou.");
    assert.equal(lei("Em parte: só na segunda", "16%").texto, "O combinado foi feito só em parte, e o número não andou (de 15% para 16%). No fim da rodada, vale um foco menor, que caiba na semana.");
    assert.equal(lei("Feito", null).resultado, "sem_medida");
    assert.equal(lei("Feito", "dei uma olhada").resultado, "sem_medida");
    // A direção vem do que foi combinado, não da meta: sem ela, o portal não diz se andou.
    assert.equal(lei("Feito", "11%", foco, null).resultado, "sem_direcao");
    assert.match(lei("Feito", "11%", foco, null).texto, /ainda não está combinado se, neste número, é melhor maior ou menor/);
    const maior = { titulo: "x", numero: { nome: "Venda", hoje: "15%", meta: "20%" } };
    assert.equal(lei("Feito", "11%", maior, { direcao: "maior" }).resultado, "piorou"); // a mesma conta, ao contrário
    // Faixa: dentro dela é meta; mais perto dela é andar.
    const faixa = { direcao: "faixa", min: 8, max: 12 };
    assert.equal(lei("Feito", "10%", foco, faixa).resultado, "bateu");
    assert.equal(lei("Feito", "13%", foco, faixa).resultado, "andou");
    assert.equal(lei("Feito", "4%", foco, faixa).resultado, "piorou"); // de 3 pontos acima da faixa para 4 abaixo
    // Maior é melhor, e a primeira medida de um número que não era medido.
    const cot = (hoje, meta) => ({ titulo: "x", numero: { nome: "Cotações", hoje, meta, direcao: { direcao: "maior" } } });
    assert.equal(lei("Feito", "2", cot("0", "2")).resultado, "bateu");
    assert.equal(lei("Feito", "1", cot("0", "2")).resultado, "andou");
    assert.equal(lei("Feito", "5", { titulo: "x", numero: { nome: "Fora do caderno", hoje: "não é medido", meta: "0", direcao: MENOR } }).texto, "Tarefa feita. Primeira medida: 5. Agora dá para acompanhar até a meta: 0.");
    // A meta escrita como transição vale pelo número de chegada.
    assert.equal(naMeta(14, MENOR, "de 15% para 10%"), false);
    assert.equal(naMeta(9, MENOR, "de 15% para 10%"), true);
    // A comparação é com a última medida do indicador, não com o "hoje" que a IA copiou no foco.
    const l2 = leituraDoFoco(foco, { texto: "Feito" }, { texto: "12%" }, MENOR, { valor: 11, texto: "11%" });
    assert.deepEqual([l2.resultado, l2.de], ["piorou", "11%"]);
    assert.equal(leituraDoFoco(foco, { texto: "Feito" }, null), null); // ainda falta o número
    assert.equal(leituraDoFoco({ titulo: "x", numero: null }, { texto: "Feito" }, null).texto, "Tarefa feita. Este foco não tinha número para conferir.");
  });
});

// Com foco anterior, a IA escreve também os focos de firmar, ajustar e fazer menor.
const EXTRAS_DA_IA = ["f_firmar", "f_ajustar", "f_menor"].map((id, k) => ({ id, titulo: ["Firmar o foco", "Outra causa", "Só o primeiro passo"][k], engrenagem: "Equipe",
  numero: { nome: "Encomendas", hoje: "4", meta: "10", direcao: "maior", medicao: { como: "Riscar no caderno do balcão", quem: "Rita", quando: "às 19h" } } }));

describe("a evolução do número e a recomendação", () => {
  const MENOR = { direcao: "menor" };
  const f = (hoje = "15%") => ({ titulo: "Cortar a sobra", numero: { nome: "Sobra do pão às 19h", hoje, meta: "8%", direcao: MENOR } });
  const pts = (...v) => v.map((x) => ({ valor: numeroDe(x), texto: x }));
  test("a evolução é do número, e o parado é contado pela direção", () => {
    const e = evolucaoDe("Sobra", pts("15%", "11%", "9%"), MENOR, "8%");
    assert.deepEqual(e.pontos, ["15%", "11%", "9%"]);
    assert.equal(e.parado, 0);
    assert.equal(evolucaoDe("Sobra", pts("15%", "16%", "15%", "15%"), MENOR, "8%").parado, 3);
    assert.equal(evolucaoDe("Sobra", pts("15%", "16%", "15%", "15%"), null, "8%").parado, 0); // sem direção, não conta
    assert.equal(evolucaoDe("Sobra", pts("15%"), MENOR, "8%"), null);
    assert.equal(evolucaoDe("Sobra", [...pts("15%"), { valor: null, texto: "não medido" }, ...pts("12%")], MENOR, "8%").pontos.length, 2);
    assert.equal(evolucaoDe("Sobra", pts("9%", "7%", "8%"), MENOR, "8%").meta_duas, true);
  });
  test("firmar, ajustar, fazer menor, medir ou trocar: o servidor decide, com o porquê", () => {
    const rec = (fez, medido, ev = null, opts) => recomendacaoDoFoco(leituraDoFoco(f(), { texto: fez }, medido === null ? { nao_sei: true } : { texto: medido }), ev, opts);
    assert.equal(rec("Feito", "11%").acao, "firmar");
    assert.equal(rec("Feito", "15%").acao, "ajustar");
    assert.equal(rec("Feito", "17%").acao, "ajustar");
    assert.equal(rec("Não feito: faltou gente", "16%").acao, "menor");
    assert.equal(rec("Feito", "7%").acao, "firmar"); // bateu agora: confirmar
    assert.equal(rec("Feito", "7%", { meta_duas: true, parado: 0 }).acao, "trocar"); // duas semanas na meta
    // Não mediu: o Shepherd ajuda a medir (e não manda trocar nem ajustar no escuro).
    assert.equal(rec("Feito", null).acao, "medir");
    // Combinar como medir não saiu de novo: a medida que se combinou não cabe. Menor: uma coisa só.
    assert.equal(rec("Feito", null, null, { semMedida: 1 }).acao, "medir");
    assert.equal(rec("Feito", null, null, { semMedida: 2 }).acao, "menor");
    assert.match(rec("Feito", null, null, { semMedida: 4 }).porque, /há 4 rodadas seguidas o número não é medido/);
    // O texto da IA é cortado na palavra inteira, nunca no meio.
    const longo = normalizaFoco({ titulo: "x", engrenagem: "Rotina", numero: { nome: "n", hoje: "1", meta: "saber o número das 6 manhãs, de segunda a sábado, seja ele qual for, para decidir o próximo passo com o Rui e a Marina na reunião de segunda às 8h, sem chute" } });
    assert.ok(longo.numero.meta.endsWith("…") && !/\sq…$/.test(longo.numero.meta) && longo.numero.meta.length <= 120);
    assert.match(rec("Em parte: só na segunda", null).porque, /folha de medição/);
    // Parado há 3 medidas: não troca sozinho. Investiga a causa (combinado feito) ou muda a intervenção (não feito).
    const parado = { parado: 3, pontos: ["15%", "16%", "15%", "15%"], meta: "8%" };
    assert.equal(rec("Feito", "15%", parado).acao, "ajustar");
    assert.match(rec("Feito", "15%", parado).porque, /antes de trocar de foco, investigue outra causa/);
    assert.equal(rec("Não feito: sem tempo", "15%", parado).acao, "menor");
    // O problema que mais custa: insistir, mudando o jeito.
    assert.match(rec("Feito", "15%", parado, { critico: true }).porque, /vale insistir nele, mudando o jeito/);
    // Sem direção combinada: não julga.
    assert.equal(recomendacaoDoFoco(leituraDoFoco(f(), { texto: "Feito" }, { texto: "11%" }, null), null).acao, "firmar");
    assert.equal(recomendacaoDoFoco(null, null), null);
  });
  test("com foco anterior, a primeira pergunta da árvore é do portal", () => {
    const ia = { ...structuredClone(ARVORE_DA_IA), focos: [...ARVORE_DA_IA.focos, ...EXTRAS_DA_IA] };
    const a = normalizaArvore(ia, { max: 2, extras: Object.values(EXTRAS) });
    assert.ok(a.focos.f_firmar && a.focos.f_menor); // ficam mesmo sem opção da IA
    assert.deepEqual(a.focos.f_firmar.numero.medicao, { como: "Riscar no caderno do balcão", quem: "Rita", quando: "às 19h" });
    assert.deepEqual(a.perguntas.p2.opcoes.map((o) => o.leva_a), ["f1"]);
    const conf = (medido) => { const l = leituraDoFoco(f(), { texto: "Feito" }, medido); return { foco: f(), leitura: { ...l, evolucao: null, recomendacao: recomendacaoDoFoco(l, null) } }; };
    const q = montaQ0(a, conf({ texto: "15%" }));
    assert.equal(q.raiz, "portal");
    const p = q.perguntas.portal;
    assert.equal(p.pergunta, "O que fazer com o foco “Cortar a sobra”?");
    assert.deepEqual(p.opcoes.map((o) => o.leva_a), ["f_firmar", "f_ajustar", "f_menor", "p1"]);
    assert.deepEqual(p.opcoes.filter((o) => o.recomenda).map((o) => o.texto), ["Atacar outra causa"]);
    // Não mediu: firmar vira "combinar como medir", e é o recomendado.
    const qm = montaQ0(a, conf({ nao_sei: true }));
    assert.deepEqual(qm.perguntas.portal.opcoes.filter((o) => o.recomenda).map((o) => o.texto), ["Firmar e combinar como medir"]);
    // Bateu a meta: só firmar ou trocar (o foco de ajustar e o menor saem).
    const qb = montaQ0(a, conf({ texto: "7%" }));
    assert.deepEqual(qb.perguntas.portal.opcoes.map((o) => o.texto), ["Firmar mais uma semana", "Trocar de foco"]);
    assert.equal(qb.focos.f_ajustar, undefined);
    // Sem foco anterior, nada muda; e a IA não pode usar o id da pergunta do portal.
    assert.equal(montaQ0(a, null), a);
    assert.equal(normalizaArvore({ perguntas: [{ id: "portal", pergunta: "?", opcoes: [{ texto: "a", leva_a: "f1" }, { texto: "b", leva_a: "f2" }] }], focos: [{ id: "f1", titulo: "x" }, { id: "f2", titulo: "y" }] }), null);
  });
  test("o Método: cada foco é de uma engrenagem que a etapa da empresa permite", () => {
    const et = etapaDe(new Set(["shepherd", "aurora-rotina"]));
    assert.deepEqual([et.montadas, et.proxima], [["rotina"], "equipe"]);
    const a = normalizaArvore({ perguntas: [{ id: "p1", pergunta: "?", opcoes: [{ texto: "a", leva_a: "f1" }, { texto: "b", leva_a: "f2" }, { texto: "c", leva_a: "f3" }] }],
      focos: [{ id: "f1", titulo: "Rotina", engrenagem: "Rotina" }, { id: "f2", titulo: "Equipe", engrenagem: "equipe" }, { id: "f3", titulo: "Meta, cedo demais", engrenagem: "Meta" }] }, { etapa: et });
    assert.deepEqual(Object.keys(a.focos).sort(), ["f1", "f2"]); // a Meta fica para quando chegar a vez dela
    // A próxima (Equipe) só entra depois que a Rotina pegou (o engate da Aurora).
    const presa = etapaDe(new Set(["shepherd", "aurora-rotina"]), { engatada: false });
    assert.deepEqual([...presa.permitidas], ["rotina"]);
    assert.deepEqual(Object.keys(normalizaArvore({ perguntas: [{ id: "p1", pergunta: "?", opcoes: [{ texto: "a", leva_a: "f1" }, { texto: "b", leva_a: "f2" }, { texto: "c", leva_a: "f3" }] }],
      focos: [{ id: "f1", titulo: "Rotina", engrenagem: "Rotina" }, { id: "f2", titulo: "Equipe", engrenagem: "equipe" }, { id: "f3", titulo: "Rotina 2", engrenagem: "rotina" }] }, { etapa: presa })?.focos || {}).sort(), ["f1", "f3"]);
    assert.deepEqual([...etapaDe(new Set(["shepherd"]), { engatada: false }).permitidas], ["rotina"]); // nada montado: a primeira está liberada
    // O foco atual (de Equipe, de antes da regra) ainda pode ser firmado; a troca segue a etapa.
    const comFoco = etapaDe(new Set(["shepherd", "aurora-rotina"]), { engatada: false, doFoco: "equipe" });
    const exEq = normalizaArvore({ perguntas: [], focos: [{ id: "f_firmar", titulo: "Firmar", engrenagem: "equipe" }, { id: "f_menor", titulo: "Menor", engrenagem: "equipe" }, { id: "f9", titulo: "Troca", engrenagem: "equipe" }] }, { extras: ["f_firmar", "f_ajustar", "f_menor"], etapa: comFoco });
    assert.deepEqual(Object.keys(exEq.focos).sort(), ["f_firmar", "f_menor"]);
    // O nome que o dono vê no portal (e que a IA lê no plano) também vale.
    assert.deepEqual([engrenagemDe("Tarefas do dia a dia"), engrenagemDe("Combinados com dono e prazo"), engrenagemDe("Conferência")], ["rotina", "acoes", "auditoria"]);
    // Com foco anterior, firmar/ajustar/menor bastam: sem a árvore de quem troca, a pergunta do portal se monta assim mesmo.
    const ex = ["f_firmar", "f_ajustar", "f_menor"].map((id) => ({ id, titulo: id, engrenagem: "Tarefas do dia a dia" }));
    const so = normalizaArvore({ perguntas: [], focos: ex }, { max: 2, extras: ["f_firmar", "f_ajustar", "f_menor"], etapa: et });
    assert.deepEqual([so.raiz, Object.keys(so.focos)], [null, ["f_firmar", "f_ajustar", "f_menor"]]);
    assert.equal(normalizaArvore({ perguntas: [], focos: ex }, { etapa: et }), null); // sem foco anterior, a árvore da IA é obrigatória
    assert.deepEqual([engrenagemDe("Gestão da Rotina"), engrenagemDe("Rotina (Aurora)"), engrenagemDe("Rotina e Equipe"), engrenagemDe("Vendas")], ["rotina", "rotina", null, null]);
    assert.deepEqual([engrenagemDe("Rotina — passo a passo da abertura"), engrenagemDe("Cliente: passo a passo do atendimento"), engrenagemDe("Rotina e Equipe: passo a passo")], ["rotina", "cliente", null]);
    assert.deepEqual([a.focos.f1.ovelha, a.focos.f2.ovelha], ["aurora-rotina", "mimosa-equipe"]); // a engrenagem diz quem acompanha
    assert.equal(normalizaArvore({ perguntas: [{ id: "p1", pergunta: "?", opcoes: [{ texto: "a", leva_a: "f1" }, { texto: "b", leva_a: "f2" }] }], focos: [{ id: "f1", titulo: "x" }, { id: "f2", titulo: "y" }] }, { etapa: et }), null); // sem engrenagem, não entra
  });
  test("os padrões do dono: só fatos, com as semanas que mostram cada um", () => {
    const s = (semana, o) => ({ semana, atrasada: false, tarefa: null, mediu: null, trocou: null, seguiu: null, nao_sei: 0, perguntas: 5, ...o });
    assert.deepEqual(padroesDoDono([s("2026-11-02", { mediu: false }), s("2026-11-09", { mediu: false })]), []); // duas semanas: pouco para um padrão
    const p = padroesDoDono([
      s("2026-11-02", { tarefa: "feito", mediu: false, seguiu: false }), s("2026-11-09", { tarefa: "feito", mediu: false, trocou: true, seguiu: false }),
      s("2026-11-16", { tarefa: "nao", mediu: true, trocou: true, seguiu: true }), s("2026-11-23", { tarefa: "feito", mediu: false, trocou: false, seguiu: false, atrasada: true })]);
    assert.deepEqual(p.map((x) => x.id), ["cumpre", "nao_mede", "troca", "decide_diferente"]);
    assert.equal(p[1].texto, "Não mediu o número do foco em 3 de 4 semanas (02/11, 09/11, 23/11).");
    assert.deepEqual(p[1].semanas, ["2026-11-02", "2026-11-09", "2026-11-23"]);
    assert.equal(seguiuRecomendacao({ perguntas: { p1: { pergunta: "?", opcoes: [{ texto: "a", recomenda: "porque" }, { texto: "b", recomenda: "" }] } } }, [{ pergunta: "?", resposta: "b" }]), false);
  });
});

describe("conteúdo", () => {
  const C = carregaTudo();
  test("os oito agentes, na ordem do Motor", () => {
    assert.deepEqual(C.agentes.map((a) => a.nome), ["Shepherd", "Aurora", "Mimosa", "Clara", "Firmina", "Dolly", "Lupita", "Estrela"]);
  });
  test("cada agente tem arquitetura, regras, critério de engate, testes e skill para baixar", () => {
    for (const a of C.agentes) {
      assert.ok(a.funcoes.length >= 5, `${a.nome}: funções`);
      assert.ok(a.regras.length >= 5, `${a.nome}: regras`);
      assert.ok(a.criterio.length > 40, `${a.nome}: critério`);
      assert.equal(a.primeiro_teste.length, 3, `${a.nome}: primeiro teste`);
      assert.ok(a.exemplo.includes("Trigo Bom"), `${a.nome}: exemplo`);
      assert.ok(existsSync(join(PACOTE, "claude-ai", a.zip)), `${a.nome}: ${a.zip}`);
      if (a.slug !== "shepherd") {
        assert.ok(a.venenos.length >= 5, `${a.nome}: venenos`);
        assert.ok(a.entrega_para.length >= 1, `${a.nome}: entrega`);
      }
    }
  });
  test("os 12 materiais e os 9 modelos estão no portal", () => {
    assert.equal(C.materiais.length, 12);
    for (const m of C.materiais) assert.ok(existsSync(join(MATERIAIS, m.arquivo)), m.arquivo);
    assert.equal(C.modelos.length, 9);
    assert.ok(C.agentes.every((a) => a.materiais_lista.length >= 1));
  });
  test("o cérebro sai com PREENCHER onde falta dado", () => {
    const md = cerebroMd({ empresa: "Padaria X", cadeiras: "Gerente · Ana · abrir no padrão\nPadeiro · Rui · forno" });
    assert.match(md, /# CEREBRO\.md · Padaria X/);
    assert.match(md, /- Gerente · Ana · abrir no padrão\n- Padeiro · Rui · forno/);
    assert.match(md, /\*\*Promessa:\*\* PREENCHER/);
    assert.equal(pendentes({ empresa: "X" }).length, CAMPOS.length - 1);
  });
  test("“Não sei ainda” não é pendência e pede ajuda ao agente", () => {
    const md = cerebroMd({ empresa: "X", faturamento: NAO_SEI, indicadores: NAO_SEI });
    assert.match(md, /\*\*Faturamento aproximado:\*\* NÃO SEI AINDA \(o dono ainda não sabe/);
    assert.match(md, /## 5\. Números\n.*\n- NÃO SEI AINDA/);
    assert.equal(pendentes({ empresa: "X", faturamento: NAO_SEI }).length, CAMPOS.length - 2);
    assert.deepEqual(MINIMO, ["empresa", "o_que_fazemos", "quem_servimos", "promessa", "cadeiras"]);
  });
  test("o e-mail do Diagnóstico colado vira as porcentagens, a nota e o estágio", async () => {
    const { leDiagnostico } = await import("../diagnostico.js");
    assert.deepEqual(leDiagnostico(EMAIL_DIAGNOSTICO), {
      engrenagens: { rotina: 30, equipe: 55, cliente: 71, acoes: 48, padrao: 22, auditoria: 35, meta: 60 }, total: 62, estagio: "Sincronização" });
    // O relatório completo em PDF: nome, a frase da engrenagem e só depois a porcentagem.
    const { textoDoArquivo, textoDoEmail } = await import("../arquivoDiagnostico.js");
    const rel = leDiagnostico(await textoDoArquivo(await pdfDoRelatorio()));
    assert.deepEqual(rel.engrenagens, { rotina: 30, equipe: 55, cliente: 71, acoes: 48, padrao: 22, auditoria: 35, meta: 60 });
    assert.equal(rel.total, 62);
    assert.equal(rel.estagio, "Sincronização");
    // O e-mail salvo como .eml (HTML em quoted-printable), como o Gmail baixa.
    const eml = `From: Cloone <oi@cloone.app>\r\nSubject: Seu resultado\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary="b1"\r\n\r\n--b1\r\nContent-Type: text/html; charset="UTF-8"\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n<table><tr><td>Padr=C3=A3o</td><td style=3D"x">22%</td></tr><tr><td>A=\r\n=C3=A7=C3=B5es</td><td>48%</td></tr></table><p><strong>Est=C3=A1gio:</strong> Sincroniza=C3=A7=C3=A3o</p>\r\n--b1--\r\n`;
    assert.deepEqual(leDiagnostico(await textoDoArquivo(Buffer.from(eml))), { engrenagens: { acoes: 48, padrao: 22 }, total: null, estagio: "Sincronização" });
    assert.match(textoDoEmail(eml), /Padrão\s+22%/);
    // Os nomes do portal também valem, com número logo abaixo do nome.
    assert.deepEqual(leDiagnostico("Tarefas do dia a dia\n40 %\nConferência: 12,5%").engrenagens, { rotina: 40, auditoria: 12 });
    assert.deepEqual(leDiagnostico("oi, tudo bem?"), { engrenagens: {}, total: null, estagio: null });
  });

  test("o prazo de cada ação do plano", async () => {
    const { prazoDe, comEstado, estadoDaResposta } = await import("../acoes.js");
    assert.equal(prazoDe({ ate: "até quarta, 16/12" }, "2026-12-14"), "2026-12-16");
    assert.equal(prazoDe({ ate: "de terça 08/12 a sexta 11/12" }, "2026-12-07"), "2026-12-11");
    assert.equal(prazoDe({ ate: "até sexta, 01/01" }, "2026-12-28"), "2027-01-01"); // vira o ano
    assert.equal(prazoDe({ ate: "até 30/12" }, "2027-01-04"), "2026-12-30");
    assert.equal(prazoDe({ ate: "todo dia" }, "2026-12-07"), "2026-12-13"); // sem data: o domingo da semana
    const a = { id: "s1a1", texto: "x", ate: "até 08/12" }, s = { inicio: "2026-12-07" };
    assert.equal(comEstado(a, s, {}, "2026-12-08").atrasada, false);
    assert.equal(comEstado(a, s, {}, "2026-12-09").atrasada, true);
    assert.equal(comEstado(a, s, { s1a1: { estado: "feito", texto: "x" } }, "2026-12-09").atrasada, false);
    assert.equal(comEstado(a, s, { s1a1: { estado: "feito", texto: "outra" } }, "2026-12-09").estado, null); // a ação mudou
    assert.deepEqual(["Feito", "Em parte: metade", "Não feito: faltou", "Sim"].map(estadoDaResposta), ["feito", "em_parte", "nao", null]);
  });

  test("a semana do dono: as ações desta semana e as que ficaram para trás", async () => {
    const { semanaDoDono } = await import("../acoes.js");
    const ac = (id, texto, ate) => ({ id, texto, ate, quem: "Paulo" });
    const pl = {
      inicio: "2026-11-23", marcas: { s2a1: { estado: "feito", texto: "Pendurar o quadro" } },
      dados: { semanas: [
        { semana: 1, inicio: "2026-01-01", foco: "Tirar da memória", ovelha: "aurora-rotina", acoes: [ac("s1a1", "Listar as tarefas", "até 25/11"), ac("s1a2", "Escolher o horário", "até domingo")] },
        { semana: 2, foco: "Rotina na parede", ovelha: "aurora-rotina", acoes: [ac("s2a1", "Pendurar o quadro", "até 01/12")] },
        { semana: 3, foco: "Conferir pela prova", ovelha: "aurora-rotina", acoes: [{ ...ac("s3a1", "Conferir todo dia", "até 09/12"), ovelha: "firmina-acoes" }] },
      ] },
    };
    const S = semanaDoDono(pl, "2026-12-07"); // segunda da semana 3
    assert.equal(S.semana, 3);
    assert.equal(S.total, 3);
    assert.equal(S.foco, "Conferir pela prova");
    assert.deepEqual(S.acoes.map((a) => [a.id, a.ovelha, a.atrasada]), [["s3a1", "firmina-acoes", false]]);
    // As duas da semana 1 ficaram para trás (o "domingo" é o da semana do plano, não o gravado); a da 2 foi feita.
    assert.deepEqual(S.atrasadas.map((a) => [a.id, a.semana, a.ovelha]), [["s1a1", 1, "aurora-rotina"], ["s1a2", 1, "aurora-rotina"]]);
    assert.equal(semanaDoDono(pl, "2026-12-10").acoes[0].atrasada, true); // passou o prazo desta semana
    // O plano ainda não começou (aprovado no sábado, começa na segunda): mostra a semana 1.
    const antes = semanaDoDono(pl, "2026-11-20");
    assert.deepEqual([antes.semana, antes.antes, antes.foco, antes.acoes.length, antes.atrasadas.length], [0, true, "Tirar da memória", 2, 0]);
    assert.equal(semanaDoDono(pl, "2026-12-14").semana, 4); // passou da última semana: nenhuma ação, as atrasadas continuam
    assert.deepEqual(semanaDoDono(pl, "2026-12-14").acoes, []);
    assert.equal(semanaDoDono(pl, "2026-12-14").atrasadas.length, 3);
    assert.equal(semanaDoDono({ inicio: "2026-11-23", dados: null }), null);
    // O plano, ovelha por ovelha: as semanas de cada uma, as feitas e em que pé está.
    const po = (d) => semanaDoDono(pl, d).por_ovelha.map((o) => [o.ovelha, o.de, o.ate, o.feitas, o.total, o.estado]);
    assert.deepEqual(po("2026-12-07"), [["aurora-rotina", 1, 3, 1, 3, "atras"], ["firmina-acoes", 3, 3, 0, 1, "agora"]]);
    assert.equal(semanaDoDono(pl, "2026-12-07").por_ovelha[0].atrasadas, 2);
    assert.deepEqual(po("2026-11-20").map((o) => o[5]), ["depois", "depois"]);
    assert.equal(semanaDoDono(pl, "2026-11-20").por_ovelha[1].inicio, "2026-12-07");
    const tudo = { ...pl, marcas: { s1a1: { estado: "feito", texto: "Listar as tarefas" }, s1a2: { estado: "feito", texto: "Escolher o horário" }, s2a1: { estado: "feito", texto: "Pendurar o quadro" } } };
    assert.deepEqual(semanaDoDono(tudo, "2026-12-14").por_ovelha.map((o) => o.estado), ["pronta", "atras"]);
    assert.deepEqual(semanaDoDono(tudo, "2026-12-08").por_ovelha.map((o) => o.estado), ["agora", "agora"]);
  });

  test("os critérios de engate são os do livro, literais, com as partes e a fonte", async () => {
    const { ENGRENAGENS, ENGRENAGEM, DEPENDENCIAS, TIPOS, dependenciasDe, faltaPara, criterioMd } = await import("../dependencias.js");
    const { ORDEM, LIBERA } = await import("../perguntas.js");
    assert.deepEqual(ENGRENAGENS.map((e) => e.slug), ORDEM);
    const fs = await import("node:fs/promises");
    const livro = await fs.readFile(new URL("../../livro/texto.md", import.meta.url), "utf8").catch(() => null);
    const linhas = livro?.split("\n");
    const sem = (t) => t.replace(/\*/g, "");
    for (const e of ENGRENAGENS) {
      assert.ok(TIPOS[e.tipo], `${e.slug}: tipo`);
      assert.ok(e.partes.length >= 2 && e.partes.every((p) => p.id && p.texto && ["dado", "ia"].includes(p.confere)), `${e.slug}: partes`);
      const l = Number(e.fonte.match(/^livro l\.(\d+)/)[1]);
      if (linhas) assert.equal(sem(linhas[l - 1]), `Critério de Engate — só avance quando: ${e.criterio}`, `${e.slug}: o texto do livro na linha ${l}`);
      if (e.slug !== "shepherd") assert.equal(LIBERA[e.slug], e.simples);
      assert.match(criterioMd(e.slug), /literal: "Só avance quando: /);
    }
    // As partes que a versão simples tinha perdido estão de volta.
    assert.match(LIBERA["mimosa-equipe"], /alerta, ele já virou ação com responsável e prazo/);
    assert.match(LIBERA["lupita-auditoria"], /prioridade/);
    assert.match(LIBERA["lupita-auditoria"], /com quem confere já definido/);
    assert.match(LIBERA["estrela-meta"], /comparando com o esperado para o período/);
    assert.match(LIBERA["clara-cliente"], /deixou contato/);
    // Dependências: toda linha tem fonte, aponta para engrenagens que existem e usa uma classe conhecida.
    for (const d of DEPENDENCIAS) {
      assert.ok(["comecar", "criterio", "desempenho"].includes(d.classe));
      assert.ok(d.fonte, "fonte");
      assert.ok(d.para === "*" || ENGRENAGEM[d.para], d.para);
      if (d.classe === "desempenho") assert.ok(ENGRENAGEM[d.de] && d.o_que);
      else assert.ok(/^(cerebro|marco_zero|mapa_de_cargos|padrao_aprovado|auditor_definido|criterio:[a-z-]+)$/.test(d.precisa), d.precisa);
      if (d.precisa?.startsWith("criterio:")) assert.ok(ENGRENAGEM[d.precisa.slice(9)]);
    }
    // Para começar: todas pedem cérebro e Marco Zero; a Aurora, o mapa de cargos; a Lupita, um padrão aprovado.
    assert.deepEqual(dependenciasDe("aurora-rotina", "comecar").map((d) => d.precisa), ["cerebro", "marco_zero", "mapa_de_cargos"]);
    assert.deepEqual(dependenciasDe("lupita-auditoria", "comecar").map((d) => d.precisa), ["cerebro", "marco_zero", "padrao_aprovado"]);
    assert.deepEqual(dependenciasDe("clara-cliente", "comecar").map((d) => d.precisa), ["cerebro", "marco_zero"]);
    assert.equal(dependenciasDe("shepherd", "comecar").length, 0);
    // Para o critério: a Estrela, as seis anteriores (o Teste da Ordem); a Lupita, quem audita definido.
    assert.equal(dependenciasDe("estrela-meta", "criterio").length, 6);
    assert.deepEqual(faltaPara("estrela-meta", "criterio", ["criterio:aurora-rotina", "criterio:mimosa-equipe"]).map((d) => d.precisa),
      ["criterio:clara-cliente", "criterio:firmina-acoes", "criterio:dolly-padrao", "criterio:lupita-auditoria"]);
    assert.deepEqual(faltaPara("lupita-auditoria", "criterio", ["auditor_definido"]), []);
    // As de desempenho nunca bloqueiam: não aparecem em "comecar" nem em "criterio".
    assert.ok(dependenciasDe("firmina-acoes", "comecar").every((d) => d.classe === "comecar"));
    assert.ok(dependenciasDe("firmina-acoes", "desempenho").length >= 4);
  });

  test("o caminho dos clientes no admin: a etapa de cada um, quem parou e o funil", async () => {
    const { jornadaDe, funil, PARADO_DIAS } = await import("../jornada.js");
    const hoje = new Date("2026-12-20T12:00:00Z"), ha = (d) => new Date(hoje - d * 864e5).toISOString();
    const base = { ativa: true, ativada: true, ultimo_acesso: ha(1), comecar_em: ha(5), entrevista_msgs: 12, plano: "aprovado", rodadas: 0, ultima_rodada: null };
    assert.deepEqual(jornadaDe({ ...base, ativada: false }, hoje), { etapa: null, texto: "Ainda não ativou a licença", parado: null });
    assert.equal(jornadaDe({ ...base, comecar_em: null, entrevista_msgs: 0 }, hoje).texto, "Ativou, mas não começou o Começar");
    assert.equal(jornadaDe({ ...base, comecar_em: null, entrevista_msgs: 6 }, hoje).texto, "No meio do Começar (a conversa com o Shepherd)");
    assert.equal(jornadaDe({ ...base, plano: "pronto" }, hoje).texto, "Plano pronto, esperando a aprovação");
    assert.equal(jornadaDe({ ...base, plano: null }, hoje).etapa, "comecar");
    assert.equal(jornadaDe(base, hoje).etapa, "plano");
    assert.deepEqual(jornadaDe({ ...base, rodadas: 1, ultima_rodada: ha(2) }, hoje), { etapa: "rodada", texto: "1 rodada fechada", parado: null });
    assert.equal(jornadaDe({ ...base, rodadas: 3, ultima_rodada: ha(2) }, hoje).etapa, "habito");
    // Quem parou: sem fechar rodada (já nas rodadas) ou sem entrar, há PARADO_DIAS dias ou mais. Suspensa não conta.
    assert.equal(jornadaDe({ ...base, rodadas: 2, ultima_rodada: ha(PARADO_DIAS) }, hoje).parado, `Sem fechar rodada há ${PARADO_DIAS} dias`);
    assert.equal(jornadaDe({ ...base, ultimo_acesso: ha(15) }, hoje).parado, "Sem entrar há 15 dias");
    assert.equal(jornadaDe({ ...base, ultimo_acesso: ha(PARADO_DIAS - 1) }, hoje).parado, null);
    assert.equal(jornadaDe({ ...base, ativa: false, ultimo_acesso: ha(30) }, hoje).parado, null);
    // O funil: quem está numa etapa passou por todas as anteriores.
    const js = [{ etapa: null }, { etapa: "ativou" }, { etapa: "comecar" }, { etapa: "plano" }, { etapa: "rodada" }, { etapa: "habito" }, { etapa: "habito" }];
    assert.deepEqual(funil(js).map((e) => e.contas), [6, 5, 4, 3, 2]);
  });

  test("seis etapas de instalação por agente", () => {
    for (const a of C.agentes) assert.equal(etapas(a).length, 6);
  });

  test("toda pergunta da rodada tem a mensagem para quem sabe, ou é uma decisão que a ovelha sugere", async () => {
    const { PERGUNTAS, paraQuemSabe } = await import("../perguntas.js");
    for (const [agente, fases] of Object.entries(PERGUNTAS))
      for (const lista of Object.values(fases))
        for (const p of lista) {
          assert.ok(p.sugere || p.pergunte, `${agente}/${p.id} sem mensagem para quem sabe`);
          if (p.sugere) assert.equal(paraQuemSabe(p), null);
          else assert.doesNotMatch(paraQuemSabe(p), /\{|\}/);
        }
  });
});

const comBanco = process.env.DATABASE_URL ? describe : describe.skip;
comBanco("API", () => {
  let base, srv, pool, criaLicenca;
  const jar = {};
  const chama = async (quem, metodo, url, corpo) => {
    const r = await fetch(base + url, {
      method: metodo, redirect: "manual",
      headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(jar[quem] ? { Cookie: jar[quem] } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const c = r.headers.get("set-cookie");
    if (c) jar[quem] = c.split(";")[0];
    const tipo = r.headers.get("content-type") || "";
    return { status: r.status, corpo: tipo.includes("json") ? await r.json() : await r.text(), tipo };
  };

  before(async () => {
    process.env.ADMIN_EMAILS = "dono@teste.com";
    delete process.env.ANTHROPIC_API_KEY;
    const db = await import("../db.js");
    pool = db.pool;
    await db.q("DROP TABLE IF EXISTS config, lista_espera, passagens, usos, extras, ciclos, planos, entrevistas, sugestoes, lembretes, pesquisa_respostas, pesquisas, entregas, respostas, rodadas, ativacoes, marco_zero, asaas_eventos, cakto_eventos, mensagens, conversas, cerebros, etapas, sessoes, licencas CASCADE");
    await db.criaSchema();
    const s = await import("../servidor.js");
    criaLicenca = s.criaLicenca;
    await new Promise((ok) => { srv = s.app.listen(0, ok); });
    base = `http://localhost:${srv.address().port}`;
  });
  after(async () => { srv?.close(); await pool?.end(); });

  test("ativação, entrada, sessão e saída", async () => {
    const { codigo } = await criaLicenca({ email: "Cliente@Teste.com", nome: "Ana", empresa: "Padaria X" });
    assert.equal((await chama("c", "POST", "/api/entrar", { email: "cliente@teste.com", senha: "qualquer-coisa" })).status, 401);
    assert.equal((await chama("c", "POST", "/api/ativar", { email: "cliente@teste.com", codigo: "AAAA-BBBB", senha: "senha-boa-123" })).status, 400);
    assert.equal((await chama("c", "POST", "/api/ativar", { email: "cliente@teste.com", codigo, senha: "curta" })).status, 400);
    const ok = await chama("c", "POST", "/api/ativar", { email: " CLIENTE@teste.com ", codigo: codigo.toLowerCase().replace("-", ""), senha: "senha-boa-123" });
    assert.equal(ok.status, 200);
    const eu = await chama("c", "GET", "/api/eu");
    assert.equal(eu.corpo.empresa, "Padaria X");
    assert.equal(eu.corpo.admin, false);
    // O código vale uma vez só.
    assert.equal((await chama("x", "POST", "/api/ativar", { email: "cliente@teste.com", codigo, senha: "outra-senha-1" })).status, 400);
    assert.equal((await chama("c", "POST", "/api/sair")).status, 200);
    assert.equal((await chama("c", "GET", "/api/eu")).status, 401);
    assert.equal((await chama("c", "POST", "/api/entrar", { email: "cliente@teste.com", senha: "senha-boa-123" })).status, 200);
  });

  test("o site: na raiz para quem não entrou, o painel para quem entrou, e os links dos Segredos", async () => {
    process.env.SITE_LINK_ESSENCIAL = "https://www.asaas.com/c/ess-mes";
    process.env.SITE_LINK_ESSENCIAL_ANUAL = "https://www.asaas.com/c/ess-ano";
    process.env.SITE_CONTATO = 'https://wa.me/5500000000000?text=Oi"x';
    try {
      const site = await fetch(base + "/");
      const html = await site.text();
      assert.equal(site.status, 200);
      assert.match(html, /Veja funcionando/);
      assert.match(html, /href="https:\/\/www\.asaas\.com\/c\/ess-mes" data-href-mes="https:\/\/www\.asaas\.com\/c\/ess-mes" data-href-ano="https:\/\/www\.asaas\.com\/c\/ess-ano"/);
      assert.match(html, /Oi&quot;x/); // o link do contato não quebra o atributo
      assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/);
      // A política de segurança bloqueia script escrito na página: só vale script de arquivo.
      assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
      assert.equal((await fetch(base + "/site-vendas.js")).status, 200);
      // Sem link do Crescimento, o botão vai para o contato.
      assert.match(html, /href="https:\/\/wa\.me\/5500000000000\?text=Oi&quot;x" data-href-mes="https:\/\/wa\.me/);
      assert.match(await (await fetch(base + "/site")).text(), /Uma semana do rebanho/);
      // Com o cookie da sessão, a raiz é o portal.
      const app = await fetch(base + "/", { headers: { cookie: "rebanho_sessao=qualquer" } });
      assert.doesNotMatch(await app.text(), /Veja funcionando/);
      assert.equal((await fetch(base + "/entrar")).status, 200);
    } finally {
      for (const k of ["SITE_LINK_ESSENCIAL", "SITE_LINK_ESSENCIAL_ANUAL", "SITE_CONTATO"]) delete process.env[k];
    }
  });

  test("sem sessão, nada de conteúdo nem download", async () => {
    assert.equal((await chama("anon", "GET", "/api/rebanho")).status, 401);
    assert.equal((await chama("anon", "GET", "/baixar/material/01")).status, 401);
    assert.equal((await chama("anon", "GET", "/baixar/skill/shepherd")).status, 401);
  });

  test("rebanho, etapas e progresso", async () => {
    const r = await chama("c", "GET", "/api/rebanho");
    assert.equal(r.corpo.agentes.length, 8);
    assert.equal(r.corpo.instalados, 0);
    assert.equal(r.corpo.proximo, "minha-empresa");
    assert.equal(r.corpo.empresa.ok, false);
    assert.equal(r.corpo.agentes[0].liberado, false);
    assert.equal((await chama("c", "POST", "/api/agentes/shepherd/etapas/abrir", { feito: true })).status, 403);
    await chama("c", "PUT", "/api/cerebro", { dados: { empresa: "Padaria X", o_que_fazemos: "Pão", quem_servimos: "O bairro", promessa: "Pão quente", cadeiras: "Gerente · Ana · abrir" } });
    // Só o básico da empresa ainda não põe ninguém no time.
    const r1 = await chama("c", "GET", "/api/rebanho");
    assert.equal(r1.corpo.proximo, "shepherd");
    assert.equal(r1.corpo.agentes[0].liberado, false);
    assert.equal((await chama("c", "POST", "/api/agentes/shepherd/etapas/abrir", { feito: true })).status, 403);
    // O ponto de partida põe o Shepherd e a Aurora no time; instalar no Claude não libera mais ninguém.
    await chama("c", "PUT", "/api/marco-zero", { dados: { escopo: "Toda", dor: "Perda", dor_numero: "4%", processo: "Fornada", reuniao_dia: "Segunda", reuniao_hora: "8h" } });
    for (const e of ["abrir", "baixar", "enviar", "projeto", "cerebro", "testar"]) await chama("c", "POST", `/api/agentes/shepherd/etapas/${e}`, { feito: true });
    const r2 = await chama("c", "GET", "/api/rebanho");
    assert.equal(r2.corpo.instalados, 1);
    assert.equal(r2.corpo.proximo, "aurora-rotina");
    assert.equal(r2.corpo.agentes[0].liberado, true);
    assert.equal(r2.corpo.agentes[1].liberado, true);
    assert.equal(r2.corpo.agentes[2].liberado, false);
    assert.equal((await chama("c", "POST", "/api/agentes/mimosa-equipe/etapas/abrir", { feito: true })).status, 403);
    const ag = await chama("c", "GET", "/api/agentes/mimosa-equipe");
    assert.equal(ag.corpo.liberado, false);
    assert.equal(ag.corpo.passo, 4);
    assert.equal(ag.corpo.depende.slug, "aurora-rotina");
    assert.equal((await chama("c", "POST", "/api/agentes/shepherd/etapas/inventada", { feito: true })).status, 404);
    const p = await chama("c", "POST", "/api/agentes/shepherd/etapas/testar", { feito: false });
    assert.equal(p.corpo.status, "Em instalação");
  });

  test("o cérebro salva só os campos conhecidos e entra no Core", async () => {
    await chama("c", "PUT", "/api/cerebro", { dados: { empresa: "Padaria X", promessa: "Pão quente às 7h", invasor: "não" } });
    const c = await chama("c", "GET", "/api/cerebro");
    assert.equal(c.corpo.dados.promessa, "Pão quente às 7h");
    assert.equal(c.corpo.dados.invasor, undefined);
    const a = await chama("c", "GET", "/api/agentes/clara-cliente");
    assert.match(a.corpo.core.cerebro, /Pão quente às 7h/);
    assert.equal(a.corpo.core.pendentes.length, CAMPOS.length - 2);
    const md = await chama("c", "GET", "/baixar/cerebro");
    assert.match(md.corpo, /Promessa:\*\* Pão quente às 7h/);
  });

  test("downloads com sessão", async () => {
    const m = await chama("c", "GET", "/baixar/material/04");
    assert.equal(m.status, 200);
    assert.match(m.tipo, /pdf/);
    assert.equal((await chama("c", "GET", "/baixar/skill/dolly-padrao")).status, 200);
    assert.equal((await chama("c", "GET", "/baixar/modelo/" + encodeURIComponent("modelo-10-registro-de-acoes.xlsx"))).status, 200);
    assert.equal((await chama("c", "GET", "/baixar/modelo/..%2F..%2Fservidor.js")).status, 404);
  });

  test("conversa desligada sem chave da API", async () => {
    const r = await chama("c", "POST", "/api/agentes/aurora-rotina/conversar", { texto: "oi" });
    assert.equal(r.status, 503);
  });

  test("só o admin mexe em licenças", async () => {
    assert.equal((await chama("c", "GET", "/api/admin/licencas")).status, 403);
    const { codigo } = await criaLicenca({ email: "dono@teste.com", nome: "Dono" });
    await chama("d", "POST", "/api/ativar", { email: "dono@teste.com", codigo, senha: "senha-do-dono-1" });
    const l = await chama("d", "GET", "/api/admin/licencas");
    assert.equal(l.status, 200);
    const cli = l.corpo.licencas.find((x) => x.email === "cliente@teste.com");
    // Onde cada cliente está: o cliente já fez o Começar (num teste anterior) e ainda não tem plano.
    assert.equal(cli.jornada.etapa, "comecar");
    assert.equal(l.corpo.funil[0].etapa, "ativou");
    assert.ok(l.corpo.funil[0].contas >= 1);
    await chama("d", "PATCH", `/api/admin/licencas/${cli.id}`, { nome: " Ana Souza ", empresa: "Padaria Y" });
    const l2 = await chama("d", "GET", "/api/admin/licencas");
    assert.equal(l2.corpo.licencas.find((x) => x.id === cli.id).nome, "Ana Souza");
    assert.equal((await chama("c", "GET", "/api/eu")).corpo.empresa, "Padaria Y");
    await chama("d", "PATCH", `/api/admin/licencas/${cli.id}`, { ativa: false });
    assert.equal((await chama("c", "GET", "/api/eu")).status, 401);
    assert.equal((await chama("c", "POST", "/api/entrar", { email: "cliente@teste.com", senha: "senha-boa-123" })).status, 403);
  });

  test("CODIGO_ADMIN dá o primeiro acesso ao dono uma vez só", async () => {
    const { primeiroAcessoAdmin } = await import("../servidor.js");
    process.env.ADMIN_EMAILS = "dono@teste.com, novo@teste.com";
    process.env.CODIGO_ADMIN = "curto";
    assert.deepEqual(await primeiroAcessoAdmin(), []);
    process.env.CODIGO_ADMIN = "minha-chave-2026";
    // O dono já tem senha: fica de fora. O novo admin ganha o código.
    assert.deepEqual(await primeiroAcessoAdmin(), ["novo@teste.com"]);
    assert.equal((await chama("n", "POST", "/api/ativar", { email: "novo@teste.com", codigo: "MINHA-CHAVE-2026", senha: "senha-do-novo-1" })).status, 200);
    assert.equal((await chama("n", "GET", "/api/admin/licencas")).status, 200);
    assert.deepEqual(await primeiroAcessoAdmin(), []);
    assert.equal((await chama("y", "POST", "/api/ativar", { email: "novo@teste.com", codigo: "minha-chave-2026", senha: "outra-senha-99" })).status, 400);
    delete process.env.CODIGO_ADMIN;
    process.env.ADMIN_EMAILS = "dono@teste.com";
  });

  test("venda pelo Asaas cria a licença e o Resend manda o código", async () => {
    const http = await import("node:http");
    const emails = [];
    const clientes = { cus_1: { email: "Comprador@Teste.com", name: "Bia Lima", company: "Operalog" }, cus_2: { email: "assina@teste.com", name: "Caio" }, cus_3: { email: "essencial@teste.com", name: "Edu" } };
    const fake = http.createServer((req, res) => {
      let corpo = "";
      req.on("data", (c) => (corpo += c));
      req.on("end", () => {
        res.setHeader("Content-Type", "application/json");
        if (req.url === "/emails") { emails.push({ auth: req.headers.authorization, ...JSON.parse(corpo) }); return res.end('{"id":"em_1"}'); }
        const m = req.url.match(/^\/v3\/customers\/(\w+)$/);
        if (m) { assert.equal(req.headers.access_token, "chave-asaas"); return res.end(JSON.stringify(clientes[m[1]])); }
        if (req.url === "/v3/subscriptions/sub_1") return res.end('{"id":"sub_1","cycle":"MONTHLY"}');
        res.statusCode = 404; res.end("{}");
      });
    });
    await new Promise((ok) => fake.listen(0, ok));
    const url = `http://localhost:${fake.address().port}`;
    Object.assign(process.env, { ASAAS_WEBHOOK_TOKEN: "tok-secreto", ASAAS_API_KEY: "chave-asaas", ASAAS_API_URL: url + "/v3", ASAAS_LINKS: "lnk_rebanho",
      ASAAS_PLANOS: "lnk_ess:essencial, lnk_rede:rede", ASAAS_PACOTE: "lnk_pac", RESEND_API_KEY: "re_teste", RESEND_API_URL: url, EMAIL_DE: "Rebanho <rebanho@exemplo.com>", PORTAL_URL: "https://portal.exemplo.com" });
    const aviso = (token, corpo) => fetch(base + "/api/asaas/webhook", { method: "POST", headers: { "Content-Type": "application/json", "asaas-access-token": token }, body: JSON.stringify(corpo) });
    try {
      const pag = { id: "pay_1", customer: "cus_1", paymentLink: "lnk_rebanho", dueDate: "2026-12-05" };
      assert.equal((await aviso("errado", { id: "evt_0", event: "PAYMENT_CONFIRMED", payment: pag })).status, 401);
      // Venda de outro produto: registrada e ignorada.
      assert.equal((await aviso("tok-secreto", { id: "evt_x", event: "PAYMENT_CONFIRMED", payment: { ...pag, id: "pay_x", paymentLink: "lnk_outro" } })).status, 200);
      assert.equal(emails.length, 0);
      // Pagamento único: licença sem validade e e-mail com o código.
      assert.equal((await aviso("tok-secreto", { id: "evt_1", event: "PAYMENT_CONFIRMED", payment: pag })).status, 200);
      assert.equal(emails.length, 1);
      assert.equal(emails[0].auth, "Bearer re_teste");
      assert.deepEqual(emails[0].to, ["comprador@teste.com"]);
      assert.match(emails[0].text, /https:\/\/portal\.exemplo\.com\/ativar/);
      const codigo = emails[0].text.match(/o código ([A-Z0-9]{4}-[A-Z0-9]{4})/)[1];
      // O mesmo pagamento chega de novo (RECEIVED) e o mesmo evento é reenviado: nada muda.
      await aviso("tok-secreto", { id: "evt_2", event: "PAYMENT_RECEIVED", payment: pag });
      assert.equal((await (await aviso("tok-secreto", { id: "evt_1", event: "PAYMENT_CONFIRMED", payment: pag })).json()).repetido, true);
      assert.equal(emails.length, 1);
      assert.equal((await chama("v", "POST", "/api/ativar", { email: "comprador@teste.com", codigo, senha: "senha-da-bia-1" })).status, 200);
      assert.equal((await chama("v", "GET", "/api/eu")).corpo.empresa, "Operalog");
      // Estorno suspende; a contestação desfeita reativa.
      await aviso("tok-secreto", { id: "evt_3", event: "PAYMENT_REFUNDED", payment: pag });
      assert.equal((await chama("v", "GET", "/api/eu")).status, 401);
      await aviso("tok-secreto", { id: "evt_4", event: "PAYMENT_CHARGEBACK_REVERSAL", payment: pag });
      assert.equal((await chama("v", "POST", "/api/entrar", { email: "comprador@teste.com", senha: "senha-da-bia-1" })).status, 200);
      // Assinatura mensal: validade = vencimento + 1 mês + 7 dias de tolerância; a renovação estende sem novo e-mail.
      const ass = { id: "pay_10", customer: "cus_2", paymentLink: "lnk_rebanho", subscription: "sub_1", dueDate: "2026-12-05" };
      await aviso("tok-secreto", { id: "evt_10", event: "PAYMENT_CONFIRMED", payment: ass });
      assert.equal(emails.length, 2);
      const lista = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo;
      const valida = async () => (await lista()).licencas.find((x) => x.email === "assina@teste.com").validade.slice(0, 10);
      assert.equal(await valida(), "2027-01-12");
      await aviso("tok-secreto", { id: "evt_11", event: "PAYMENT_CONFIRMED", payment: { ...ass, id: "pay_11", paymentLink: null, dueDate: "2027-01-05" } });
      assert.equal(await valida(), "2027-02-12");
      assert.equal(emails.length, 3); // ainda não ativou: o código vai de novo
      const l = await lista();
      assert.equal(l.vendas.asaas, true);
      assert.match(l.vendas.eventos.find((e) => e.evento === "PAYMENT_CONFIRMED" && e.email === "comprador@teste.com").resultado, /licença criada; e-mail enviado/);
      // Esqueci a senha: o código novo chega por e-mail; e-mail desconhecido recebe a mesma resposta.
      const r1 = await chama("anon", "POST", "/api/esqueci", { email: "comprador@teste.com" });
      const r2 = await chama("anon", "POST", "/api/esqueci", { email: "ninguem@teste.com" });
      assert.equal(r1.status, 200);
      assert.deepEqual(r1.corpo, r2.corpo);
      assert.equal(emails.length, 4);
      assert.match(emails[3].subject, /senha nova/);
      assert.match(emails[3].text, /vale 24 horas/); // quem já ativou: o código de troca vale um dia
      assert.match(emails[0].text, /vale 14 dias/);
      // O link do plano Essencial cria a licença já no plano; o do pacote soma +10 conversas no mês de quem comprou.
      await aviso("tok-secreto", { id: "evt_20", event: "PAYMENT_CONFIRMED", payment: { id: "pay_20", customer: "cus_3", paymentLink: "lnk_ess", dueDate: "2026-12-05" } });
      await aviso("tok-secreto", { id: "evt_21", event: "PAYMENT_CONFIRMED", payment: { id: "pay_21", customer: "cus_3", paymentLink: "lnk_pac", dueDate: "2026-12-05" } });
      const edu = (await lista()).licencas.find((x) => x.email === "essencial@teste.com");
      assert.equal(edu.assinatura, "essencial");
      assert.deepEqual([edu.franquia.usadas, edu.franquia.limite, edu.franquia.extras, edu.franquia.refazer], [0, 30, 10, 3]);
      assert.equal(emails.length, 5); // o pacote não manda código de novo
      assert.match((await lista()).vendas.eventos.find((e) => e.email === "essencial@teste.com" && /\+10/.test(e.resultado)).resultado, /\+10 conversas neste mês/);
    } finally {
      for (const k of ["ASAAS_WEBHOOK_TOKEN", "ASAAS_API_KEY", "ASAAS_API_URL", "ASAAS_LINKS", "ASAAS_PLANOS", "ASAAS_PACOTE", "RESEND_API_KEY", "RESEND_API_URL", "EMAIL_DE", "PORTAL_URL"]) delete process.env[k];
      fake.close();
    }
    assert.equal((await chama("anon", "POST", "/api/esqueci", { email: "comprador@teste.com" })).status, 503);
    assert.equal((await aviso("tok-secreto", { id: "evt_99", event: "PAYMENT_CONFIRMED" })).status, 404);
  });

  test("venda pela Cakto: chave no corpo, produto pelo id, renovação, pacote, 1º mês com cupom e estorno", async () => {
    const http = await import("node:http");
    const emails = [];
    const fake = http.createServer((req, res) => {
      let corpo = "";
      req.on("data", (c) => (corpo += c));
      req.on("end", () => { if (req.url === "/emails") emails.push(JSON.parse(corpo)); res.setHeader("Content-Type", "application/json"); res.end('{"id":"em_1"}'); });
    });
    await new Promise((ok) => fake.listen(0, ok));
    const PROD = { claude: "2cbffa1c-a057-44a9-85b9-6315e43f48c3", essencial: "863206bc-1d87-47b2-8ab1-e77dd4502b77", pacote: "240cf370-6752-46cd-9468-63fa89d96b5e", rede: "217b6ff7-c881-4f6c-9b77-03ffe9f5af48" };
    const aviso = (secret, event, data) => fetch(base + "/api/cakto/webhook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret, event, data }) });
    const pedido = (id, email, produto, extra = {}) => ({ id, refId: id.slice(0, 7), customer: { name: "Gil Souza", email }, offer: { id: "kr4gq93", name: "Oferta", price: 97 },
      product: { id: produto, name: "Rebanho", short_id: "AckhQ75" }, subscription: null, status: "paid", couponCode: null, paidAt: "2026-12-10T12:00:00.000000+00:00", ...extra });
    const assina = (id, next) => ({ id, status: "active", recurrence_period: 30, next_payment_date: next });
    const lista = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo;
    const de = async (email) => (await lista()).licencas.find((x) => x.email === email);
    // Sem o segredo nos Segredos, a venda pela Cakto fica desligada.
    assert.equal((await aviso("x", "purchase_approved", pedido("o0", "a@teste.com", PROD.essencial))).status, 404);
    Object.assign(process.env, { CAKTO_WEBHOOK_SECRET: "segredo-da-cakto", RESEND_API_KEY: "re_teste", RESEND_API_URL: `http://localhost:${fake.address().port}`, EMAIL_DE: "Rebanho <rebanho@exemplo.com>", PORTAL_URL: "https://portal.exemplo.com" });
    try {
      assert.equal((await aviso("errado", "purchase_approved", pedido("o1", "gil@teste.com", PROD.essencial))).status, 401);
      assert.equal((await aviso(undefined, "purchase_approved", pedido("o1", "gil@teste.com", PROD.essencial))).status, 401);
      assert.equal((await aviso("segredo-da-cakto", "purchase_approved", null)).status, 400);
      // O "Testar" da Cakto manda um produto de exemplo: registrado e ignorado.
      assert.equal((await aviso("segredo-da-cakto", "refund", pedido("t1", "john.doe@example.com", "ff3fdf61-e88f-43b5-982a-32d50f112414"))).status, 200);
      assert.equal(await de("john.doe@example.com"), undefined);
      // Assinatura do Essencial: validade = próximo pagamento + 7 dias; o código vai por e-mail; o evento repetido não muda nada.
      const ess = pedido("o1", "Gil@Teste.com", PROD.essencial, { subscription: assina("s1", "2027-01-09T12:00:00+00:00") });
      assert.equal((await aviso("segredo-da-cakto", "purchase_approved", ess)).status, 200);
      let gil = await de("gil@teste.com");
      assert.deepEqual([gil.assinatura, gil.validade.slice(0, 10), gil.ativa], ["essencial", "2027-01-16", true]);
      assert.equal(emails.length, 1);
      assert.deepEqual(emails[0].to, ["gil@teste.com"]);
      assert.equal((await (await aviso("segredo-da-cakto", "purchase_approved", ess)).json()).repetido, true);
      assert.equal(emails.length, 1);
      // A renovação acha a licença pela assinatura e estende a validade.
      await aviso("segredo-da-cakto", "subscription_renewed", pedido("o2", "outro-email@teste.com", PROD.essencial, { subscription: assina("s1", "2027-02-08T12:00:00+00:00"), paidAt: "2027-01-09T12:00:00+00:00" }));
      assert.equal((await de("gil@teste.com")).validade.slice(0, 10), "2027-02-15");
      assert.equal(await de("outro-email@teste.com"), undefined);
      // Cancelada: só registra; o acesso vai até a validade.
      await aviso("segredo-da-cakto", "subscription_canceled", pedido("o2", "gil@teste.com", PROD.essencial, { subscription: assina("s1", null) }));
      assert.equal((await de("gil@teste.com")).ativa, true);
      // O pacote soma +10 conversas no mês de quem comprou.
      await aviso("segredo-da-cakto", "purchase_approved", pedido("o3", "gil@teste.com", PROD.pacote));
      assert.equal((await de("gil@teste.com")).franquia.extras, 10);
      // O chargeback da assinatura suspende quem não tem o download.
      await aviso("segredo-da-cakto", "chargeback", pedido("o1", "gil@teste.com", PROD.essencial, { subscription: assina("s1", null) }));
      assert.equal((await de("gil@teste.com")).ativa, false);
      // O download: para sempre, sem validade.
      await aviso("segredo-da-cakto", "purchase_approved", pedido("o4", "dl@teste.com", PROD.claude));
      let dl = await de("dl@teste.com");
      assert.deepEqual([dl.assinatura, dl.vitalicio, dl.validade, dl.ponte_em], ["claude", true, null, null]);
      // O 1º mês do Essencial com o cupom, para quem tem o download: vira Essencial e marca a ponte.
      await aviso("segredo-da-cakto", "purchase_approved", pedido("o5", "dl@teste.com", PROD.essencial, { couponCode: "4323me94md7g", subscription: assina("s5", "2027-01-09T12:00:00+00:00") }));
      dl = await de("dl@teste.com");
      assert.deepEqual([dl.assinatura, dl.vitalicio, dl.validade.slice(0, 10), !!dl.ponte_em], ["essencial", true, "2027-01-16", true]);
      // O cupom usado por quem não tinha o download fica avisado nos eventos.
      await aviso("segredo-da-cakto", "purchase_approved", pedido("o6", "sem-dl@teste.com", PROD.essencial, { couponCode: "4323ME94MD7G", subscription: assina("s6", "2027-01-09T12:00:00+00:00") }));
      const evs = (await lista()).vendas.eventos;
      assert.match(evs.find((e) => e.email === "sem-dl@teste.com").resultado, /cupom do 1º mês usado por quem não tinha o download/);
      assert.match(evs.find((e) => e.email === "dl@teste.com" && e.evento === "cakto: purchase_approved").resultado, /1º mês com o cupom/);
      // O reembolso da assinatura de quem tem o download: volta para o No seu Claude e continua ativa.
      await aviso("segredo-da-cakto", "refund", pedido("o5", "dl@teste.com", PROD.essencial, { subscription: assina("s5", null) }));
      dl = await de("dl@teste.com");
      assert.deepEqual([dl.assinatura, dl.ativa, dl.validade], ["claude", true, null]);
      // O reembolso do download de quem não assina suspende.
      await aviso("segredo-da-cakto", "refund", pedido("o4", "dl@teste.com", PROD.claude));
      assert.equal((await de("dl@teste.com")).ativa, false);
      // Rede: plano certo.
      await aviso("segredo-da-cakto", "purchase_approved", pedido("o7", "rede@teste.com", PROD.rede, { subscription: assina("s7", "2027-01-09T12:00:00+00:00") }));
      assert.equal((await de("rede@teste.com")).assinatura, "rede");
      assert.equal((await lista()).vendas.cakto, true);
    } finally {
      for (const k of ["CAKTO_WEBHOOK_SECRET", "RESEND_API_KEY", "RESEND_API_URL", "EMAIL_DE", "PORTAL_URL"]) delete process.env[k];
      fake.close();
    }
  });

  test("Cakto: depois de trocar de plano, a assinatura antiga não mexe na licença e avisa da cobrança dupla", async () => {
    process.env.CAKTO_WEBHOOK_SECRET = "segredo-da-cakto";
    const PROD = { essencial: "863206bc-1d87-47b2-8ab1-e77dd4502b77", crescimento: "d4a6bd02-0bbb-46c3-9e2f-8628e0774d66" };
    const aviso = (event, data) => fetch(base + "/api/cakto/webhook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: "segredo-da-cakto", event, data }) });
    const pedido = (id, produto, sub, next, paidAt = "2026-12-10T12:00:00+00:00") => ({ id, customer: { name: "Rui", email: "upgrade@teste.com" }, product: { id: produto },
      subscription: { id: sub, status: "active", recurrence_period: 30, next_payment_date: next }, status: "paid", couponCode: null, paidAt });
    const de = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo.licencas.find((x) => x.email === "upgrade@teste.com");
    const ultimo = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo.vendas.eventos.find((e) => e.email === "upgrade@teste.com").resultado;
    try {
      await aviso("purchase_approved", pedido("u1", PROD.essencial, "sE", "2027-01-09T12:00:00+00:00"));
      assert.equal((await de()).assinatura, "essencial");
      // O upgrade: uma assinatura nova do Crescimento (primeira vez que passa por aqui) vale.
      await aviso("purchase_approved", pedido("u2", PROD.crescimento, "sC", "2027-01-12T12:00:00+00:00", "2026-12-13T12:00:00+00:00"));
      let l = await de();
      assert.deepEqual([l.assinatura, l.validade.slice(0, 10)], ["crescimento", "2027-01-19"]);
      // A antiga renova: o plano e a validade não mudam, e a Administração avisa.
      await aviso("subscription_renewed", pedido("u3", PROD.essencial, "sE", "2027-02-08T12:00:00+00:00", "2027-01-09T12:00:00+00:00"));
      l = await de();
      assert.deepEqual([l.assinatura, l.validade.slice(0, 10), l.ativa], ["crescimento", "2027-01-19", true]);
      assert.match(await ultimo(), /^ATENÇÃO: pagando duas assinaturas\. Cancele a antiga \(Essencial, sE\) na Cakto/);
      // A mesma renovação chegando como compra aprovada também não rebaixa.
      await aviso("purchase_approved", pedido("u4", PROD.essencial, "sE", "2027-03-10T12:00:00+00:00", "2027-02-08T12:00:00+00:00"));
      assert.equal((await de()).assinatura, "crescimento");
      // Estorno e cancelamento da antiga: nada muda.
      await aviso("refund", pedido("u3", PROD.essencial, "sE", null));
      assert.deepEqual([(await de()).ativa, (await de()).assinatura], [true, "crescimento"]);
      assert.match(await ultimo(), /estorno da assinatura antiga \(Essencial\): nada a mudar/);
      await aviso("subscription_canceled", pedido("u5", PROD.essencial, "sE", null));
      assert.match(await ultimo(), /assinatura antiga \(Essencial\) cancelada: nada a mudar/);
      // A atual continua renovando normalmente.
      await aviso("subscription_renewed", pedido("u6", PROD.crescimento, "sC", "2027-02-11T12:00:00+00:00", "2027-01-12T12:00:00+00:00"));
      assert.equal((await de()).validade.slice(0, 10), "2027-02-18");
      // O estorno da atual continua suspendendo.
      await aviso("chargeback", pedido("u6", PROD.crescimento, "sC", null));
      assert.equal((await de()).ativa, false);
    } finally {
      delete process.env.CAKTO_WEBHOOK_SECRET;
    }
  });

  test("planos: a franquia do mês, o plano pelo admin, os extras e o custo da IA", async () => {
    const A = await import("../assinatura.js");
    const lista = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo;
    const bia = (await lista()).licencas.find((x) => x.email === "comprador@teste.com");
    assert.equal(bia.assinatura, null);
    assert.equal(bia.franquia.limite, 50); // sem plano: o mesmo do Crescimento
    assert.equal((await chama("d", "PATCH", `/api/admin/licencas/${bia.id}`, { plano: "ouro" })).status, 400);
    assert.equal((await chama("d", "PATCH", `/api/admin/licencas/${bia.id}`, { plano: "essencial" })).status, 200);
    const lic = { id: bia.id, plano: "essencial" };
    for (let i = 0; i < 20; i++) await A.registraUso(bia.id, "conversa");
    let f = await A.franquia(lic);
    assert.deepEqual([f.usadas, f.limite, A.acabou(f)], [20, 20, true]);
    assert.equal((await A.franquia({ ...lic, admin: true })).limite, null); // o admin não tem limite
    assert.equal((await chama("d", "POST", `/api/admin/licencas/${bia.id}/extras`)).status, 200);
    f = await A.franquia(lic);
    assert.deepEqual([f.limite, f.extras, A.acabou(f)], [30, 10, false]);
    // Montar o plano de novo: 3 no Essencial, 9 na Rede.
    for (let i = 0; i < 3; i++) await A.registraUso(bia.id, "plano");
    assert.equal(A.podeRefazer(await A.franquia(lic)), false);
    assert.equal(A.podeRefazer(await A.franquia({ ...lic, plano: "rede" })), true);
    // Custo: 1 milhão de tokens de entrada (US$ 4) e 100 mil de saída (US$ 2), a R$ 5,50.
    await pool.query("INSERT INTO conversas (id, licenca_id, agente) VALUES (987654, $1, 'aurora-rotina')", [bia.id]);
    await pool.query("INSERT INTO mensagens (conversa_id, papel, texto, tokens_entrada, tokens_saida) VALUES (987654, 'assistant', 'oi', 1000000, 100000)");
    assert.equal(await A.custoDoMes(bia.id), 33);
    const b2 = (await lista()).licencas.find((x) => x.email === "comprador@teste.com");
    assert.deepEqual([b2.custo_mes, b2.custo_pct], [33, 34]);
    assert.deepEqual(A.planosDosLinks(), {});
  });

  test("minha assinatura: o cliente vê o plano e o uso, sem o custo da IA", async () => {
    assert.equal((await chama("anon", "GET", "/api/conta")).status, 401);
    const dono = (await chama("d", "GET", "/api/admin/licencas")).corpo.licencas.find((x) => x.email === "dono@teste.com");
    assert.equal((await chama("d", "PATCH", `/api/admin/licencas/${dono.id}`, { plano: "rede" })).status, 200);
    const c = (await chama("d", "GET", "/api/conta")).corpo;
    assert.equal(c.plano.nome, "Rede");
    assert.equal(c.plano.preco, 497);
    assert.equal(c.franquia.limite, null); // o admin não tem limite
    assert.deepEqual(Object.keys(c.planos), ["essencial", "crescimento", "rede"]);
    assert.ok(!("custo_mes" in c) && !JSON.stringify(c).includes("custo"));
    await chama("d", "PATCH", `/api/admin/licencas/${dono.id}`, { plano: null });
  });

  test("lançamento: o download para sempre, só no Claude, e o 1º mês do Essencial uma vez", async () => {
    const http = await import("node:http");
    const emails = [];
    const fake = http.createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/emails") { let c = ""; req.on("data", (x) => (c += x)); return req.on("end", () => { emails.push(JSON.parse(c)); res.end('{"id":"em"}'); }); }
      if (req.url === "/v3/customers/cus_dl") return res.end('{"email":"download@teste.com","name":"Davi"}');
      if (req.url === "/v3/subscriptions/sub_dl") return res.end('{"id":"sub_dl","cycle":"MONTHLY"}');
      res.statusCode = 404; res.end("{}");
    });
    await new Promise((ok) => fake.listen(0, ok));
    Object.assign(process.env, { ASAAS_WEBHOOK_TOKEN: "tok", ASAAS_API_KEY: "k", ASAAS_API_URL: `http://localhost:${fake.address().port}/v3`, ASAAS_PLANOS: "lnk_ess:essencial", SITE_LINK_ESSENCIAL: "https://www.asaas.com/c/lnk_ess",
      RESEND_API_KEY: "re", RESEND_API_URL: `http://localhost:${fake.address().port}`, EMAIL_DE: "Rebanho <r@exemplo.com>" });
    const estorno = (id, payment) => fetch(base + "/api/asaas/webhook", { method: "POST", headers: { "Content-Type": "application/json", "asaas-access-token": "tok" }, body: JSON.stringify({ id, event: "PAYMENT_REFUNDED", payment }) });
    const aviso = (id, payment) => fetch(base + "/api/asaas/webhook", { method: "POST", headers: { "Content-Type": "application/json", "asaas-access-token": "tok" }, body: JSON.stringify({ id, event: "PAYMENT_CONFIRMED", payment }) });
    const davi = async () => (await chama("d", "GET", "/api/admin/licencas")).corpo.licencas.find((x) => x.email === "download@teste.com");
    try {
      // O admin configura o lançamento: só ele, e o link tem que ser um endereço.
      assert.equal((await chama("anon", "PUT", "/api/admin/lancamento", {})).status, 401);
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { lancamento: { url: "lnk_dl" } })).status, 400);
      // Nada vale antes do botão: começa desligado. Ativar pede os links do modo.
      assert.equal((await chama("d", "GET", "/api/admin/lancamento")).corpo.modo_atual, "desligado");
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { modo: "lancamento" })).status, 400);
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { normal: { url: "https://www.asaas.com/c/lnk_x" }, lancamento: { url: "https://www.asaas.com/c/lnk_x" } })).status, 400);
      let lc = (await chama("d", "PUT", "/api/admin/lancamento", { normal: { url: "https://www.asaas.com/c/lnk_n", preco: "97,00" },
        lancamento: { url: "https://www.asaas.com/c/lnk_dl", preco: "R$ 37,90", ate: "" }, ponte: { url: "https://www.asaas.com/c/lnk_ponte/", preco: "37,90" } })).corpo;
      assert.deepEqual([lc.modo_atual, lc.lancamento.preco], ["desligado", "37,90"]);
      lc = (await chama("d", "PUT", "/api/admin/lancamento", { modo: "lancamento" })).corpo;
      assert.deepEqual([lc.modo_atual, lc.ponte.url], ["lancamento", "https://www.asaas.com/c/lnk_ponte/"]);
      // A venda do download: licença sem validade, no plano No seu Claude, marcada para sempre.
      await aviso("evt_dl1", { id: "pay_dl1", customer: "cus_dl", paymentLink: "lnk_dl", dueDate: "2026-12-10" });
      let l = await davi();
      assert.deepEqual([l.assinatura, l.vitalicio, l.validade, l.franquia.limite], ["claude", true, null, 0]);
      // Entra e só vê o que é do download: nada de IA do portal, e todos os agentes liberados para instalar.
      const { rows: [{ id }] } = await pool.query("SELECT id FROM licencas WHERE email = 'download@teste.com'");
      // A senha vai direto no banco: o /api/ativar tem limite por IP, e os testes seguintes precisam dele.
      const { hashSenha } = await import("../auth.js");
      await pool.query("UPDATE licencas SET senha_hash = $1 WHERE id = $2", [await hashSenha("senha-do-davi-1"), id]);
      assert.equal((await chama("dl", "POST", "/api/entrar", { email: "download@teste.com", senha: "senha-do-davi-1" })).status, 200);
      assert.equal((await chama("dl", "PUT", "/api/admin/lancamento", {})).status, 402); // fora do download: barrado antes de chegar ao admin
      const eu = (await chama("dl", "GET", "/api/eu")).corpo;
      assert.equal(eu.so_claude, true);
      // As aulas: "em breve" sem link; com o link na Administração, o botão aparece para todos.
      assert.equal(eu.aulas, null);
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { aulas: { url: "aulas.exemplo.com" } })).status, 400);
      await chama("d", "PUT", "/api/admin/lancamento", { aulas: { url: "https://aulas.exemplo.com/rebanho" } });
      assert.equal((await chama("dl", "GET", "/api/eu")).corpo.aulas, "https://aulas.exemplo.com/rebanho");
      assert.equal((await chama("d", "GET", "/api/eu")).corpo.aulas, "https://aulas.exemplo.com/rebanho");
      assert.deepEqual([eu.ponte.preco, eu.ponte.url, eu.ponte.cheio], ["37,90", "https://www.asaas.com/c/lnk_ponte/", "97"]);
      const bloq = await chama("dl", "POST", "/api/agentes/aurora-rotina/conversar", { texto: "oi" });
      assert.equal(bloq.status, 402);
      assert.equal(bloq.corpo.so_claude, true);
      for (const [m, u] of [["GET", "/api/rodada"], ["GET", "/api/plano"], ["PUT", "/api/marco-zero"], ["GET", "/api/entrevista"]]) assert.equal((await chama("dl", m, u, m === "PUT" ? {} : undefined)).status, 402, u);
      assert.equal((await chama("dl", "GET", "/api/agentes/estrela-meta")).corpo.liberado, true);
      assert.equal((await chama("dl", "POST", "/api/agentes/estrela-meta/etapas/baixar", { feito: true })).status !== 403, true);
      assert.equal((await chama("dl", "PUT", "/api/cerebro", { dados: { empresa: "Oficina do Davi" } })).status, 200);
      assert.equal((await chama("dl", "GET", "/baixar/cerebro")).status, 200);
      const conta = (await chama("dl", "GET", "/api/conta")).corpo;
      assert.deepEqual([conta.plano.slug, conta.plano.preco_txt, conta.so_claude, conta.vitalicio, Object.keys(conta.planos).includes("claude")], ["claude", "37,90", true, true, false]);
      assert.equal(conta.assinar.essencial, "https://www.asaas.com/c/lnk_ess");
      // A ponte: um mês de Essencial a partir do pagamento; o convite some e a IA do portal abre.
      await aviso("evt_dl2", { id: "pay_dl2", customer: "cus_dl", paymentLink: "lnk_ponte", paymentDate: "2026-12-10" });
      l = await davi();
      assert.deepEqual([l.assinatura, l.plano_efetivo, l.validade.slice(0, 10)], ["essencial", "essencial", "2027-01-10"]);
      assert.ok(l.ponte_em);
      const eu2 = (await chama("dl", "GET", "/api/eu")).corpo;
      assert.deepEqual([eu2.so_claude, eu2.ponte], [false, null]);
      assert.notEqual((await chama("dl", "GET", "/api/rodada")).status, 402);
      // Faltando 3 dias ou menos para o fim do 1º mês: um e-mail, uma vez, com o botão de assinar.
      const { avisaFimDaPonte } = await import("../servidor.js");
      assert.equal(await avisaFimDaPonte("https://portal.exemplo.com"), 0); // ainda falta um mês
      await pool.query("UPDATE licencas SET validade = current_date + 2, ponte_em = current_date + 2 - interval '1 month' WHERE id = $1", [id]);
      assert.equal(await avisaFimDaPonte("https://portal.exemplo.com"), 1);
      assert.equal(await avisaFimDaPonte("https://portal.exemplo.com"), 0);
      assert.match(emails.at(-1).subject, /Seu 1º mês do Essencial acaba em \d\d\/\d\d/);
      assert.match(emails.at(-1).text, /https:\/\/www\.asaas\.com\/c\/lnk_ess/);
      assert.match(emails.at(-1).text, /o download continua seu/);
      // O estorno do 1º mês tira só o mês: a licença continua, de volta ao No seu Claude.
      await estorno("evt_dl2r", { id: "pay_dl2", customer: "cus_dl", paymentLink: "lnk_ponte" });
      l = await davi();
      assert.deepEqual([l.ativa, l.assinatura, l.validade, l.vitalicio], [true, "claude", null, true]);
      assert.equal((await chama("dl", "GET", "/api/eu")).corpo.so_claude, true);
      // O mês acaba: a licença não trava, volta para o No seu Claude, e a ponte não volta.
      await pool.query("UPDATE licencas SET validade = current_date - 1 WHERE id = $1", [id]);
      const eu3 = (await chama("dl", "GET", "/api/eu"));
      assert.equal(eu3.status, 200);
      assert.deepEqual([eu3.corpo.so_claude, eu3.corpo.ponte], [true, null]);
      assert.equal((await davi()).plano_efetivo, "claude");
      assert.equal((await chama("dl", "POST", "/api/sair")).status, 200);
      assert.equal((await chama("dl", "POST", "/api/entrar", { email: "download@teste.com", senha: "senha-do-davi-1" })).status, 200);
      // Assina o Essencial: o prazo é o da assinatura (não vira para sempre), e o plano volta.
      await aviso("evt_dl3", { id: "pay_dl3", customer: "cus_dl", paymentLink: "lnk_ess", subscription: "sub_dl", dueDate: "2027-02-01" });
      l = await davi();
      assert.deepEqual([l.assinatura, l.plano_efetivo, l.validade.slice(0, 10)], ["essencial", "essencial", "2027-03-08"]);
      // Comprar o download de novo não mexe no prazo nem no plano de quem assina.
      await aviso("evt_dl4", { id: "pay_dl4", customer: "cus_dl", paymentLink: "lnk_dl", dueDate: "2027-02-02" });
      l = await davi();
      assert.deepEqual([l.assinatura, l.validade.slice(0, 10)], ["essencial", "2027-03-08"]);
      // Passado o último dia, vale o normal sozinho: o preço é o normal, e o convite do 1º mês continua.
      await pool.query("UPDATE licencas SET plano = 'claude', ponte_em = NULL, validade = NULL WHERE id = $1", [id]);
      assert.ok((await chama("dl", "GET", "/api/eu")).corpo.ponte);
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { lancamento: { ate: "2020-01-01" } })).corpo.modo_atual, "normal");
      assert.equal((await chama("dl", "GET", "/api/eu")).corpo.ponte.preco, "37,90");
      assert.equal((await chama("dl", "GET", "/api/conta")).corpo.plano.preco_txt, "97,00");
      // Ativar normal: o convite continua; sem o link do 1º mês, some. Desligado, também some.
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { modo: "normal", lancamento: { ate: "" } })).corpo.modo_atual, "normal");
      assert.ok((await chama("dl", "GET", "/api/eu")).corpo.ponte);
      await chama("d", "PUT", "/api/admin/lancamento", { ponte: { url: "" } });
      assert.equal((await chama("dl", "GET", "/api/eu")).corpo.ponte, null);
      await chama("d", "PUT", "/api/admin/lancamento", { modo: "desligado", ponte: { url: "https://www.asaas.com/c/lnk_ponte" } });
      assert.equal((await chama("dl", "GET", "/api/eu")).corpo.ponte, null);
      // O pagamento do link de lançamento que chegar atrasado ainda vale.
      await pool.query("UPDATE licencas SET vitalicio = FALSE, plano = NULL WHERE id = $1", [id]);
      await aviso("evt_dl5", { id: "pay_dl5", customer: "cus_dl", paymentLink: "lnk_dl", dueDate: "2027-02-03" });
      assert.equal((await davi()).vitalicio, true);
      // O estorno do download de quem só tem o download suspende a licença.
      await pool.query("UPDATE licencas SET plano = 'claude', validade = NULL WHERE id = $1", [id]);
      await estorno("evt_dl5r", { id: "pay_dl5", customer: "cus_dl", paymentLink: "lnk_dl" });
      l = await davi();
      assert.deepEqual([l.ativa, l.vitalicio], [false, false]);
      assert.equal((await chama("dl", "GET", "/api/eu")).status, 401);
      // Vendas: as assinaturas e o pacote também têm link e preço na Administração (sem mexer nos Segredos).
      const A = await import("../assinatura.js");
      assert.equal((await chama("d", "PUT", "/api/admin/lancamento", { planos: { crescimento: { url: "https://www.asaas.com/c/lnk_dl" } } })).status, 400); // link repetido
      await chama("d", "PUT", "/api/admin/lancamento", { planos: { crescimento: { url: "https://www.asaas.com/c/lnk_cre", preco: "247" } }, pacote: { url: "https://www.asaas.com/c/lnk_pac2", preco: "24,90" } });
      assert.equal(A.planosDosLinks().lnk_cre, "crescimento");
      assert.equal(A.linkDoPacote(), "lnk_pac2");
      const c2 = (await chama("d", "GET", "/api/conta")).corpo;
      assert.deepEqual([c2.planos.crescimento.preco_txt, c2.planos.crescimento.preco, c2.assinar.crescimento, c2.franquia.pacote.preco, c2.franquia.pacote.url],
        ["247", 247, "https://www.asaas.com/c/lnk_cre", "24,90", "https://www.asaas.com/c/lnk_pac2"]);
      assert.equal(c2.assinar.essencial, "https://www.asaas.com/c/lnk_ess"); // sem link aqui, vale o SITE_LINK_ESSENCIAL
      await chama("d", "PUT", "/api/admin/lancamento", { modo: "desligado", normal: { url: "" }, lancamento: { url: "" }, ponte: { url: "" },
        planos: { crescimento: { url: "", preco: "197" } }, pacote: { url: "", preco: "39" } });
    } finally {
      for (const k of ["ASAAS_WEBHOOK_TOKEN", "ASAAS_API_KEY", "ASAAS_API_URL", "ASAAS_PLANOS", "SITE_LINK_ESSENCIAL", "RESEND_API_KEY", "RESEND_API_URL", "EMAIL_DE"]) delete process.env[k];
      fake.close();
    }
  });

  test("o Motor no portal: Começar, o time, a rodada e o fechamento sem IA", async () => {
    const { codigo } = await criaLicenca({ email: "motor@teste.com", nome: "Rita Alves", empresa: "Padaria Trigo" });
    assert.equal((await chama("m", "POST", "/api/ativar", { email: "motor@teste.com", codigo, senha: "senha-da-rita-1" })).status, 200);
    let m = await chama("m", "GET", "/api/motor");
    assert.equal(m.corpo.marco.feito, false);
    assert.equal(m.corpo.rodada, null);
    assert.equal(m.corpo.time.length, 8);
    assert.ok(m.corpo.time.every((t) => !t.ativa));
    assert.equal((await chama("m", "GET", "/api/rodada")).status, 409);
    assert.equal((await chama("m", "POST", "/api/ovelhas/mimosa-equipe/ativar", {})).status, 409);
    // Marco Zero pela metade: salva, mas ninguém entra ainda.
    let r = await chama("m", "PUT", "/api/marco-zero", { dados: { escopo: "A empresa inteira", dor: "Perda de pão" } });
    assert.equal(r.corpo.feito, false);
    assert.ok(r.corpo.faltam.length >= 4);
    r = await chama("m", "PUT", "/api/marco-zero", { dados: {
      escopo: "A empresa inteira", dor: "Perda de pão", dor_numero: "4,1%", processo: "A fornada da tarde", reuniao_dia: "Segunda", reuniao_hora: "8h30",
      diagnostico: { rotina: "42", equipe: 150, cliente: "", invasor: 1 }, invasor: "x" } });
    assert.equal(r.corpo.feito, true);
    m = await chama("m", "GET", "/api/motor");
    assert.deepEqual(m.corpo.marco.dados.diagnostico, { rotina: 42, equipe: 100 });
    assert.equal(m.corpo.marco.dados.invasor, undefined);
    assert.deepEqual(m.corpo.time.filter((t) => t.ativa).map((t) => t.slug), ["shepherd", "aurora-rotina"]);
    assert.equal(m.corpo.proxima, "mimosa-equipe");
    assert.equal(m.corpo.time.find((t) => t.slug === "mimosa-equipe").recomendada, false);

    // A primeira rodada: sem abertura do Shepherd, só a montagem da Aurora.
    const rod = await chama("m", "GET", "/api/rodada");
    assert.equal(rod.status, 200);
    assert.equal(rod.corpo.estado, "aberta");
    assert.ok(rod.corpo.perguntas.length > 0);
    assert.ok(rod.corpo.perguntas.every((p) => p.agente === "aurora-rotina" && p.fase === "montagem"));
    assert.equal(rod.corpo.faltam, rod.corpo.perguntas.length);
    assert.equal((await chama("m", "POST", "/api/rodada/resposta", { agente: "aurora-rotina", pergunta: "inventada", texto: "x" })).status, 404);
    assert.equal((await chama("m", "POST", "/api/rodada/resposta", { agente: "aurora-rotina", pergunta: "lembrar", texto: "  " })).status, 400);
    const ns = await chama("m", "POST", "/api/rodada/resposta", { agente: "aurora-rotina", pergunta: "lembrar", nao_sei: true });
    // A mensagem para quem sabe é escrita para a equipe, não é a pergunta feita ao dono.
    assert.match(ns.corpo.quem_sabe, /^Oi! Uma ajuda rápida[\s\S]*equipe esquecendo/);
    // Numa decisão do dono, não há mensagem: a ovelha sugere.
    const sug = await chama("m", "POST", "/api/rodada/resposta", { agente: "aurora-rotina", pergunta: "poucas", nao_sei: true });
    assert.equal(sug.corpo.quem_sabe, null);
    assert.equal(sug.corpo.sugere, true);
    assert.equal((await chama("m", "POST", "/api/rodada/fechar", {})).status, 400);
    for (const p of rod.corpo.perguntas)
      await chama("m", "POST", "/api/rodada/resposta", { agente: p.agente, pergunta: p.id, texto: "Resposta de " + p.id, prova: "visto" });
    const rod2 = await chama("m", "GET", "/api/rodada");
    assert.equal(rod2.corpo.faltam, 0);
    assert.equal(rod2.corpo.perguntas[0].resposta.prova, "visto");
    // Sem a chave da API, a rodada fecha guardando as respostas, e avisa.
    const f = await chama("m", "POST", "/api/rodada/fechar", {});
    assert.equal(f.corpo.estado, "fechada");
    const rod3 = await chama("m", "GET", "/api/rodada");
    assert.equal(rod3.corpo.estado, "fechada");
    assert.match(rod3.corpo.erro, /chave da API/);
    assert.equal((await chama("m", "POST", "/api/rodada/resposta", { agente: "aurora-rotina", pergunta: "lembrar", texto: "x" })).status, 409);
    assert.equal((await chama("m", "POST", "/api/rodada/prioridade", { texto: "Fornada da tarde no horário" })).status, 200);
    // Dá para refazer quando o fechamento não trouxe as entregas.
    assert.equal((await chama("m", "POST", "/api/rodada/reabrir", {})).status, 200);
    assert.equal((await chama("m", "GET", "/api/rodada")).corpo.estado, "aberta");

    // Ativar antes da hora: o Shepherd avisa; com "antecipar", a decisão é do dono.
    const a1 = await chama("m", "POST", "/api/ovelhas/mimosa-equipe/ativar", {});
    assert.equal(a1.status, 409);
    assert.equal(a1.corpo.aviso, true);
    assert.match(a1.corpo.erro, /Aurora ainda não pegou/);
    assert.equal((await chama("m", "POST", "/api/ovelhas/inventada/ativar", {})).status, 404);
    const pulo = await chama("m", "POST", "/api/ovelhas/clara-cliente/ativar", { antecipar: true });
    assert.equal(pulo.status, 409);
    assert.match(pulo.corpo.erro, /Primeiro ative Mimosa/);
    const a2 = await chama("m", "POST", "/api/ovelhas/mimosa-equipe/ativar", { antecipar: true });
    assert.equal(a2.corpo.antecipada, true);
    const t = (await chama("m", "GET", "/api/motor")).corpo.time.find((x) => x.slug === "mimosa-equipe");
    assert.equal(t.ativa, true);
    assert.equal(t.antecipada, true);
    // A Mimosa ativa entra na rodada aberta, com as perguntas de montagem.
    const rod4 = await chama("m", "GET", "/api/rodada");
    assert.ok(rod4.corpo.perguntas.some((p) => p.agente === "mimosa-equipe" && p.fase === "montagem"));
    assert.ok(rod4.corpo.faltam > 0);
    // Ativa, a ovelha conversa (aqui, sem chave da API, a conversa explica que ainda não foi ligada).
    assert.equal((await chama("m", "POST", "/api/agentes/mimosa-equipe/conversar", { texto: "oi" })).status, 503);
    const e = await chama("m", "GET", "/api/ovelhas/aurora-rotina/entregas");
    assert.deepEqual(e.corpo.entregas, []);
    assert.ok(e.corpo.perguntas.semana.length > 0);
    assert.match(e.corpo.libera, /duas semanas/);
  });

  test("pesquisa por link: cliente com contato, equipe anônima", async () => {
    const pc = await chama("m", "GET", "/api/pesquisas/cliente");
    assert.equal(pc.status, 200);
    assert.match(pc.corpo.qr, /<svg/);
    assert.equal(pc.corpo.n, 0);
    const caminho = new URL(pc.corpo.link).pathname;
    assert.equal((await chama("m", "GET", "/api/pesquisas/cliente")).corpo.link, pc.corpo.link);
    assert.equal((await chama("m", "GET", "/api/pesquisas/fornecedor")).status, 404);
    const pag = await fetch(base + caminho);
    assert.equal(pag.status, 200);
    assert.match(await pag.text(), /Padaria Trigo[\s\S]*recomendaria/);
    assert.equal((await fetch(base + "/p/naoexiste")).status, 404);
    const envia = (c, corpo) => fetch(base + c, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(corpo) });
    assert.equal((await envia(caminho, { nota: "11" })).status, 400);
    const ok = await envia(caminho, { nota: "10", motivo: "Pão quente", contato: "11 99999-0000" });
    assert.equal(ok.status, 303);
    await envia(caminho, { nota: "4", motivo: "Fila grande" });
    await envia(caminho, { nota: "8", site: "robô" }); // a armadilha de robô não conta
    const rc = (await chama("m", "GET", "/api/pesquisas/cliente")).corpo;
    assert.equal(rc.n, 2);
    assert.equal(rc.nps, 0);
    assert.equal(rc.itens.find((i) => i.nota === 10).contato, "11 99999-0000");
    // Equipe: o contato não é guardado, e os comentários só aparecem a partir de 5 respostas.
    const pe = (await chama("m", "GET", "/api/pesquisas/equipe")).corpo;
    const ce = new URL(pe.link).pathname;
    for (let i = 0; i < 4; i++) await envia(ce, { nota: String(6 + i), motivo: "motivo " + i, contato: "não guardar" });
    let re = (await chama("m", "GET", "/api/pesquisas/equipe")).corpo;
    assert.equal(re.n, 4);
    assert.equal(re.escondido, true);
    assert.deepEqual(re.itens, []);
    await envia(ce, { nota: "10" });
    re = (await chama("m", "GET", "/api/pesquisas/equipe")).corpo;
    assert.equal(re.itens.length, 5);
    assert.ok(re.itens.every((i) => i.contato === null));
    // Outra empresa não enxerga as respostas desta.
    assert.equal((await chama("anon", "GET", "/api/pesquisas/cliente")).status, 401);
  });

  test("o fechamento com IA: cada ovelha entrega e o Shepherd sugere a prioridade", async () => {
    const http = await import("node:http");
    const pedidos = [];
    const sugeridos = [];
    const arvores = []; // os pedidos da Árvore de Decisão (a árvore inteira e o foco escrito pelo dono)
    const falhas = {}; // quantas vezes a entrega de cada ovelha ainda vai falhar
    const fake = http.createServer((req, res) => {
      let corpo = "";
      req.on("data", (c) => (corpo += c));
      req.on("end", () => {
        const b = JSON.parse(corpo);
        const quem = b.system[0].text.match(/Você é (?:o|a) (\w+)/)[1];
        const daArvore = /Você monta agora, de uma vez/.test(b.system[0].text) ? "arvore" : /Transforme o que ele escreveu/.test(b.system[0].text) ? "livre" : null;
        // As sugestões da rodada: sugere a resposta de cada pergunta listada na mensagem.
        const ids = /SUA SUGESTÃO/.test(b.system[0].text) ? [...b.messages[0].content.matchAll(/- id "([^"]+)"/g)].map((m) => m[1]) : null;
        if (!ids && falhas[quem] > 0) { falhas[quem]--; res.writeHead(400, { "Content-Type": "application/json" }); return res.end('{"type":"error","error":{"type":"invalid_request_error","message":"falhou"}}'); }
        if (daArvore) arvores.push({ tipo: daArvore, b });
        else if (ids) sugeridos.push({ quem, ids }); else pedidos.push(b);
        const texto = daArvore === "arvore" ? "```json\n" + JSON.stringify(/A primeira pergunta é do portal/.test(b.messages[0].content) ? { ...ARVORE_DA_IA, focos: [...ARVORE_DA_IA.focos, ...EXTRAS_DA_IA] } : ARVORE_DA_IA) + "\n```"
          : daArvore === "livre" ? "```json\n" + JSON.stringify({ foco: { titulo: "Vender mais encomendas", engrenagem: "Cliente", numero: { nome: "Encomendas", hoje: "não é medido", meta: "10", direcao: "maior" }, porque: ["Você escreveu."], acoes: [{ texto: "Ligar para 5 clientes", quem: "Rita", ate: "quarta" }] } }) + "\n```"
          : ids ? "```json\n" + JSON.stringify({ sugestoes: [...ids.map((id) => ({ pergunta: id, texto: "Sugestão " + id, porque: "porque Padrão está em 22%" })), { pergunta: "inventada", texto: "x" }] }) + "\n```" : `Entrega da ${quem}.\n\n\`\`\`json\n{"propostas":[{"titulo":"Ação de ${quem}","detalhe":"Rita · sexta · foto"}],"engate":{"pronto":${quem === "Aurora"},"motivo":"teste"}}\n\`\`\``;
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        const ev = (tipo, d) => res.write(`event: ${tipo}\ndata: ${JSON.stringify({ type: tipo, ...d })}\n\n`);
        ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: b.model, content: [], stop_reason: null, usage: { input_tokens: 100, output_tokens: 0 } } });
        ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
        ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: texto } });
        ev("content_block_stop", { index: 0 });
        ev("message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: 50 } });
        ev("message_stop", {});
        res.end();
      });
    });
    await new Promise((ok) => fake.listen(0, ok));
    Object.assign(process.env, { ANTHROPIC_API_KEY: "sk-teste", ANTHROPIC_BASE_URL: `http://localhost:${fake.address().port}` });
    try {
      // O dono importa o relatório do Diagnóstico: o que ele digitou (Rotina 42) vale; o resto vem do e-mail.
      const imp = await chama("m", "PUT", "/api/marco-zero", { dados: {
        escopo: "A empresa inteira", dor: "Perda de pão", dor_numero: "4,1%", processo: "A fornada da tarde", reuniao_dia: "Segunda", reuniao_hora: "8h30",
        diagnostico: { rotina: "42" }, diagnostico_relatorio: EMAIL_DIAGNOSTICO } });
      assert.equal(imp.corpo.feito, true);
      const mz = (await chama("m", "GET", "/api/motor")).corpo.marco.dados;
      assert.deepEqual(mz.diagnostico, { rotina: 42, equipe: 55, cliente: 71, acoes: 48, padrao: 22, auditoria: 35, meta: 60 });
      assert.equal(mz.diagnostico_total, 62);
      assert.equal(mz.diagnostico_estagio, "Sincronização");
      // Com a API ligada, a rodada parte do Plano da Excelência: sem plano aprovado, ela orienta a fazer o plano.
      let rod = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.deepEqual(rod, { sem_plano: true, plano: null, ia: true });
      assert.equal((await chama("m", "POST", "/api/rodada/fechar", {})).status, 409);
      assert.equal((await chama("m", "GET", "/api/motor")).corpo.sem_plano, true);
      const { segundaDe } = await import("../motor.js");
      const semanas = Array.from({ length: 13 }, (_, k) => ({ semana: k + 1, inicio: segundaDe(), foco: "", ovelha: "aurora-rotina", acoes: [] }));
      await pool.query(`INSERT INTO planos (licenca_id, estado, inicio, dados, aprovado_em) SELECT id, 'aprovado', $1, $2, now() FROM licencas WHERE email = 'motor@teste.com'`,
        [segundaDe(), JSON.stringify({ manchete: "Plano da Rita", meta: "", semanas })]);
      const mot = (await chama("m", "GET", "/api/motor")).corpo;
      assert.equal(mot.sem_plano, false);
      assert.deepEqual([mot.semana_plano.semana, mot.semana_plano.total, mot.semana_plano.atrasadas], [1, 13, []]); // o Painel mostra a semana
      // Ao abrir a rodada, as ovelhas preparam as sugestões das perguntas de rascunho.
      rod = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(rod.plano.semana, 1);
      // As sugestões começam a ser escritas (o servidor falso responde na hora: às vezes já estão prontas).
      assert.ok(rod.preparando.length > 0 || (await pool.query("SELECT 1 FROM sugestoes WHERE estado = 'pronta'")).rows.length > 0);
      for (let i = 0; i < 50 && rod.preparando.length; i++) {
        await new Promise((ok) => setTimeout(ok, 50));
        rod = (await chama("m", "GET", "/api/rodada")).corpo;
      }
      assert.deepEqual(rod.preparando, []);
      assert.ok(sugeridos.length > 0);
      // A Aurora já foi respondida num teste anterior: só a Mimosa sugere, e só as perguntas de rascunho.
      assert.deepEqual(sugeridos.map((x) => x.quem), ["Mimosa"]);
      assert.deepEqual(sugeridos[0].ids, ["donos", "proxima"]);
      const comSug = rod.perguntas.filter((p) => p.sugestao);
      assert.ok(comSug.length >= 2);
      assert.ok(comSug.every((p) => p.rascunho && p.sugestao.texto === "Sugestão " + p.id && /22%/.test(p.sugestao.porque)));
      assert.ok(!rod.perguntas.some((p) => p.sugestao && p.id === "inventada"));
      // Abrir de novo não pede as sugestões outra vez.
      const vezes = sugeridos.length;
      await chama("m", "GET", "/api/rodada");
      assert.equal(sugeridos.length, vezes);
      // Uma é recusada ("Não se aplica"); as outras, aceitas de uma vez.
      const recusa = await chama("m", "POST", "/api/rodada/resposta", { agente: comSug[0].agente, pergunta: comSug[0].id, origem: "recusada" });
      assert.equal(recusa.status, 200);
      const todas = await chama("m", "POST", "/api/rodada/aceitar-sugestoes", {});
      assert.equal(todas.corpo.aceitas, comSug.length - 1);
      rod = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(rod.perguntas.find((p) => p.id === comSug[0].id && p.agente === comSug[0].agente).resposta.origem, "recusada");
      assert.equal(rod.perguntas.find((p) => p.id === comSug[1].id && p.agente === comSug[1].agente).resposta.texto, "Sugestão " + comSug[1].id);
      for (const p of rod.perguntas.filter((x) => !x.resposta))
        await chama("m", "POST", "/api/rodada/resposta", { agente: p.agente, pergunta: p.id, texto: "Resposta " + p.id });
      falhas.Aurora = 1; // falha uma vez: a nova tentativa resolve
      falhas.Mimosa = 2; // falha as duas: a rodada fecha avisando, e o dono refaz só a dela
      // A Equipe já pegou (engate da Mimosa): a Cliente, a próxima, está liberada para virar foco.
      await pool.query("UPDATE ativacoes SET engatada_em = now() WHERE agente = 'mimosa-equipe' AND licenca_id = (SELECT licenca_id FROM rodadas WHERE estado = 'aberta' ORDER BY semana DESC LIMIT 1)");
      assert.equal((await chama("m", "POST", "/api/rodada/refazer", {})).status, 409); // ainda não há o que refazer
      const f = await chama("m", "POST", "/api/rodada/fechar", {});
      assert.equal(f.status, 202);
      let r;
      const esperaFechar = async () => {
        for (let i = 0; i < 50; i++) {
          r = (await chama("m", "GET", "/api/rodada")).corpo;
          if (r.estado === "fechada") break;
          await new Promise((ok) => setTimeout(ok, 50));
        }
      };
      await esperaFechar();
      assert.equal(r.estado, "fechada");
      assert.match(r.erro, /^Não consegui a entrega de: Mimosa, mesmo tentando de novo/);
      assert.deepEqual(r.entregas.map((e) => e.agente), ["shepherd", "aurora-rotina"]);
      // Tentar de novo: refaz só a Mimosa (e o resumo do Shepherd); a Aurora não é chamada outra vez.
      assert.equal((await chama("m", "POST", "/api/rodada/refazer", {})).status, 202);
      await esperaFechar();
      assert.equal(r.estado, "fechada");
      assert.equal(r.erro, null);
      assert.equal(pedidos.filter((b) => /Você é a Aurora/.test(b.system[0].text)).length, 1);
      assert.equal(pedidos.filter((b) => /Você é a Mimosa/.test(b.system[0].text)).length, 1);
      assert.deepEqual(r.entregas.map((e) => e.agente), ["shepherd", "aurora-rotina", "mimosa-equipe"]);
      assert.match(r.resumo_html, /Entrega da Shepherd/);
      // A Árvore de Decisão: montada uma vez no fechamento, junto com o resumo, e não de novo ao refazer.
      assert.equal(arvores.length, 1);
      assert.equal(arvores[0].b.system[0].cache_control.type, "ephemeral");
      assert.match(arvores[0].b.system[1].text, /A fornada da tarde/); // o cérebro e o Marco Zero
      assert.match(arvores[0].b.messages[0].content, /Entrega da Aurora[\s\S]*Nenhum: este é o primeiro foco/);
      assert.equal(r.arvore.estado, "pronta");
      assert.equal(r.arvore.raiz, "p1");
      assert.deepEqual(r.arvore.perguntas.p1.opcoes.map((o) => [o.texto, o.recomenda]), [["Perda de pão", "porque é o que mais custa"], ["Equipe", ""]]);
      assert.deepEqual(Object.keys(r.arvore.focos).sort(), ["f1", "f2"]);
      assert.equal(r.arvore.focos.f1.ovelha, "shepherd"); // a Clara (Cliente) ainda não entrou: o Shepherd acompanha
      assert.equal(r.arvore.focos.f2.ovelha, "mimosa-equipe");
      assert.match(arvores[0].b.messages[0].content, /Já estão no time: Shepherd, Aurora, Mimosa\./);
      assert.equal((await chama("m", "POST", "/api/rodada/arvore", {})).corpo.arvore.estado, "pronta"); // já pronta: não chama a IA
      assert.equal(arvores.length, 1);
      // O dono responde uma decisão do resumo antes de escolher o foco: a árvore (montada antes) é remontada
      // ao abrir, com a decisão, para o foco não contrariar o que ele acabou de decidir.
      const painelAntes = (await pool.query("SELECT painel FROM rodadas WHERE id = $1", [r.id])).rows[0].painel;
      await pool.query("UPDATE rodadas SET painel = $2 WHERE id = $1", [r.id, JSON.stringify({ manchete: "x", decisoes: [{ pergunta: "Quem anota a sobra?", porque: "", opcoes: ["Rita", "Outra pessoa…"] }] })]);
      await pool.query(`UPDATE rodadas SET arvore = jsonb_set(arvore, '{livres}', '[{"texto":"o que o dono escreveu antes","titulo":"x"}]') WHERE id = $1`, [r.id]);
      await chama("m", "POST", "/api/rodada/decisao", { i: 0, resposta: "A Rita anota no caderno, foto não" });
      assert.equal((await chama("m", "GET", "/api/rodada")).corpo.arvore.estado, "desatualizada");
      assert.equal((await chama("m", "POST", "/api/rodada/foco", { id: "f1" })).status, 409); // não confirma foco da árvore velha
      assert.equal((await chama("m", "POST", "/api/rodada/arvore", {})).status, 202);
      for (let i = 0; i < 50 && (await chama("m", "GET", "/api/rodada")).corpo.arvore?.estado !== "pronta"; i++) await new Promise((ok) => setTimeout(ok, 50));
      assert.equal(arvores.length, 2);
      assert.match(arvores[1].b.messages[0].content, /## O que o dono decidiu nesta rodada \(no resumo\)\n- Quem anota a sobra\? → o dono decidiu: A Rita anota no caderno, foto não/);
      assert.equal((await chama("m", "GET", "/api/rodada")).corpo.arvore.estado, "pronta"); // agora a árvore já viu a decisão
      assert.equal((await pool.query("SELECT arvore->'livres'->0->>'texto' AS t FROM rodadas WHERE id = $1", [r.id])).rows[0].t, "o que o dono escreveu antes"); // a remontagem guarda os focos escritos
      await pool.query(`UPDATE rodadas SET arvore = jsonb_set(arvore, '{livres}', '[]') WHERE id = $1`, [r.id]);
      await pool.query(`UPDATE rodadas SET painel = $2, decisoes = '[]'::jsonb, arvore = jsonb_set(arvore, '{decisoes_vistas}', '"[]"') WHERE id = $1`, [r.id, JSON.stringify(painelAntes)]);
      // O dono escreve com as palavras dele: o Shepherd devolve um foco, que entra como opção.
      const caminho = [{ pergunta: "Qual é a sua maior prioridade nesta semana?", resposta: "Quero vender mais encomendas" }];
      const livre = await chama("m", "POST", "/api/rodada/foco/livre", { texto: "Quero vender mais encomendas", caminho });
      assert.equal(livre.status, 200);
      assert.equal(livre.corpo.foco.id, "l1");
      assert.equal(livre.corpo.foco.ovelha, "shepherd"); // a Clara ainda não entrou
      assert.match(arvores.at(-1).b.messages[0].content, /## O que o dono escreveu\nQuero vender mais encomendas/);
      // Confirma um foco da árvore: o título vai para a prioridade da rodada; o resto fica na árvore.
      assert.equal((await chama("m", "POST", "/api/rodada/foco", { id: "f9" })).status, 404);
      const conf = await chama("m", "POST", "/api/rodada/foco", { id: "f1", caminho: [{ pergunta: "Qual é a sua maior prioridade nesta semana?", resposta: "Perda de pão" }, { pergunta: "Onde sobra?", resposta: "Tarde" }] });
      assert.equal(conf.status, 200);
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.prioridade, "Cortar a sobra da tarde");
      assert.equal(r.arvore.escolha.foco.numero.meta, "3%");
      assert.equal(r.arvore.escolha.caminho.length, 2);
      // A conversa com as ovelhas sabe do foco, com o número e as ações.
      const { contextoDaConversa } = await import("../motor.js");
      const lic = (await pool.query("SELECT id FROM licencas WHERE email = 'motor@teste.com'")).rows[0].id;
      assert.match(await contextoDaConversa(lic), /O foco da semana \(o dono escolheu na Árvore de Decisão\): Cortar a sobra da tarde · engrenagem: Cliente · número: Sobra, hoje 4,1%, meta 3% \(quanto menor, melhor\) · ações: Anotar \(Rita, segunda\)/);
      // Trocar o foco e ficar com o que ele escreveu.
      await chama("m", "POST", "/api/rodada/foco", { id: "" });
      assert.equal((await chama("m", "GET", "/api/rodada")).corpo.prioridade, null);
      await chama("m", "POST", "/api/rodada/foco", { id: "l1" });
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.arvore.escolha.foco.livre, "Quero vender mais encomendas");
      assert.equal(r.prioridade, "Vender mais encomendas");
      // O número do foco virou um indicador da empresa, com a direção que estava no foco que o dono confirmou.
      const inds = (await pool.query("SELECT id, nome, direcao, direcao_origem FROM indicadores WHERE licenca_id = $1 ORDER BY id", [lic])).rows;
      assert.deepEqual(inds.map((i) => [i.nome, i.direcao?.direcao, i.direcao_origem]), [["Sobra", "menor", "escolha"], ["Encomendas", "maior", "escolha"]]);
      assert.equal(r.arvore.escolha.foco.numero.indicador, `i${inds[1].id}`);
      assert.equal(r.arvore.escolha.seguiu, false); // escreveu o próprio foco: um fato para os padrões
      // As ações do foco se marcam como as do plano (mesmas marcas), e outra empresa não marca a ação desta.
      const ma = await chama("m", "POST", "/api/plano/acao", { id: `f${r.id}a1`, feito: true });
      assert.equal(ma.corpo.foco_acao.estado, "feito");
      assert.equal((await chama("m", "GET", "/api/rodada")).corpo.foco_acoes[0].estado, "feito");
      const outra = (await pool.query("SELECT id FROM licencas WHERE email = 'novo@teste.com'")).rows[0].id;
      await pool.query("INSERT INTO planos (licenca_id, estado, inicio, dados, aprovado_em) VALUES ($1,'aprovado',current_date,'{\"semanas\":[]}',now()) ON CONFLICT DO NOTHING", [outra]);
      assert.equal((await chama("n", "POST", "/api/plano/acao", { id: `f${r.id}a1`, feito: true })).status, 404);
      await pool.query("DELETE FROM planos WHERE licenca_id = $1", [outra]);
      // O que a árvore gastou entra no custo do mês.
      const gasto = (await pool.query("SELECT arvore_tokens_entrada AS e FROM rodadas WHERE licenca_id = $1 AND estado = 'fechada' ORDER BY semana DESC LIMIT 1", [lic])).rows[0].e;
      assert.equal(gasto, 300); // a árvore, a remontada (depois da decisão) e o foco livre

      assert.equal(r.entregas[1].propostas[0].titulo, "Ação de Aurora");
      // Aurora e Mimosa uma vez cada; o Shepherd duas vezes em cada fechamento (esta IA simulada não manda
      // o resumo em partes: ele tenta mais uma vez e, na segunda, fica o resumo em texto).
      assert.equal(pedidos.length, 6);
      assert.equal(r.painel, null);
      // O cérebro e o Marco Zero vão no contexto; as respostas vão na mensagem.
      assert.match(pedidos[0].system[1].text, /A fornada da tarde/);
      // O Diagnóstico vai para as ovelhas: as porcentagens em ordem e o relatório inteiro.
      assert.match(pedidos[0].system[1].text, /nota geral 62\/100 \(estágio: Sincronização\) · Passo a passo 22% · Conferência 35%/);
      assert.match(pedidos[0].system[1].text, /Relatório do Diagnóstico da Excelência \(importado pelo dono[^\n]*\n[\s\S]*Padrão\s+22%/);
      assert.match(pedidos[0].messages[0].content, /Resposta de lembrar|Resposta lembrar/);
      assert.equal(pedidos[0].system[0].cache_control.type, "ephemeral");
      // A entrega sabe o que veio de sugestão aceita e o que foi recusado.
      const todasMsgs = pedidos.map((p) => p.messages[0].content).join("\n");
      assert.match(todasMsgs, /Sugestão [^\n]*aceita pelo dono/);
      assert.match(todasMsgs, /Não se aplica[^\n]*recusou/);
      // A Aurora disse que está pronta: a Mimosa passa a ser a recomendada... e a Clara, a próxima.
      const m = (await chama("m", "GET", "/api/motor")).corpo;
      assert.equal(m.time.find((t) => t.slug === "aurora-rotina").pronta, true);
      assert.equal(m.proxima, "clara-cliente");
      const ap = await chama("m", "POST", `/api/entregas/${r.entregas[1].id}/aprovar`, {});
      assert.ok(ap.corpo.aprovada_em);
      assert.equal((await chama("m", "GET", "/api/ovelhas/aurora-rotina/entregas")).corpo.entregas.length, 1);
      // A rodada seguinte: a Aurora já entregou, então pergunta a semana (e não a montagem).
      assert.match(segundaDe(new Date("2026-12-05T12:00:00Z")), /^2026-11-30$/);
      assert.equal(segundaDe(new Date("2026-12-07T02:00:00Z")), "2026-11-30"); // domingo à noite em Brasília
      // A semana seguinte: a rodada abre conferindo o foco (fez? qual o número?), antes de tudo.
      await pool.query("UPDATE rodadas SET semana = semana - 7 WHERE licenca_id = $1", [lic]);
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.estado, "aberta");
      const [pf, pn] = r.perguntas;
      assert.deepEqual([pf.id, pn.id], ["foco", "foco_numero"]);
      assert.equal(pf.texto, "O foco da semana passada foi “Vender mais encomendas”. Você fez o combinado?");
      assert.match(pn.texto, /^E o número\? Encomendas: antes, não era medido, e a meta é 10\./);
      assert.ok(!r.perguntas.some((p) => p.id === "prioridade")); // a pergunta antiga da prioridade sai
      assert.equal(pf.resposta?.origem, "plano"); // as ações do foco foram marcadas na semana: já chega respondida
      await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco", texto: "Feito", prova: "prova" });
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.perguntas[1].leitura, null); // falta o número
      // Não mediu: a pergunta vai pronta para quem sabe, e a leitura diz que sem número não dá para saber.
      const naoMedi = await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", nao_sei: true });
      assert.match(naoMedi.corpo.quem_sabe, /Quanto deu nesta semana: Encomendas\?/);
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.perguntas[1].leitura.resultado, "sem_medida");
      // Dois números sem dizer qual é o de agora: o portal não escolhe. Pergunta, e só grava o confirmado.
      const amb = await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", texto: "eram 2, agora 4" });
      assert.deepEqual(amb.corpo.confirmar.candidatos.map((c) => c.valor), [2, 4]);
      assert.equal((await chama("m", "GET", "/api/rodada")).corpo.perguntas[1].resposta.nao_sei, true); // nada gravado
      assert.equal((await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", texto: "eram 2, agora 4", valor: 7 })).status, 400);
      await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", texto: "eram 2, agora 4", valor: 4 });
      assert.match((await chama("m", "GET", "/api/rodada")).corpo.perguntas[1].leitura.texto, /^Tarefa feita\. Primeira medida: 4\./);
      await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", texto: "4 encomendas" });
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.perguntas[1].leitura.texto, "Tarefa feita. Primeira medida: 4 encomendas. Agora dá para acompanhar até a meta: 10.");
      assert.equal(r.perguntas[0].leitura, null); // a leitura aparece uma vez, depois do número
      // Fecha a semana: o resumo do Shepherd e a nova árvore recebem a conferência, não só as respostas.
      for (const p of r.perguntas.filter((x) => !x.resposta))
        await chama("m", "POST", "/api/rodada/resposta", { agente: p.agente, pergunta: p.id, ...(p.tipo === "opcoes" ? { texto: p.opcoes[0] } : { texto: "Resposta " + p.id }) });
      const antesDoFecho = pedidos.length;
      assert.equal((await chama("m", "POST", "/api/rodada/fechar", {})).status, 202);
      await esperaFechar();
      assert.equal(r.estado, "fechada");
      const conferencia = /## O foco da semana passada \(o dono escolheu na Árvore de Decisão\)\nVender mais encomendas[^\n]*\nA conferência do portal \(tarefa × resultado\): Tarefa feita\. Primeira medida: 4 encomendas\./;
      const doShepherd = pedidos.slice(antesDoFecho).filter((b) => /Você fecha a rodada/.test(b.messages[0].content));
      assert.ok(doShepherd.length >= 1);
      assert.match(doShepherd[0].messages[0].content, conferencia);
      assert.match(arvores.at(-1).b.messages[0].content, conferencia);
      assert.match(arvores.at(-1).b.messages[0].content, /## Os focos das semanas anteriores\n- Semana de [\d/]+: Vender mais encomendas/);
      // A recomendação do portal (primeira medida: firmar) vai para a IA, e a árvore nova abre com a pergunta do portal.
      assert.match(arvores.at(-1).b.messages[0].content, /O portal recomenda firmar o mesmo foco mais uma semana, porque esta foi a primeira medida/);
      assert.match(arvores.at(-1).b.messages[0].content, /## A primeira pergunta é do portal\nO portal abre a árvore perguntando ao dono o que fazer com o foco “Vender mais encomendas”/);
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      assert.equal(r.perguntas[1].leitura.recomendacao.acao, "firmar");
      assert.equal(r.arvore.raiz, "portal");
      const q0 = r.arvore.perguntas.portal;
      assert.equal(q0.pergunta, "O que fazer com o foco “Vender mais encomendas”?");
      assert.deepEqual(q0.opcoes.map((o) => [o.leva_a, !!o.recomenda]), [["f_firmar", true], ["f_ajustar", false], ["f_menor", false], ["p1", false]]);
      assert.ok(r.arvore.focos.f_firmar);
      // A IA recebe a etapa do Método, os números da empresa (com a origem de cada medida) e os padrões.
      const msg = arvores.at(-1).b.messages[0].content;
      assert.match(msg, /## A etapa da empresa no Método \(Motor da Excelência\)\nEngrenagens já montadas: Rotina, Equipe\. A próxima a montar: Cliente \(liberada\)\./);
      assert.match(msg, /- i\d+: Encomendas · direção: maior é melhor \(estava no foco que o dono confirmou\) · meta 10\n  4 encomendas \[rodada de [\d/]+: o dono respondeu\]/);
      assert.match(msg, /## O que os fatos mostram sobre o dono \(últimas semanas\)\nAinda não há semanas suficientes/);
      // Semana 3: o dono troca de foco (a Sobra). Semana 4: volta às encomendas. O histórico do número continua.
      await chama("m", "POST", "/api/rodada/foco", { id: "f1", caminho: [] });
      const responde = async (numero) => {
        r = (await chama("m", "GET", "/api/rodada")).corpo;
        for (const p of r.perguntas.filter((x) => !x.resposta))
          await chama("m", "POST", "/api/rodada/resposta", { agente: p.agente, pergunta: p.id, texto: p.id === "foco_numero" ? numero : p.tipo === "opcoes" ? p.opcoes[0] : "Resposta " + p.id });
        assert.equal((await chama("m", "POST", "/api/rodada/fechar", {})).status, 202);
        await esperaFechar();
      };
      await pool.query("UPDATE rodadas SET semana = semana - 7 WHERE licenca_id = $1", [lic]);
      await responde("caiu de 4,1% para 3,5%");
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      const lfs = r.perguntas.find((p) => p.id === "foco_numero").leitura;
      assert.equal(lfs.texto, "Tarefa feita, e o número andou: de 4,1% para 3,5%. Falta chegar a 3%.");
      await chama("m", "POST", "/api/rodada/foco", { id: "f_firmar", caminho: [] }); // volta às encomendas
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM indicadores WHERE licenca_id = $1", [lic])).rows[0].n, 2); // o mesmo indicador, não um novo
      await pool.query("UPDATE rodadas SET semana = semana - 7 WHERE licenca_id = $1", [lic]);
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco", texto: "Feito" });
      await chama("m", "POST", "/api/rodada/resposta", { agente: "shepherd", pergunta: "foco_numero", texto: "6 encomendas" });
      r = (await chama("m", "GET", "/api/rodada")).corpo;
      const l4 = r.perguntas.find((p) => p.id === "foco_numero").leitura;
      assert.deepEqual(l4.evolucao.pontos, ["4 encomendas", "6 encomendas"]); // a medida de duas semanas atrás voltou
      assert.match(l4.historico[0].fonte, /^rodada de [\d/]+: o dono respondeu$/);
      assert.equal(l4.recomendacao.acao, "firmar");
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_BASE_URL;
      fake.close();
    }
  });

  test("a entrevista do Shepherd: conversa, preenche o Começar e põe o Shepherd e a Aurora no time", async () => {
    const { codigo } = await criaLicenca({ email: "entrevista@teste.com", nome: "Eduarda Lima", empresa: "Operalog" });
    await chama("e", "POST", "/api/ativar", { email: "entrevista@teste.com", codigo, senha: "senha-boa-123" });
    // Sem a chave da API, vale o formulário.
    assert.equal((await chama("e", "GET", "/api/entrevista")).corpo.ia, false);
    assert.equal((await chama("e", "POST", "/api/entrevista", { texto: "oi" })).status, 503);

    const http = await import("node:http");
    const pedidos = [];
    const ROTEIRO = [
      ["Entendi: vocês distribuem gás em 6 unidades. Quem é o cliente que mais traz resultado?", { o_que_fazemos: "Distribuição de gás GLP", unidades_turnos: "6 unidades" }],
      ["Certo. E quem trabalha com você?", { quem_servimos: "Revendas do interior", promessa: "Entrega no dia", cadeiras: "Gerente · Paulo · a operação\nAssistente ·  · as notas" }],
      ["Você fez o Diagnóstico da Excelência? Se tiver o relatório, toque em Enviar o relatório.", { escopo: "A empresa inteira", dor: "Despesa financeira com nota atrasada", dor_numero: "R$ 1 mil por mês" }, true],
      ["Padrão está em 22%: é onde mais perde. Qual tarefa mais piora o problema?", {}],
      // Como na auditoria com a IA de verdade: a pergunta no meio, e o fim sem "?".
      ["Anotado. Pode ser toda segunda às 8h? Se preferir outro horário, me diga.", { processo: "Lançar as notas do dia", reuniao_dia: "segunda-feira", reuniao_hora: "8h" }],
    ];
    const fake = http.createServer((req, res) => {
      let corpo = "";
      req.on("data", (c) => (corpo += c));
      req.on("end", () => {
        const b = JSON.parse(corpo);
        pedidos.push(b);
        const ultima = b.messages[b.messages.length - 1].content;
        const vez = b.messages.filter((m) => m.role === "user").length - 2; // a 1ª é a abertura fixa
        const [msg, campos, pede] = !/ENTREVISTA DO COMEÇAR/.test(b.system[0].text) ? ["(sugestões)", {}] // a rodada aberta depois prepara sugestões
          : /Encerre/.test(ultima) ? ["Pronto, Eduarda! Com isso, eu e a Aurora entramos no seu time.", {}] : ROTEIRO[vez];
        const texto = `${msg}\n\n\`\`\`json\n${JSON.stringify({ campos, pedir_diagnostico: !!pede })}\n\`\`\``;
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        const ev = (tipo, d) => res.write(`event: ${tipo}\ndata: ${JSON.stringify({ type: tipo, ...d })}\n\n`);
        ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: b.model, content: [], stop_reason: null, usage: { input_tokens: 100, output_tokens: 0 } } });
        ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
        ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: texto } });
        ev("content_block_stop", { index: 0 });
        ev("message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: 40 } });
        ev("message_stop", {});
        res.end();
      });
    });
    await new Promise((ok) => fake.listen(0, ok));
    Object.assign(process.env, { ANTHROPIC_API_KEY: "sk-teste", ANTHROPIC_BASE_URL: `http://localhost:${fake.address().port}` });
    try {
      assert.equal((await chama("anon", "GET", "/api/entrevista")).status, 401);
      // A abertura é fixa (sem chamar a IA) e usa o nome e a empresa.
      let E = (await chama("e", "GET", "/api/entrevista")).corpo;
      assert.equal(E.ia, true);
      assert.equal(E.feito, false);
      assert.equal(E.mensagens.length, 1);
      assert.match(E.mensagens[0].texto, /^Oi, Eduarda! Eu sou o Shepherd[\s\S]*o que a Operalog faz\?/);
      assert.equal(pedidos.length, 0);
      assert.equal((await chama("e", "GET", "/api/entrevista")).corpo.mensagens.length, 1); // abrir de novo não repete
      assert.equal((await chama("e", "POST", "/api/entrevista", { texto: "  " })).status, 400);

      E = (await chama("e", "POST", "/api/entrevista", { texto: "a gente distribui gas em seis unidades" })).corpo;
      assert.equal(E.mensagens.length, 3);
      assert.equal(E.mensagens[1].papel, "dono");
      assert.equal(E.assuntos.find((a) => a.id === "empresa").feito, true);
      assert.equal(E.assuntos.find((a) => a.id === "empresa").resumo, "Operalog");
      // O Shepherd recebe a conversa (começando por uma mensagem do usuário) e o que já sabe e o que falta.
      assert.equal(pedidos[0].messages[0].role, "user");
      assert.equal(pedidos[0].messages[1].role, "assistant");
      assert.match(pedidos[0].system[0].text, /ENTREVISTA DO COMEÇAR/);
      assert.equal(pedidos[0].system[0].cache_control.type, "ephemeral");
      assert.match(pedidos[0].system[1].text, /Como a empresa se chama\? \(empresa\): Operalog/);
      assert.match(pedidos[0].system[1].text, /Ainda falta[\s\S]*O que a empresa faz/);

      await chama("e", "POST", "/api/entrevista", { texto: "revendas do interior, entrega no dia; o Paulo é gerente" });
      E = (await chama("e", "POST", "/api/entrevista", { texto: "a empresa toda; perco uns mil por mes com nota atrasada" })).corpo;
      assert.equal(E.mensagens.at(-1).pede_diagnostico, true);
      assert.equal(E.assuntos.find((a) => a.id === "equipe").resumo, "2 pessoa(s)");

      // O relatório do Diagnóstico no meio da conversa: o que não é o resultado é recusado.
      assert.equal((await chama("e", "POST", "/api/entrevista", { diagnostico_relatorio: "um texto qualquer" })).status, 422);
      E = (await chama("e", "POST", "/api/entrevista", { diagnostico_relatorio: EMAIL_DIAGNOSTICO })).corpo;
      assert.equal(E.assuntos.find((a) => a.id === "diagnostico").feito, true);
      assert.match(E.mensagens.at(-2).texto, /^Enviei o relatório do Diagnóstico \(nota 62\/100 · Sincronização\)\.$/);
      assert.equal(E.mensagens.at(-2).diagnostico, true);
      assert.match(pedidos.at(-1).messages.at(-1).content, /O portal leu o relatório: Tarefas do dia a dia 30%[\s\S]*Passo a passo 22%/);
      assert.equal(E.feito, false);

      // A última resposta completa o Começar: o Shepherd ainda perguntou, então o portal pede o encerramento.
      E = (await chama("e", "POST", "/api/entrevista", { texto: "lancar as notas; reuniao segunda as 8h" })).corpo;
      assert.equal(E.feito, true);
      assert.equal(E.falta, 0);
      assert.match(E.mensagens.at(-1).texto, /^Pronto, Eduarda!/);
      assert.equal(E.mensagens.at(-1).pede_diagnostico, false);
      // Preencheu o mesmo cérebro e o mesmo Marco Zero do formulário.
      const cer = (await chama("e", "GET", "/api/cerebro")).corpo.dados;
      assert.equal(cer.empresa, "Operalog");
      assert.match(cer.cadeiras, /Gerente · Paulo/);
      const m = (await chama("e", "GET", "/api/motor")).corpo;
      assert.equal(m.marco.feito, true);
      assert.equal(m.marco.dados.reuniao_dia, "Segunda");
      assert.equal(m.marco.dados.diagnostico.padrao, 22);
      assert.equal(m.marco.dados.dor_numero, "R$ 1 mil por mês");
      assert.ok(m.time.find((t) => t.slug === "aurora-rotina").ativa);
      assert.equal((await chama("e", "GET", "/api/rodada")).status, 200);
      // Terminada, a entrevista não continua (corrigir é em Minha empresa).
      assert.equal((await chama("e", "POST", "/api/entrevista", { texto: "mais uma" })).status, 409);
      // Terminada a entrevista, o Shepherd já começou a montar o Plano da Excelência.
      assert.ok(["preparando", "erro"].includes((await chama("e", "GET", "/api/motor")).corpo.plano));
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_BASE_URL;
      fake.close();
    }
  });

  test("o Plano da Excelência: as ovelhas em paralelo, o Shepherd costura, o dono ajusta e aprova", async () => {
    const { inicioDoPlano, normalizaPlano } = await import("../plano.js");
    // A semana 1 é a de hoje até quarta; de quinta em diante, a próxima.
    assert.equal(inicioDoPlano(new Date("2026-12-07T15:00:00Z")), "2026-12-07");
    assert.equal(inicioDoPlano(new Date("2026-12-09T15:00:00Z")), "2026-12-07");
    assert.equal(inicioDoPlano(new Date("2026-12-10T15:00:00Z")), "2026-12-14");
    assert.throws(() => normalizaPlano({ semanas: [{ semana: 1, acoes: [{ texto: "só uma" }] }] }, "2026-12-07"), /incompleto/);

    // Sem a chave da API, o Shepherd não monta o plano.
    assert.equal((await chama("e", "POST", "/api/plano")).status, 503);

    const http = await import("node:http");
    const pedidos = [];
    const acao = (t, quem = "Paulo") => ({ texto: t, quem, ate: "até quarta", prova: "foto no grupo" });
    let dollyFalhou = 1; // a montagem desta conta que já aconteceu não conta: zera antes de pedir o plano
    const fake = http.createServer((req, res) => {
      let corpo = "";
      req.on("data", (c) => (corpo += c));
      req.on("end", () => {
        const b = JSON.parse(corpo);
        pedidos.push(b);
        const sys = b.system[0].text, msg = b.messages.at(-1).content;
        let texto;
        if (/SUA SUGESTÃO/.test(sys)) texto = "```json\n{\"sugestoes\":[]}\n```";
        else if (/PASSAGEM DE OVELHA/.test(sys)) {
          // 1ª resposta: uma pergunta para a Mimosa. Depois: encerra, esperando (com a semana 6 de reforço) ou seguindo.
          const donos = b.messages.filter((m) => m.role === "user").length - 1;
          const esperou = /decidiu ficar mais uma semana/.test(sys);
          texto = donos === 1 && !esperou
            ? "Entendi: o fechamento ainda depende de você. Quem participa da reunião de segunda?\n\n```json\n" + JSON.stringify({ campos: { reuniao_quem: "Eu, o Paulo e a Bia" }, fim: false, recomenda: null, plano: null }) + "\n```"
            : esperou
              ? "Agora pegou. Recomendo seguir com a Mimosa.\n\n```json\n" + JSON.stringify({ campos: {}, fim: true, recomenda: "seguir", plano: null }) + "\n```"
              : "Ainda não pegou. Recomendo ficar mais uma semana com a Aurora.\n\n```json\n" + JSON.stringify({ campos: {}, fim: true, recomenda: "esperar", plano: { semanas: [{ semana: 6, foco: "Reforço da rotina", acoes: [{ ovelha: "Aurora", texto: "Reforçar o fechamento do dia", quem: "Paulo", ate: "até sexta", prova: "foto" }] }] } }) + "\n```";
        }
        else if (/RODADA DA SEMANA/.test(sys)) {
          const shep = /Você fecha a rodada/.test(msg);
          const painel = { manchete: "A rotina andou; falta o cliente", decisoes: [{ pergunta: "A Clara pode entrar já?", porque: "As ações dela estão no plano", opcoes: ["Sim", "Ainda não", "Outra data…", "sobra"] }, { pergunta: "" }], andou: { curto: "Notas no dia", detalhe: "3 de 3" }, travou: null, nao_pode_falhar: { curto: "" } };
          texto = `Entrega.\n\n\`\`\`json\n${JSON.stringify({ propostas: [], engate: { pronto: false, motivo: "" }, ...(shep ? { painel } : {}) })}\n\`\`\``;
        } else if (/Cada uma monta a sua parte nas suas semanas/.test(sys)) {
          if (/Você é a Mimosa/.test(sys) || (/Você é a Dolly/.test(sys) && !dollyFalhou++)) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end('{"type":"error","error":{"type":"invalid_request_error","message":"falhou"}}'); }
          const [, de, ate = de] = msg.match(/as? semanas? (\d+)(?: a (\d+))?/);
          const semanas = [];
          for (let n = +de; n <= +ate; n++) semanas.push({ semana: n, foco: `foco ${n}`, acoes: [acao(`parte da semana ${n}`)] });
          const aurora = /Você é a Aurora/.test(sys);
          texto = "```json\n" + JSON.stringify({ foco: aurora ? "Notas lançadas no dia, sem ninguém lembrar" : "foco da parte", objetivo: aurora ? "As 3 tarefas feitas todo dia, com prova" : "Ouvir 30 clientes", semanas, acompanha: aurora ? "O quadro das 3 tarefas, toda semana" : "", pega_quando: "duas semanas com prova" }) + "\n```";
        } else if (/O que o dono pede agora/.test(msg)) {
          const pede = msg.split("## O que o dono pede agora\n")[1];
          if (/\?/.test(pede.split("\n")[0])) texto = "Porque a rotina vem antes da equipe.\n\n```json\n{\"plano\":null}\n```";
          else {
            const atual = JSON.parse(msg.split("\n")[1]);
            atual.semanas[0].acoes[0].texto = "Combinar a rotina com a equipe na segunda";
            texto = "Pronto: a semana 1 começa pela conversa com a equipe.\n\n```json\n" + JSON.stringify({ plano: { semanas: [atual.semanas[0]] } }) + "\n```"; // só a semana que mudou
          }
        } else {
          const semanas = [];
          for (let n = 1; n <= 13; n++) semanas.push({ semana: n, foco: `Semana ${n}`, acoes: [acao(`ação ${n}.1`), { ...acao(`ação ${n}.2`), ovelha: n === 1 ? "Clara" : n === 5 ? "Aurora" : "" }, acao(`ação ${n}.3`), acao(`ação ${n}.4 (sobra)`)] });
          texto = "Eduarda, aqui está o seu caminho: primeiro a rotina, depois a equipe.\n\n```json\n" + JSON.stringify({ plano: { manchete: "Despesa financeira sob controle em 90 dias", meta: "De R$ 1 mil por mês para perto de zero", semanas } }) + "\n```";
        }
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        const ev = (tipo, d) => res.write(`event: ${tipo}\ndata: ${JSON.stringify({ type: tipo, ...d })}\n\n`);
        ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: b.model, content: [], stop_reason: null, usage: { input_tokens: 100, output_tokens: 0 } } });
        ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
        ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: texto } });
        ev("content_block_stop", { index: 0 });
        ev("message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: 40 } });
        ev("message_stop", {});
        res.end();
      });
    });
    await new Promise((ok) => fake.listen(0, ok));
    Object.assign(process.env, { ANTHROPIC_API_KEY: "sk-teste", ANTHROPIC_BASE_URL: `http://localhost:${fake.address().port}` });
    const espera = async (quem) => {
      for (let i = 0; i < 100; i++) {
        const P = (await chama(quem, "GET", "/api/plano")).corpo;
        if (P.estado !== "preparando") return P;
        await new Promise((ok) => setTimeout(ok, 50));
      }
      throw new Error("o plano não ficou pronto");
    };
    try {
      await espera("e"); // a montagem que a entrevista disparou (sem esta IA simulada) já terminou
      pedidos.length = 0;
      dollyFalhou = 0;
      let P = (await chama("e", "POST", "/api/plano")).corpo;
      assert.equal(P.estado, "preparando");
      assert.equal((await chama("e", "POST", "/api/plano")).status, 409); // já está montando
      P = await espera("e");
      assert.equal(P.estado, "pronto", P.erro);
      // As sete ovelhas foram consultadas ao mesmo tempo, cada uma com as suas semanas. Quem falha tenta de novo:
      // a Dolly falhou uma vez e a segunda deu certo; a da Mimosa falhou as duas e o Shepherd cobre a parte dela.
      const partes = pedidos.filter((b) => /Cada uma monta a sua parte nas suas semanas/.test(b.system[0].text));
      assert.equal(partes.length, 9);
      assert.equal(partes.filter((b) => /Você é a Dolly/.test(b.system[0].text)).length, 2);
      assert.equal(P.partes["dolly-padrao"].estado, "pronta");
      assert.equal(P.partes["mimosa-equipe"].estado, "erro");
      assert.ok(partes.some((b) => /Você é a Estrela/.test(b.system[0].text) && /a semana 13 dos 90 dias/.test(b.messages[0].content)));
      assert.ok(partes.some((b) => /Você é a Dolly/.test(b.system[0].text) && /as semanas 9 a 10[\s\S]*Antes de você entram Aurora, Mimosa, Clara, Firmina/.test(b.messages[0].content)));
      assert.match(partes[0].system[0].text, /<skill nome="/);
      assert.equal(partes[0].system[0].cache_control.type, "ephemeral");
      assert.match(partes[0].system[1].text, /Operalog[\s\S]*Lançar as notas do dia/);
      const sh = pedidos.find((b) => /Monte agora o plano/.test(b.messages[0].content));
      assert.match(sh.messages[0].content, /### Aurora \(Rotina\): semanas 1 a 2\n[^#]*parte da semana 1[\s\S]*### Mimosa[\s\S]*Não respondeu a tempo[\s\S]*### Clara[\s\S]*### Estrela \(Meta\): semana 13/);
      assert.match(sh.messages[0].content, /Semana 13: de /);
      assert.doesNotMatch(sh.messages[0].content, /DEPOIS DOS 90 DIAS/);
      assert.equal(P.partes["aurora-rotina"].estado, "pronta");
      assert.equal(P.partes["estrela-meta"].estado, "pronta");
      assert.equal(P.partes["mimosa-equipe"].estado, "erro");
      // O plano: 13 semanas, no máximo 3 ações por semana, as sete ovelhas na ordem, cada ação com a sua ovelha.
      assert.equal(P.plano.manchete, "Despesa financeira sob controle em 90 dias");
      assert.equal(P.plano.semanas.length, 13);
      assert.ok(P.plano.semanas.every((s) => s.acoes.length === 3));
      assert.deepEqual(P.plano.semanas.map((s) => s.ovelha), ["aurora-rotina", "aurora-rotina", "mimosa-equipe", "mimosa-equipe", "clara-cliente", "clara-cliente", "firmina-acoes", "firmina-acoes", "dolly-padrao", "dolly-padrao", "lupita-auditoria", "lupita-auditoria", "estrela-meta"]);
      const { prazo, estado: est, marcada_em, atrasada, ...a11 } = P.plano.semanas[0].acoes[0];
      assert.equal(est, null);
      assert.deepEqual(a11, { id: "s1a1", ovelha: "aurora-rotina", texto: "ação 1.1", quem: "Paulo", ate: "até quarta", prova: "foto no grupo" });
      assert.equal(P.plano.semanas[0].acoes[1].ovelha, "aurora-rotina"); // a Clara ainda não entrou na semana 1
      assert.equal(P.plano.semanas[4].acoes[1].ovelha, "aurora-rotina"); // a Aurora segue acompanhando na semana 5
      assert.equal(P.plano.semanas[4].acoes[0].ovelha, "clara-cliente");
      assert.match(P.plano.semanas[1].inicio_br, /^\d\d\/\d\d$/);
      assert.deepEqual(P.fases.map((f) => f.nome), ["Aurora", "Mimosa", "Clara", "Firmina", "Dolly", "Lupita", "Estrela"]);
      assert.equal(P.fases[0].foco, "Notas lançadas no dia, sem ninguém lembrar");
      assert.equal(P.fases[0].objetivo, "As 3 tarefas feitas todo dia, com prova");
      assert.equal(P.fases[0].acompanha, "O quadro das 3 tarefas, toda semana");
      assert.equal(P.depois, undefined);
      assert.match(P.conversa[0].texto, /^Eduarda, aqui está o seu caminho/);

      // Ajustar conversando: uma pergunta não muda o plano; um pedido muda.
      assert.equal((await chama("e", "POST", "/api/plano/ajuste", { texto: " " })).status, 400);
      P = (await chama("e", "POST", "/api/plano/ajuste", { texto: "Por que a Mimosa vem depois?" })).corpo;
      assert.equal(P.conversa.length, 3);
      assert.equal(P.conversa.at(-1).mudou, false);
      assert.equal(P.plano.semanas[0].acoes[0].texto, "ação 1.1");
      P = (await chama("e", "POST", "/api/plano/ajuste", { texto: "Quero começar conversando com a equipe" })).corpo;
      assert.equal(P.conversa.at(-1).mudou, true);
      assert.equal(P.plano.semanas[0].acoes[0].texto, "Combinar a rotina com a equipe na segunda");
      assert.equal(P.plano.semanas[1].acoes[0].texto, "ação 2.1"); // as semanas que não vieram ficam como estavam
      assert.equal(P.plano.manchete, "Despesa financeira sob controle em 90 dias");
      assert.match(pedidos.at(-1).messages[0].content, /Dono: Por que a Mimosa vem depois\?/);
      assert.match(pedidos.at(-1).messages[0].content, /"ovelha":"Aurora","texto":"ação 1.1"[\s\S]*"ovelha":"Aurora","texto":"ação 5.2"/); // o Shepherd lê a ovelha pelo nome
      assert.equal(P.plano.semanas[0].acoes[0].ovelha, "aurora-rotina");

      // Antes de aprovar, não dá para marcar as ações.
      assert.equal((await chama("e", "POST", "/api/plano/acao", { id: "s1a1" })).status, 409);
      // Aprovar.
      P = (await chama("e", "POST", "/api/plano/aprovar")).corpo;
      assert.equal(P.estado, "aprovado");
      assert.ok(P.aprovado_em);
      assert.equal((await chama("e", "POST", "/api/plano/aprovar")).status, 409);
      assert.equal((await chama("e", "GET", "/api/motor")).corpo.plano, "aprovado");

      // A rodada parte do plano. Antes de aprovar, ela orientava a aprovar; agora abre.
      // O plano anda: esta rodada cai na semana 6, e confere as ações da semana 5.
      const { segundaDe } = await import("../motor.js");
      await pool.query("UPDATE planos SET inicio = $1::date - 35 WHERE licenca_id = (SELECT id FROM licencas WHERE email = 'entrevista@teste.com')", [segundaDe()]);
      // Marcar as ações: no plano, a ação feita fica marcada; a que passou do prazo sem marca fica atrasada.
      assert.equal((await chama("e", "POST", "/api/plano/acao", { id: "nada" })).status, 404);
      P = (await chama("e", "POST", "/api/plano/acao", { id: "s1a1" })).corpo;
      const acao = (P, id) => P.plano.semanas.flatMap((s) => s.acoes).find((a) => a.id === id);
      assert.equal(acao(P, "s1a1").estado, "feito");
      assert.equal(acao(P, "s1a1").atrasada, false);
      assert.equal(acao(P, "s1a2").atrasada, true);
      assert.equal(acao(P, "s13a1").atrasada, false);
      P = (await chama("e", "POST", "/api/plano/acao", { id: "s1a1", feito: false })).corpo;
      assert.equal(acao(P, "s1a1").estado, null);
      assert.equal(acao(P, "s1a1").atrasada, true);
      // A ação marcada no plano já chega respondida na rodada.
      await chama("e", "POST", "/api/plano/acao", { id: "s5a1" });
      let R = (await chama("e", "GET", "/api/rodada")).corpo;
      const r51 = R.perguntas.find((p) => p.id === "s5a1").resposta;
      assert.equal(r51.origem, "plano");
      assert.equal(r51.texto, "Feito");
      assert.equal(R.faltam, R.perguntas.length - 1);
      assert.equal(R.plano.semana, 6);
      assert.equal(R.plano.passou.semana, 5);
      assert.deepEqual(R.plano.agora.acoes.map((a) => a.ovelha), ["clara-cliente", "clara-cliente", "clara-cliente"]);
      const doPlano = R.perguntas.filter((p) => p.fase === "plano");
      assert.deepEqual(doPlano.map((p) => p.id), ["s5a1", "s5a2", "s5a3"]);
      // A ação da Aurora, que está no time, é perguntada por ela; as da Clara, que ainda não entrou, pelo Shepherd.
      assert.deepEqual(doPlano.map((p) => p.agente), ["shepherd", "aurora-rotina", "shepherd"]);
      assert.match(doPlano[1].texto, /^Semana 5 do plano: “ação 5\.2” \(Paulo, até quarta\)\. Foi feito\?$/);
      assert.equal(doPlano[0].acao.ovelha, "clara-cliente");
      assert.deepEqual(doPlano[0].opcoes, ["Feito", "Em parte…", "Não feito…"]);
      for (let i = 0; i < 40 && R.preparando.length; i++) { await new Promise((ok) => setTimeout(ok, 50)); R = (await chama("e", "GET", "/api/rodada")).corpo; }
      for (const p of R.perguntas)
        assert.equal((await chama("e", "POST", "/api/rodada/resposta", { agente: p.agente, pergunta: p.id, texto: p.fase === "plano" ? (p.id === "s5a3" ? "Não feito: faltou o QR" : "Feito") : "Resposta " + p.id, prova: "prova" })).status, 200);
      // A resposta da rodada marca o plano: "Não feito" fica como não feito, e segue atrasada.
      P = (await chama("e", "GET", "/api/plano")).corpo;
      assert.equal(acao(P, "s5a2").estado, "feito");
      assert.equal(acao(P, "s5a3").estado, "nao");
      assert.equal(acao(P, "s5a3").atrasada, true);
      pedidos.length = 0;
      assert.equal((await chama("e", "POST", "/api/rodada/fechar", {})).status, 202);
      for (let i = 0; i < 60; i++) { R = (await chama("e", "GET", "/api/rodada")).corpo; if (R.estado === "fechada") break; await new Promise((ok) => setTimeout(ok, 50)); }
      assert.equal(R.estado, "fechada", R.erro);
      const fecha = pedidos.find((b) => /Você fecha a rodada/.test(b.messages[0].content)).messages[0].content;
      assert.match(fecha, /## O Plano da Excelência \(aprovado pelo dono\): semana 6 de 13/);
      assert.match(fecha, /Semana 5 do plano: “ação 5\.3”[^\n]*\n  → Não feito: faltou o QR \[com prova\]/);
      assert.match(fecha, /As ações da semana 5[^\n]*\n- \[Clara\] ação 5\.1/);
      assert.match(fecha, /As ações desta semana \(a 6: Semana 6\):\n- \[Clara\] ação 6\.1/);
      assert.match(fecha, /"painel":\{"manchete"/);
      const daAurora = pedidos.find((b) => /Você é a Aurora/.test(b.system[0].text)).messages[0].content;
      assert.match(daAurora, /As suas ações da semana 5[^\n]*\n- \[Aurora\] ação 5\.2/);
      assert.doesNotMatch(daAurora, /\[Clara\]/);
      // O resumo em partes, cortado no tamanho da tela.
      assert.deepEqual(R.painel, { manchete: "A rotina andou; falta o cliente", decisoes: [{ pergunta: "A Clara pode entrar já?", porque: "As ações dela estão no plano", opcoes: ["Sim", "Ainda não", "Outra data…"] }], andou: { curto: "Notas no dia", detalhe: "3 de 3" }, travou: null, nao_pode_falhar: null });
      // O dono responde a decisão com um toque, muda e responde de novo.
      assert.equal((await chama("e", "POST", "/api/rodada/decisao", { i: 3, resposta: "Sim" })).status, 404);
      assert.equal((await chama("e", "POST", "/api/rodada/decisao", { i: 0, resposta: "Sim" })).corpo.decisoes[0].resposta, "Sim");
      assert.deepEqual((await chama("e", "POST", "/api/rodada/decisao", { i: 0, resposta: "" })).corpo.decisoes, [null]);
      await chama("e", "POST", "/api/rodada/decisao", { i: 0, resposta: "Outra data: em fevereiro" });
      assert.equal((await chama("e", "GET", "/api/rodada")).corpo.decisoes[0].resposta, "Outra data: em fevereiro");
      assert.equal((await chama("m", "POST", "/api/rodada/decisao", { i: 0, resposta: "x" })).status, 409);
      assert.equal((await chama("anon", "GET", "/api/plano")).status, 401);

      // A passagem: na semana 6 do plano, a Mimosa (semanas 3 e 4) ainda não entrou. Antes, o Shepherd conversa.
      let G = (await chama("e", "GET", "/api/passagem")).corpo;
      assert.equal(G.devida, true);
      assert.equal(G.ovelha.slug, "mimosa-equipe");
      assert.equal(G.anterior.nome, "Aurora");
      assert.equal(G.mensagens.length, 1);
      assert.match(G.mensagens[0].texto, /é a vez da Mimosa/);
      assert.match(G.mensagens[0].texto, /como foram essas semanas com a Aurora\?/);
      assert.equal(G.fim, false);
      assert.equal((await chama("e", "POST", "/api/passagem/decidir", { decisao: "talvez" })).status, 400);
      assert.equal((await chama("e", "POST", "/api/passagem", { texto: " " })).status, 400);
      pedidos.length = 0;
      G = (await chama("e", "POST", "/api/passagem", { texto: "O fechamento ainda depende de mim" })).corpo;
      assert.equal(G.mensagens.length, 3);
      assert.equal(G.fim, false);
      // O Shepherd lê o que a Aurora fez e o que o plano pede agora; o que o dono contou vai para o Marco Zero.
      assert.match(pedidos[0].system[1].text, /## A parte da Aurora no plano \(até a semana passada\)\n- Semana 1: Combinar a rotina[\s\S]*- Semana 5: ação 5\.2[^\n]*FEITO\nResumo: 1 de 7 feitas/);
      assert.match(pedidos[0].system[1].text, /## O que o plano pede agora \(a partir da semana 6, a de hoje\)/);
      assert.equal((await chama("e", "GET", "/api/motor")).corpo.marco.dados.reuniao_quem, "Eu, o Paulo e a Bia");
      G = (await chama("e", "POST", "/api/passagem", { texto: "Não sei." })).corpo;
      assert.equal(G.fim, true);
      assert.equal(G.recomenda, "esperar");
      assert.equal(G.muda_plano, true);
      assert.equal((await chama("e", "POST", "/api/passagem", { texto: "mais" })).status, 409);
      // Esperar: a Mimosa não entra, a semana 6 vira o reforço da Aurora, e a conversa sai desta semana.
      const dec = (await chama("e", "POST", "/api/passagem/decidir", { decisao: "esperar" })).corpo;
      assert.equal(dec.plano_mudou, true);
      assert.equal((await chama("e", "GET", "/api/passagem")).corpo.devida, false);
      P = (await chama("e", "GET", "/api/plano")).corpo;
      assert.equal(P.plano.semanas[5].acoes[0].texto, "Reforçar o fechamento do dia");
      assert.equal(P.plano.semanas[5].acoes[0].ovelha, "aurora-rotina");
      assert.equal(P.plano.semanas[6].acoes[0].texto, "ação 7.1");
      const ativa = async (slug) => (await pool.query("SELECT 1 FROM ativacoes a JOIN licencas l ON l.id = a.licenca_id WHERE l.email = 'entrevista@teste.com' AND a.agente = $1", [slug])).rows.length > 0;
      assert.equal(await ativa("mimosa-equipe"), false);
      // Na semana seguinte, a conversa volta, lembrando que esperaram. Agora pegou: seguir.
      await pool.query("UPDATE passagens SET semana = semana - 7");
      G = (await chama("e", "GET", "/api/passagem")).corpo;
      assert.equal(G.esperou, 1);
      assert.match(G.mensagens[0].texto, /decidimos ficar mais uma semana com a Aurora|decidiu ficar mais uma semana|a gente decidiu ficar mais uma semana com a Aurora/);
      G = (await chama("e", "POST", "/api/passagem", { texto: "Agora roda sozinho" })).corpo;
      assert.equal(G.recomenda, "seguir");
      assert.equal((await chama("e", "POST", "/api/passagem/decidir", { decisao: "seguir" })).corpo.ovelha, "Mimosa");
      assert.equal(await ativa("mimosa-equipe"), true);
      // Com a Mimosa no time, a próxima troca é a da Clara (semana 5): já chegou, então a conversa seguinte abre.
      G = (await chama("e", "GET", "/api/passagem")).corpo;
      assert.equal(G.ovelha.slug, "clara-cliente");
      assert.equal(G.anterior.nome, "Mimosa");
      assert.equal((await chama("m", "GET", "/api/passagem")).corpo.devida, false);
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_BASE_URL;
      fake.close();
    }
  });

  test("recomeçar: o ciclo fica guardado e a conta volta ao Começar", async () => {
    // A Eduarda tem o Começar, a entrevista, o plano aprovado e o time.
    assert.equal((await chama("e", "POST", "/api/recomecar", {})).status, 400); // precisa confirmar
    const pesquisaAntes = (await chama("e", "GET", "/api/motor")).corpo;
    // Os números da empresa são do ciclo: o ciclo novo começa sem eles (o Marco Zero novo traz a dor nova).
    const db = await import("../db.js");
    const { rows: [ed] } = await db.q("SELECT id FROM licencas WHERE email = 'entrevista@teste.com'");
    await db.q("INSERT INTO indicadores (licenca_id, chave, nome, origem, critico) VALUES ($1, 'atraso', 'Atraso', 'marco_zero', true)", [ed.id]);
    const r = await chama("e", "POST", "/api/recomecar", { confirmo: true });
    assert.equal((await db.q("SELECT count(*)::int AS n FROM indicadores WHERE licenca_id = $1", [ed.id])).rows[0].n, 0);
    assert.equal(r.status, 200);
    assert.ok(r.corpo.ciclo);
    const m = (await chama("e", "GET", "/api/motor")).corpo;
    assert.equal(m.marco.feito, false);
    assert.equal(m.plano, null);
    assert.ok(m.time.every((t) => !t.ativa));
    assert.equal(pesquisaAntes.marco.feito, true);
    const E = (await chama("e", "GET", "/api/entrevista")).corpo;
    assert.equal(E.feito, false);
    assert.equal((await chama("e", "GET", "/api/cerebro")).corpo.dados.cadeiras, undefined);
    // O que foi feito está guardado.
    const L = (await chama("e", "GET", "/api/ciclos")).corpo.ciclos;
    assert.equal(L.length, 1);
    assert.equal(L[0].empresa, "Operalog");
    assert.equal(L[0].plano.aprovado, true);
    assert.deepEqual(L[0].time.sort(), ["aurora-rotina", "mimosa-equipe", "shepherd"]); // a Mimosa entrou na passagem (teste do plano)
    const c = (await chama("e", "GET", `/api/ciclos/${L[0].id}`)).corpo;
    assert.equal(c.dados.marco.dados.processo, "Lançar as notas do dia");
    assert.equal(c.dados.plano.dados.semanas.length, 13);
    assert.ok(c.dados.entrevista.length > 5);
    // Só o dono vê os próprios ciclos; recomeçar sem nada feito não guarda ciclo vazio.
    assert.equal((await chama("m", "GET", `/api/ciclos/${L[0].id}`)).status, 404);
    assert.equal((await chama("e", "POST", "/api/recomecar", { confirmo: true })).corpo.ciclo, null);
    assert.equal((await chama("e", "GET", "/api/ciclos")).corpo.ciclos.length, 1);
    // O recomeçar do admin é só para admin.
    assert.equal((await chama("e", "POST", "/api/admin/licencas/eu/recomecar")).status, 403);
    const antes = process.env.ADMIN_EMAILS;
    process.env.ADMIN_EMAILS = "dono@teste.com";
    try {
      assert.equal((await chama("d", "POST", "/api/admin/licencas/999999/recomecar")).status, 404);
      const ed = (await chama("d", "GET", "/api/admin/licencas")).corpo.licencas.find((x) => x.email === "entrevista@teste.com");
      assert.equal((await chama("d", "POST", `/api/admin/licencas/${ed.id}/recomecar`)).corpo.email, "entrevista@teste.com");
    } finally { if (antes === undefined) delete process.env.ADMIN_EMAILS; else process.env.ADMIN_EMAILS = antes; }
  });

  test("enviar o arquivo do Diagnóstico: lê o PDF e recusa o que não é o resultado", async () => {
    const envia = async (quem, corpo) => {
      const r = await fetch(base + "/api/diagnostico/ler", { method: "POST", headers: { "Content-Type": "application/octet-stream", ...(jar[quem] ? { Cookie: jar[quem] } : {}) }, body: corpo });
      return { status: r.status, corpo: await r.json() };
    };
    assert.equal((await envia("anon", Buffer.from("x"))).status, 401);
    const ok = await envia("m", await pdfDoRelatorio());
    assert.equal(ok.status, 200);
    assert.equal(ok.corpo.engrenagens.padrao, 22);
    assert.equal(ok.corpo.total, 62);
    assert.match(ok.corpo.texto, /A ordem de ataque/);
    const ruim = await envia("m", Buffer.from("Lista de compras: farinha, ovos, 2 kg de açúcar"));
    assert.equal(ruim.status, 422);
    assert.match(ruim.corpo.erro, /Não achei as porcentagens/);
    assert.equal((await envia("m", Buffer.from("%PDF-1.7 quebrado"))).status, 400);
  });

  test("lembrete da rodada: segunda de manhã, uma vez por semana", async () => {
    const http = await import("node:http");
    const emails = [];
    const fake = http.createServer((req, res) => { let c = ""; req.on("data", (x) => (c += x)); req.on("end", () => { emails.push(JSON.parse(c)); res.setHeader("Content-Type", "application/json"); res.end('{"id":"em"}'); }); });
    await new Promise((ok) => fake.listen(0, ok));
    Object.assign(process.env, { RESEND_API_KEY: "re_teste", RESEND_API_URL: `http://localhost:${fake.address().port}`, EMAIL_DE: "Rebanho <r@exemplo.com>" });
    try {
      const { mandaLembretes } = await import("../motor.js");
      // O plano da Rita começou em 23/11: na segunda 07/12 (semana 3), uma ação da semana 1 ficou para trás.
      await pool.query(`INSERT INTO planos (licenca_id, estado, inicio, dados, aprovado_em, marcas) SELECT id, 'aprovado', '2026-11-23', $1, now(), $2 FROM licencas WHERE email = 'motor@teste.com'
        ON CONFLICT (licenca_id) DO UPDATE SET estado = 'aprovado', inicio = '2026-11-23', dados = $1, marcas = $2`, [JSON.stringify({ manchete: "", semanas: [
        { semana: 1, foco: "", ovelha: "aurora-rotina", acoes: [{ id: "s1a1", texto: "Listar as tarefas do turno", quem: "Paulo", ate: "até 25/11" }, { id: "s1a2", texto: "Escolher o horário", ate: "até 26/11" }] },
        { semana: 3, foco: "", ovelha: "aurora-rotina", acoes: [{ id: "s3a1", texto: "Conferir todo dia", ate: "até 11/12" }] },
      ] }), JSON.stringify({ s1a2: { estado: "feito", texto: "Escolher o horário" } })]);
      // A conversa livre com a ovelha vê o plano: o que ficou para trás e as partes em ordem.
      const { contextoDaConversa } = await import("../motor.js");
      const { rows: [rita] } = await pool.query("SELECT id FROM licencas WHERE email = 'motor@teste.com'");
      const ctx = await contextoDaConversa(rita.id);
      assert.match(ctx, /## O Plano da Excelência \(aprovado pelo dono\)/);
      assert.match(ctx, /Ficaram para trás:\n- \[Aurora\] Listar as tarefas do turno · quem: Paulo · até 25\/11 · ATRASADA/);
      assert.doesNotMatch(ctx, /Escolher o horário · até 26\/11 · ATRASADA/); // a feita não está para trás
      assert.equal(await contextoDaConversa(-1), ""); // sem plano e sem rodada: nada
      assert.equal(await mandaLembretes("https://p.exemplo.com", new Date("2026-12-08T12:00:00Z")), 0); // terça: nada
      assert.equal(await mandaLembretes("https://p.exemplo.com", new Date("2026-12-07T10:00:00Z")), 0); // segunda, 7h em Brasília: cedo
      assert.equal(await mandaLembretes("https://p.exemplo.com", new Date("2026-12-07T12:00:00Z")), 1); // segunda, 9h: só quem fez o Começar (a Eduarda recomeçou)
      assert.equal(await mandaLembretes("https://p.exemplo.com", new Date("2026-12-07T13:00:00Z")), 0);
      assert.deepEqual(emails[0].to, ["motor@teste.com"]);
      assert.match(emails[0].text, /Bom dia, Rita![\s\S]*https:\/\/p\.exemplo\.com\/rodada/);
      // Na segunda, o que ficou para trás no plano: só a que não foi marcada e venceu (a desta semana ainda não).
      assert.match(emails[0].text, /Uma ação do plano ficou para trás:\n- Listar as tarefas do turno \(Paulo\)\nNa rodada/);
      assert.doesNotMatch(emails[0].text, /Escolher o horário|Conferir todo dia/);
      assert.match(emails[0].html, /<li>Listar as tarefas do turno \(Paulo\)<\/li>/);
      // Quarta: a rodada daquela semana ainda não foi fechada, então vai o lembrete.
      assert.equal(await mandaLembretes("https://p.exemplo.com", new Date("2026-12-09T13:00:00Z")), 1);
      assert.match(emails[1].subject, /ainda está aberta/);
      assert.doesNotMatch(emails[1].text, /ficou para trás/); // na quarta, só o lembrete curto
    } finally {
      for (const k of ["RESEND_API_KEY", "RESEND_API_URL", "EMAIL_DE"]) delete process.env[k];
      fake.close();
    }
  });

  test("lista de espera da oferta: um toque, WhatsApp opcional, e o admin vê", async () => {
    // A Eduarda (já entrou) pede para entrar na lista; o dono (admin) vê.
    const loja = await chama("e", "GET", "/api/loja");
    const produto = loja.corpo.oferta?.produto;
    assert.ok(produto, "o loja.json tem uma oferta");
    assert.deepEqual(loja.corpo.naLista, []);
    assert.equal((await chama("e", "POST", "/api/loja/lista", { produto: "Outro produto" })).status, 400);
    assert.equal((await chama("e", "POST", "/api/loja/lista", { produto, whatsapp: "123" })).status, 400);
    assert.equal((await chama("e", "POST", "/api/loja/lista", { produto })).status, 200);
    // Entrar de novo não duplica; o WhatsApp dado depois completa o pedido.
    assert.equal((await chama("e", "POST", "/api/loja/lista", { produto, whatsapp: "(11) 98765-4321" })).status, 200);
    assert.deepEqual((await chama("e", "GET", "/api/loja")).corpo.naLista, [produto]);
    assert.equal((await chama("e", "GET", "/api/admin/lista")).status, 403);
    const adm = await chama("d", "GET", "/api/admin/lista");
    const meus = adm.corpo.lista.filter((x) => x.email === "entrevista@teste.com");
    assert.equal(meus.length, 1);
    assert.equal(meus[0].whatsapp, "11987654321");
  });

  test("pedido de outra origem é recusado", async () => {
    const r = await fetch(base + "/api/entrar", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://outro.site" }, body: "{}" });
    assert.equal(r.status, 403);
  });
});
