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

// ---------- Layout dos e-mails ----------
// Tabelas e estilos inline: é o que Gmail, Outlook e Apple Mail entendem igual.
// "portal" dá o endereço da imagem do Shepherd no topo (sem ele, o topo fica só com o nome).
const COR = { tinta: "#1f1a4d", texto: "#3d3a55", suave: "#6b6884", fundo: "#f4f2fb", lilas: "#efecff", roxo: "#3b12de", kick: "#5b4bdb", borda: "#e4e0f7" };
const FONTE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const portalPadrao = (link = "") => env("PORTAL_URL").replace(/\/$/, "") || (/^https?:\/\/[^/]+/.exec(link) || [""])[0];

export const emailP = (html, estilo = "") => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${COR.texto};${estilo}">${html}</p>`;
export const emailBotao = (texto, link) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px"><tr><td bgcolor="${COR.roxo}" style="border-radius:999px">
  <a href="${esc(link)}" style="display:inline-block;padding:14px 28px;font-family:${FONTE};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(texto)} &rarr;</a></td></tr></table>`;
export const emailDestaque = (html) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px"><tr><td style="background:${COR.lilas};border-radius:12px;padding:14px 18px;font-size:15px;line-height:1.55;color:${COR.tinta}">${html}</td></tr></table>`;

export function molduraEmail({ portal = "", previa = "", titulo = "", corpo }) {
  const img = portal ? `<img src="${esc(portal)}/img/email-shepherd.jpg" width="48" height="48" alt="" style="display:block;border:0;border-radius:50%">` : "";
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:${COR.fundo}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(previa)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${COR.fundo}" style="background:${COR.fundo}"><tr><td align="center" style="padding:32px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;font-family:${FONTE}">
    <tr><td style="background:#ffffff;border:1px solid ${COR.borda};border-radius:20px;overflow:hidden">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="background:${COR.lilas};padding:20px 32px">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
          ${img ? `<td style="padding-right:14px" valign="middle">${img}</td>` : ""}
          <td valign="middle" style="font-family:${FONTE}"><div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:${COR.kick}">Rebanho do Shepherd</div>
            <div style="font-size:13px;color:${COR.suave};margin-top:2px">Método da Excelência</div></td>
        </tr></table>
      </td></tr></table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding:32px 32px 12px;font-family:${FONTE}">
        ${titulo ? `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${COR.tinta};font-weight:800">${esc(titulo)}</h1>` : ""}
        ${corpo}
      </td></tr></table>
    </td></tr>
    <tr><td align="center" style="padding:20px 24px;font-family:${FONTE};font-size:12px;line-height:1.6;color:${COR.suave}">
      Rebanho do Shepherd · Método da Excelência · Cloone<br>Dúvidas? É só responder este e-mail.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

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
      html: molduraEmail({
        portal: portalPadrao(link), previa: frase, titulo: assunto,
        corpo: emailP(nome ? `Olá, ${esc(nome)}!` : "Olá!") + emailP(esc(frase)) + (link ? emailBotao(botao, link) : ""),
      }),
    });
    return true;
  } catch (e) {
    console.error("aviso por e-mail:", licenca.id, e?.message);
    return false;
  }
}

// O e-mail com o código. "motivo": compra (primeiro acesso) ou senha (esqueceu).
// "validade": o texto do prazo do código ("14 dias", "24 horas").
export function emailDoCodigo({ nome, email, codigo, portal, motivo = "compra", validade = "14 dias" }) {
  const ola = nome ? `Olá, ${nome.split(" ")[0]}!` : "Olá!";
  const link = `${portal}/ativar`;
  const compra = motivo === "compra";
  const assunto = compra ? "Seu acesso ao Rebanho do Shepherd" : "Seu código para criar uma senha nova";
  const titulo = compra ? "Seu acesso está liberado" : "Vamos criar uma senha nova";
  const abertura = compra
    ? "Sua compra foi confirmada. O Shepherd e as sete ovelhas já estão esperando por você no portal."
    : "Recebemos o pedido para criar uma senha nova no portal do Rebanho do Shepherd.";
  const botao = compra ? "Ativar meu acesso" : "Criar senha nova";
  const passos = [
    `Abra ${link}`,
    `Digite este e-mail (${email}) e o código ${codigo}`,
    compra ? "Crie a sua senha. Pronto: você já entra no portal." : "Crie a senha nova. A antiga deixa de valer.",
  ];
  const fim = compra
    ? `O código vale ${validade}. Lá dentro, clique em Começar: o básico da empresa e o problema que mais custa hoje, uns 10 minutos. Não precisa instalar nada.`
    : `O código vale ${validade}. Se não foi você que pediu, ignore este e-mail: a sua senha continua a mesma.`;
  const texto = `${ola}\n\n${abertura}\n\n${passos.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n${fim}\n\nDúvidas? É só responder este e-mail.\n\nRebanho do Shepherd · Método da Excelência · Cloone`;
  const passosHtml = [
    `Toque no botão acima (ou abra <a href="${esc(link)}" style="color:${COR.roxo}">${esc(link.replace(/^https?:\/\//, ""))}</a>).`,
    `Digite o e-mail <b style="color:${COR.tinta}">${esc(email)}</b> e o código.`,
    esc(passos[2]),
  ];
  const corpo = emailP(esc(ola) + " " + esc(abertura))
    + `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 20px"><tr>
      <td align="center" style="background:${COR.lilas};border:1px dashed #b9b0f2;border-radius:14px;padding:18px 12px">
        <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:${COR.kick};margin-bottom:6px">${compra ? "Seu código de ativação" : "Seu código"}</div>
        <div style="font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:30px;letter-spacing:.18em;font-weight:700;color:${COR.tinta}">${esc(codigo)}</div>
        <div style="font-size:13px;color:${COR.suave};margin-top:6px">Vale ${esc(validade)}</div>
      </td></tr></table>`
    + `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center">${emailBotao(botao, link)}</td></tr></table>`
    + `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px">${passosHtml.map((p, i) => `<tr>
      <td width="34" valign="top" style="padding:0 0 12px"><div style="width:24px;height:24px;line-height:24px;border-radius:50%;background:${COR.lilas};color:${COR.roxo};font-size:13px;font-weight:700;text-align:center">${i + 1}</div></td>
      <td valign="top" style="padding:2px 0 12px;font-size:15px;line-height:1.55;color:${COR.texto}">${p}</td></tr>`).join("")}</table>`
    + `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid ${COR.borda};padding-top:18px">${emailP(esc(fim), `font-size:14px;color:${COR.suave}`)}</td></tr></table>`;
  const html = molduraEmail({ portal, previa: `${compra ? "Seu código de ativação" : "Seu código"}: ${codigo}. Vale ${validade}.`, titulo, corpo });
  return { para: email, assunto, texto, html };
}

// ---------- Venda pela Cakto ----------
// A Cakto só cobra: o portal libera o acesso pelo webhook (POST /api/cakto/webhook, em servidor.js).
// A chave secreta chega no campo "secret" do corpo de cada evento e tem que ser igual a CAKTO_WEBHOOK_SECRET.
// Sem esse segredo, a rota responde 404 (a venda pela Cakto fica desligada).
export const caktoLigado = () => !!env("CAKTO_WEBHOOK_SECRET");

// Qual produto da Cakto é qual coisa do portal, pelo id do produto (UUID, igual em todas as ofertas dele).
// "claude" é o download (plano No seu Claude, para sempre); "pacote" é o +10 conversas; os outros são as assinaturas.
// CAKTO_PRODUTOS troca a lista inteira: "uuid:essencial,uuid:crescimento,...".
const PRODUTOS_DA_CAKTO = {
  "2cbffa1c-a057-44a9-85b9-6315e43f48c3": "claude",
  "863206bc-1d87-47b2-8ab1-e77dd4502b77": "essencial",
  "d4a6bd02-0bbb-46c3-9e2f-8628e0774d66": "crescimento",
  "217b6ff7-c881-4f6c-9b77-03ffe9f5af48": "rede",
  "240cf370-6752-46cd-9468-63fa89d96b5e": "pacote",
};
export function produtosDaCakto() {
  const txt = env("CAKTO_PRODUTOS");
  if (!txt) return PRODUTOS_DA_CAKTO;
  const m = {};
  for (const par of txt.split(",")) {
    const [id, slug] = par.split(":").map((s) => (s || "").trim());
    if (id && slug) m[id] = slug;
  }
  return m;
}
// O cupom do 1º mês do Essencial com desconto (a ponte). Vazio: nenhuma compra é tratada como ponte.
export const cupomDaPonte = () => env("CAKTO_CUPOM_PONTE", "4323ME94MD7G").toUpperCase();

// Eventos da Cakto que o portal trata. Os outros são registrados e ignorados.
export const CAKTO_PAGO = ["purchase_approved", "subscription_renewed"];
export const CAKTO_ESTORNO = ["refund", "chargeback"];
// Cancelada e atrasada não cortam na hora: o acesso vai até a validade (mais a tolerância), como no Asaas.
export const CAKTO_SO_REGISTRA = ["subscription_canceled", "subscription_late"];

// Até quando um pagamento da Cakto dá acesso: o próximo pagamento da assinatura (ou a data paga mais o
// período), mais a tolerância. Pagamento único: MESES_AVULSO, como no Asaas; vazio = sem validade.
export function validadeDaCakto(d) {
  const tolerancia = `${Number(env("DIAS_TOLERANCIA", "7")) || 0} days`;
  const dia = (s) => (/^\d{4}-\d{2}-\d{2}/.exec(String(s || "")) || [""])[0];
  const pago = dia(d.paidAt) || dia(d.createdAt) || new Date().toISOString().slice(0, 10);
  const s = d.subscription;
  if (s && typeof s === "object") {
    const proximo = dia(s.next_payment_date);
    if (proximo && proximo > pago) return { base: proximo, mais: "0 days", tolerancia };
    return { base: pago, mais: `${Number(s.recurrence_period) || 30} days`, tolerancia };
  }
  const meses = Number(env("MESES_AVULSO"));
  if (!meses) return null;
  return { base: pago, mais: `${meses} months`, tolerancia: "0 days" };
}
