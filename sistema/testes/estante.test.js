// Minha estante (estante.js): o portal pergunta ao cloone.app o que o e-mail comprou.
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { estanteDe, estanteLigada, limpaItens, esqueceEstante } from "../estante.js";

const SEGREDO = "segredo-de-teste-com-mais-de-24-caracteres";
const env = { REBANHO_ESTANTE_SEGREDO: SEGREDO };
const resposta = (corpo, status = 200) => ({ ok: status < 400, status, json: async () => corpo });

describe("Minha estante", () => {
  beforeEach(() => esqueceEstante());

  test("sem o segredo (ou curto demais) fica desligada e não chama o cloone", async () => {
    let chamou = false;
    const buscar = async () => { chamou = true; return resposta({ itens: [] }); };
    assert.equal(estanteLigada({}), false);
    assert.equal(estanteLigada({ REBANHO_ESTANTE_SEGREDO: "curto" }), false);
    assert.equal(await estanteDe("a@b.com", { env: {}, buscar }), null);
    assert.equal(chamou, false);
  });

  test("pergunta com o segredo e o e-mail normalizado, e devolve os títulos", async () => {
    let pedido;
    const buscar = async (url, op) => { pedido = { url, op }; return resposta({ itens: [
      { slug: "motor-da-excelencia-cartas", titulo: "Baralho do Motor", tipo: "baralho", capa: null, abrir: "https://cloone.app/no-ritmo-da-excelencia/cartas?book=motor-da-excelencia-cartas" },
    ] }); };
    const itens = await estanteDe(" Pessoa@Exemplo.com ", { env, buscar });
    assert.equal(pedido.url, "https://cloone.app/api/rebanho/estante");
    assert.equal(pedido.op.method, "POST");
    assert.equal(pedido.op.headers["x-rebanho-segredo"], SEGREDO);
    assert.deepEqual(JSON.parse(pedido.op.body), { email: "pessoa@exemplo.com" });
    assert.deepEqual(itens.map((i) => [i.slug, i.tipo]), [["motor-da-excelencia-cartas", "baralho"]]);
  });

  test("guarda por um minuto: a segunda visita não pergunta de novo", async () => {
    let vezes = 0;
    const buscar = async () => { vezes++; return resposta({ itens: [] }); };
    await estanteDe("a@b.com", { env, buscar, agora: 1000 });
    await estanteDe("a@b.com", { env, buscar, agora: 30e3 });
    assert.equal(vezes, 1);
    await estanteDe("a@b.com", { env, buscar, agora: 70e3 });
    assert.equal(vezes, 2);
  });

  test("cloone fora do ar ou recusando: null (a loja avisa), e não guarda a falha", async () => {
    const avisos = console.warn; console.warn = () => {};
    try {
      assert.equal(await estanteDe("a@b.com", { env, buscar: async () => resposta({ message: "forbidden" }, 403) }), null);
      assert.equal(await estanteDe("a@b.com", { env, buscar: async () => { throw new Error("rede"); } }), null);
    } finally { console.warn = avisos; }
  });

  test("link ou capa fora do cloone.app (ou sem https) não vira botão nem imagem", () => {
    const itens = limpaItens([
      { slug: "a", titulo: "A", tipo: "livro", capa: "https://outro.site/x.png", abrir: "https://cloone.app/no-ritmo-da-excelencia/ler?book=a" },
      { slug: "b", titulo: "B", tipo: "xpto", capa: "https://cloone.app/c.webp", abrir: "javascript:alert(1)" },
      { slug: "c", titulo: "C", tipo: "baralho", capa: "https://cloone.app/c.webp", abrir: "https://cloone.app/no-ritmo-da-excelencia/cartas?book=c" },
    ], "https://cloone.app");
    assert.deepEqual(itens.map((i) => [i.slug, i.capa]), [["a", null], ["c", "https://cloone.app/c.webp"]]);
    assert.deepEqual(limpaItens("nada", "https://cloone.app"), []);
  });
});
