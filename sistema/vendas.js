// Venda pelo Asaas e e-mail pelo Resend. Sem dependência: só fetch.
//
// O Asaas avisa o portal (webhook) quando um pagamento é confirmado. O portal
// cria a licença e o Resend manda ao cliente o link e o código de ativação.
// Serve para pagamento único e para assinatura (ver validadeDoPagamento).

const env = (k, padrao = "") => (process.env[k] || padrao).trim();

export const asaasLigado = () => !!env("ASAAS_WEBHOOK_TOKEN");
export const emailLigado = () => !!env("RESEND_API_KEY") && !!env("EMAIL_DE");

// Eventos do Asaas que o portal trata. Os outros são registrados e ignorados.
export const RECEBIDO = ["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED"];
export const ESTORNO = ["PAYMENT_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE", "PAYMENT_AWAITING_CHARGEBACK_REVERSAL"];
export const ESTORNO_DESFEITO = ["PAYMENT_CHARGEBACK_REVERSAL"];

// Links de pagamento do rebanho (ids separados por vírgula). Vazio: toda venda da conta vale.
export const linksDoRebanho = () => env("ASAAS_LINKS").split(",").map((s) => s.trim()).filter(Boolean);

export async function asaas(caminho) {
  const url = env("ASAAS_API_URL", "https://api.asaas.com/v3").replace(/\/$/, "") + caminho;
  const r = await fetch(url, { headers: { access_token: env("ASAAS_API_KEY"), "User-Agent": "rebanho-do-shepherd" } });
  if (!r.ok) throw new Error(`Asaas respondeu ${r.status} em ${caminho}`);
  return r.json();
}

// Quanto tempo de acesso um pagamento dá.
// Assinatura: um ciclo a partir do vencimento, mais a tolerância (o cliente que
// atrasa uns dias não perde o acesso; o que cancela perde quando o prazo acaba).
// Pagamento único: MESES_AVULSO meses; vazio = sem validade (acesso para sempre).
const CICLOS = { WEEKLY: "7 days", BIWEEKLY: "14 days", MONTHLY: "1 month", BIMONTHLY: "2 months", QUARTERLY: "3 months", SEMIANNUALLY: "6 months", YEARLY: "1 year" };
export function validadeDoPagamento(pagamento, assinatura) {
  const tolerancia = `${Number(env("DIAS_TOLERANCIA", "7")) || 0} days`;
  if (assinatura) {
    const ciclo = CICLOS[assinatura.cycle] || "1 month";
    return { base: pagamento.dueDate, mais: ciclo, tolerancia };
  }
  const meses = Number(env("MESES_AVULSO"));
  if (!meses) return null;
  return { base: pagamento.dueDate || pagamento.paymentDate, mais: `${meses} months`, tolerancia: "0 days" };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function enviaEmail({ para, assunto, texto, html }) {
  if (!emailLigado()) throw new Error("E-mail desligado (falta RESEND_API_KEY ou EMAIL_DE).");
  const url = env("RESEND_API_URL", "https://api.resend.com").replace(/\/$/, "") + "/emails";
  const r = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json", "User-Agent": "rebanho-do-shepherd" },
    body: JSON.stringify({ from: env("EMAIL_DE"), to: [para], subject: assunto, text: texto, html, ...(env("SUPORTE") ? { reply_to: env("SUPORTE") } : {}) }),
  });
  if (!r.ok) throw new Error(`Resend respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

// Um aviso curto ao dono (o plano ficou pronto, a rodada não fechou...). Sem e-mail ligado, não faz nada;
// se o envio falhar, só registra: o aviso nunca atrapalha o que já foi feito.
export async function avisaDono(licenca, { assunto, frase, botao, link }) {
  if (!emailLigado() || !licenca?.email) return false;
  const nome = (licenca.nome || "").split(" ")[0];
  try {
    await enviaEmail({
      para: licenca.email, assunto,
      texto: `${nome ? `Olá, ${nome}!` : "Olá!"}\n\n${frase}${link ? `\n\n${botao}: ${link}` : ""}\n\nRebanho do Shepherd`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#211c63;max-width:520px"><p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5b4bdb;font-weight:700">Rebanho do Shepherd</p><p><b>${nome ? `Olá, ${esc(nome)}!` : "Olá!"}</b></p><p>${esc(frase)}</p>${link ? `<p><a href="${esc(link)}" style="display:inline-block;background:#3b12de;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${esc(botao)}</a></p>` : ""}</div>`,
    });
    return true;
  } catch (e) {
    console.error("aviso por e-mail:", licenca.id, e?.message);
    return false;
  }
}

// O e-mail com o código. "motivo": compra (primeiro acesso) ou senha (esqueceu).
export function emailDoCodigo({ nome, email, codigo, portal, motivo = "compra" }) {
  const ola = nome ? `Olá, ${nome.split(" ")[0]}!` : "Olá!";
  const link = `${portal}/ativar`;
  const compra = motivo === "compra";
  const assunto = compra ? "Seu acesso ao Rebanho do Shepherd" : "Seu código para criar uma senha nova";
  const abertura = compra
    ? "Sua compra foi confirmada. O Shepherd e as sete ovelhas já estão esperando por você no portal."
    : "Recebemos o pedido para criar uma senha nova no portal do Rebanho do Shepherd.";
  const passos = [
    `Abra ${link}`,
    `Digite este e-mail (${email}) e o código ${codigo}`,
    compra ? "Crie a sua senha. Pronto: você já entra no portal." : "Crie a senha nova. A antiga deixa de valer.",
  ];
  const fim = compra
    ? "O código vale 14 dias. Lá dentro, clique em Começar: o básico da empresa e o problema que mais custa hoje, uns 10 minutos. Não precisa instalar nada."
    : "O código vale 14 dias. Se não foi você que pediu, ignore este e-mail: a sua senha continua a mesma.";
  const texto = `${ola}\n\n${abertura}\n\n${passos.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n${fim}\n\nDúvidas? É só responder este e-mail.\n\nRebanho do Shepherd · Método da Excelência · Cloone`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#1d1b2e;line-height:1.55">
  <p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#5b4bdb;margin:0 0 18px"><b>Rebanho do Shepherd</b></p>
  <p style="font-size:17px;margin:0 0 12px"><b>${esc(ola)}</b></p>
  <p style="margin:0 0 18px">${esc(abertura)}</p>
  <p style="margin:0 0 6px">Seu código de ativação:</p>
  <p style="font-family:Consolas,monospace;font-size:26px;letter-spacing:.14em;background:#f1efff;border-radius:10px;padding:12px 16px;margin:0 0 18px;display:inline-block"><b>${esc(codigo)}</b></p>
  <p style="margin:0 0 22px"><a href="${esc(link)}" style="background:#5b4bdb;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;display:inline-block"><b>${compra ? "Ativar meu acesso" : "Criar senha nova"}</b></a></p>
  <ol style="padding-left:20px;margin:0 0 18px">${passos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
  <p style="margin:0 0 18px;color:#55536a">${esc(fim)}</p>
  <p style="margin:0;color:#55536a">Dúvidas? É só responder este e-mail.</p>
  <p style="margin:26px 0 0;font-size:12px;color:#8a889c">Rebanho do Shepherd · Método da Excelência · Cloone</p>
</div>`;
  return { para: email, assunto, texto, html };
}
