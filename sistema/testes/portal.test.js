// Testes do portal. Os de conteúdo rodam sempre; os de API pedem um Postgres
// de teste em DATABASE_URL (o banco é limpo no começo).
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { carregaTudo, cerebroMd, pendentes, etapas, CAMPOS, PACOTE, MATERIAIS, MINIMO, NAO_SEI } from "../conteudo.js";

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
  test("seis etapas de instalação por agente", () => {
    for (const a of C.agentes) assert.equal(etapas(a).length, 6);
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
    await db.q("DROP TABLE IF EXISTS asaas_eventos, mensagens, conversas, cerebros, etapas, sessoes, licencas CASCADE");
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
    const r1 = await chama("c", "GET", "/api/rebanho");
    assert.equal(r1.corpo.proximo, "shepherd");
    assert.equal(r1.corpo.agentes[0].liberado, true);
    assert.equal(r1.corpo.agentes[1].liberado, false);
    assert.equal((await chama("c", "POST", "/api/agentes/aurora-rotina/etapas/abrir", { feito: true })).status, 403);
    for (const e of ["abrir", "baixar", "enviar", "projeto", "cerebro", "testar"]) await chama("c", "POST", `/api/agentes/shepherd/etapas/${e}`, { feito: true });
    const r2 = await chama("c", "GET", "/api/rebanho");
    assert.equal(r2.corpo.instalados, 1);
    assert.equal(r2.corpo.proximo, "aurora-rotina");
    assert.equal(r2.corpo.agentes[1].liberado, true);
    assert.equal(r2.corpo.agentes[2].liberado, false);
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
    const clientes = { cus_1: { email: "Comprador@Teste.com", name: "Bia Lima", company: "Operalog" }, cus_2: { email: "assina@teste.com", name: "Caio" } };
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
      RESEND_API_KEY: "re_teste", RESEND_API_URL: url, EMAIL_DE: "Rebanho <rebanho@exemplo.com>", PORTAL_URL: "https://portal.exemplo.com" });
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
    } finally {
      for (const k of ["ASAAS_WEBHOOK_TOKEN", "ASAAS_API_KEY", "ASAAS_API_URL", "ASAAS_LINKS", "RESEND_API_KEY", "RESEND_API_URL", "EMAIL_DE", "PORTAL_URL"]) delete process.env[k];
      fake.close();
    }
    assert.equal((await chama("anon", "POST", "/api/esqueci", { email: "comprador@teste.com" })).status, 503);
    assert.equal((await aviso("tok-secreto", { id: "evt_99", event: "PAYMENT_CONFIRMED" })).status, 404);
  });

  test("pedido de outra origem é recusado", async () => {
    const r = await fetch(base + "/api/entrar", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://outro.site" }, body: "{}" });
    assert.equal(r.status, 403);
  });
});
