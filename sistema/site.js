// O site de vendas do Rebanho: a mesma página para quem chega em rebanho.cloone.app sem estar logado.
// Os botões de compra e de contato vêm dos Segredos (links de pagamento do Asaas, WhatsApp etc.).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COOKIE } from "./auth.js";

const MODELO = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "site.html"), "utf8");

const env = (k) => (process.env[k] || "").trim();
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function paginaDoSite() {
  const contato = env("SITE_CONTATO") || "#planos";
  const essencial = env("SITE_LINK_ESSENCIAL") || contato;
  const crescimento = env("SITE_LINK_CRESCIMENTO") || contato;
  const v = {
    ESSENCIAL: essencial,
    ESSENCIAL_ANUAL: env("SITE_LINK_ESSENCIAL_ANUAL") || essencial,
    CRESCIMENTO: crescimento,
    CRESCIMENTO_ANUAL: env("SITE_LINK_CRESCIMENTO_ANUAL") || crescimento,
    CONTATO: contato,
    LIVRO: env("SITE_LIVRO") || "https://cloone.app",
    METODO: env("SITE_METODO") || "https://cloone.app",
  };
  return MODELO.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in v ? attr(v[k]) : m));
}

const logado = (req) => (req.headers.cookie || "").split(";").some((c) => c.trim().startsWith(COOKIE + "="));

export function rotasDoSite(app) {
  const manda = (res) => res.set("Cache-Control", "no-cache").type("html").send(paginaDoSite());
  app.get("/site", (_req, res) => manda(res));
  // Na raiz: quem tem sessão vai para o painel (o app), quem não tem vê o site.
  app.get("/", (req, res, next) => (logado(req) ? next() : manda(res)));
}
