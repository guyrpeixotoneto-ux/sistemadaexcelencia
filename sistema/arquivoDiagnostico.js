// Tira o texto do arquivo do Diagnóstico da Excelência que o dono enviou:
// o relatório salvo em PDF, o e-mail do resultado salvo em PDF ou como .eml,
// ou a página salva como .html. O texto vai para leDiagnostico e para as ovelhas.
import { extractText, getDocumentProxy } from "unpdf";

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–" };

// HTML vira texto: cada linha da tabela numa linha, cada célula separada por tabulação.
export function textoDoHtml(html) {
  return String(html)
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|h[1-6]|li|table|section|article)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, "\t")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (x, e) => e[0] === "#"
      ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : ENTIDADES[e.toLowerCase()] ?? x);
}

const deQuotedPrintable = (s) => {
  const bytes = [];
  const t = s.replace(/=\r?\n/g, "");
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "=" && /^[0-9A-F]{2}$/i.test(t.slice(i + 1, i + 3))) { bytes.push(parseInt(t.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(...Buffer.from(t[i], "utf8"));
  }
  return Buffer.from(bytes).toString("utf8");
};

// Um e-mail salvo (.eml): acha a parte em HTML (ou, sem ela, a de texto) e decodifica.
export function textoDoEmail(bruto) {
  const partes = [];
  const re = /Content-Type:\s*text\/(html|plain)[^\n]*\n((?:[ \t][^\n]*\n|[A-Za-z-]+:[^\n]*\n)*)\r?\n([\s\S]*?)(?=\r?\n--[^\n]*|$)/gi;
  for (const m of bruto.matchAll(re)) {
    const cab = m[0].slice(0, m[0].indexOf(m[3]));
    const cod = (cab.match(/Content-Transfer-Encoding:\s*([\w-]+)/i)?.[1] || "").toLowerCase();
    let corpo = m[3];
    if (cod === "base64") corpo = Buffer.from(corpo.replace(/\s+/g, ""), "base64").toString("utf8");
    else if (cod === "quoted-printable") corpo = deQuotedPrintable(corpo);
    partes.push({ tipo: m[1].toLowerCase(), corpo });
  }
  const html = partes.find((p) => p.tipo === "html"), txt = partes.find((p) => p.tipo === "plain");
  if (html) return textoDoHtml(html.corpo);
  if (txt) return txt.corpo;
  return textoDoHtml(bruto);
}

export async function textoDoArquivo(buf) {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  const s = buf.toString("utf8");
  if (/^(?:[A-Za-z-]+:.*\r?\n)+/m.test(s.slice(0, 4000)) && /Content-Type:/i.test(s.slice(0, 20000)) && /^(From|Date|Subject|MIME-Version|Received|Return-Path|Delivered-To):/mi.test(s.slice(0, 4000)))
    return textoDoEmail(s);
  if (/<html|<table|<body|<div/i.test(s.slice(0, 20000))) return textoDoHtml(s);
  return s;
}

// O texto que fica guardado: sem espaços repetidos e sem linhas em branco em excesso.
export const arrumaTexto = (s, max = 12000) => String(s || "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim().slice(0, max);
