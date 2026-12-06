// A "Minha estante" da Loja: o que o e-mail da licença já comprou no cloone.app.
//
// O cloone.app continua sendo a loja, o checkout e o leitor. O portal só pergunta,
// de servidor para servidor, quais títulos o e-mail tem (POST /api/rebanho/estante,
// com o segredo REBANHO_ESTANTE_SEGREDO no header), e mostra cada um com o botão
// "Abrir", que leva ao leitor do cloone.app. Lá a pessoa entra com a senha dela.
//
// Só se pergunta pelo e-mail da licença logada: ele foi provado pelo código de
// ativação mandado àquele endereço, e o cliente não o troca. Sem o segredo
// configurado, a estante não aparece (e nada é chamado).

const CACHE_MS = 60e3;
const PRAZO_MS = 4e3;
const cache = new Map();

export function estanteLigada(env = process.env) {
  return (env.REBANHO_ESTANTE_SEGREDO || "").trim().length >= 24;
}

const baseDoCloone = (env) => (env.CLOONE_URL || "https://cloone.app").trim().replace(/\/+$/, "");

// Só aceita links https do cloone.app (ou do CLOONE_URL configurado): o que vier de fora disso não vira botão nem imagem.
function doCloone(url, base) {
  try {
    const u = new URL(url), hosts = new Set(["cloone.app", new URL(base).host]);
    return u.protocol === "https:" && hosts.has(u.host) ? u.href : null;
  } catch { return null; }
}

export function limpaItens(itens, base) {
  if (!Array.isArray(itens)) return [];
  return itens.map((i) => ({
    slug: String(i?.slug || "").slice(0, 120),
    titulo: String(i?.titulo || "").slice(0, 200),
    tipo: ["livro", "baralho"].includes(i?.tipo) ? i.tipo : "material",
    capa: i?.capa ? doCloone(i.capa, base) : null,
    abrir: doCloone(i?.abrir, base),
  })).filter((i) => i.slug && i.titulo && i.abrir);
}

/** Os títulos do e-mail no cloone.app; null quando a estante está desligada ou o cloone não respondeu. */
export async function estanteDe(email, { env = process.env, buscar = fetch, agora = Date.now() } = {}) {
  if (!estanteLigada(env) || !email) return null;
  const chave = String(email).trim().toLowerCase();
  const guardado = cache.get(chave);
  if (guardado && agora - guardado.em < CACHE_MS) return guardado.itens;
  const base = baseDoCloone(env);
  try {
    const r = await buscar(`${base}/api/rebanho/estante`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-rebanho-segredo": env.REBANHO_ESTANTE_SEGREDO.trim() },
      body: JSON.stringify({ email: chave }),
      signal: AbortSignal.timeout(PRAZO_MS),
    });
    if (!r.ok) throw new Error(`cloone respondeu ${r.status}`);
    const itens = limpaItens((await r.json())?.itens, base);
    cache.set(chave, { em: agora, itens });
    if (cache.size > 2000) cache.delete(cache.keys().next().value);
    return itens;
  } catch (e) {
    console.warn("[estante] não deu para perguntar ao cloone:", e?.message);
    return null;
  }
}

export function esqueceEstante() { cache.clear(); }
