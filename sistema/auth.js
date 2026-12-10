// Senhas, códigos de ativação e sessões. Só node:crypto, sem dependência.
import { scrypt, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { q } from "./db.js";
import { planoEfetivo } from "./assinatura.js";

const scryptP = promisify(scrypt);
export const COOKIE = "rebanho_sessao";
const DIAS_SESSAO = 30;

export async function hashSenha(senha) {
  const sal = randomBytes(16);
  const h = await scryptP(senha, sal, 64);
  return `scrypt$${sal.toString("base64")}$${h.toString("base64")}`;
}

export async function confereSenha(senha, guardado) {
  if (!guardado) return false;
  const [, sal, h] = guardado.split("$");
  const esperado = Buffer.from(h, "base64");
  const obtido = await scryptP(senha, Buffer.from(sal, "base64"), esperado.length);
  return timingSafeEqual(esperado, obtido);
}

export const sha = (s) => createHash("sha256").update(s).digest("hex");
export const normalizaEmail = (e) => String(e || "").trim().toLowerCase();
// Código de ativação: 8 caracteres sem os que se confundem (0/O, 1/I/L).
export function novoCodigo() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const b = randomBytes(8);
  const c = Array.from(b, (x) => abc[x % abc.length]).join("");
  return c.slice(0, 4) + "-" + c.slice(4);
}
export const normalizaCodigo = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export function senhaFraca(senha) {
  if (typeof senha !== "string" || senha.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (senha.length > 200) return "A senha é longa demais.";
  return null;
}

export async function criaSessao(licencaId) {
  const token = randomBytes(32).toString("base64url");
  await q("INSERT INTO sessoes (token_hash, licenca_id, expira) VALUES ($1,$2, now() + $3::interval)",
    [sha(token), licencaId, `${DIAS_SESSAO} days`]);
  await q("UPDATE licencas SET ultimo_acesso = now() WHERE id = $1", [licencaId]);
  return { token, maxAge: DIAS_SESSAO * 864e5 };
}

export function lerCookie(req, nome) {
  const c = req.headers.cookie || "";
  for (const parte of c.split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) return decodeURIComponent(v.join("="));
  }
  return null;
}

const admins = () => (process.env.ADMIN_EMAILS || "").split(",").map(normalizaEmail).filter(Boolean);
export const ehAdmin = (email) => admins().includes(normalizaEmail(email));

// Middleware: põe req.licenca quando há sessão válida e a licença está ativa e no prazo.
export async function sessao(req, _res, next) {
  const token = lerCookie(req, COOKIE);
  if (token) {
    const { rows } = await q(
      `SELECT l.id, l.email, l.nome, l.empresa, l.validade, l.plano, l.vitalicio, l.ponte_em,
          (l.validade IS NOT NULL AND l.validade < current_date) AS vencida
        FROM sessoes s JOIN licencas l ON l.id = s.licenca_id
        WHERE s.token_hash = $1 AND s.expira > now() AND l.ativa AND (l.vitalicio OR l.validade IS NULL OR l.validade >= current_date)`,
      [sha(token)]);
    // O plano que vale hoje (planoEfetivo): quem tem o download e deixou a assinatura acabar volta para o No seu Claude.
    if (rows[0]) req.licenca = { ...rows[0], plano: planoEfetivo(rows[0]), plano_gravado: rows[0].plano, admin: ehAdmin(rows[0].email) };
  }
  next();
}

export function exige(req, res, next) {
  if (!req.licenca) return res.status(401).json({ erro: "Entre com o seu e-mail e senha." });
  next();
}
export function exigeAdmin(req, res, next) {
  if (!req.licenca?.admin) return res.status(403).json({ erro: "Só para administradores." });
  next();
}

// Limite de tentativas por IP e e-mail (memória do processo; basta para um servidor só).
const tentativas = new Map();
export function limita(chave, max = 8, janelaMs = 15 * 60e3) {
  const agora = Date.now();
  const t = (tentativas.get(chave) || []).filter((x) => agora - x < janelaMs);
  t.push(agora);
  tentativas.set(chave, t);
  if (tentativas.size > 5000) for (const [k, v] of tentativas) if (!v.some((x) => agora - x < janelaMs)) tentativas.delete(k);
  return t.length > max;
}
export const zeraLimite = (chave) => tentativas.delete(chave);
