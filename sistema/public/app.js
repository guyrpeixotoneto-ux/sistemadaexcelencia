// Portal do Rebanho do Shepherd · app do navegador (JS puro, sem build).
import { pastoTimeHtml } from "./pasto.js";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Texto escrito pela IA nas conversas: **negrito** vira negrito de verdade; # de título e ** soltos somem.
const textoIA = (t) => esc(String(t ?? "").replace(/^#+\s*/gm, "").replace(/^[-*]\s+/gm, "• ")).replace(/\*\*([^*\n]+?)\*\*/g, "<b>$1</b>").replace(/\*\*/g, "");

const estado = { eu: null, rebanho: null, recolhida: localStorage.getItem("recolhida") === "1", agentes: {} };

// ---------- API ----------
async function api(url, opcoes = {}) {
  const r = await fetch(url, {
    ...opcoes, credentials: "same-origin",
    headers: opcoes.body ? { "Content-Type": "application/json" } : {},
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith("/api/entrar")) { estado.eu = null; ir("/entrar"); throw new Error("sem sessão"); }
  if (!r.ok) throw new Error(dados.erro || "Algo deu errado. Tente de novo.");
  return dados;
}
// Deixa a conversa (Começar, rodada) inteira na tela, logo abaixo da barra do topo, sem cortar o que vem
// acima pela metade. Se ela não cabe, mostra o fim (onde se responde).
function encaixaChat(suave = false) {
  const c = $(".rd-chat");
  if (!c) return;
  const barra = ($(".topo")?.offsetHeight || 64) + 10;
  const r = c.getBoundingClientRect();
  if (r.top >= barra && r.bottom <= innerHeight) return;
  const topo = r.height + barra <= innerHeight ? r.top - barra : r.bottom - innerHeight + 8;
  window.scrollTo({ top: window.scrollY + topo, behavior: suave ? "smooth" : "auto" });
}

function aviso(txt) {
  const a = $("#aviso");
  a.textContent = txt; a.classList.add("on");
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("on"), 2400);
}
async function copiar(txt, msg = "Copiado.") {
  try { await navigator.clipboard.writeText(txt); }
  catch { const t = document.createElement("textarea"); t.value = txt; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  aviso(msg);
}

// ---------- Ícones ----------
const I = {
  painel: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  rebanho: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
  cerebro: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V6a3 3 0 0 0-3-3zM15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/></svg>',
  loja: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  livro: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/></svg>',
  chave: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 9.2-9.2M17 6l3 3M15 8l2 2"/></svg>',
  menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  recolher: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
  busca: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  seta: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  formulario: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>',
  cartao: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg>',
  plano: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  pessoa: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  clipe: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.6 8.6a2 2 0 0 1-2.8-2.8L15.5 7"/></svg>',
  baixo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  baixar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  olho: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  copiar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  enviar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  alvo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  engrenagem: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  relogio: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  elos: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  rodada: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M9 12l2 2 4-4"/></svg>',
  claude: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>',
  zap: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/></svg>',
  imprimir: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  subiu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
  travou: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
  alerta: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  lixo: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
};

// ---------- Rotas ----------
function ir(caminho, substituir = false) {
  if (location.pathname + location.search !== caminho) history[substituir ? "replaceState" : "pushState"]({}, "", caminho);
  rota();
}
window.addEventListener("popstate", rota);
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-ir]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  ir(a.getAttribute("href"));
});

async function rota() {
  const p = location.pathname;
  const publicas = ["/entrar", "/ativar", "/esqueci"];
  if (!estado.eu && !publicas.includes(p)) {
    try { estado.eu = await api("/api/eu"); } catch { return; }
  }
  if (publicas.includes(p)) return telaLogin(p);
  document.body.classList.remove("travado");
  try {
    // Só no Claude (o download): a casa é Seus agentes; o que usa a IA do portal mostra o caminho para a assinatura.
    if (estado.eu.so_claude) {
      const ov = p.match(/^\/time\/([a-z-]+)$/);
      if (ov) return ir(`/agentes/${ov[1]}`, true);
      if (["/", "/painel", "/comecar", "/rodada", "/plano"].includes(p) || p.startsWith("/ciclos/")) return await telaRebanho();
    }
    if (p === "/" || p === "/painel") return await telaPainel();
    if (p === "/rebanho") return await telaRebanho();
    // Com a IA ligada e o Começar por fazer, o Shepherd entrevista; "?formulario" abre o formulário.
    if (p === "/comecar" && !location.search.includes("formulario")) {
      await carregaRebanho();
      if (estado.motor?.ia && !estado.motor.marco.feito) return await telaEntrevista();
    }
    if (p === "/comecar") return await telaComecar(location.hash === "#diagnostico" ? "#diagnostico" : null);
    if (p === "/rodada") return await telaRodada();
    if (p === "/plano") return await telaPlano();
    if (p.startsWith("/ciclos/")) return await telaCiclo(Number(p.split("/")[2]) || 0);
    const t = p.match(/^\/time\/([a-z-]+)$/);
    if (t) return await telaTime(t[1]);
    if (p === "/cerebro") return await telaCerebroGeral();
    if (p === "/materiais") return await telaMateriais();
    if (p === "/loja") return await telaLoja();
    if (p === "/admin" && estado.eu.admin) return await telaAdmin();
    if (p === "/conta") return await telaConta();
    const m = p.match(/^\/agentes\/([a-z-]+)(?:\/([a-z-]+))?(?:\/([a-z-]+))?$/);
    if (m) return await telaAgente(m[1], m[2], m[3]);
    ir("/", true);
  } catch (e) {
    if (e.message !== "sem sessão") casca(`<div class="cartao"><h3>Não deu para abrir esta página</h3><p>${esc(e.message)}</p><a class="btn" href="/" data-ir>Voltar ao painel</a></div>`);
  }
}

// ---------- Login, ativação, esqueci ----------
function telaLogin(p) {
  const ovelhas = ["Aurora · Rotina", "Mimosa · Equipe", "Clara · Cliente", "Firmina · Ações", "Dolly · Padrão", "Lupita · Auditoria", "Estrela · Meta"];
  const arte = `<div class="login-arte">
    <a class="marca" href="/entrar" data-ir><img src="/img/cloone-indigo.svg" alt=""><span><b>Cloone</b><small>A excelência merece ser replicada.</small></span></a>
    <div>
      <div class="kick">Método da Excelência · Rebanho do Shepherd</div>
      <h1 style="margin:14px 0 14px">Oito agentes.<br><span>Um Motor girando.</span></h1>
      <p>O Shepherd e as sete ovelhas que tocam as engrenagens do Motor da Excelência, trabalhando aqui no portal, sem instalar nada. Toda segunda, uma rodada rápida da semana.</p>
      <div class="lista-ovelhas" style="margin-top:18px">${ovelhas.map((o) => `<span class="selo" style="background:#fff">${o}</span>`).join("")}</div>
    </div>
    <div class="kick apagado" style="position:relative;z-index:1">No Ritmo da Excelência · Guy Peixoto</div>
    <img class="ovelha" src="/img/shepherd.webp" alt="O Shepherd, a ovelha de óculos roxos">
  </div>`;
  let form;
  if (p === "/entrar") form = `
    <span class="kick">Área do cliente</span>
    <h2>Entrar no rebanho</h2>
    <p class="sub">Use o e-mail da compra e a senha que você criou no primeiro acesso.</p>
    <div id="msg"></div>
    <form id="f" novalidate>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="email" required autofocus></label>
      <label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required></label>
      <button class="btn" type="submit">Entrar ${I.seta}</button>
    </form>
    <div class="login-links"><a href="/ativar" data-ir>Primeiro acesso? Ativar minha licença</a><a href="/esqueci" data-ir>Esqueceu sua senha?</a></div>`;
  else if (p === "/ativar") form = `
    <span class="kick">Primeiro acesso</span>
    <h2>Ativar minha licença</h2>
    <p class="sub">Digite o e-mail da compra e o código de ativação que chegou com o seu acesso. Depois, crie a sua senha.</p>
    <div id="msg"></div>
    <form id="f" novalidate>
      <label class="campo"><span>E-mail da compra</span><input name="email" type="email" autocomplete="email" required autofocus></label>
      <label class="campo"><span>Código de ativação</span><input name="codigo" autocomplete="one-time-code" placeholder="XXXX-XXXX" required style="font-family:var(--mono);letter-spacing:.12em;text-transform:uppercase"></label>
      <label class="campo"><span>Crie uma senha</span><input name="senha" type="password" autocomplete="new-password" minlength="8" required><small>Pelo menos 8 caracteres.</small></label>
      <label class="campo"><span>Repita a senha</span><input name="senha2" type="password" autocomplete="new-password" required></label>
      <button class="btn" type="submit">Ativar e entrar ${I.seta}</button>
    </form>
    <div class="login-links"><a href="/entrar" data-ir>Já tenho senha. Entrar</a><a href="/esqueci" data-ir>Não recebeu o código?</a></div>`;
  else form = `
    <span class="kick">Recuperar acesso</span>
    <h2>Pedir um código novo</h2>
    <p class="sub">Esqueceu a senha ou não recebeu o código de ativação? Digite o e-mail da compra. Mandamos um código novo para ele; com o código, você cria a sua senha em “Ativar minha licença”.</p>
    <div id="msg"></div>
    <form id="f" novalidate>
      <label class="campo"><span>E-mail da compra</span><input name="email" type="email" autocomplete="email" required autofocus></label>
      <button class="btn" type="submit">Mandar código ${I.seta}</button>
    </form>
    <div class="login-links"><a href="/ativar" data-ir>Já tenho o código</a><a href="/entrar" data-ir>Voltar para entrar</a></div>`;
  app.innerHTML = `<div class="login">${arte}<div class="login-form"><div style="max-width:420px;width:100%">${form}
    <p class="rodape-login">Rebanho do Shepherd ${esc(estado.eu?.versao || "v1.1")} · Método da Excelência · Cloone</p></div></div></div>`;
  const f = $("#f");
  if (!f) return;
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const msg = $("#msg");
    if (p === "/ativar" && d.senha !== d.senha2) { msg.innerHTML = `<div class="erro">As duas senhas não são iguais.</div>`; return; }
    const b = $("button[type=submit]", f); b.disabled = true;
    if (p === "/esqueci") {
      try {
        const r = await api("/api/esqueci", { method: "POST", body: d });
        msg.innerHTML = `<div class="ok">${esc(r.mensagem)}</div>`;
        b.textContent = "Código pedido";
        $(".login-links a").outerHTML = `<a class="btn sec" href="/ativar" data-ir>Já chegou: criar a senha nova</a>`;
      } catch (err) { msg.innerHTML = `<div class="erro">${esc(err.message)}</div>`; b.disabled = false; }
      return;
    }
    try {
      await api(p === "/entrar" ? "/api/entrar" : "/api/ativar", { method: "POST", body: d });
      estado.eu = await api("/api/eu");
      estado.rebanho = null;
      ir("/");
    } catch (err) { msg.innerHTML = `<div class="erro">${esc(err.message)}</div>`; b.disabled = false; }
  });
}

// ---------- Casca ----------
async function carregaRebanho(forcar = false) {
  if (!estado.rebanho || forcar) {
    [estado.rebanho, estado.motor] = await Promise.all([api("/api/rebanho"), api("/api/motor")]);
    setTimeout(() => boasVindas() || comemora(), 700);
  }
  return estado.rebanho;
}

// ---------- Boas-vindas: o vídeo do Guy na primeira entrada ----------
// Aparece uma vez (neste aparelho) para todo cliente, novo ou não. Depois, o link no Começar e Materiais abrem de novo.
const chaveBoasVindas = () => `boasvindas:${estado.eu?.email || ""}`;
function boasVindas(forcar = false) {
  if (!forcar && (localStorage.getItem(chaveBoasVindas()) || $(".modal") || document.hidden)) return false;
  localStorage.setItem(chaveBoasVindas(), "1");
  const nome = String(estado.eu?.nome || "").trim().split(/\s+/)[0];
  const feito = !!estado.motor?.marco?.feito;
  document.body.insertAdjacentHTML("beforeend", `<div class="modal bv" role="dialog" aria-modal="true" aria-labelledby="bv-t">
    <div class="bv-caixa"><div class="bv-video"><video src="/videos/boas-vindas.mp4" poster="/videos/boas-vindas.jpg" controls playsinline preload="metadata"></video></div>
      <div class="bv-pe"><div><span class="kick">Boas-vindas · 1min20</span><h2 id="bv-t">${nome ? `${esc(nome)}, que bom ter você aqui.` : "Que bom ter você aqui."}</h2>
        <p>${feito ? "Um recado rápido do Guy." : "Um recado rápido do Guy antes de começar."}</p></div>
        <div class="bv-bt">${feito ? `<button class="btn" id="bv-fecha">Fechar</button>`
          : `<button class="btn" id="bv-vai">Começar ${I.seta}</button><button class="btn fantasma" id="bv-fecha">Ver depois</button>`}</div></div>
    </div></div>`);
  const caixa = $(".bv"), v = $("video", caixa);
  const fecha = () => { v.pause(); caixa.remove(); document.removeEventListener("keydown", tecla); };
  const tecla = (e) => { if (e.key === "Escape") fecha(); };
  document.addEventListener("keydown", tecla);
  caixa.onclick = (e) => { if (e.target === caixa) fecha(); };
  $("#bv-fecha").onclick = fecha;
  if ($("#bv-vai")) $("#bv-vai").onclick = () => { fecha(); if (location.pathname !== "/comecar") ir("/comecar"); };
  v.onended = () => $("#bv-vai")?.classList.add("pulsa");
  return true;
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-bv]")) { e.preventDefault(); boasVindas(true); } });
const linkBoasVindas = `<button type="button" class="bv-link" data-bv><span class="bv-play">▶</span>Vídeo de boas-vindas · 1min20</button>`;

// ---------- A comemoração: a ovelha pegou ----------
// Na primeira vez que o dono abre o portal depois que uma ovelha pegou: ela pula até a bandeira,
// cai confete e a próxima acende. Uma vez por ovelha (guardado neste aparelho).
const PEGOU = {
  "aurora-rotina": "A rotina anda sem você lembrar ninguém.",
  "mimosa-equipe": "Cada processo tem dono, e o time foi ouvido.",
  "clara-cliente": "Você sabe o que o cliente sente, e responde.",
  "firmina-acoes": "O combinado está num lugar só, com prova.",
  "dolly-padrao": "O jeito certo está escrito: qualquer um faz.",
  "lupita-auditoria": "O combinado é conferido, com nota e foto.",
  "estrela-meta": "Você sabe hoje se vai bater a meta.",
};
const chaveComemora = (t) => `comemorou:${estado.eu?.email || ""}:${t.slug}:${t.engatada_em || t.ativada_em || ""}`;
function comemora() {
  const m = estado.motor;
  if (!m?.time || $(".festa") || document.hidden) return;
  const t = m.time.find((x) => x.slug !== "shepherd" && x.ativa && x.pronta && !localStorage.getItem(chaveComemora(x)));
  if (!t) return;
  localStorage.setItem(chaveComemora(t), "1");
  const i = m.time.indexOf(t), prox = m.time[i + 1];
  const podeAtivar = prox && !prox.ativa && prox.slug === m.proxima;
  const cores = [t.cor, "#f5b642", "#2fb67c", "#e0567a", "#4a7bf0", prox?.cor || "#6d4bd8"];
  const confete = Array.from({ length: 46 }, (_, k) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.9).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${cores[k % cores.length]};--s:${(0.7 + Math.random() * 0.7).toFixed(2)}"></i>`).join("");
  document.body.insertAdjacentHTML("beforeend", `<div class="modal festa" role="dialog" aria-modal="true" aria-labelledby="festa-t" style="--c:${t.cor};--t:${t.tom}">
    <div class="festa-caixa"><div class="festa-confete" aria-hidden="true">${confete}</div>
      <div class="festa-cena" aria-hidden="true">
        <svg viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M16 100C100 50 190 120 280 84" class="festa-chao"/><path d="M16 100C100 50 190 120 280 84" class="festa-feito" pathLength="1"/></svg>
        <span class="festa-bandeira">${ICO_BANDEIRA}</span>
        <img class="festa-ov" src="/img/${t.imagem}" alt="">
        ${prox ? `<img class="festa-prox" src="/img/${prox.imagem}" alt="">` : ""}
      </div>
      <span class="kick">Pegou · ${esc(t.engrenagem)}</span>
      <h2 id="festa-t">${esc(maiuscula(oA(t)))} pegou!</h2>
      <p>${esc(PEGOU[t.slug] || "A parte dela já anda sozinha.")}</p>
      ${prox ? `<p class="festa-vem">${esc(maiuscula(oA(prox)))} ${prox.ativa ? "já está no time." : "pode entrar no time agora."} ${esc(maiuscula(oA(t)))} continua conferindo a parte dela.</p>`
        : `<p class="festa-vem">O Motor inteiro está girando. 🎉</p>`}
      <div class="festa-bt">${podeAtivar ? `<button class="btn" id="festa-ativa" style="background:${prox.cor}">Ativar ${esc(oA(prox))} ${I.seta}</button><button class="btn fantasma" id="festa-fecha">Depois</button>`
        : `<button class="btn" id="festa-fecha">Que bom!</button>`}</div>
    </div></div>`);
  const fecha = () => $(".festa")?.remove();
  $("#festa-fecha").onclick = fecha;
  $(".festa").onclick = (e) => { if (e.target.classList.contains("festa")) fecha(); };
  document.addEventListener("keydown", function esc_(e) { if (e.key === "Escape") { fecha(); document.removeEventListener("keydown", esc_); } });
  if ($("#festa-ativa")) $("#festa-ativa").onclick = () => { fecha(); ativaOvelha(prox); };
  $("#festa-ativa, #festa-fecha")?.focus();
}
// ---------- A jornada: Minha empresa e os oito agentes, um passo de cada vez ----------
const CAD = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const oA = (x) => (x.slug === "minha-empresa" ? "Minha empresa" : x.slug === "shepherd" ? "o Shepherd" : "a " + x.nome);
const deX = (x) => (x.slug === "minha-empresa" ? "de Minha empresa" : x.slug === "shepherd" ? "do Shepherd" : "da " + x.nome);
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// ---------- O time: as ovelhas ativas e a próxima a entrar ----------
const tituloTime = (m) => `SEU TIME · ${m.time.filter((t) => t.ativa).length} DE ${m.time.length} ATIVAS`;
const seloTime = (t, m) => (t.ativa ? `<span class="jst jst-ok">ATIVA</span>` : t.slug === m.proxima && m.marco.feito ? `<span class="jst jst-vem">PRÓXIMA</span>` : `<span class="jst jst-trava" title="Apagada">${CAD}</span>`);
const timeNav = (m, ativo) => m.time.map((t) => `<a href="/time/${t.slug}" data-ir class="${t.ativa ? "s-ok" : "s-trava"} ${ativo === t.slug ? "ativo" : ""}" title="${esc(t.nome)} · ${esc(t.engrenagem)}">
  <span class="ji" style="${corVars(t)}"><img src="/img/${t.imagem}" alt=""></span><span class="jt">${esc(t.nome)}<small>${esc(t.engrenagem)}</small></span>${seloTime(t, m)}</a>`).join("");
const seloRodada = (m) => (!m.rodada ? "" : m.rodada.estado === "aberta" && m.rodada.faltam && m.rodada.atrasada ? `<span class="rd-selo">atrasada</span>`
  : m.rodada.estado === "processando" ? `<span class="rd-selo">…</span>` : "");
const corVars = (a) => `--cor:${a.cor};--tom:${a.tom}`;

// O menu de quem tem só o download: os agentes no Claude, Minha empresa (o CEREBRO.md), os Materiais e a assinatura.
const navSoClaude = (nav) => `<nav class="nav">
    ${nav("/rebanho", I.claude, "Seus agentes no Claude", "rebanho")}
    ${nav("/cerebro", I.cerebro, "Minha empresa", "cerebro")}
    ${nav("/materiais", I.livro, "Materiais", "materiais")}
    ${nav("/conta", I.cartao, "Minha assinatura", "conta", estado.eu.ponte ? `<span class="rd-selo">1º mês</span>` : "")}
    ${nav("/loja", I.loja, "Loja", "loja")}
  </nav>`;

function casca(html, ativo = "") {
  const m = estado.motor;
  const eu = estado.eu;
  const nav = (href, ico, txt, chave, selo = "") => `<a href="${href}" data-ir class="${ativo === chave ? "ativo" : ""}"><span class="ico">${ico}</span><span>${txt}</span>${selo}</a>`;
  estado.ativo = ativo;
  app.innerHTML = `<div class="casca ${estado.recolhida ? "recolhida" : ""}">
    <aside class="lateral">
      <a class="marca" href="/" data-ir><img src="/img/cloone-indigo.svg" alt=""><span><b>Rebanho</b><small>Método da Excelência · ${esc(eu.versao)}</small></span></a>
      ${eu.so_claude ? navSoClaude(nav) : `<nav class="nav">
        ${nav("/", I.painel, "Painel", "painel")}
        ${m?.marco.feito ? "" : nav("/comecar", I.rodada, "Começar", "comecar", `<span class="rd-selo">agora</span>`)}
        ${m && (m.ia || m.plano) ? nav("/plano", I.plano, "Plano da Excelência", "plano", m.marco.feito ? "" : SELO_ANTES_DO_COMECAR) : ""}
        ${m ? nav("/rodada", I.rodada, "Rodada da semana", "rodada", m.marco.feito ? seloRodada(m) : SELO_ANTES_DO_COMECAR) : ""}
        ${nav(m?.marco.feito ? "/comecar" : "/cerebro", I.cerebro, "Minha empresa", m?.marco.feito ? "comecar" : "cerebro")}
        ${nav("/materiais", I.livro, "Materiais", "materiais")}
        ${nav("/conta", I.cartao, "Minha assinatura", "conta")}
        ${eu.admin ? nav("/admin", I.chave, "Administração", "admin") : ""}
      </nav>
      ${m ? `<div class="nav-titulo" id="jor-titulo">${tituloTime(m)}</div><nav class="nav jor" id="jor">${timeNav(m, ativo)}</nav>
      <nav class="nav nav-loja-box"><a href="/loja" data-ir class="nav-loja ${ativo === "loja" ? "ativo" : ""}" title="Conheça mais produtos do No Ritmo da Excelência"><span class="ico">${I.loja}</span><span>Loja<small>No Ritmo da Excelência</small></span></a></nav>
      <div class="nav-titulo">OPCIONAL</div><nav class="nav">${nav("/rebanho", I.claude, "Usar no seu Claude", "rebanho")}</nav>` : ""}`}
    </aside>
    <div class="principal">
      <header class="topo">
        <button class="ico-btn so-mobile" id="menu" aria-label="Abrir o menu">${I.menu}</button>
        <button class="ico-btn" id="recolher" aria-label="Recolher a lateral" title="Recolher a lateral">${I.recolher}</button>
        <div class="busca">${I.busca}<input id="busca" placeholder="Buscar agentes, funções, materiais, modelos…" autocomplete="off" aria-label="Buscar"><kbd>/</kbd><div class="resultados" id="resultados"></div></div>
        <div class="dir">
          <span class="selo verde vivo"><span class="ponto"></span>Sistema online</span>
          <div class="usuario"><img src="/img/avatar.webp" alt=""><div><b>${esc(eu.nome || eu.email)}</b><small>${esc(eu.empresa || (eu.nome ? eu.email : (eu.admin ? "Administrador" : "")))}</small></div></div>
          <button class="btn sec peq" id="sair">Sair</button>
        </div>
      </header>
      <main class="conteudo">${html}</main>
    </div>
  </div>`;
  $("#recolher").onclick = () => { estado.recolhida = !estado.recolhida; localStorage.setItem("recolhida", estado.recolhida ? "1" : "0"); $(".casca").classList.toggle("recolhida"); };
  $("#menu").onclick = () => $(".casca").classList.toggle("menu-aberto");
  $("#sair").onclick = async () => { await api("/api/sair", { method: "POST" }).catch(() => {}); estado.eu = null; estado.rebanho = null; ir("/entrar"); };
  ligaBusca();
  window.scrollTo(0, 0);
}

// ---------- Busca ----------
function indiceBusca() {
  const r = estado.rebanho;
  if (!r) return [];
  const itens = [
    { tipo: "Página", titulo: "Painel", href: "/" },
    { tipo: "Página", titulo: "Minha empresa (o cérebro dos agentes)", href: "/cerebro" },
    { tipo: "Página", titulo: "Materiais", href: "/materiais" },
    { tipo: "Página", titulo: "Loja No Ritmo da Excelência (livros, e-books, baralhos, cursos)", href: "/loja" },
    { tipo: "Página", titulo: "Minha assinatura (plano e uso do mês)", href: "/conta" },
    estado.motor?.marco?.feito ? { tipo: "Página", titulo: "Rodada da semana", href: "/rodada" } : { tipo: "Página", titulo: "Começar", href: "/comecar" },
    { tipo: "Página", titulo: "Usar no seu Claude (opcional)", href: "/rebanho", fraco: true },
  ];
  for (const a of r.agentes) {
    itens.push({ tipo: "Agente", titulo: `${a.nome} · ${a.engrenagem}`, sub: a.pessoa, href: `/time/${a.slug}` });
    for (const [aba, nome] of ABAS) itens.push({ tipo: nome, titulo: `${a.nome} · ${nome}`, href: `/agentes/${a.slug}/${aba}`, fraco: true });
    for (const [sub, nome] of [...SUBS.usar, ...SUBS.entender]) itens.push({ tipo: nome, titulo: `${a.nome} · ${nome}`, href: `/agentes/${a.slug}/${SUBS.usar.some(([k]) => k === sub) ? "usar" : "entender"}/${sub}`, fraco: true });
    const det = estado.agentes[a.slug];
    if (det) det.funcoes.forEach((f) => itens.push({ tipo: "Função", titulo: `${f.titulo}`, sub: a.nome, href: `/agentes/${a.slug}/entender/arquitetura` }));
  }
  r.materiais.forEach((m) => itens.push({ tipo: "Material", titulo: `${m.n} · ${m.titulo}`, href: `/materiais#m${m.n}` }));
  r.modelos.forEach((m) => itens.push({ tipo: "Modelo", titulo: m.titulo, sub: m.tipo, href: "/materiais#modelos" }));
  return itens;
}
const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function ligaBusca() {
  const inp = $("#busca"), res = $("#resultados");
  let foco = 0, achados = [];
  const desenha = () => {
    const termo = semAcento(inp.value.trim());
    if (!termo) { res.classList.remove("aberto"); return; }
    achados = indiceBusca().filter((i) => semAcento(i.titulo + " " + (i.sub || "") + " " + i.tipo).includes(termo))
      .sort((a, b) => (a.fraco ? 1 : 0) - (b.fraco ? 1 : 0)).slice(0, 12);
    foco = 0;
    res.innerHTML = achados.length ? achados.map((i, k) => `<a href="${i.href}" data-ir class="${k === 0 ? "foco" : ""}"><span class="tipo">${esc(i.tipo)}</span><span>${esc(i.titulo)} ${i.sub ? `<small>· ${esc(i.sub)}</small>` : ""}</span></a>`).join("")
      : `<div class="vazio" style="padding:10px">Nada encontrado para “${esc(inp.value)}”.</div>`;
    res.classList.add("aberto");
  };
  inp.addEventListener("input", desenha);
  inp.addEventListener("keydown", (e) => {
    const links = $$("a", res);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); foco = (foco + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      links.forEach((l, k) => l.classList.toggle("foco", k === foco));
    } else if (e.key === "Enter" && links[foco]) { e.preventDefault(); ir(links[foco].getAttribute("href")); }
    else if (e.key === "Escape") { inp.value = ""; res.classList.remove("aberto"); inp.blur(); }
  });
  inp.addEventListener("blur", () => setTimeout(() => res.classList.remove("aberto"), 150));
}
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName) && $("#busca")) { e.preventDefault(); $("#busca").focus(); }
  if (e.key === "Escape" && $(".modal")) $(".modal").remove();
});

// ---------- Painel ----------
// Uma decisão só no topo (Começar ou a rodada da semana), a próxima ovelha e o pasto do time.
async function telaPainel() {
  const r = await carregaRebanho(true);
  const m = estado.motor;
  const eu = estado.eu;
  const hora = new Date().getHours();
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const primeiro = (eu.nome || "").split(" ")[0];
  casca(`
    <p class="saudacao">${saud}${primeiro ? ", " + esc(primeiro) : ""}.${eu.empresa ? ` <span>${esc(eu.empresa)}</span>` : ""}</p>
    ${pastoTimeHtml(m, r, eu.empresa, cartaoMotor(m, { balao: true }))}
    ${m.proxima && ovelha(m.proxima)?.recomendada ? cartaoProxima(m) : ""}
    ${cartaoSemana(m)}
    ${!m.marco.feito ? cartaoAulas() : ""}
    ${cartaoPlanoOvelhas(m)}
    ${cartaoDiagnostico(m)}
    ${cartaoCloone(m)}
    <div class="pn-bib"><div class="titulo-sec"><div><span class="kick">Biblioteca</span><h2>Materiais do Método</h2><p class="pn-bib-sub">${r.materiais.length} materiais e ${r.modelos.length} modelos para ler, baixar e usar com a equipe.</p></div><a class="btn fantasma" href="/materiais" data-ir>Ver a biblioteca ${I.seta}</a></div>
    <div class="mat-grade">${r.materiais.slice(0, 6).map(cartaoMaterial).join("")}</div></div>
  `, "painel");
  const rolo = $(".pasto-rolo");
  if (rolo) rolo.scrollLeft = (rolo.scrollWidth - rolo.clientWidth) / 2;
  ligaMateriais();
  ligaAcoes($("#sem-dono") || document, contaAtrasadas);
}

const gradeAgentes = (lista) => `<div class="ag-grade">${lista.map((a) => `
  <a class="ag-cartao" href="/agentes/${a.slug}" data-ir style="${corVars(a)}">
    <div class="topo-ag"><span class="numg">${a.numero}</span><span class="selo ${a.progresso.status === "Instalado" ? "verde" : a.progresso.status === "Em instalação" ? "ambar" : "cinza"}">${a.progresso.status === "Em instalação" ? a.progresso.pct + "%" : esc(a.progresso.status)}</span><img src="/img/${a.imagem}" alt=""></div>
    <div class="corpo"><span class="eng">${esc(a.engrenagem)}</span><h3>${esc(a.nome)}</h3><p>${esc(a.o_que_faz)}</p>
    <div class="barra clara"><i style="width:${a.progresso.pct}%"></i></div></div>
  </a>`).join("")}</div>`;

// As aulas de implementação: para todos os clientes (download e assinatura). Sem link (Administração), "em breve".
const AULAS = [["01", "Instalar", "Os oito agentes no Claude, o guia e o cérebro da empresa, do zero."],
  ["02", "Começar", "Preencher Minha empresa e fazer o Marco Zero com o Shepherd."],
  ["03", "Pôr para rodar", "O plano, a rodada da semana e as ovelhas entrando uma a uma."]];
const cartaoAulas = () => { const u = estado.eu?.aulas; return `<section class="aulas-cartao"><div class="aulas-txt">
  <span class="kick">Incluídas para você ${u ? "" : "· em breve aqui no portal"}</span><h2>Aulas para fazer a implementação</h2>
  <p>Você não fica sozinho com os arquivos. As aulas ensinam, passo a passo, a colocar o Rebanho para funcionar na sua empresa.</p>
  ${u ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${I.olho} Assistir às aulas</a>` : `<span class="aulas-breve">As aulas chegam nesta página.</span>`}</div>
  <div class="aulas-passos">${AULAS.map(([n, t, x]) => `<div><b>${n}</b><h4>${t}</h4><p>${x}</p></div>`).join("")}</div></section>`; };

// A ponte: o 1º mês do Essencial com desconto, para quem tem o download (uma vez).
const cartaoPonte = (pt) => `<div class="cartao ponte"><span class="kick">Para você, que tem o download · uma vez só</span>
  <h3>O 1º mês do ${esc(pt.nome)} por R$ ${esc(pt.preco)}</h3>
  <p>Aqui no portal, o Shepherd conduz o Começar, monta o Plano da Excelência com as sete ovelhas e faz a rodada da semana com você. Sem instalar nada. Depois do 1º mês, segue por R$ ${esc(String(pt.cheio))}/mês se quiser; se não, você volta para o seu Claude, e o download continua seu.</p>
  <div class="acoes"><a class="btn" href="${esc(pt.url)}" target="_blank" rel="noopener">Quero o 1º mês por R$ ${esc(pt.preco)} ${I.seta}</a></div></div>`;

async function telaRebanho() {
  const r = await carregaRebanho(true);
  if (estado.eu.so_claude) return casca(`<section class="heroi"><div class="kick">No seu Claude · para sempre</div><h1>Os oito agentes<br><span>são seus.</span></h1>
    <p>O Shepherd e as sete ovelhas trabalham no seu Claude. Instale cada um em 3 a 5 minutos, ou baixe tudo de uma vez. Antes, preencha Minha empresa: é o cérebro que os agentes leem.</p>
    <div class="acoes"><a class="btn" href="/baixar/pacote">${I.baixar} Baixar tudo (.zip)</a><a class="btn sec" href="/baixar/guia?ver=1" target="_blank" rel="noopener">${I.olho} Guia de instalação</a><a class="btn fantasma" href="/cerebro" data-ir>Minha empresa ${I.seta}</a></div></section>
    ${cartaoAulas()}
    ${estado.eu.ponte ? cartaoPonte(estado.eu.ponte) : ""}
    ${gradeAgentes(r.agentes)}`, "rebanho");
  casca(`<section class="heroi"><div class="kick">Opcional · usar no seu Claude</div><h1>As ovelhas também<br><span>no seu Claude.</span></h1>
    <p>Tudo funciona aqui no portal, sem instalar nada. Se você já usa o Claude no dia a dia e quiser conversar com as ovelhas por lá também, instale cada uma em 3 a 5 minutos. É opcional.</p></section>
    ${cartaoAulas()}
    ${gradeAgentes(r.agentes)}`, "rebanho");
}

// ---------- Materiais ----------
const cartaoMaterial = (m) => `<div class="mat" id="m${m.n}">
  <a class="capa" href="/baixar/material/${m.n}?ver=1" data-pdf="${m.n}" data-titulo="Material ${m.n} · ${esc(m.titulo)}"><img src="${m.capa}" alt="" loading="lazy"><span class="selo">Material ${m.n}${m.versao ? " · " + m.versao : ""}</span></a>
  <div class="info"><b>${esc(m.titulo)}</b><small>PDF · ${Math.round(m.kb / 10) / 100 >= 1 ? (m.kb / 1024).toFixed(1) + " MB" : m.kb + " KB"}</small>
  <div class="acoes"><a class="btn sec peq" href="/baixar/material/${m.n}?ver=1" data-pdf="${m.n}" data-titulo="Material ${m.n} · ${esc(m.titulo)}">${I.olho} Ler</a><a class="btn fantasma peq" href="/baixar/material/${m.n}">${I.baixar} Baixar</a></div></div></div>`;

const cartaoArquivo = ({ tipo, titulo, nome, texto, href, ver }) => `<div class="arq"><span class="tipo-ico ${tipo}">${tipo.toUpperCase()}</span><div style="min-width:0">
  <b>${esc(titulo)}</b><code>${esc(nome)}</code><p>${esc(texto)}</p>
  <div class="acoes" style="display:flex;gap:6px">${ver ? `<a class="btn sec peq" href="${ver}" data-pdf="1" data-titulo="${esc(titulo)}">${I.olho} Ver</a>` : ""}<a class="btn ${ver ? "fantasma" : "sec"} peq" href="${href}">${I.baixar} Baixar</a></div></div></div>`;

const cartaoModelo = (m) => cartaoArquivo({
  tipo: m.arquivo.endsWith(".pdf") ? "pdf" : "xlsx", titulo: `Modelo ${m.n} · ${m.titulo}`, nome: m.arquivo,
  texto: m.arquivo.endsWith(".pdf") ? "Para imprimir e colar no lugar onde o trabalho acontece." : "Planilha em branco com as colunas da skill. Amarelo você preenche; cinza é fórmula.",
  href: `/baixar/modelo/${encodeURIComponent(m.arquivo)}`, ver: m.arquivo.endsWith(".pdf") ? `/baixar/modelo/${encodeURIComponent(m.arquivo)}?ver=1` : null,
});

function ligaMateriais() {
  $$("[data-pdf]").forEach((a) => a.addEventListener("click", (e) => {
    if (window.innerWidth < 700) return;
    e.preventDefault();
    const href = a.getAttribute("href");
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="janela"><div class="cab"><b>${esc(a.dataset.titulo)}</b><div class="dir"><a class="btn sec peq" href="${href.replace(/\?ver=1$/, "")}">${I.baixar} Baixar</a><button class="btn peq" data-fechar>Fechar</button></div></div><iframe src="${href}" title="${esc(a.dataset.titulo)}"></iframe></div>`;
    m.addEventListener("click", (ev) => { if (ev.target === m || ev.target.closest("[data-fechar]")) m.remove(); });
    document.body.append(m);
  }));
}

// O vídeo da Loja (vídeo 03): abre sozinho na primeira vez que a pessoa entra na Loja (neste aparelho),
// na mesma janela do vídeo de boas-vindas. Depois, fica no bloco da oferta, no topo da Loja.
function videoDaLoja(of, botao) {
  const chave = `videoloja:${estado.eu?.email || ""}`;
  if (localStorage.getItem(chave) || $(".modal") || document.hidden || location.pathname !== "/loja") return;
  localStorage.setItem(chave, "1");
  document.body.insertAdjacentHTML("beforeend", `<div class="modal bv" role="dialog" aria-modal="true" aria-labelledby="vl-t">
    <div class="bv-caixa"><div class="bv-video"><video src="${esc(of.video)}"${of.capa ? ` poster="${esc(of.capa)}"` : ""} controls playsinline preload="metadata"></video></div>
      <div class="bv-pe"><div><span class="kick">A Loja · 40s</span><h2 id="vl-t">${esc(of.desconto)} no ${esc(of.produto)}, só para quem tem o Rebanho.</h2>
        <p>Um recado rápido do Guy sobre a Loja.</p></div>
        <div class="bv-bt">${botao}<button class="btn fantasma" id="vl-fecha">Ver a Loja</button></div></div>
    </div></div>`);
  const caixa = $(".bv"), v = $("video", caixa);
  const fecha = () => { v.pause(); caixa.remove(); document.removeEventListener("keydown", tecla); };
  const tecla = (e) => { if (e.key === "Escape") fecha(); };
  document.addEventListener("keydown", tecla);
  caixa.onclick = (e) => { if (e.target === caixa) fecha(); };
  $("#vl-fecha").onclick = fecha;
  v.onended = () => $(".bv-bt .btn:not(.fantasma)", caixa)?.classList.add("pulsa");
}

// A lista de espera da oferta: o portal já sabe quem é; o WhatsApp é opcional, para o aviso do lançamento.
const naListaHtml = `<span class="lj-of-ok">${I.check} Você está na lista</span>`;
function entraNaLista(of) {
  if (!of || $(".lista-modal")) return;
  const eu = estado.eu || {};
  document.body.insertAdjacentHTML("beforeend", `<div class="modal lista-modal" role="dialog" aria-modal="true" aria-labelledby="ls-t"><form class="modal-caixa ls-caixa">
    <span class="kick">Lista de espera · só para quem tem o Rebanho</span>
    <h2 id="ls-t">Entrar na lista do ${esc(of.produto)}</h2>
    <p>Quando o curso abrir, a gente te avisa com o seu preço de cliente: <b>${esc(of.por)}</b>. Você tem 30 dias para garantir.</p>
    <div class="ls-quem">${I.check}<span><b>${esc(eu.nome || eu.email || "")}</b>${[eu.email && eu.nome ? eu.email : "", eu.empresa].filter(Boolean).map((x) => ` · ${esc(x)}`).join("")}</span></div>
    <label class="campo"><span>WhatsApp <small>(opcional, para o aviso do lançamento)</small></span><input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 98765-4321"></label>
    <div class="ls-bt"><button class="btn" type="submit">Confirmar</button><button class="btn fantasma" type="button" data-fecha>Cancelar</button></div>
  </form></div>`);
  const caixa = $(".lista-modal"), form = $("form", caixa);
  const fecha = () => caixa.remove();
  caixa.onclick = (e) => { if (e.target === caixa || e.target.closest("[data-fecha]")) fecha(); };
  $("input", caixa).focus();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const bt = $("button[type=submit]", form); bt.disabled = true;
    try {
      await api("/api/loja/lista", { method: "POST", body: { produto: of.produto, whatsapp: form.whatsapp.value } });
      fecha();
      $$("[data-lista]").forEach((b) => (b.outerHTML = naListaHtml));
      aviso("Pronto! Você está na lista. Quando o curso abrir, a gente te avisa.");
    } catch (err) { aviso(err.message); bt.disabled = false; }
  };
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-lista]")) { e.preventDefault(); entraNaLista(estado.oferta); } });

// ---------- Loja: os outros produtos do No Ritmo da Excelência ----------
async function telaLoja() {
  const r = await carregaRebanho();
  const [l, est] = await Promise.all([api("/api/loja"), api("/api/estante").catch(() => null)]);
  const cats = l.categorias || [];
  // Minha estante: o que este e-mail já comprou no cloone.app. "livro" casa com o livro digital; o resto, pelo slug.
  const meus = est?.itens || [];
  const temItem = (t) => meus.find((i) => (t === "livro" ? i.tipo === "livro" : i.slug === t));
  const jaTem = (p) => Array.isArray(p.estante) && p.estante.length > 0 && p.estante.every(temItem);
  // Os e-books: os materiais do Método, com a capa de cada um e o leitor de PDF do portal.
  const catEbook = cats.find((c) => c.materiais)?.slug;
  const ebooks = catEbook ? r.materiais.map((m) => ({ categoria: catEbook, titulo: m.titulo, descricao: `Material ${m.n} do Método da Excelência · PDF`,
    imagem: m.capa, pdf: m.n, selo: "Incluído na assinatura" })) : [];
  const prods = [...(l.produtos || []), ...ebooks];
  const nomeCat = (slug) => cats.find((c) => c.slug === slug)?.nome || "";
  // Mentorias, palestras e eventos: o mesmo "Falar com vendas" do site, já dizendo de qual produto é.
  const vendas = (p) => cats.find((c) => c.slug === p.categoria)?.vendas;
  const falarComVendas = (p) => {
    const msg = `Olá! Vim pelo portal do Rebanho e quero saber mais sobre: ${p.titulo} (${nomeCat(p.categoria)} · No Ritmo da Excelência).`;
    try {
      const u = new URL(l.contato);
      if (/(^|\.)wa\.me$|whatsapp\.com$/.test(u.hostname)) { u.searchParams.set("text", msg); u.search = u.search.replace(/\+/g, "%20"); }
      else if (u.protocol === "mailto:") return `${l.contato}${l.contato.includes("?") ? "&" : "?"}subject=${encodeURIComponent("Interesse: " + p.titulo)}&body=${encodeURIComponent(msg)}`;
      return u.href;
    } catch { return l.contato; }
  };
  const abrir = (href, txt = "Abrir", cls = "peq") => `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${txt} ${I.seta}</a>`;
  const botao = (p) => jaTem(p) ? (p.estante.length === 1 ? abrir(temItem(p.estante[0]).abrir) : abrir("#minha-estante", "Ver na estante").replace(' target="_blank" rel="noopener"', ""))
    : p.pdf ? `<a class="btn peq" href="/baixar/material/${p.pdf}?ver=1" data-pdf="${p.pdf}" data-titulo="Material ${p.pdf} · ${esc(p.titulo)}">${I.olho} Ler o e-book</a>`
    : vendas(p) && !p.compra && !(p.pagina || p.link) ? (l.contato ? `<a class="btn peq" href="${esc(falarComVendas(p))}" target="_blank" rel="noopener">Falar com vendas ${I.seta}</a>` : `<span class="selo">Em breve</span>`)
    : produtoBotoes(p);
  // Produto à venda: "Comprar" vai direto ao pagamento; "Ver detalhes" abre a página do produto no site.
  // Só com a página, o botão principal é "Quero conhecer". Sem nenhum link, fica o contato de vendas.
  const produtoBotoes = (p) => {
    const pagina = p.pagina || p.link, a = (cls, href, txt) => `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${txt}</a>`;
    if (p.compra) return `<span class="lj-bts">${pagina ? a("sec peq", pagina, "Ver detalhes") : ""}${a("peq", p.compra, `Comprar ${I.seta}`)}</span>`;
    if (pagina) return a("peq", pagina, `${esc(p.botao || "Quero conhecer")} ${I.seta}`);
    return l.contato ? a("sec peq", falarComVendas(p), `Falar com vendas ${I.seta}`) : `<span class="selo">Em breve</span>`;
  };
  const ofertaDe = (p) => (of && of.produto === p.titulo ? of.por : "");
  const cartao = (p) => `<article class="lj-prod${p.destaque ? " destaque" : ""}" data-cat="${esc(p.categoria || "")}">
    <div class="lj-capa${p.video ? " lj-video" : p.foto ? " lj-foto" : ""}">${p.video ? `<video src="${esc(p.video)}"${p.imagem ? ` poster="${esc(p.imagem)}"` : ""} controls preload="none" playsinline title="${esc(p.titulo)}"></video>` : p.imagem ? `<img src="${esc(p.imagem)}" alt="" loading="lazy">` : `<span class="lj-capa-ico">${I.loja}</span><b>${esc(p.titulo)}</b>`}</div>
    <div class="lj-info"><span class="kick">${esc(nomeCat(p.categoria))}</span><h3>${esc(p.titulo)}</h3><p>${esc(p.descricao || "")}</p>
      <div class="lj-pe">${jaTem(p) ? `<span class="selo verde">Já é seu</span>` : p.preco ? `<span class="lj-preco">${esc(p.preco)}${p.nota ? `<small>${esc(p.nota)}</small>` : ""}${ofertaDe(p) ? `<em class="lj-preco-of">Para você: ${esc(ofertaDe(p))}</em>` : ""}</span>` : p.selo ? `<span class="selo verde">${esc(p.selo)}</span>` : ""}
        ${botao(p)}</div></div></article>`;
  // A capa de cada título da estante: a que vem do cloone.app ou, sem ela, a do produto da loja.
  const capaDe = (i) => i.capa || prods.find((p) => p.estante?.length === 1 && temItem(p.estante[0]) === i)?.imagem;
  const tipoDe = { livro: "Livro digital", baralho: "Baralho digital", material: "Material" };
  const estante = meus.length ? `<section class="lj-estante" id="minha-estante"><div class="lj-est-topo"><div><div class="kick">Minha estante</div>
      <h2>O que já é seu</h2><p>Comprado no cloone.app com o e-mail desta conta. Abre no leitor, com a mesma senha do livro.</p></div></div>
    <div class="lj-est-grade">${meus.map((i) => `<a class="lj-est-item" href="${esc(i.abrir)}" target="_blank" rel="noopener">
      <span class="lj-est-capa">${capaDe(i) ? `<img src="${esc(capaDe(i))}" alt="" loading="lazy">` : I.loja}</span>
      <span class="lj-est-txt"><small>${tipoDe[i.tipo] || ""}</small><b>${esc(i.titulo)}</b><em>Abrir ${I.seta}</em></span></a>`).join("")}</div></section>`
    : est?.falhou ? `<div class="lj-estante lj-est-aviso"><b>Minha estante</b> não carregou agora. Tente de novo em instantes; o que você comprou continua no <a href="https://cloone.app/no-ritmo-da-excelencia/biblioteca" target="_blank" rel="noopener">cloone.app</a>.</div>` : "";
  // A oferta de quem tem o Rebanho (loja.json → oferta): o vídeo do Guy, o preço de cliente e um botão.
  // Antes do lançamento (sem link): "Entrar na lista", que abre uma janelinha (o WhatsApp é opcional) e guarda no portal.
  // No lançamento (com link e ate): "Quero os 30%", com o prazo; passado o dia, o bloco some.
  const hojeISO = new Date().toLocaleDateString("sv-SE");
  const of = l.oferta?.produto && !(l.oferta.link && l.oferta.ate && l.oferta.ate < hojeISO) ? l.oferta : null;
  const pOf = of && prods.find((p) => p.titulo === of.produto);
  const ateBR = of?.ate ? of.ate.split("-").reverse().slice(0, 2).join("/") : "";
  estado.oferta = of;
  const botaoOferta = !of ? "" : of.link ? `<a class="btn" href="${esc(of.link)}" target="_blank" rel="noopener">Quero os ${esc(of.desconto)} ${I.seta}</a>`
    : (l.naLista || []).includes(of.produto) ? naListaHtml : `<button type="button" class="btn" data-lista>Entrar na lista ${I.seta}</button>`;
  const oferta = of ? `<section class="lj-of${of.video ? "" : " sem-video"}">
    ${of.video ? `<div class="lj-of-video"><video src="${esc(of.video)}"${of.capa ? ` poster="${esc(of.capa)}"` : ""} controls playsinline preload="metadata"></video></div>` : ""}
    <div class="lj-of-txt"><span class="lj-of-selo">Só para quem tem o Rebanho</span>
      <h2>${esc(of.desconto)} no ${esc(of.produto)}</h2>
      ${pOf?.descricao ? `<p>${esc(pOf.descricao.replace(/\s*Lista de espera aberta\.?/, ""))}</p>` : ""}
      <div class="lj-of-preco">${of.de ? `<s>${esc(of.de)}</s>` : ""}<b>${esc(of.por)}</b></div>
      <small>${of.link && ateBR ? `Até ${ateBR}.` : esc(of.nota || "")}</small>
      ${botaoOferta}</div></section>` : "";
  const usadas = cats.filter((c) => prods.some((p) => p.categoria === c.slug));
  const ordem = [...prods.filter((p) => p.destaque), ...prods.filter((p) => !p.destaque)];
  casca(`<section class="heroi"><div class="kick">Loja · No Ritmo da Excelência</div><h1>Conheça mais<br><span>produtos do Método.</span></h1>
    <p>Livros, e-books, baralhos, cursos e tudo o que ajuda a sua empresa a funcionar no ritmo da excelência, com você e com a sua equipe.</p></section>
    ${oferta}
    ${estante}
    ${usadas.length > 1 ? `<div class="lj-filtros"><button class="lj-f ativo" data-f="">Tudo</button>${usadas.map((c) => `<button class="lj-f" data-f="${esc(c.slug)}">${esc(c.nome)}</button>`).join("")}</div>` : ""}
    ${ordem.length ? `<div class="lj-grade">${ordem.map(cartao).join("")}</div>` : `<div class="cartao"><h3>A loja está sendo montada</h3><p>Em breve os produtos aparecem aqui.</p></div>`}`, "loja");
  if (of?.video) setTimeout(() => videoDaLoja(of, botaoOferta), 500);
  $$(".lj-f").forEach((b) => b.addEventListener("click", () => {
    $$(".lj-f").forEach((x) => x.classList.toggle("ativo", x === b));
    $$(".lj-prod").forEach((p) => { p.hidden = !!b.dataset.f && p.dataset.cat !== b.dataset.f; });
  }));
  ligaMateriais();
}

// ---------- Minha assinatura ----------
async function telaConta() {
  const c = await api("/api/conta"), f = c.franquia;
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const prox = new Date(); prox.setMonth(prox.getMonth() + 1, 1);
  const volta = prox.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  const barra = (rot, usado, total, extra = "") => `<div class="ct-uso"><div class="ct-uso-t"><b>${rot}</b><span>${total === null ? "sem limite" : `${usado} de ${total}`}</span></div>
    ${total === null ? "" : `<div class="ct-barra${usado >= total ? " fim" : usado >= Math.ceil(total * 0.8) ? " quase" : ""}"><i style="width:${pct(usado, total)}%"></i></div>`}${extra}</div>`;
  const preco = (p) => `R$ ${esc(p.preco_txt || String(p.preco))}`;
  const assinar = (k) => c.assinar?.[k] && !c.admin && c.plano?.slug !== k ? `<a class="btn sec peq" href="${esc(c.assinar[k])}" target="_blank" rel="noopener">Assinar o ${esc(c.planos[k].nome)}</a>` : "";
  if (c.so_claude) return casca(`<section class="heroi"><div class="kick">Minha assinatura</div><h1>Plano No seu Claude<br><span>seu, para sempre.</span></h1>
    <p>Os oito agentes, o guia e os Materiais são seus, no seu Claude, sem mensalidade. Para o Shepherd e as ovelhas trabalharem aqui no portal (o Começar, o Plano da Excelência, a rodada da semana e as conversas), escolha um plano mensal.</p>
    <div class="acoes"><a class="btn" href="/rebanho" data-ir>Seus agentes no Claude ${I.seta}</a></div></section>
    ${c.ponte ? cartaoPonte(c.ponte) : ""}
    <div class="cartao ct-cartao" style="margin-bottom:18px"><span class="kick">A sua licença</span>
      <dl class="ct-dados"><dt>Plano</dt><dd>No seu Claude · pagamento único, com as aulas de implementação</dd><dt>E-mail</dt><dd>${esc(c.email)}</dd>${c.empresa ? `<dt>Empresa</dt><dd>${esc(c.empresa)}</dd>` : ""}<dt>Válida até</dt><dd>Para sempre</dd></dl></div>
    <div class="titulo-sec"><div><span class="kick">Os planos mensais</span><h2>O Shepherd e as sete ovelhas aqui no portal</h2></div></div>
    <div class="ct-planos">${Object.entries(c.planos).map(([k, p]) => `<div class="ct-pl"><b>${esc(p.nome)}</b><span class="ct-preco">${preco(p)}<small>/mês</small></span>
      <ul><li>${I.check}${p.conversas} conversas por mês</li><li>${I.check}Plano remontado até ${p.refazer} vezes no mês</li><li>${I.check}Aulas de implementação</li>${k === "rede" ? `<li>${I.check}Implantação guiada e um encontro por mês com um especialista</li>` : ""}</ul>${assinar(k)}</div>`).join("")}</div>`, "conta");
  const mudar = c.admin ? `<a class="btn sec" href="/admin" data-ir>Abrir a Administração ${I.seta}</a>` : c.contato ? `<a class="btn sec" href="${esc(c.contato)}" target="_blank" rel="noopener">${c.plano ? "Mudar de plano" : "Escolher um plano"} ${I.seta}</a>` : "";
  const pacote = f.pacote?.url && f.limite !== null ? `<a class="btn" href="${esc(f.pacote.url)}" target="_blank" rel="noopener">Comprar +${f.pacote.conversas} conversas por R$ ${f.pacote.preco}</a>` : "";
  const planos = Object.entries(c.planos).map(([k, p]) => `<div class="ct-pl${c.plano?.slug === k ? " atual" : ""}">
      ${c.plano?.slug === k ? '<span class="ct-selo">Seu plano</span>' : ""}<b>${esc(p.nome)}</b><span class="ct-preco">${preco(p)}<small>/mês</small></span>
      <ul><li>${I.check}${p.conversas} conversas por mês</li><li>${I.check}Plano remontado até ${p.refazer} vezes no mês</li><li>${I.check}Aulas de implementação</li>${k === "rede" ? `<li>${I.check}Implantação guiada e um encontro por mês com um especialista</li>` : ""}</ul>${assinar(k)}</div>`).join("");
  casca(`<section class="heroi"><div class="kick">Minha assinatura</div><h1>${c.plano ? `Plano ${esc(c.plano.nome)}` : c.admin ? "Conta de administração" : "Sem plano escolhido"}<br><span>${c.admin ? "sem limite de uso." : "e o uso deste mês."}</span></h1>
    <p>${c.admin ? "Como administrador, você não tem limite de conversas nem de remontagens. O plano e o uso de cada cliente estão na Administração." : `O Começar, a primeira montagem do plano e a rodada da semana não contam. As conversas e as remontagens voltam no dia ${volta}.`}</p></section>
    <div class="ct-grade">
      <div class="cartao ct-cartao"><span class="kick">Uso deste mês</span>
        ${barra("Conversas com as ovelhas", f.usadas, f.limite, f.extras ? `<small class="ct-nota">Inclui ${f.extras} conversas extras deste mês.</small>` : "")}
        ${barra("Montagens do plano", f.refeitos, f.refazer)}
        <p class="ct-nota">Cada conversa vale até ${f.por_conversa} mensagens suas. Para conversar sem limite, use as ovelhas no seu Claude.</p>
        <div class="ct-acoes">${pacote}<a class="btn fantasma" href="/rebanho" data-ir>Usar no seu Claude ${I.seta}</a></div></div>
      <div class="cartao ct-cartao"><span class="kick">A sua licença</span>
        <dl class="ct-dados"><dt>Plano</dt><dd>${c.plano ? `${esc(c.plano.nome)} · ${preco(c.plano)}/mês` : c.admin ? "Administração" : "Sem plano (50 conversas e 5 montagens por mês)"}</dd>
          <dt>E-mail</dt><dd>${esc(c.email)}</dd>${c.empresa ? `<dt>Empresa</dt><dd>${esc(c.empresa)}</dd>` : ""}
          <dt>Válida até</dt><dd>${c.validade ? dataLonga(c.validade) : "Enquanto a assinatura estiver ativa"}</dd>
          ${c.vitalicio ? `<dt>Download</dt><dd>Os agentes no seu Claude são seus para sempre. Se a assinatura acabar, a conta volta para o plano No seu Claude.</dd>` : ""}</dl>
        ${mudar ? `<div class="ct-acoes">${mudar}</div>` : ""}</div>
    </div>
    <div class="titulo-sec"><div><span class="kick">Os planos</span><h2>Todos têm o Shepherd e as sete ovelhas</h2></div></div>
    <div class="ct-planos">${planos}</div>`, "conta");
}

// Os vídeos do Guy: 01 boas-vindas, 02 na prática, 03 a Loja (com a oferta do curso).
const VIDEOS = [
  { n: "01", titulo: "Boas-vindas", texto: "A história do Método e por que o Rebanho existe.", dur: "1min20", src: "/videos/boas-vindas.mp4", capa: "/videos/boas-vindas.jpg" },
  { n: "02", titulo: "Como fazer na prática", texto: "O plano, a rodada da semana e as ovelhas entrando uma a uma.", dur: "1min", src: "/videos/na-pratica.mp4", capa: "/videos/na-pratica.jpg" },
  { n: "03", titulo: "A Loja do Método", texto: "O que tem na Loja e 30% no Curso do Método para quem tem o Rebanho.", dur: "40s", src: "/videos/loja.mp4", capa: "/videos/loja.jpg" },
];
// O vídeo 02 aparece também enquanto o plano é montado: no fim da conversa e na tela do Plano.
const videoPratica = () => `<div class="vp"><div class="vp-txt"><span class="kick">Vídeo 02 · 1min</span><b>Enquanto o Shepherd monta o seu plano, veja como vai funcionar.</b></div>
  <div class="vp-tela"><video src="/videos/na-pratica.mp4" poster="/videos/na-pratica.jpg" controls playsinline preload="metadata"></video></div></div>`;
const secaoVideos = () => `<div class="titulo-sec"><div><span class="kick">Comece por aqui · ${VIDEOS.length} vídeos curtos</span><h2>Os vídeos do Guy</h2></div></div>
  <div class="vd-grade">${VIDEOS.map((v) => `<article class="vd${v.src ? "" : " breve"}">
    <div class="vd-tela">${v.src ? `<video src="${v.src}" poster="${v.capa}" controls playsinline preload="none"></video>`
      : `<img src="/img/${v.img}.webp" alt=""><span class="vd-selo">Em breve</span>`}</div>
    <div class="vd-txt"><span class="kick">Vídeo ${v.n}${v.dur ? ` · ${v.dur}` : ""}</span><h3>${esc(v.titulo)}</h3><p>${esc(v.texto)}</p></div></article>`).join("")}</div>`;

async function telaMateriais() {
  const r = await carregaRebanho();
  const porAgente = (slug) => r.agentes.find((a) => a.slug === slug);
  casca(`<section class="heroi"><div class="kick">Biblioteca do Método</div><h1>Materiais<br><span>e modelos em branco.</span></h1>
    <p>O método inteiro, para ler aqui ou baixar para a equipe.</p>
    <div class="acoes"><a class="btn" href="/baixar/pacote">${I.baixar} Pacote completo (.zip)</a></div></section>
    ${secaoVideos()}
    <div class="titulo-sec"><div><span class="kick">${r.materiais.length} PDFs</span><h2>Materiais</h2></div></div>
    <div class="mat-filtro" role="group" aria-label="Materiais de qual ovelha">
      <button type="button" class="on" data-mf="">Todos</button>
      ${r.agentes.map((a) => a.slug).filter((slug) => r.materiais.some((m) => m.agente === slug)).map((slug) => { const a = porAgente(slug), t = ovelha(slug); return a ? `<button type="button" data-mf="${slug}" style="--t:${t?.tom || "#f1effa"}">${t ? `<img src="/img/${t.imagem}" alt="">` : ""}${esc(a.nome)}</button>` : ""; }).join("")}
    </div>
    <div class="mat-grade">${r.materiais.map((m) => cartaoMaterial(m).replace('<div class="mat"', `<div class="mat" data-ag="${m.agente}"`).replace("</small>", ` · ${esc(porAgente(m.agente)?.nome || "")}</small>`)).join("")}</div>
    <div class="titulo-sec" id="modelos"><div><span class="kick">${r.modelos.length} arquivos</span><h2>Modelos em branco</h2></div></div>
    <div class="arq-grade">${r.modelos.map(cartaoModelo).join("")}</div>
    <div class="titulo-sec"><div><span class="kick">Opcional · para usar no seu Claude</span><h2>As skills</h2></div><a class="btn fantasma" href="/baixar/guia?ver=1" data-pdf="1" data-titulo="Guia de instalação">${I.olho} Guia de instalação</a></div>
    <div class="arq-grade">${r.agentes.map((a) => cartaoArquivo({ tipo: "zip", titulo: `${a.nome} · ${a.engrenagem}`, nome: `${a.numero}-${a.slug}.zip`, texto: "Envie no Claude em Plugins › Adicionar. Não descompacte.", href: `/baixar/skill/${a.slug}` })).join("")}</div>`, "materiais");
  ligaMateriais();
  $$(".mat-filtro button").forEach((b) => (b.onclick = () => {
    $$(".mat-filtro button").forEach((x) => x.classList.toggle("on", x === b));
    $$(".mat-grade .mat").forEach((m) => (m.hidden = !!b.dataset.mf && m.dataset.ag !== b.dataset.mf));
  }));
  if (location.hash) $(location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Cérebro (Inicialização) ----------
// Campo de lista: uma linha por item, um campinho por parte (cargo, quem ocupa...).
// Guarda no textarea escondido o mesmo formato de sempre: um item por linha, partes com " · ".
const partesDe = (x) => x.partes || [x.item ? x.item[0].toUpperCase() + x.item.slice(1) : "Item"];
const linhasDe = (x, valor) => {
  const n = partesDe(x).length;
  const linhas = String(valor || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/\s*·\s*/);
    return p.length > n ? [...p.slice(0, n - 1), p.slice(n - 1).join(" · ")] : [...p, ...Array(n - p.length).fill("")];
  });
  return linhas.length ? linhas : [Array(n).fill("")];
};
const linhaLista = (x, valores, i) => {
  const sug = x.sugestoes?.find((z) => valores[0] && z[0] === valores[0]);
  const ex = sug ? sug.map((v, k) => (k ? v : "")) : i === 0 ? String(x.exemplo || "").split(/\s*·\s*/) : [];
  return `<div class="lc-linha"><b class="lc-n">${i + 1}</b>
    ${partesDe(x).map((p, k) => `<label class="lc-parte">${partesDe(x).length > 1 ? `<i>${esc(p)}</i>` : ""}<input class="lc-in" data-k="${k}" value="${esc(valores[k] || "")}" placeholder="${esc(ex[k] ? "Ex.: " + ex[k] : p)}" aria-label="${esc(p)}"></label>`).join("")}
    <button type="button" class="lc-tira" title="Remover" aria-label="Remover">×</button></div>`;
};
const NAO_SEI = "NÃO SEI AINDA";
const chipsSugestao = (x, valor) => (x.sugestoes ? `<div class="sugs"><small>Clique para adicionar:</small>${x.sugestoes.map((z, k) =>
  `<button type="button" data-sug="${k}" class="${linhasDe(x, valor).some((l) => l[0] === z[0]) ? "usado" : ""}">+ ${esc(z[0])}</button>`).join("")}</div>` : "");
const campoLista = (x, valor) => `<div class="campo campo-lista" data-lista="${x.id}" style="--cols:${partesDe(x).length}">
  ${chipsSugestao(x, valor)}
  ${partesDe(x).length > 1 ? `<div class="lc-cab"><b></b>${partesDe(x).map((p) => `<b>${esc(p)}</b>`).join("")}<b></b></div>` : ""}
  <div class="lc-linhas">${linhasDe(x, valor).map((v, i) => linhaLista(x, v, i)).join("")}</div>
  <button type="button" class="lc-mais">+ Adicionar ${esc(x.item || "item")}</button>
  <textarea name="${x.id}" hidden>${esc(valor || "")}</textarea></div>`;
function ligaLista(caixa) {
  const campo = estado.camposLista[caixa.dataset.lista];
  const linhas = $(".lc-linhas", caixa), saida = $("textarea", caixa), chips = $(".sugs", caixa);
  const marcaUsados = () => {
    if (!chips) return;
    const usados = $$(".lc-linha", linhas).map((l) => $(".lc-in", l).value.trim());
    $$("[data-sug]", chips).forEach((b) => b.classList.toggle("usado", usados.includes(campo.sugestoes[b.dataset.sug][0])));
  };
  const sincroniza = () => {
    marcaUsados();
    saida.value = $$(".lc-linha", linhas).map((l) => $$(".lc-in", l).map((i) => i.value.replace(/\s*·\s*/g, ", ").trim()))
      .filter((p) => p.some(Boolean)).map((p) => { while (p.length > 1 && !p[p.length - 1]) p.pop(); return p.join(" · "); }).join("\n");
    $$(".lc-n", linhas).forEach((n, i) => { n.textContent = i + 1; });
  };
  const adiciona = () => {
    linhas.insertAdjacentHTML("beforeend", linhaLista(campo, [], $$(".lc-linha", linhas).length));
    $(".lc-linha:last-child .lc-in", linhas).focus();
  };
  $(".lc-mais", caixa).onclick = adiciona;
  // Sugestão: preenche a primeira parte numa linha vazia (ou numa nova) e mostra o exemplo nas outras.
  chips?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sug]"); if (!b) return;
    const z = campo.sugestoes[b.dataset.sug];
    let l = $$(".lc-linha", linhas).find((x) => $$(".lc-in", x).every((i) => !i.value.trim()));
    if (!l) { linhas.insertAdjacentHTML("beforeend", linhaLista(campo, [], $$(".lc-linha", linhas).length)); l = $(".lc-linha:last-child", linhas); }
    const ins = $$(".lc-in", l);
    ins[0].value = z[0];
    ins.forEach((inp, k) => { if (k && z[k]) inp.placeholder = "Ex.: " + z[k]; });
    sincroniza();
    (ins[1] || ins[0]).focus();
  });
  linhas.addEventListener("input", sincroniza);
  linhas.addEventListener("click", (e) => {
    const b = e.target.closest(".lc-tira"); if (!b) return;
    const l = b.closest(".lc-linha");
    if ($$(".lc-linha", linhas).length > 1) l.remove(); else $$(".lc-in", l).forEach((i) => { i.value = ""; });
    sincroniza();
  });
  // Enter no último campo de uma linha cria a próxima (em vez de enviar o formulário).
  linhas.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.classList.contains("lc-in")) return;
    e.preventDefault();
    const l = e.target.closest(".lc-linha"), ins = $$(".lc-in", l), k = ins.indexOf(e.target);
    if (k < ins.length - 1) return ins[k + 1].focus();
    const prox = l.nextElementSibling;
    if (prox) $(".lc-in", prox).focus(); else adiciona();
  });
}

function perguntaCampo(x, valor) {
  const ns = String(valor || "").trim() === NAO_SEI;
  const corpo = ns ? `<input type="hidden" name="${x.id}" value="${NAO_SEI}">`
    : x.tipo === "lista" ? campoLista(x, valor)
    : x.tipo === "linha" ? `<input class="cx" name="${x.id}" value="${esc(valor || "")}" placeholder="Escreva aqui" aria-label="${esc(x.rotulo)}">`
    : `<textarea class="cx" name="${x.id}" placeholder="Escreva aqui" aria-label="${esc(x.rotulo)}">${esc(valor || "")}</textarea>`;
  return `<div class="perg ${ns ? "ns" : ""}"><div class="perg-cab"><b>${esc(x.rotulo)}</b><span class="tag-p ${x.basico ? "tag-bas" : "tag-opc"}">${x.basico ? "BÁSICO" : "OPCIONAL"}</span>
      ${x.basico ? "" : `<button type="button" class="naosei" data-ns="${x.id}">${ns ? "✓ Não sei ainda" : "Não sei ainda"}</button>`}</div>
    ${ns ? `<div class="ns-msg">Tudo bem. O Shepherd vai ajudar você a definir isso quando chegar a hora. <button type="button" class="ns-volta" data-ns="${x.id}">Quero responder agora</button></div>` : ""}
    ${corpo}
    ${!ns && x.tipo !== "lista" && x.exemplo ? `<span class="perg-ex"><i>Exemplo:</i> ${esc(x.exemplo)}</span>` : ""}
    ${!ns && x.dica ? `<span class="perg-dica">${esc(x.dica)}</span>` : ""}</div>`;
}

async function formCerebro(destino, { cor = null, aoSalvar, aoMudar } = {}) {
  const c = await api("/api/cerebro");
  let bloco = 0;
  const dados = { ...c.dados };
  estado.camposLista = Object.fromEntries(c.blocos.flatMap((b) => b.campos).filter((x) => x.tipo === "lista").map((x) => [x.id, x]));
  const resposta = (id) => String(dados[id] || "").trim();
  // Situação do bloco: faltam básicos (âmbar), completo (ok) ou opcional (quanto já foi respondido).
  const situacao = (b) => {
    const resp = b.campos.filter((x) => resposta(x.id)).length;
    const bas = b.campos.filter((x) => x.basico && (!resposta(x.id) || resposta(x.id) === NAO_SEI)).length;
    if (bas) return ["falta-pend", bas === 1 ? "1 básico" : bas + " básicos"];
    if (resp === b.campos.length || !b.opcional) return ["falta-ok", "ok"];
    return ["falta-opc", resp ? `${resp} de ${b.campos.length}` : "opcional"];
  };
  const desenha = () => {
    const b = c.blocos[bloco];
    destino.innerHTML = `<div class="ini">
      <div class="ini-blocos">${c.blocos.map((x, k) => `${k === 0 ? '<div class="ini-sep">COM PERGUNTAS BÁSICAS</div>' : x.opcional && !c.blocos[k - 1].opcional ? '<div class="ini-sep">OPCIONAIS · DÁ PARA PULAR</div>' : ""}
        <button data-b="${k}" class="${k === bloco ? "ativo" : ""}"><span class="n">${x.n}</span>${esc(x.titulo)}<span class="falta ${situacao(x)[0]}">${situacao(x)[1]}</span></button>`).join("")}</div>
      <form class="cartao ini-form" id="fc">
        <span class="kick">Bloco ${b.n} de 06${b.opcional ? " · opcional" : ""}</span><h3 style="font-size:24px">${esc(b.titulo)}</h3><p class="serifa" style="margin:0 0 20px">${esc(b.ajuda)}</p>
        ${b.campos.map((x) => perguntaCampo(x, dados[x.id])).join("")}
        <div class="ini-nav">
          <button type="button" class="btn sec" id="ant" ${bloco === 0 ? "disabled" : ""}>Voltar</button>
          ${b.opcional ? `<button type="submit" class="pular">Pular: o Shepherd pergunta depois</button>` : ""}
          <div style="display:flex;gap:8px"><button type="submit" class="btn sec" data-ficar="1">Salvar</button>
          <button type="submit" class="btn">${bloco < c.blocos.length - 1 ? "Salvar e seguir" : "Salvar e terminar"} ${I.seta}</button></div>
        </div>
        <p class="vazio" style="margin:14px 0 0">${b.opcional ? "Este bloco é opcional. Responda o que souber; o que ficar em branco, o agente pergunta antes de usar."
          : "Responda só o que é verdade hoje. As perguntas BÁSICAS liberam o Shepherd; as outras podem ficar para depois."}</p>
      </form></div>`;
    if (cor) destino.style.cssText = cor;
    $$(".campo-lista", destino).forEach(ligaLista);
    $$("[data-ns]", destino).forEach((x) => x.onclick = () => { coleta(); dados[x.dataset.ns] = resposta(x.dataset.ns) === NAO_SEI ? "" : NAO_SEI; desenha(); });
    $$("[data-b]", destino).forEach((x) => x.onclick = () => { coleta(); bloco = Number(x.dataset.b); desenha(); });
    $("#ant", destino).onclick = () => { coleta(); bloco--; desenha(); };
    $("#fc", destino).addEventListener("submit", async (e) => {
      e.preventDefault(); coleta();
      const ficar = e.submitter?.dataset.ficar;
      try {
        const r = await api("/api/cerebro", { method: "PUT", body: { dados } });
        const antes = estado.rebanho?.empresa?.ok;
        const rb = await carregaRebanho(true).catch(() => { estado.rebanho = null; return null; });
        if (rb && rb.empresa.ok && antes === false) aviso("Pronto: o Shepherd foi liberado.");
        else aviso(r.pendentes.length ? `Salvo · faltam ${r.pendentes.length} campos.` : "Minha empresa completa e salva.");
        if (rb) { atualizaLateral(rb); aoMudar?.(rb, dados); }
        if (!ficar && bloco < c.blocos.length - 1) { bloco++; desenha(); window.scrollTo({ top: destino.offsetTop - 140, behavior: "smooth" }); }
        else if (!ficar) aoSalvar?.(r); else desenha();
      } catch (err) { aviso(err.message); }
    });
  };
  const coleta = () => { const f = $("#fc", destino); if (f) Object.assign(dados, Object.fromEntries(new FormData(f))); };
  desenha();
  return c;
}

async function telaCerebroGeral() {
  await carregaRebanho(true);
  const basicoOk = estado.rebanho.empresa.ok;
  casca(`<section class="heroi com-ovelha"><div class="kick">Minha empresa</div>
    <h1>Conte sobre<br><span>a sua empresa.</span></h1>
    <p>${basicoOk ? "O básico já está aqui. O resto é opcional: quanto mais as ovelhas souberem, mais certeiras as entregas."
      : "Só 5 perguntas são obrigatórias. O resto, as ovelhas perguntam na hora certa."}</p>
    <div class="tempo-emp"><span class="b">${basicoOk ? "✓ O básico está feito" : "5 perguntas básicas · uns 10 min"}</span><span>O resto é opcional</span><span>Dá para salvar e voltar</span></div>
    <div class="acoes"><a class="btn sec" href="/baixar/cerebro">${I.baixar} Baixar o CEREBRO.md</a></div>
    <img class="ovelha" src="/img/shepherd.webp" alt=""></section><div id="minimo"></div><div id="form"></div>`, "cerebro");
  let c = null;
  const minimo = (rb) => {
    const e = rb.empresa, sh = rb.agentes[0], marco = estado.motor?.marco.feito;
    const blocoDe = (id) => c.blocos.findIndex((b) => b.campos.some((x) => x.id === id));
    $("#minimo").innerHTML = !e.ok ? `<div class="minimo"><div class="minimo-txt"><span class="kick">O básico</span><h3>Faltam ${e.minimo.filter((m) => !m.feito).length} de ${e.minimo.length} itens básicos</h3>
        <p>O resto pode ficar para depois: onde faltar dado, a ovelha pergunta antes de usar.</p></div>
        <ul>${e.minimo.map((m) => `<li class="${m.feito ? "m-ok" : ""}"><button type="button" data-ir-bloco="${blocoDe(m.id)}"><span class="mk">${m.feito ? "✓" : ""}</span>${esc(m.rotulo)}</button></li>`).join("")}</ul></div>`
      : `<a class="minimo-ok" href="${marco ? "/rodada" : "/comecar"}" data-ir><img src="/img/${sh.imagem}" alt=""><div><span class="kick">✓ O básico está feito</span>
        <h3>${marco ? "Tudo pronto para a rodada da semana" : "Falta só o ponto de partida"}</h3><p>${marco ? "Os blocos abaixo são opcionais: complete quando puder." : "Termine a etapa 2 do Começar e o Shepherd e a Aurora entram no seu time."}</p></div>
        <span class="btn">${marco ? "Ir para a rodada" : "Ir para o Começar"} ${I.seta}</span></a>`;
    $$("[data-ir-bloco]").forEach((b) => b.onclick = () => { $(`#form [data-b="${b.dataset.irBloco}"]`)?.click(); $("#form").scrollIntoView({ behavior: "smooth" }); });
  };
  c = await formCerebro($("#form"), {
    aoSalvar: () => ir(estado.rebanho?.empresa.ok && !estado.motor?.marco.feito ? "/comecar" : "/"),
    aoMudar: (rb) => minimo(rb),
  });
  minimo(estado.rebanho);
}

// ---------- Página do agente ----------
// Página opcional, para quem quer as ovelhas também no próprio Claude.
// Três abas: Instalar no Claude (um assistente, uma etapa por tela), Usar e Entender.
const ABAS = [["instalar", "Instalar no Claude"],["usar", "Usar"], ["entender", "Entender"]];
const SUBS = {
  usar: [["conversar", "Conversar"], ["primeiro-teste", "Primeiro teste"], ["exemplos", "Exemplos"]],
  entender: [["visao-geral", "Visão geral"], ["arquitetura", "Como trabalha"], ["templates", "Arquivos e modelos"], ["resultado-esperado", "Resultado esperado"]],
};
// Endereços antigos (das dez abas) continuam abrindo no lugar certo.
const ANTIGAS = { "como-instalar": "instalar", conversar: "usar", "primeiro-teste": "usar", exemplos: "usar", "visao-geral": "entender",
  arquitetura: "entender", templates: "entender", "resultado-esperado": "entender", core: "entender", inicializacao: "entender" };
const subsDe = (aba) => (SUBS[aba] || []).filter(([k]) => k !== "conversar" || estado.eu.ia);

function cabAgente(a) {
  const pr = a.progresso, inst = pr.status === "Instalado", o = a.slug === "shepherd" ? "o" : "a";
  return `<section class="ag-cab ${a.liberado ? "" : "ag-trava"}"><div>
    <div class="kick">Opcional · no seu Claude</div>
    <h1>${esc(a.nome)} <span>· ${esc(a.engrenagem)}</span></h1>
    <p>${esc(subtitulo(a))}</p>
    ${a.liberado ? `<div class="chips"><span class="chip verde">✓ No seu time</span>
      <span class="chip ${inst ? "verde" : ""}">${inst ? "✓ No seu Claude" : pr.n ? `No Claude: etapa ${pr.n + 1} de ${pr.total}` : "⏱ No Claude em 3 a 5 min"}</span></div>` : ""}</div>
    <img src="/img/${a.imagem}" alt="${esc(a.nome)}"></section>`;
}

// Plano e Rodada aparecem no menu desde o primeiro acesso, com o cadeado, até o Começar terminar.
const SELO_ANTES_DO_COMECAR = `<span class="jst jst-trava" title="Termine o Começar primeiro">${CAD}</span>`;
const ANTES_DO_COMECAR = {
  plano: {
    kick: "Plano da Excelência · 90 dias",
    titulo: "O caminho dos próximos 90 dias,<br><span>semana a semana.</span>",
    texto: "O Shepherd monta o plano com o que aprende sobre a sua empresa no Começar: o básico da empresa, o problema que mais custa hoje e o Diagnóstico da Excelência.",
    trava: "Sem o Começar, o plano sairia genérico. Assim que você terminar, o Shepherd monta o seu plano em uns dois minutos.",
  },
  rodada: {
    kick: "Rodada da semana",
    titulo: "Toda semana, poucos minutos,<br><span>o Motor andando.</span>",
    texto: "Na rodada, as ovelhas perguntam como foi a semana, conferem o que o plano pedia e preparam o que fazer na próxima.",
    trava: "A rodada confere o Plano da Excelência, que nasce do Começar. Termine o Começar, aprove o plano, e a rodada passa a abrir toda semana.",
  },
};
function telaAntesDoComecar(qual) {
  const t = ANTES_DO_COMECAR[qual];
  casca(`<section class="heroi rd-heroi pl-heroi"><div class="kick">${t.kick}</div><h1>${t.titulo}</h1><p>${t.texto}</p></section>
    <div class="trava-card"><span class="cad">${CAD}</span><div><h3>Termine o Começar primeiro</h3><p>${t.trava}</p></div>
    <a class="btn" href="/comecar" data-ir>Ir para o Começar ${I.seta}</a></div>`, qual);
}

function travaCard(a) {
  const ele = a.slug === "shepherd" ? "ele" : "ela";
  return `<div class="trava-card"><span class="cad">${CAD}</span><div><h3>${esc(maiuscula(oA(a)))} ainda não está no seu time</h3>
    <p>Quando ${ele} entrar no seu time, dá para usar também no seu Claude. As ovelhas entram uma de cada vez, quando a anterior pegar.</p></div>
    <a class="btn" href="/time/${a.slug}" data-ir>Ver no seu time ${I.seta}</a></div>`;
}

async function telaAgente(slug, aba, sub) {
  await carregaRebanho();
  const a = await api(`/api/agentes/${slug}`);
  estado.agentes[slug] = a;
  if (ANTIGAS[aba]) { if (SUBS[ANTIGAS[aba]]?.some(([k]) => k === aba)) sub = aba; aba = ANTIGAS[aba]; }
  const inst = a.progresso.status === "Instalado";
  if (!ABAS.some(([k]) => k === aba)) aba = !a.liberado ? "entender" : inst ? "usar" : "instalar";
  if (!a.liberado) aba = "entender";
  const travada = (k) => !a.liberado && k !== "entender";
  casca(`<div style="${corVars(a)}">${cabAgente(a)}${a.liberado ? "" : travaCard(a)}
    <nav class="abas3" id="abas">${ABAS.map(([k, n]) => `<button data-aba="${k}" class="${travada(k) ? "travada" : ""}">${travada(k) ? CAD : ""}${k === "entender" ? `Entender ${oA(a)}` : n}${k === "instalar" && a.liberado ? `<span class="c">${inst ? "✓" : a.progresso.n + "/" + a.progresso.total}</span>` : ""}</button>`).join("")}</nav>
    <div id="subabas"></div><div id="aba"></div></div>`, slug);
  $$("#abas button").forEach((b) => b.onclick = () => (b.classList.contains("travada") ? aviso(`Libera depois ${deX(a.depende)}.`) : mostraAba(a, b.dataset.aba)));
  mostraAba(a, aba, sub);
}

function subtitulo(a) {
  const tag = (a.titulo.split(" — ")[1] || a.pessoa).replace(/^./, (x) => x.toUpperCase());
  if (a.slug === "shepherd") return `${tag}. Conduz o dono até a ovelha certa, na ordem certa.`;
  const pessoa = a.pessoa.toLowerCase();
  const rito = a.rito && a.rito !== "—" ? ` Prepara o rito: ${a.rito.replace(/^./, (x) => x.toLowerCase())}.` : "";
  return `${tag}.${tag.toLowerCase().includes(pessoa) ? "" : ` Faz o trabalho de ${pessoa}.`}${rito}`;
}

function mostraAba(a, aba, sub) {
  $$("#abas button").forEach((b) => b.classList.toggle("on", b.dataset.aba === aba));
  const subs = subsDe(aba);
  if (!subs.length) sub = null;
  else if (!subs.some(([k]) => k === sub)) sub = subs[0][0];
  history.replaceState({}, "", `/agentes/${a.slug}/${aba}${sub ? "/" + sub : ""}`);
  $("#subabas").innerHTML = subs.length ? `<div class="subabas">${subs.map(([k, n]) => `<button data-sub="${k}" class="${k === sub ? "on" : ""}">${n}</button>`).join("")}</div>` : "";
  $$("#subabas button").forEach((b) => b.onclick = () => mostraAba(a, aba, b.dataset.sub));
  const el = $("#aba");
  el.innerHTML = "";
  ({ instalar: abaInstalar, conversar: abaConversar, "primeiro-teste": abaTeste, exemplos: abaExemplos, "visao-geral": abaVisao,
    arquitetura: abaArquitetura, templates: abaTemplates, "resultado-esperado": abaResultado })[sub || aba](a, el);
  const abas = $("#abas");
  if (abas.getBoundingClientRect().top < 60) window.scrollTo({ top: abas.offsetTop - 70 });
}

// Entender: o essencial à vista (uma frase, quando chamar, com quem troca) e o método inteiro a um
// toque: a explicação completa recolhida e os conceitos do livro em cartões que viram.
const ovPorNome = (n) => estado.motor?.time?.find((t) => t.nome === n);
function conceitosEmCartoes(html) {
  const d = document.createElement("div"); d.innerHTML = html;
  const lis = [...d.querySelectorAll("li")];
  if (!lis.length) return null;
  return lis.map((li) => {
    const st = li.querySelector("strong");
    const titulo = (st?.textContent || "").replace(/[.:]\s*$/, "");
    if (st && li.firstElementChild === st) st.remove();
    return { titulo, corpo: li.innerHTML.trim() };
  });
}
function abaVisao(a, el) {
  const ehShepherd = a.slug === "shepherd", ela = ehShepherd ? "ele" : "ela";
  const intro = document.createElement("div"); intro.innerHTML = a.intro_html;
  const frase = intro.querySelector("blockquote")?.innerHTML || "";
  const chama = String(a.chame_quando || "").split(/,\s*/).filter(Boolean);
  const cartoes = a.conceitos ? conceitosEmCartoes(a.conceitos.html) : null;
  const eu = ovPorNome(a.nome);
  const bola = (nome, txt, lado) => { const o = ovPorNome(nome); return `<button type="button" class="cx-ov" data-cx="${esc(txt)}" data-cx-t="${esc(nome === "Shepherd" ? (lado === "de" ? "Do Shepherd" : "Para o Shepherd") : o ? (lado === "de" ? "Da " : "Para a ") + nome : (lado === "de" ? "De " : "Para ") + nome)}">
    ${o ? `<img src="/img/${o.imagem}" alt="" style="--t:${o.tom}">` : `<span class="cx-emp">${I.cerebro}</span>`}<small>${esc(nome)}</small></button>`; };
  const consome = a.consome.length ? a.consome.map((c) => bola(c.de, c.o_que, "de")) : [bola("Minha empresa", "O que você contou da empresa e o resumo do Shepherd.", "de")];
  const entrega = [...a.entrega_para.map((c) => bola(c.para, c.o_que, "para")), ...(ehShepherd ? [] : [bola("Shepherd", "Se a parte pegou e as datas do plano.", "para")])];
  el.innerHTML = `<div class="visao"><div class="grade">
    <div class="cartao vs-frase" style="--c:${a.cor};--t:${a.tom}">
      ${frase ? `<blockquote>${frase}</blockquote>` : ""}
      <p class="vs-papel">${esc(PAPEL[a.slug] || a.o_que_faz)}</p>
      <div class="vs-chama"><span class="kick apagado">Chame quando for</span><div class="fichas">${chama.map((c) => `<span class="ficha">${esc(c)}</span>`).join("")}${a.rito && a.rito !== "—" ? `<span class="ficha vs-rito">${I.relogio}${esc(a.rito)}</span>` : ""}</div></div>
      <details class="ov-det"><summary>Ler a explicação completa</summary><div class="texto-md vs-mais">${a.intro_html.replace(/<blockquote>[\s\S]*?<\/blockquote>/, "")}
        <p><b>Como trabalha:</b> ${esc(a.o_que_faz)}</p><p><b>Quando usar:</b> ${esc(a.use_quando)}</p>
        ${a.quando_html ? `<p><b>Quando cada função entra</b></p>${a.quando_html}` : ""}</div></details>
    </div>
    <div class="cartao"><div class="rotulo"><span class="icone">${I.elos}</span><span class="kick">Com quem ${ela} troca</span></div>
      ${ehShepherd ? `<p class="rd-vazio" style="margin:10px 0 0">Ele não faz as tarefas: chama a ovelha certa, na ordem certa, e garante que a entrega de uma vire a entrada da próxima.</p>` : ""}
      <div class="cx">
        <div class="cx-col">${ehShepherd ? "" : `<span class="kick apagado">Recebe</span>${consome.join("")}`}</div>
        <div class="cx-eu">${eu ? `<img src="/img/${eu.imagem}" alt="">` : ""}<b>${esc(a.nome)}</b></div>
        <div class="cx-col">${entrega.length ? `<span class="kick apagado">Entrega</span>${entrega.join("")}` : ""}</div>
      </div>
      <div class="cx-info" hidden></div>
      ${ehShepherd ? "" : `<p class="rd-vazio cx-dica">Toque numa ovelha para ver o que passa entre elas.</p>`}
    </div>
    ${cartoes ? `<div class="cartao"><span class="kick">${esc(a.conceitos.titulo)}</span><p class="rd-vazio" style="margin:6px 0 0">Toque num cartão para virar.</p>
      <div class="vira-grade">${cartoes.map((c, k) => `<button type="button" class="vira" style="--c:${a.cor};--t:${a.tom}" aria-pressed="false"><span class="vira-in">
        <span class="vira-f"><i>${String(k + 1).padStart(2, "0")}</i><b>${esc(c.titulo)}</b></span>
        <span class="vira-v texto-md">${c.corpo}</span></span></button>`).join("")}</div></div>`
      : a.conceitos ? `<div class="cartao"><span class="kick">${esc(a.conceitos.titulo)}</span><div class="texto-md" style="margin-top:12px">${a.conceitos.html}</div></div>` : ""}
  </div>
  <aside class="cartao" style="position:sticky;top:140px"><span class="kick">Fluxo do sistema</span>
    <div class="fluxo" style="margin-top:14px"><div><span class="ponto" style="background:var(--apagado)"></span>Empresa (o cérebro)</div>
    ${a.fluxo.map((x) => `<div class="seta">▼</div><a href="/agentes/${x.slug}" data-ir class="${x.slug === a.slug ? "atual" : ""}"><span class="ponto" style="background:${x.slug === a.slug ? "#fff" : x.cor}"></span>${esc(x.nome)} · ${esc(x.engrenagem)}<span class="n">${x.numero}</span></a>`).join("")}</div></aside></div>`;
  $$(".vira", el).forEach((b) => (b.onclick = () => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true")));
  const info = $(".cx-info", el);
  $$(".cx-ov", el).forEach((b) => (b.onclick = () => {
    const ja = b.classList.contains("on");
    $$(".cx-ov", el).forEach((x) => x.classList.remove("on"));
    if (ja) { info.hidden = true; return; }
    b.classList.add("on"); info.hidden = false;
    info.innerHTML = `<b>${esc(b.dataset.cxT)}</b><ul>${b.dataset.cx.split(/\s·\s/).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }));
}

function abaArquitetura(a, el) {
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Arquitetura interna</span><h3 style="font-size:24px">${a.funcoes.length} ${a.slug === "shepherd" ? "partes" : "funções"}, uma de cada vez.</h3>
    <div class="texto-md">${a.antes_html ? `<p style="color:var(--suave)">Antes de começar, ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} sempre:</p>${a.antes_html}` : ""}</div></div>
    <div class="sanfona">${a.funcoes.map((f, k) => `<details ${k === 0 ? "open" : ""}><summary><span class="n">${String(f.n).padStart(2, "0")}</span><span><b>${esc(f.titulo)}</b>${f.subtitulo ? `<small>${esc(f.subtitulo)}</small>` : ""}</span><span class="seta">${I.baixo}</span></summary>
      <div class="dentro">${f.subs.length ? `<div class="fichas">${f.subs.map((s) => `<span class="ficha">${esc(s)}</span>`).join("")}</div>` : ""}<div class="texto-md">${f.html}</div></div></details>`).join("")}</div>
    ${a.venenos.length || a.regras.length ? `<div class="grade g2" style="margin-top:18px">
      ${a.venenos.length ? `<div class="cartao"><span class="kick">Os venenos · o que ${a.slug === "shepherd" ? "ele" : "ela"} recusa</span><ul class="lista-check lista-x texto-md" style="margin-top:12px">${a.venenos.map((v) => `<li><span>${v}</span></li>`).join("")}</ul></div>` : ""}
      <div class="cartao"><span class="kick">Regras</span><ul class="lista-check texto-md" style="margin-top:12px">${a.regras.map((v) => `<li><span>${v}</span></li>`).join("")}</ul></div></div>` : ""}`;
}

function abaInstalar(a, el, revendo = false) {
  const tudo = () => a.progresso.n >= a.etapas.length;
  if (tudo() && !revendo) return telaPronto(a, el);
  let sel = Math.max(0, a.etapas.findIndex((e) => !a.progresso.feitas.includes(e.id)));
  const teste = a.etapas.find((x) => x.id === "testar")?.prompt || a.primeiro_teste[0]?.prompt || "";
  const empresa = estado.eu.empresa;
  const textoDe = (e) => (empresa ? e.texto.replace("nome da empresa", empresa) : e.texto);
  const sup = estado.eu.suporte || "";
  const linkSup = sup.includes("@") && !/^https?:/.test(sup) ? "mailto:" + sup : sup;
  const acao = (e) => ({
    abrir: `<div class="acao"><span class="ic">↗</span><div><b>Abrir as configurações do Claude</b><small>claude.ai · abre em outra aba</small></div><a class="btn" href="https://claude.ai/settings/capabilities" target="_blank" rel="noopener">Abrir ↗</a></div>`,
    enviar: `<div class="acao"><span class="ic">↗</span><div><b>Abrir as Skills do Claude</b><small>Plugins › Skills · abre em outra aba</small></div><a class="btn" href="https://claude.ai/customize/skills" target="_blank" rel="noopener">Abrir ↗</a></div>`,
    baixar: `<div class="acao"><span class="ic">ZIP</span><div><b>Skill ${esc(deX(a))}</b><small>${esc(a.zip)}</small></div><a class="btn" href="/baixar/skill/${a.slug}">${I.baixar} Baixar</a></div>`,
    cerebro: `<div class="acao"><span class="ic">MD</span><div><b>CEREBRO.md${estado.eu.empresa ? " · " + esc(estado.eu.empresa) : ""}</b><small>feito a partir de Minha empresa</small></div><a class="btn" href="/baixar/cerebro">${I.baixar} Baixar</a></div>`,
    testar: teste ? `<div class="acao acao-col"><b>Cole no chat do projeto:</b><pre class="acao-prompt">${esc(teste)}</pre><button class="btn sec peq" id="copiar-teste">${I.copiar} Copiar</button></div>` : "",
  })[e.id] || "";
  const marca = async (e, feito) => {
    try {
      const p = await api(`/api/agentes/${a.slug}/etapas/${e.id}`, { method: "POST", body: { feito } });
      a.progresso = p;
      const r = await carregaRebanho(true);
      atualizaLateral(r);
      if (feito && p.status === "Instalado") return telaAgente(a.slug, "instalar");
      const c = $('#abas [data-aba="instalar"] .c'); if (c) c.textContent = `${p.n}/${p.total}`;
      if (feito) { const k = a.etapas.findIndex((x, i) => i > sel && !p.feitas.includes(x.id)); sel = k >= 0 ? k : Math.max(0, a.etapas.findIndex((x) => !p.feitas.includes(x.id))); }
      desenha();
    } catch (err) { aviso(err.message); }
  };
  const desenha = () => {
    const feitas = a.progresso.feitas, e = a.etapas[sel], feita = feitas.includes(e.id), ultima = sel === a.etapas.length - 1;
    const ok = (x) => feitas.includes(x.id);
    el.innerHTML = `<div class="assist">
      <div class="etapas-lista">${a.etapas.map((x, k) => `<button class="et ${ok(x) ? "s-ok" : ""} ${k === sel ? "s-agora" : ""}" data-e="${k}"><span class="en">${ok(x) ? "✓" : k + 1}</span>${esc(x.titulo)}</button>`).join("")}
        <p class="et-prog">${a.progresso.n} de ${a.etapas.length} etapas feitas</p></div>
      <div class="passo-card"><span class="kick">Etapa ${sel + 1} de ${a.etapas.length}${feita ? " · feita" : ""}</span>
        <div class="barra-et">${a.etapas.map((x, k) => `<i class="${ok(x) ? "f" : k === sel ? "a" : ""}"></i>`).join("")}</div>
        <h2>${esc(e.titulo)}</h2><p class="t">${esc(textoDe(e))}</p>${acao(e)}
        ${e.confere ? `<p class="et-confere"><b>✓</b> ${esc(e.confere)}</p>` : ""}${e.dica ? `<p class="et-dica"><b>!</b> ${esc(e.dica)}</p>` : ""}
        <div class="rodape">${sel ? `<button class="btn sec" id="volta">Voltar</button>` : ""}
          <button class="btn grande" id="feito">${feita ? (tudo() ? "Concluir" : "Próxima etapa") : ultima ? "Funcionou! Concluir" : "Feito, próxima etapa"} ${I.seta}</button>
          ${feita ? `<button class="btn fantasma peq" id="desfaz">Marcar como não feita</button>` : `<span class="dica">Seu progresso fica salvo.</span>`}</div>
        <div class="ajuda">Travou nesta etapa? Veja o <a href="/baixar/guia?ver=1" target="_blank" rel="noopener">guia de instalação</a>${sup ? ` ou <a href="${esc(linkSup)}" target="_blank" rel="noopener">fale com o suporte</a>` : ""}.</div>
      </div></div>
    <details class="caixa-cc"><summary>Usa o Claude Code no computador?</summary>
      <p>Baixe o <a href="/baixar/pacote">pacote completo</a>, copie a pasta <code>claude-code/skills/${esc(a.slug)}</code> para a pasta de skills do seu usuário e abra o Claude Code na pasta da empresa. ${a.slug === "shepherd" ? "Digite <code>/shepherd</code>." : `Chame o Shepherd com <code>/shepherd</code>: ele chama a ${esc(a.nome)} na hora certa.`} O cérebro e as entregas ficam na pasta <code>motor/</code>.</p></details>`;
    $$("[data-e]", el).forEach((b) => b.onclick = () => { sel = Number(b.dataset.e); desenha(); });
    $("#volta", el)?.addEventListener("click", () => { sel--; desenha(); });
    $("#copiar-teste", el)?.addEventListener("click", () => copiar(teste, "Prompt copiado."));
    $("#desfaz", el)?.addEventListener("click", () => marca(e, false));
    $("#feito", el).onclick = () => {
      if (!feita) return marca(e, true);
      if (tudo()) return telaPronto(a, el);
      const k = a.etapas.findIndex((x, i) => i > sel && !feitas.includes(x.id));
      sel = k >= 0 ? k : Math.min(sel + 1, a.etapas.length - 1);
      desenha();
    };
  };
  desenha();
}

// Ao concluir: deu certo, e qual é o próximo passo.
function telaPronto(a, el) {
  const r = estado.rebanho;
  const prox = r.agentes.find((x) => x.slug === r.proximo);
  const o = a.slug === "shepherd" ? "o" : "a";
  el.innerHTML = `<section class="pronto"><div class="grande-ok">✓</div><h1>${esc(a.nome)} no seu Claude!</h1>
    <p>${a.slug === "shepherd" ? "A partir de agora, além do portal, você pode chamar o Shepherd no seu Claude: ele sabe qual ovelha é a da vez."
      : `A ${esc(a.nome)} já está no seu Claude, no mesmo projeto do Motor. A rodada da semana continua aqui no portal.`}</p>
    ${prox?.liberado ? `<a class="prox-mini" href="/agentes/${prox.slug}/instalar" data-ir><img src="/img/${prox.imagem}" alt=""><div><div class="kick">Também no seu time</div>
      <h3>${esc(prox.nome)} · ${esc(prox.engrenagem)}</h3><p>Leva 3 a 5 min no seu Claude</p></div><span class="btn">Instalar ${esc(oA(prox))} ${I.seta}</span></a>` : ""}
    <div class="pronto-acoes"><button class="btn sec" id="usar-agora">Usar ${esc(oA(a))} agora</button><button class="btn fantasma" id="rever">Rever as etapas</button></div></section>`;
  $("#usar-agora", el).onclick = () => mostraAba(a, "usar");
  $("#rever", el).onclick = () => abaInstalar(a, el, true);
}

async function atualizaLateral() {
  await carregaRebanho(true);
  const j = $("#jor");
  if (!j) return;
  j.innerHTML = timeNav(estado.motor, estado.ativo);
  $("#jor-titulo").textContent = tituloTime(estado.motor);
}

function abaTeste(a, el) {
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Primeiro teste</span><h3 style="font-size:24px">Três pedidos para ver ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} trabalhar.</h3>
    <p style="color:var(--suave);margin:0">Cole num chat do projeto do Motor, no seu Claude, ou converse aqui no portal. Troque o que está entre colchetes pelo seu caso.</p></div>
    ${a.primeiro_teste.map((p, k) => `<div class="prompt"><div class="cab"><span class="selo">Teste ${String(k + 1).padStart(2, "0")}</span><b>${esc(p.titulo)}</b>
      <div class="acoes"><button class="btn sec peq" data-copiar="${k}">${I.copiar} Copiar</button>${estado.eu.ia ? `<button class="btn peq" data-usar="${k}" style="background:var(--cor)">Testar aqui ${I.seta}</button>` : ""}</div></div>
      <pre>${esc(p.prompt)}</pre></div>`).join("")}`;
  $$("[data-copiar]", el).forEach((b) => b.onclick = () => copiar(a.primeiro_teste[b.dataset.copiar].prompt, "Prompt copiado."));
  $$("[data-usar]", el).forEach((b) => b.onclick = () => { sessionStorage.setItem("rascunho:" + a.slug, a.primeiro_teste[b.dataset.usar].prompt); mostraAba(a, "usar", "conversar"); });
}

function abaExemplos(a, el) {
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Exemplo real de uso · caso inventado</span><h3 style="font-size:24px">Padaria Trigo Bom</h3>
    <p style="color:var(--suave);margin:0">A régua de qualidade ${a.slug === "shepherd" ? "do Shepherd" : "da " + esc(a.nome)}: uma entrega completa num caso fictício (as pessoas e os números não existem). A entrega na sua empresa deve sair com o mesmo nível de precisão.</p></div>
    <div class="cartao exemplo"><div class="texto-md">${a.exemplo_html}</div></div>`;
}

function abaTemplates(a, el) {
  const cartoes = [
    cartaoArquivo({ tipo: "zip", titulo: `Skill ${a.slug === "shepherd" ? "do Shepherd" : "da " + a.nome}`, nome: a.zip, texto: "Para enviar no Claude em Plugins › Adicionar. Não descompacte.", href: `/baixar/skill/${a.slug}` }),
    cartaoArquivo({ tipo: "md", titulo: "Cérebro da empresa", nome: "CEREBRO.md", texto: "O que você preencheu em Minha empresa, no formato que os agentes leem.", href: "/baixar/cerebro" }),
    ...a.modelos.map(cartaoModelo),
  ];
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Templates do agente</span><h3 style="font-size:24px">Arquivos ${a.slug === "shepherd" ? "do Shepherd" : "da " + esc(a.nome)}</h3>
    <p style="color:var(--suave);margin:0">A skill (para usar no seu Claude, se quiser), o cérebro, os modelos em branco que ${a.slug === "shepherd" ? "ele usa" : "ela usa"} e os materiais do Método que contam a mesma história.</p></div>
    <div class="arq-grade">${cartoes.join("")}</div>
    ${a.materiais.length ? `<div class="titulo-sec"><div><span class="kick">Materiais do Método</span><h2>Para ler e para a equipe</h2></div></div><div class="mat-grade">${a.materiais.map(cartaoMaterial).join("")}</div>` : ""}`;
  ligaMateriais();
}

function abaResultado(a, el) {
  el.innerHTML = `<div class="grade g2">
    <div class="cartao"><span class="kick">Para seguir para a próxima</span><h3>Só avance quando…</h3><p style="font-size:16px;margin:0">${esc(a.criterio)}</p></div>
    <div class="cartao" style="background:var(--tom)"><span class="kick">Sinal de que pegou</span><h3>Como você percebe sem medir</h3><p style="font-size:18px;margin:0;font-family:var(--serifa);font-style:italic;color:var(--marinho)">${esc(a.sinal && a.sinal !== "—" ? a.sinal : "A primeira reunião de cadência acontece na data marcada e o painel mostra a engrenagem da vez.")}</p></div>
  </div>
  <div class="cartao" style="margin-top:18px"><span class="kick">O que ${a.slug === "shepherd" ? "ele" : "ela"} entrega</span><div class="texto-md" style="margin-top:12px">${a.entrega_html || "<p>O painel do Motor atualizado, a próxima ovelha a chamar e as decisões do dono registradas.</p>"}</div></div>
  ${a.regras.length ? `<div class="cartao" style="margin-top:18px"><span class="kick">Resultado esperado · o que não muda</span><ul class="lista-check texto-md" style="margin-top:12px">${a.regras.map((r) => `<li><span>${r}</span></li>`).join("")}</ul></div>` : ""}`;
}

// ---------- Conversar ----------
// A franquia do mês na conversa: quantas conversas foram abertas, o aviso aos 80% e, no limite,
// os dois caminhos (o Claude do cliente, sem custo, ou o pacote de +10 conversas).
const usoTexto = (f) => (f.limite === null ? `${f.usadas} conversas este mês · sem limite` : `${f.usadas} de ${f.limite} conversas este mês`);
const noClaude = (a) => `<button type="button" class="btn peq" data-no-claude>Continuar no seu Claude ${I.seta}</button>`;
function avisoFranquia(a, f) {
  if (f.limite === null || f.usadas < Math.ceil(f.limite * 0.8)) return "";
  const fim = f.usadas >= f.limite;
  return `<div class="franq-aviso${fim ? " fim" : ""}"><p>${fim ? `<b>Você usou as ${f.limite} conversas deste mês.</b> Elas voltam no dia 1º. Aqui você ainda continua as conversas abertas.` : `<b>Você usou ${f.usadas} de ${f.limite} conversas este mês.</b> Para conversar sem limite, use ${oA(a)} no seu Claude.`}</p>
    <div>${noClaude(a)}${fim && f.pacote.url ? ` <a class="btn sec peq" href="${esc(f.pacote.url)}" target="_blank" rel="noopener">Comprar +${f.pacote.conversas} conversas por R$ ${f.pacote.preco}</a>` : ""}</div></div>`;
}
function cartaoLimite(a, j) {
  const f = j.pacote ? { pacote: j.pacote } : null;
  return `<div class="franq-limite"><p>${esc(j.erro)}</p><div>
    ${j.franquia === "conversa" ? `<button type="button" class="btn peq" data-continua>Abrir uma nova conversa</button> ` : ""}${noClaude(a)}
    ${j.franquia === "mes" && f?.pacote?.url ? ` <a class="btn sec peq" href="${esc(f.pacote.url)}" target="_blank" rel="noopener">Comprar +${f.pacote.conversas} conversas por R$ ${f.pacote.preco}</a>` : ""}</div></div>`;
}

async function abaConversar(a, el, conversaId = null, opcoes = {}) {
  if (estado.eu.so_claude) {
    el.innerHTML = `<div class="cartao chat-off"><span class="kick">Conversar</span><h3 style="font-size:24px">Converse com ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} no seu Claude.</h3>
      <p>Com o download, as conversas são no seu Claude, à vontade. Conversar aqui no portal é dos planos mensais.</p>
      <button class="btn" data-ir-aba="instalar">Instalar no Claude ${I.seta}</button> <a class="btn sec" href="/conta" data-ir>Ver os planos</a></div>
      ${estado.eu.ponte ? cartaoPonte(estado.eu.ponte) : ""}`;
    $("[data-ir-aba]", el).onclick = () => mostraAba(a, "instalar");
    return;
  }
  const info = await api(`/api/agentes/${a.slug}/conversas`);
  if (!info.ia) {
    el.innerHTML = `<div class="cartao chat-off"><span class="kick">Conversar</span><h3 style="font-size:24px">Use ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} no seu Claude.</h3>
      <p>A conversa livre aqui no portal ainda não foi ligada nesta conta. A rodada da semana funciona normalmente. Se quiser conversar à vontade, ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} trabalha igual no seu Claude, em 3 a 5 minutos.</p>
      <button class="btn" data-ir-aba="instalar">Instalar no Claude ${I.seta}</button></div>`;
    $("[data-ir-aba]", el).onclick = () => mostraAba(a, "instalar");
    return;
  }
  el.innerHTML = `<div class="chat">
    <div class="chat-lista"><button class="btn peq" id="nova" style="background:var(--cor);justify-content:center">+ Nova conversa</button>
      ${info.conversas.map((c) => `<a href="#" data-c="${c.id}" class="${c.id === conversaId ? "ativo" : ""}" title="${esc(c.titulo)}">${esc(c.titulo)}</a>`).join("") || `<p class="vazio" style="padding:6px">Nenhuma conversa ainda.</p>`}
      <div class="uso">${usoTexto(info.franquia)}</div></div>
    <div class="chat-janela">${avisoFranquia(a, info.franquia)}<div class="chat-msgs" id="msgs"></div>
      <form class="chat-entrada" id="fe"><textarea id="txt" rows="1" placeholder="Escreva para ${esc(a.nome)}… (Enter envia, Shift+Enter quebra a linha)"></textarea>
      <button class="btn" type="submit" aria-label="Enviar">${I.enviar}</button></form><div class="msgs-conta" id="msgs-conta"></div></div></div>`;
  const msgs = $("#msgs"), txt = $("#txt");
  const porConversa = info.franquia.por_conversa;
  let continua = opcoes.continua || null;
  const contaMsgs = (n) => { const c = $("#msgs-conta"); if (c) c.textContent = conversaId && info.franquia.limite !== null ? `${n} de ${porConversa} mensagens nesta conversa` : continua ? "Nova conversa: ela leva o fim da anterior." : ""; };
  const ligaFranquia = (raiz) => {
    $$("[data-no-claude]", raiz).forEach((b) => (b.onclick = () => mostraAba(a, "instalar")));
    $$("[data-continua]", raiz).forEach((b) => (b.onclick = () => abaConversar(a, el, null, { continua: conversaId })));
  };
  ligaFranquia(el);
  const avatar = `/img/${a.imagem}`;
  const bolha = (m) => m.papel === "user"
    ? `<div class="msg user"><div class="bolha">${esc(m.texto)}</div></div>`
    : `<div class="msg assistant"><img class="av" src="${avatar}" alt=""><div class="bolha"><div class="quem">${esc(a.nome)} · ${esc(a.engrenagem)}</div><div class="texto-md">${m.html}</div>
       <div class="acoes-msg"><button class="btn fantasma peq" data-copiar-msg>${I.copiar} Copiar</button></div></div></div>`;
  const vazio = () => {
    msgs.innerHTML = `<div class="chat-vazio"><img src="${avatar}" alt=""><h3>${a.slug === "shepherd" ? "Fale com o Shepherd" : "Fale com a " + esc(a.nome)}</h3>
      <p>${a.slug === "shepherd" ? "Ele" : "Ela"} já leu o cérebro da ${esc(estado.eu.empresa || "sua empresa")}. Comece por um destes, ou escreva do seu jeito.</p>
      <div class="sugestoes">${a.primeiro_teste.map((p, k) => `<button data-sug="${k}"><b>${esc(p.titulo)}</b><br><span style="color:var(--suave)">${esc(p.prompt.slice(0, 110))}${p.prompt.length > 110 ? "…" : ""}</span></button>`).join("")}</div></div>`;
    $$("[data-sug]", msgs).forEach((b) => b.onclick = () => { txt.value = a.primeiro_teste[b.dataset.sug].prompt; txt.focus(); ajusta(); });
  };
  const ligaCopiar = () => $$("[data-copiar-msg]", msgs).forEach((b) => b.onclick = () => copiar(b.closest(".bolha").querySelector(".texto-md").innerText, "Resposta copiada."));
  const ajusta = () => { txt.style.height = "auto"; txt.style.height = Math.min(txt.scrollHeight, 220) + "px"; };
  txt.addEventListener("input", ajusta);
  txt.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#fe").requestSubmit(); } });

  if (conversaId) {
    const c = await api(`/api/conversas/${conversaId}`);
    msgs.innerHTML = c.mensagens.map(bolha).join("");
    ligaCopiar();
    msgs.scrollTop = msgs.scrollHeight;
    contaMsgs(c.mensagens.filter((m) => m.papel === "user").length);
  } else { vazio(); contaMsgs(0); }
  const rascunho = sessionStorage.getItem("rascunho:" + a.slug);
  if (rascunho) { txt.value = rascunho; sessionStorage.removeItem("rascunho:" + a.slug); ajusta(); }
  // A conversa fica logo abaixo das abas (na página antiga do agente, #abas; na página da ovelha, #ov-abas).
  const abas = $("#abas") || $("#ov-abas");
  if (abas) window.scrollTo({ top: abas.getBoundingClientRect().top + window.scrollY - 70 });
  txt.focus({ preventScroll: true });

  $("#nova").onclick = () => abaConversar(a, el, null);
  $$("[data-c]", el).forEach((l) => l.onclick = (e) => { e.preventDefault(); abaConversar(a, el, Number(l.dataset.c)); });

  let enviando = false;
  $("#fe").addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = txt.value.trim();
    if (!texto || enviando) return;
    enviando = true;
    if (!conversaId) msgs.innerHTML = "";
    msgs.insertAdjacentHTML("beforeend", bolha({ papel: "user", texto }));
    msgs.insertAdjacentHTML("beforeend", `<div class="msg assistant" id="resp"><img class="av" src="${avatar}" alt=""><div class="bolha"><div class="quem">${esc(a.nome)} · ${esc(a.engrenagem)}</div><div class="texto-md" id="resp-txt"><span class="digitando"><i></i><i></i><i></i></span></div></div></div>`);
    msgs.scrollTop = msgs.scrollHeight;
    txt.value = ""; ajusta();
    const alvo = $("#resp-txt");
    let acumulado = "";
    try {
      const r = await fetch(`/api/agentes/${a.slug}/conversar`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto, conversa: conversaId, continua: conversaId ? null : continua }) });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        if (j.franquia) {
          // No limite: a mensagem volta para a caixa (para mandar na conversa nova ou no Claude) e aparecem os caminhos.
          sessionStorage.setItem("rascunho:" + a.slug, texto);
          $("#resp").closest(".msg").previousElementSibling?.remove();
          alvo.innerHTML = cartaoLimite(a, j);
          ligaFranquia(alvo);
          $("#resp").removeAttribute("id"); alvo.removeAttribute("id");
          txt.value = texto; ajusta();
          enviando = false;
          return;
        }
        throw new Error(j.erro || "Não consegui enviar.");
      }
      const leitor = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const bloco = buf.slice(0, i); buf = buf.slice(i + 2);
          const tipo = (bloco.match(/^event: (.+)$/m) || [])[1];
          const dados = JSON.parse((bloco.match(/^data: (.+)$/m) || [, "{}"])[1]);
          if (tipo === "conversa") conversaId = dados.id;
          else if (tipo === "texto") { acumulado += dados.t; alvo.style.whiteSpace = "pre-wrap"; alvo.textContent = acumulado; }
          else if (tipo === "fim") { alvo.style.whiteSpace = ""; alvo.innerHTML = dados.html; alvo.closest(".bolha").insertAdjacentHTML("beforeend", `<div class="acoes-msg"><button class="btn fantasma peq" data-copiar-msg>${I.copiar} Copiar</button></div>`); ligaCopiar(); }
          else if (tipo === "erro") throw new Error(dados.erro);
        }
        if (msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 160) msgs.scrollTop = msgs.scrollHeight;
      }
      $("#resp").removeAttribute("id"); alvo.removeAttribute("id");
      enviando = false;
      const lista = await api(`/api/agentes/${a.slug}/conversas`);
      const l = $(".chat-lista", el);
      l.querySelectorAll("a, p.vazio").forEach((x) => x.remove());
      $("#nova").insertAdjacentHTML("afterend", lista.conversas.map((c) => `<a href="#" data-c="${c.id}" class="${c.id === conversaId ? "ativo" : ""}" title="${esc(c.titulo)}">${esc(c.titulo)}</a>`).join(""));
      $(".uso", l).textContent = usoTexto(lista.franquia);
      continua = null;
      contaMsgs(lista.conversas.find((c) => c.id === conversaId)?.mensagens || 0);
      $$("[data-c]", el).forEach((x) => x.onclick = (ev) => { ev.preventDefault(); abaConversar(a, el, Number(x.dataset.c)); });
    } catch (err) {
      alvo.innerHTML = `<div class="erro" style="margin:0">${esc(err.message)}</div>`;
      $("#resp")?.removeAttribute("id"); alvo.removeAttribute("id");
      enviando = false;
    }
  });
}

// ---------- Admin ----------
// O caminho dos clientes: quantos chegaram a cada etapa, e quantos pararam (para ligar).
// A venda do download: os links de pagamento único do Asaas, os preços e o modo. Nada vale até apertar um botão.
// Vendas: todos os links de pagamento e preços num lugar só. O download tem modo (desligado, normal ou
// lançamento), que só muda pelo botão; as assinaturas, o pacote e as aulas valem assim que salvos.
function cartaoLancamento(lc, d) {
  const vendidos = d.licencas.filter((l) => l.vitalicio).length, pontes = d.licencas.filter((l) => l.ponte_em).length;
  const fim = lc.lancamento.ate ? lc.lancamento.ate.split("-").reverse().join("/") : "";
  const estado = { desligado: ["cinza", "Download desligado"], normal: ["verde", "Download: normal ativo"], lancamento: ["verde", `Download: lançamento ativo${fim ? " até " + fim : ""}`] }[lc.modo_atual];
  const venceu = lc.modo === "lancamento" && lc.modo_atual === "normal";
  const ponte = lc.ponte.url ? ` Quem tem o download vê o convite do 1º mês do Essencial por R$ ${esc(lc.ponte.preco)}, uma vez.` : " Sem o link do 1º mês, o convite não aparece.";
  const regra = { desligado: "Nenhuma oferta do download vale agora.", normal: `O download por R$ ${esc(lc.normal.preco)}.${ponte}`,
    lancamento: `O download por R$ ${esc(lc.lancamento.preco)}${fim ? ` até ${fim}` : ""}.${ponte}` }[lc.modo_atual];
  const botao = (modo, txt, cls = "") => `<button type="submit" class="btn ${cls}" data-modo="${modo}" ${lc.modo === modo ? "disabled" : ""}>${lc.modo === modo ? "✓ " : ""}${txt}</button>`;
  const campoLink = (nome, valor, rot = "Link de pagamento") => `<label class="campo"><span>${rot}</span><input name="${nome}" type="url" placeholder="https://..." value="${esc(valor || "")}"></label>`;
  const campoPreco = (nome, valor, ph, rot = "Preço") => `<label class="campo"><span>${rot}</span><input name="${nome}" placeholder="${ph}" value="${esc(valor || "")}"></label>`;
  const assinantes = (k) => d.licencas.filter((l) => l.assinatura === k && l.plano_efetivo === k).length;
  return `<form class="cartao lanc" id="lancamento" style="margin-bottom:18px"><div class="lanc-topo"><span class="kick">Vendas</span>
      <span class="selo ${estado[0]}">${estado[1]}</span>${venceu ? `<span class="selo cinza">O lançamento acabou em ${fim}</span>` : ""}
      <small>${vendidos} ${vendidos === 1 ? "download" : "downloads"} · ${pontes} ${pontes === 1 ? "usou" : "usaram"} o 1º mês</small></div>
    <p class="lanc-txt">Todos os links de pagamento e preços do portal ficam aqui. O preço é o que o cliente vê no portal: deixe igual ao do link. ${d.vendas.asaas ? "" : " <b>O recebimento dos pagamentos está desligado:</b> sem ele, nenhum pagamento vira licença."}</p>

    <div class="lanc-secao"><h3>Download · No seu Claude <small>pagamento único, para sempre</small></h3>
      <p class="lanc-txt"><b>Agora:</b> ${regra} A regra só muda quando você aperta um botão; os pagamentos dos links daqui valem em qualquer modo.</p>
      <div class="lanc-bloco"><b>Normal</b>
        <div class="lanc-linha n2">${campoLink("normal_url", lc.normal.url)}${campoPreco("normal_preco", lc.normal.preco, "97,00")}</div></div>
      <div class="lanc-bloco"><b>Lançamento</b>
        <div class="lanc-linha n3">${campoLink("lanc_url", lc.lancamento.url)}${campoPreco("lanc_preco", lc.lancamento.preco, "37,90")}
          <label class="campo"><span>Último dia</span><input name="ate" type="date" value="${esc(lc.lancamento.ate)}"></label></div>
        <small class="lanc-dica">Depois do último dia, vale o normal sozinho. Vazio: até você trocar.</small></div>
      <div class="lanc-bloco"><b>1º mês do Essencial · para quem tem o download, no normal e no lançamento</b>
        <div class="lanc-linha n2">${campoLink("ponte_url", lc.ponte.url)}${campoPreco("ponte_preco", lc.ponte.preco, "37,90", "Preço do 1º mês")}</div>
        <small class="lanc-dica">Pagamento único, uma vez por cliente. Depois do 1º mês, o Essencial segue pelo preço da assinatura, ou o cliente volta para o seu Claude. Apague o link para tirar o convite.</small></div>
      <div class="lanc-acoes">${botao("lancamento", "Ativar lançamento")}${botao("normal", "Ativar normal", "sec")}${botao("desligado", "Desligar o download", "fantasma")}</div></div>

    <div class="lanc-secao"><h3>Assinaturas mensais <small>valem assim que salvas</small></h3>
      ${["essencial", "crescimento", "rede"].map((k) => `<div class="lanc-bloco"><b>${esc(d.planos[k]?.nome || k)} <small>${assinantes(k)} ${assinantes(k) === 1 ? "assinante" : "assinantes"}</small></b>
        <div class="lanc-linha n2">${campoLink(`plano_${k}_url`, lc.planos[k].url, "Link da assinatura")}${campoPreco(`plano_${k}_preco`, lc.planos[k].preco, "97", "Preço por mês")}</div></div>`).join("")}
      <small class="lanc-dica">O link da assinatura é o botão “Assinar o…” em Minha assinatura e no e-mail do fim do 1º mês; quem paga por ele entra no plano.</small></div>

    <div class="lanc-secao"><h3>Pacote de +10 conversas <small>pagamento único, vale no mês</small></h3>
      <div class="lanc-linha n2">${campoLink("pacote_url", lc.pacote.url)}${campoPreco("pacote_preco", lc.pacote.preco, "39")}</div>
      <small class="lanc-dica">Aparece para o assinante quando as conversas do mês acabam.</small></div>

    <div class="lanc-secao"><h3>Aulas de implementação <small>para todos os clientes</small></h3>
      <div class="lanc-linha n2">${campoLink("aulas_url", lc.aulas?.url, "Link das aulas")}<span></span></div>
      <small class="lanc-dica">O portal mostra as aulas em destaque em Seus agentes, no Painel e em Usar no seu Claude. Sem link, aparece “em breve”.</small></div>

    <div class="lanc-acoes"><button type="submit" class="btn" data-modo="">Salvar</button></div></form>`;
}

function funilHtml(d) {
  const f = d.funil || [], topo = f[0]?.contas || 0;
  if (!topo) return "";
  const parados = d.licencas.filter((l) => l.jornada.parado).length;
  return `<section class="cartao adm-funil"><div class="adm-funil-cab"><span class="kick">O caminho dos clientes</span>${parados ? `<span class="selo vermelho">${parados} parado${parados > 1 ? "s" : ""}: veja na tabela</span>` : ""}</div>
    <div class="adm-funil-barras">${f.map((e) => `<div><b>${e.contas}</b><small>${esc(e.nome)}</small><i style="--p:${Math.round((e.contas / topo) * 100)}%"></i></div>`).join("")}</div></section>`;
}

async function telaAdmin() {
  await carregaRebanho();
  const [d, ls, lc] = await Promise.all([api("/api/admin/licencas"), api("/api/admin/lista").catch(() => ({ lista: [] })), api("/api/admin/lancamento").catch(() => null)]);
  const data = (x) => (x ? new Date(x).toLocaleDateString("pt-BR") : "—");
  const zapFmt = (z) => (z ? z.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : "—");
  // A lista de espera da oferta da Loja: quem pediu, para mandar o link no lançamento.
  const listaHtml = ls.lista.length ? `<div class="cartao" style="margin-bottom:18px;overflow-x:auto"><div class="adm-lista-topo"><span class="kick">Lista de espera · ${esc([...new Set(ls.lista.map((x) => x.produto))].join(", "))} · ${ls.lista.length} ${ls.lista.length === 1 ? "pessoa" : "pessoas"}</span>
      <button class="btn sec peq" id="baixa-lista">${I.baixar} Baixar planilha</button></div>
      <table class="tabela" style="margin-top:10px"><thead><tr><th>Cliente</th><th>Empresa</th><th>WhatsApp</th><th>Produto</th><th>Quando</th></tr></thead><tbody>
      ${ls.lista.map((x) => `<tr><td><b>${esc(x.nome || "—")}</b><br><small>${esc(x.email)}</small></td><td>${esc(x.empresa || "—")}</td><td>${x.whatsapp ? `<a href="https://wa.me/55${esc(x.whatsapp.replace(/^55(?=\d{10,11}$)/, ""))}" target="_blank" rel="noopener">${esc(zapFmt(x.whatsapp))}</a>` : "—"}</td><td>${esc(x.produto)}</td><td>${data(x.criado_em)}</td></tr>`).join("")}
      </tbody></table></div>` : "";
  casca(`<section class="heroi"><div class="kick">Administração</div><h1>Licenças<br><span>do rebanho.</span></h1>
    <p>${d.vendas.asaas ? "Quem compra pelo Asaas recebe a licença e o código por e-mail, sem você fazer nada. " : ""}${d.vendas.email ? "Ao criar uma licença ou gerar um código novo aqui, o código também vai por e-mail ao cliente." : "Crie a licença com o e-mail da compra e mande o código de ativação ao cliente junto com o link do portal."} O código vale 14 dias.</p>
    <div class="lista-ovelhas" style="margin-top:14px"><span class="selo ${d.vendas.asaas ? "verde" : "cinza"}">Venda pelo Asaas ${d.vendas.asaas ? "ligada" : "desligada"}</span><span class="selo ${d.vendas.email ? "verde" : "cinza"}">E-mail pelo Resend ${d.vendas.email ? "ligado" : "desligado"}</span></div>
    <div class="adm-zera"><div><b>Testar do zero</b><span>Recomeça a sua conta: o que foi feito fica guardado em Minha empresa, em Ciclos anteriores, e você volta ao Começar. O login continua.</span></div><button class="btn sec peq" id="recomeca-eu">Recomeçar a minha conta</button></div></section>
    ${lc ? cartaoLancamento(lc, d) : ""}
    <form class="cartao" id="nova-lic" style="margin-bottom:18px"><span class="kick">Nova licença</span>
      <div class="form-linha" style="margin-top:12px">
        <label class="campo"><span>E-mail da compra</span><input name="email" type="email" required></label>
        <label class="campo"><span>Nome</span><input name="nome"></label>
        <label class="campo"><span>Empresa</span><input name="empresa"></label>
        <label class="campo"><span>Válida até</span><input name="validade" type="date"></label>
        <label class="campo"><span>Plano</span><select name="plano"><option value="">Sem plano</option>${Object.entries(d.planos).map(([k, p]) => `<option value="${k}">${esc(p.nome)} · R$ ${esc(p.preco_txt || String(p.preco))}${p.unico ? " (único)" : ""}</option>`).join("")}</select></label>
        <button class="btn" type="submit">Criar</button>
      </div><div id="codigo-novo"></div></form>
    ${funilHtml(d)}
    ${listaHtml}
    <div class="cartao" style="overflow-x:auto"><table class="tabela"><thead><tr><th>Cliente</th><th>Empresa</th><th>Situação</th><th>Onde está</th><th>Plano e uso no mês</th><th>Custo de IA no mês</th><th>Validade</th><th>Último acesso</th><th></th></tr></thead><tbody>
    ${d.licencas.map((l) => `<tr><td><b>${esc(l.nome || "—")}</b><br><small>${esc(l.email)}</small></td><td>${esc(l.empresa || "—")}</td>
      <td>${l.asaas ? '<small>Asaas</small><br>' : ""}${!l.ativa ? '<span class="selo cinza">Suspensa</span>' : l.ativada ? '<span class="selo verde">Ativa</span>' : '<span class="selo ambar">Aguardando ativação</span>'}${l.codigo_pendente ? '<br><small>código pendente</small>' : ""}</td>
      <td class="adm-onde"><span>${esc(l.jornada.texto)}</span>${l.jornada.parado ? `<span class="selo vermelho">${esc(l.jornada.parado)}</span>` : ""}${l.etapas ? `<small>Claude: ${l.etapas}/${d.total_etapas} etapas</small>` : ""}</td>
      <td class="adm-plano"><select data-plano="${l.id}"><option value="">Sem plano</option>${Object.entries(d.planos).map(([k, p]) => `<option value="${k}" ${l.assinatura === k ? "selected" : ""}>${esc(p.nome)}</option>`).join("")}</select>
        ${l.vitalicio ? `<small><b>Download</b>${l.plano_efetivo !== l.assinatura ? " · assinatura vencida, vale o No seu Claude" : ""}${l.ponte_em ? ` · 1º mês em ${data(l.ponte_em)}` : ""}</small>` : ""}
        <small>${l.franquia.usadas} de ${l.franquia.limite} conversas${l.franquia.extras ? ` (${l.franquia.extras} extras)` : ""} · plano refeito ${l.franquia.refeitos}/${l.franquia.refazer}</small>
        <button class="btn fantasma peq" data-extras="${l.id}">+${d.pacote.conversas} conversas</button></td>
      <td><span class="adm-custo${l.custo_pct !== null && l.custo_pct > 20 ? " alto" : ""}">R$ ${l.custo_mes.toFixed(2).replace(".", ",")}</span>${l.custo_pct !== null ? `<small>${l.custo_pct}% do plano</small>` : ""}</td><td>${data(l.validade)}</td><td>${data(l.ultimo_acesso)}</td>
      <td style="white-space:nowrap"><button class="btn fantasma peq" data-editar="${l.id}" data-nome="${esc(l.nome)}" data-empresa="${esc(l.empresa)}">Editar</button> <button class="btn sec peq" data-cod="${l.id}">Novo código</button> <button class="btn fantasma peq" data-ativa="${l.id}" data-v="${l.ativa ? "0" : "1"}">${l.ativa ? "Suspender" : "Reativar"}</button> <button class="btn fantasma peq" data-recomeca="${l.id}" data-email="${esc(l.email)}">Recomeçar</button></td></tr>`).join("")}
    </tbody></table></div>
    ${d.vendas.asaas || d.vendas.eventos.length ? `<div class="cartao" style="margin-top:18px;overflow-x:auto"><span class="kick">Últimos avisos do Asaas</span>
      ${d.vendas.eventos.length ? `<table class="tabela" style="margin-top:10px"><thead><tr><th>Quando</th><th>Evento</th><th>Cliente</th><th>O que o portal fez</th></tr></thead><tbody>
      ${d.vendas.eventos.map((e) => `<tr><td>${new Date(e.criado_em).toLocaleString("pt-BR")}</td><td><small>${esc(e.evento)}</small></td><td>${esc(e.email || "—")}</td><td>${esc(e.resultado)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="apagado" style="margin:10px 0 0">Nenhum aviso ainda. Assim que o Asaas mandar o primeiro, ele aparece aqui.</p>`}</div>` : ""}`, "admin");
  const mostra = (r) => {
    const foi = r.envio === "e-mail enviado";
    $("#codigo-novo").innerHTML = `<div class="ok" style="margin:14px 0 0">${foi ? `Enviamos o código por e-mail para <b>${esc(r.email)}</b>. Se precisar, ele está aqui` : `Código de ativação de <b>${esc(r.email)}</b>`}:<br><span class="codigo-gerado">${esc(r.codigo)}</span><br>${foi ? "Ele aparece só agora." : `Ele aparece só agora. Mande ao cliente com o link ${esc(location.origin)}/ativar`}${r.envio && r.envio.startsWith("e-mail falhou") ? `<br><b>O e-mail não saiu:</b> ${esc(r.envio.slice(15))}` : ""}</div>`;
  };
  if ($("#baixa-lista")) $("#baixa-lista").onclick = () => {
    const cel = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const csv = ["Nome;E-mail;Empresa;WhatsApp;Produto;Quando", ...ls.lista.map((x) => [x.nome, x.email, x.empresa, x.whatsapp, x.produto, data(x.criado_em)].map(cel).join(";"))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "lista-de-espera.csv"; a.click();
  };
  $("#lancamento")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), modo = e.submitter?.dataset.modo || undefined;
    const msg = { lancamento: "Lançamento ativo.", normal: "Venda normal ativa.", desligado: "Venda do download desligada." }[modo] || "Vendas salvas.";
    if (modo && !confirm({ lancamento: "Ativar o lançamento agora? Vale na hora para todos os clientes.", normal: "Ativar a regra normal agora? O download volta para o preço normal.", desligado: "Desligar a venda do download? As assinaturas continuam." }[modo])) return;
    try {
      await api("/api/admin/lancamento", { method: "PUT", body: { modo, normal: { url: f.normal_url, preco: f.normal_preco },
        lancamento: { url: f.lanc_url, preco: f.lanc_preco, ate: f.ate }, ponte: { url: f.ponte_url, preco: f.ponte_preco }, aulas: { url: f.aulas_url },
        planos: Object.fromEntries(["essencial", "crescimento", "rede"].map((k) => [k, { url: f[`plano_${k}_url`], preco: f[`plano_${k}_preco`] }])),
        pacote: { url: f.pacote_url, preco: f.pacote_preco } } });
      estado.eu = await api("/api/eu");
      await telaAdmin(); aviso(msg);
    } catch (err) { aviso(err.message); }
  });
  $("#nova-lic").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { const r = await api("/api/admin/licencas", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); await telaAdmin(); mostra(r); }
    catch (err) { aviso(err.message); }
  });
  $$("[data-cod]").forEach((b) => b.onclick = async () => { const r = await api(`/api/admin/licencas/${b.dataset.cod}/codigo`, { method: "POST" }); await telaAdmin(); mostra(r); window.scrollTo({ top: 0, behavior: "smooth" }); });
  $$("[data-editar]").forEach((b) => b.onclick = async () => {
    const nome = prompt("Nome do cliente:", b.dataset.nome); if (nome === null) return;
    const empresa = prompt("Empresa:", b.dataset.empresa); if (empresa === null) return;
    await api(`/api/admin/licencas/${b.dataset.editar}`, { method: "PATCH", body: { nome, empresa } }); telaAdmin();
  });
  $$("[data-plano]").forEach((s) => s.onchange = async () => { await api(`/api/admin/licencas/${s.dataset.plano}`, { method: "PATCH", body: { plano: s.value || null } }); aviso("Plano trocado."); telaAdmin(); });
  $$("[data-extras]").forEach((b) => b.onclick = async () => {
    if (!confirm(`Somar +${d.pacote.conversas} conversas neste mês para este cliente?`)) return;
    await api(`/api/admin/licencas/${b.dataset.extras}/extras`, { method: "POST" }); aviso(`+${d.pacote.conversas} conversas somadas.`); telaAdmin();
  });
  $$("[data-ativa]").forEach((b) => b.onclick = async () => { await api(`/api/admin/licencas/${b.dataset.ativa}`, { method: "PATCH", body: { ativa: b.dataset.v === "1" } }); telaAdmin(); });
  // Recomeçar uma conta (para testar do zero). O que foi feito fica guardado como ciclo anterior.
  const recomeca = async (id, quem) => {
    if (!confirm(`Recomeçar ${quem}?\n\nO Começar, a entrevista, o plano, as rodadas e o time voltam a zero. O que foi feito fica guardado em Minha empresa, em Ciclos anteriores. A licença, o login e os links de pesquisa continuam.`)) return;
    try {
      await api(`/api/admin/licencas/${id}/recomecar`, { method: "POST" });
      if (id === "eu") { await carregaRebanho(true); aviso("Pronto: a sua conta recomeçou. Comece pelo Começar."); return ir("/comecar"); }
      aviso(`Pronto: ${quem} recomeçou.`);
      telaAdmin();
    } catch (err) { aviso(err.message); }
  };
  $("#recomeca-eu").onclick = () => recomeca("eu", "a sua conta");
  $$("[data-recomeca]").forEach((b) => b.onclick = () => recomeca(b.dataset.recomeca, `a conta de ${b.dataset.email}`));
}

rota();

// =====================================================================
// O Motor no portal: Começar, a rodada da semana e a página de cada ovelha.
// =====================================================================
const dataCurta = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "");
const ovelha = (slug) => estado.motor.time.find((t) => t.slug === slug);
const textoPuro = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.innerText.replace(/\n{3,}/g, "\n\n").trim(); };
const zap = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
// O que cada ovelha faz, sem o jargão do método (o dono pode não ter lido o livro).
const PAPEL = {
  shepherd: "Organiza a semana: abre a rodada, junta o que cada ovelha preparou e ajuda você a escolher a coisa mais importante.",
  "aurora-rotina": "Monta as tarefas do dia a dia de cada função, com horário e prova, para ninguém precisar lembrar ninguém.",
  "mimosa-equipe": "Cuida da equipe: quem é responsável por quê, como ouvir o time e o que fazer com o que ele diz.",
  "clara-cliente": "Ouve os clientes: uma pesquisa por link e QR code, as reclamações juntadas por assunto e a resposta a quem reclamou.",
  "firmina-acoes": "Junta tudo o que foi combinado numa lista só, com responsável, prazo e prova, e ajuda a cobrar toda semana.",
  "dolly-padrao": "Escreve o passo a passo das tarefas mais importantes, a partir de quem faz melhor, para qualquer um conseguir fazer.",
  "lupita-auditoria": "Confere se o combinado está sendo feito, com uma nota simples e foto, e transforma cada falha em tarefa.",
  "estrela-meta": "Cuida do número que mais importa: uma meta, o número de cada dia e a tarefa que mais ajuda a mexer nele.",
};
const PROVA = { visto: "Eu vi", contado: "Me contaram", prova: "Tenho prova" };

// Quem prepara a semana: com uma ovelha só no time, o texto fala dela (e não de "as ovelhas, todas
// ao mesmo tempo"). slugs: as ovelhas que trabalham na rodada, sem o Shepherd.
function quemPrepara(slugs) {
  const nomes = slugs.map((s) => ovelha(s)?.nome).filter(Boolean);
  // Até três, os nomes; a partir de quatro, só quantas (os nomes já estão nos cartões).
  const lista = nomes.length >= 4 ? `As ${nomes.length} ovelhas` : nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : nomes[0];
  if (nomes.length === 1) return {
    titulo: `A ${lista} está preparando a semana.`,
    agora: `A ${lista} está lendo as suas respostas e montando o que fazer; depois o Shepherd junta tudo.`,
    vai: `A ${lista} vai ler as respostas e preparar a semana; depois o Shepherd junta tudo.`,
  };
  const juntas = nomes.length === 2 ? "as duas ao mesmo tempo" : "todas ao mesmo tempo";
  return {
    titulo: "As ovelhas estão preparando a semana.",
    agora: `${lista ? `${lista} estão` : "Cada ovelha está"} lendo as suas respostas e montando o que fazer, ${juntas}; depois o Shepherd junta tudo.`,
    vai: `${lista ? `${lista} vão` : "As ovelhas vão"} ler as respostas e preparar a semana, ${juntas}; depois o Shepherd junta tudo.`,
  };
}

function cartaoMotor(m, { balao = false } = {}) {
  // No Painel, o próximo passo vira o balão do Shepherd, em cima do pasto.
  const sec = (kick, titulo, texto, chips, href, botao, img = "shepherd.webp") => balao
    ? `<div class="pasto-balao"><img class="pb-av" src="/img/shepherd.webp" alt=""><div class="pb-txt"><div class="kick">${kick}</div><b>${esc(titulo)}</b><p>${esc(texto)}</p></div>
      <div class="pb-pe"><a class="btn" href="${href}" data-ir>${esc(botao)} ${I.seta}</a>${chips[0] ? `<small>${esc(chips[0])}</small>` : ""}</div></div>`
    : `<section class="passo"><div><div class="kick">${kick}</div><h1>${esc(titulo)}</h1><p>${esc(texto)}</p>
    <div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("")}</div>
    <a class="btn" href="${href}" data-ir>${esc(botao)} ${I.seta}</a></div><img src="/img/${img}" alt=""></section>`;
  if (!m.marco.feito)
    return sec("Seu primeiro passo", "Começar", "Conte o básico da empresa e o que mais te custa hoje. O Shepherd e a Aurora entram no seu time na hora.",
      ["Nada para instalar", "⏱ Uns 10 minutos", "Dá para salvar e voltar"], "/comecar", "Começar");
  const r = m.rodada;
  // O Plano da Excelência vem antes da rodada: montando, pronto para aprovar ou ainda por montar.
  if (m.plano === "preparando")
    return sec("Plano da Excelência · 90 dias", "O Shepherd está montando o seu plano.", "Cada ovelha escreve a parte dela; o Shepherd junta em 13 semanas. Uns dois minutos.", ["Pode fechar esta página"], "/plano", "Acompanhar");
  if (m.plano === "pronto")
    return sec("Plano da Excelência · 90 dias", "O seu plano está pronto.", "Os próximos 90 dias, semana a semana. Dê uma olhada, ajuste com o Shepherd e aprove.", ["13 semanas", "2 a 3 ações por semana"], "/plano", "Ver o plano");
  if (m.sem_plano || !r)
    return sec("Plano da Excelência · 90 dias", "Primeiro, o seu plano de 90 dias.", "A rodada confere o plano toda semana. Primeiro, o Shepherd monta o caminho com as ovelhas.", ["Uns dois minutos", "Você aprova ou ajusta"], "/plano", m.plano === "aprovado" ? "Ver o plano" : "Montar o plano");
  if (!m.plano && m.ia && r.estado === "aberta" && r.faltam === r.total)
    return sec("Plano da Excelência · 90 dias", "Monte o seu plano de 90 dias.", "O Shepherd junta o que cada ovelha faria na sua empresa num caminho só, semana a semana.", ["Uns dois minutos", "Você aprova ou ajusta"], "/plano", "Montar o plano");
  if (r.estado === "processando")
    { const q = quemPrepara((m.time || []).filter((t) => t.ativa && t.slug !== "shepherd").map((t) => t.slug));
      return sec(`Rodada da semana · ${r.semana_br}`, q.titulo, `${q.agora} Costuma levar menos de um minuto.`, ["Pode fechar esta página"], "/rodada", "Acompanhar"); }
  if (r.estado === "fechada")
    return sec(`Rodada da semana · ${r.semana_br}`, "A sua semana está pronta.", "Veja o que cada ovelha preparou e escolha o foco da semana.", ["✓ Rodada feita"], "/rodada", "Ver a semana");
  const feitas = r.total - r.faltam;
  return sec(`Rodada da semana · ${r.semana_br}${r.atrasada ? " · atrasada" : ""}`, feitas ? "Continuar a rodada da semana" : "Fazer a rodada da semana",
    "Algumas perguntas sobre a semana. Dá para responder do celular.",
    [`${feitas} de ${r.total} respondidas`, "⏱ Uns 5 minutos"], "/rodada", feitas ? "Continuar" : "Começar a rodada");
}

// A sua semana: a coisa mais importante, as ações desta semana do plano e as que ficaram para trás.
// Dá para marcar como feito ali mesmo.
function cartaoSemana(m) {
  const S = m.semana_plano;
  if (!S || !m.marco.feito || m.plano !== "aprovado") return "";
  const fim = S.semana > S.total;
  if (fim && !S.atrasadas.length) return "";
  const comeca = S.inicio.split("-").reverse().slice(0, 2).join("/");
  const prio = m.rodada?.estado === "fechada" && m.rodada.prioridade;
  const n = S.atrasadas.length;
  const lista = (xs) => `<ul class="sd-lista ov-plano-l curto">${xs.map((a) => itemCurto(a, { marcavel: true, outra: ovelha(a.ovelha) })).join("")}</ul>`;
  return `<section class="cartao sem-dono" id="sem-dono">
    <header><div><span class="kick">${S.antes ? `O plano começa segunda, ${comeca} · semana 1 de ${S.total}` : `A sua semana · ${fim ? "o plano de 90 dias terminou" : `semana ${S.semana} de ${S.total}`}`}</span>
      <h3>${esc(fim ? "O que ainda falta do plano" : S.foco || "O que o plano pede nesta semana")}</h3></div>
      <a class="btn fantasma peq" href="/plano" data-ir>Ver o plano ${I.seta}</a></header>
    ${prio ? `<div class="sd-prio"><span class="kick">A coisa mais importante da semana</span><p>${esc(prio)}</p></div>` : ""}
    ${fim ? "" : S.acoes.length ? lista(S.acoes) : `<p class="sd-vazia">Nenhuma ação nesta semana: só a reunião semanal.</p>`}
    ${n ? `<div class="sd-atr"><b id="sd-atr-n">${n === 1 ? "1 ação ficou para trás" : `${n} ações ficaram para trás`}</b><span>Fez? Marque aqui. Não deu? Conte na rodada.</span></div>${lista(S.atrasadas)}` : ""}
  </section>`;
}
// Depois de marcar, recalcula quantas ainda estão para trás (as marcadas continuam na lista, riscadas).
function contaAtrasadas(P) {
  const el = $("#sd-atr-n");
  if (!el) return;
  const ids = $$(".sd-atr + .sd-lista li").map((li) => li.dataset.ac);
  const n = P.plano.semanas.flatMap((s) => s.acoes).filter((a) => ids.includes(a.id) && a.atrasada).length;
  el.classList.toggle("sd-ok", n === 0);
  el.textContent = n === 0 ? "Tudo o que tinha ficado para trás foi feito" : n === 1 ? "1 ação ficou para trás" : `${n} ações ficaram para trás`;
}

// O plano, ovelha por ovelha: as semanas de cada uma, quantas ações dela foram feitas e em que pé está.
function cartaoPlanoOvelhas(m) {
  const S = m.semana_plano;
  if (!S || !m.marco.feito || m.plano !== "aprovado" || !S.por_ovelha?.length) return "";
  const total = S.por_ovelha.reduce((n, o) => n + o.total, 0), feitas = S.por_ovelha.reduce((n, o) => n + o.feitas, 0);
  const ddmm = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "");
  const linha = (o) => {
    const t = ovelha(o.ovelha);
    if (!t) return "";
    const est = { pronta: ["pronta", "ok"], agora: ["agora", "agora"], em_dia: ["em dia", "agora"], atras: [o.atrasadas === 1 ? "1 para trás" : `${o.atrasadas} para trás`, "atr"], depois: [`sem. ${o.de}${o.inicio ? " · " + ddmm(o.inicio) : ""}`, "depois"] }[o.estado];
    const pct = o.total ? Math.round((100 * o.feitas) / o.total) : 0;
    return `<a class="po-linha${o.estado === "depois" ? " po-fut" : ""}" href="/time/${t.slug}" data-ir style="${corVars(t)}">
      <span class="po-av"><img src="/img/${t.imagem}" alt=""></span>
      <span class="po-nome"><b>${esc(t.nome)}</b><small>${esc(t.engrenagem)} · ${o.de === o.ate ? `semana ${o.de}` : `semanas ${o.de} ${o.ate - o.de === 1 ? "e" : "a"} ${o.ate}`}</small></span>
      <span class="po-barra" role="img" aria-label="${o.feitas} de ${o.total} ações feitas"><i style="width:${pct}%"></i></span>
      <span class="po-n">${o.feitas} de ${o.total}</span>
      <span class="po-est po-${est[1]}">${esc(est[0])}</span></a>`;
  };
  return `<section class="cartao plano-ov">
    <header><div><span class="kick">O plano, ovelha por ovelha</span><h3>${feitas} de ${total} ${total === 1 ? "ação feita" : "ações feitas"}</h3></div>
      <a class="btn fantasma peq" href="/plano" data-ir>Ver o plano ${I.seta}</a></header>
    <div class="po-lista">${S.por_ovelha.map(linha).join("")}</div>
  </section>`;
}

function cartaoProxima(m) {
  if (!m.marco.feito || !m.proxima) return "";
  const t = ovelha(m.proxima), dep = ovelha(t.depende.slug);
  // Em vez do critério inteiro, os três pedaços curtos (o texto inteiro fica no título).
  const texto = t.recomendada ? `<p>${esc(dep.nome)} já pegou. ${esc(maiuscula(oA(t)))} pode entrar no time.</p>`
    : `<p>Entra quando ${esc(oA(dep))} pegar:</p><ul class="tr-chips prox-chips" title="${esc(dep.libera)}">${(PEGA[dep.slug] || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`;
  return `<a class="cartao prox-ov" href="/time/${t.slug}" data-ir style="${corVars(t)}"><img src="/img/${t.imagem}" alt="">
    <div><span class="kick">Próxima a entrar · ${esc(t.engrenagem)}</span><h3>${esc(t.nome)}</h3>${texto}</div>
    <span class="btn ${t.recomendada ? "" : "sec"} peq">${t.recomendada ? "Ativar" : "Ver"} ${I.seta}</span></a>`;
}

// Enquanto o relatório do Diagnóstico não foi importado, o Painel convida a importar.
function cartaoDiagnostico(m) {
  const d = m.marco.dados;
  if (!m.marco.feito || d.diagnostico_relatorio) return "";
  const digitou = Object.keys(d.diagnostico || {}).length > 0;
  return `<a class="cartao diag-conv" href="/comecar#diagnostico" data-ir><span class="diag-ico">%</span>
    <div><span class="kick">Deixe as ovelhas mais inteligentes</span><h3>${digitou ? "Importe o relatório completo do Diagnóstico" : "Importe o resultado do Diagnóstico da Excelência"}</h3>
    <p>${digitou ? "Você digitou as porcentagens. Com o relatório completo, as ovelhas veem também a nota geral e o estágio da empresa." : "Ele mostra onde a empresa está mais fraca. Com o resultado, as ovelhas sabem por onde começar. É só enviar o PDF do relatório."}</p></div>
    <span class="btn peq">Importar ${I.seta}</span></a>`;
}

// O Rebanho é a porta de entrada; quando a equipe começa a usar de verdade, o próximo passo é o Cloone.
function cartaoCloone(m) {
  if (!ovelha("firmina-acoes")?.ativa) return "";
  return `<div class="cartao cloone-up"><div><span class="kick">Quando a equipe entrar no jogo</span><h3>A sua equipe já está usando o Motor?</h3>
    <p>O Rebanho trabalha só com você. No Cloone, cada pessoa da equipe marca as tarefas, as fotos e as conferências, e o Motor se mede sozinho.</p></div>
    <a class="btn sec" href="https://cloone.app" target="_blank" rel="noopener">Conhecer o Cloone ${I.seta}</a></div>`;
}

// ---------- Começar (o Marco Zero) ----------
// ---------- Recomeçar e os ciclos anteriores ----------
// Em Minha empresa: o dono pode recomeçar do zero (nova entrevista, novo plano); o que foi feito
// fica guardado como ciclo anterior, para consultar.
const dataLonga = (x) => (x ? new Date(x).toLocaleDateString("pt-BR") : "");

async function mostraCiclos(feito) {
  const caixa = $("#ciclos");
  if (!caixa) return;
  let C = { ciclos: [] };
  try { C = await api("/api/ciclos"); } catch { /* sem a lista, mostra só o recomeçar */ }
  if (!feito && !C.ciclos.length) return;
  caixa.innerHTML = `${feito ? `<section class="cartao ci-recomeca"><div><span class="kick">Recomeçar</span>
      <h3>Quer começar um ciclo novo, do zero?</h3>
      <p>Uma nova conversa com o Shepherd, um plano novo e o time recomeçando pela Aurora. O que você fez até aqui fica guardado logo abaixo, em Ciclos anteriores. Os links de pesquisa continuam os mesmos.</p></div>
      <button class="btn sec" id="ci-recomeca">Recomeçar do zero</button></section>` : ""}
    ${C.ciclos.length ? `<section class="ci-lista"><span class="kick apagado">Ciclos anteriores</span>
      ${C.ciclos.map((c) => `<a class="cartao ci-item" href="/ciclos/${c.id}" data-ir><div><b>${esc(c.empresa || "Ciclo")} · guardado em ${dataLonga(c.guardado_em)}</b>
        <small>${[c.comecar_em && `começou em ${dataLonga(c.comecar_em)}`, c.dor && `problema: ${c.dor}${c.dor_numero ? ` (${c.dor_numero})` : ""}`, c.plano && (c.plano.aprovado ? "plano aprovado" : "plano não aprovado"), `${c.rodadas_fechadas} rodada(s) fechada(s)`].filter(Boolean).map(esc).join(" · ")}</small></div>${I.seta}</a>`).join("")}</section>` : ""}`;
  if ($("#ci-recomeca")) $("#ci-recomeca").onclick = async () => {
    if (!confirm("Recomeçar do zero?\n\nVocê volta ao Começar, com uma nova conversa com o Shepherd e um plano novo. O time recomeça pela Aurora.\n\nO que foi feito até aqui (o Começar, o plano, as rodadas e as entregas) fica guardado em Ciclos anteriores.")) return;
    try {
      await api("/api/recomecar", { method: "POST", body: { confirmo: true } });
      await carregaRebanho(true);
      aviso("Pronto: um ciclo novo começou. O anterior está guardado em Minha empresa.");
      ir("/comecar");
    } catch (err) { aviso(err.message); }
  };
}

async function telaCiclo(id) {
  await carregaRebanho();
  const c = await api(`/api/ciclos/${id}`);
  const d = c.dados, mz = d.marco?.dados || {};
  const nome = (s) => estado.motor.time.find((t) => t.slug === s)?.nome || s;
  const item = (rot, v) => (v ? `<div><dt>${rot}</dt><dd>${esc(v)}</dd></div>` : "");
  const P = d.plano?.dados;
  casca(`<section class="heroi rd-heroi"><div class="kick">Ciclo anterior · guardado em ${dataLonga(c.guardado_em)}</div>
      <h1>${esc(c.empresa || "A sua empresa")}<br><span>como estava neste ciclo.</span></h1>
      <p>${[c.comecar_em && `Começar feito em ${dataLonga(c.comecar_em)}`, `${c.rodadas_fechadas} rodada(s) fechada(s)`, d.time?.length && `time: ${d.time.map((t) => nome(t.agente)).join(", ")}`].filter(Boolean).map(esc).join(" · ")}</p>
      <a class="btn sec peq" href="/comecar" data-ir>Voltar para Minha empresa</a></section>
    <div class="ci-grade">
      <section class="cartao"><span class="kick">O ponto de partida</span><dl class="ci-dl">
        ${item("O problema que mais custava", [mz.dor, mz.dor_numero].filter(Boolean).join(" · "))}${item("A tarefa que mais piorava", mz.processo)}
        ${item("Por onde começou", mz.escopo)}${item("A reunião semanal", [mz.reuniao_dia, mz.reuniao_hora, mz.reuniao_quem].filter(Boolean).join(" · "))}
        ${item("Diagnóstico da Excelência", mz.diagnostico_total != null ? `nota ${mz.diagnostico_total}/100${mz.diagnostico_estagio ? ` · ${mz.diagnostico_estagio}` : ""}` : "")}</dl></section>
      ${P ? `<section class="cartao"><span class="kick">O plano de 90 dias ${d.plano.aprovado_em ? `· aprovado em ${dataLonga(d.plano.aprovado_em)}` : "· não aprovado"}</span>
        <h3 class="ci-h">${esc(P.manchete)}</h3>${P.meta ? `<p class="ci-meta">${esc(P.meta)}</p>` : ""}
        <ol class="ci-sems">${P.semanas.filter((s) => s.acoes.length).map((s) => `<li><b>Semana ${s.semana}</b>${s.foco ? ` · ${esc(s.foco)}` : ""}<ul>${s.acoes.map((a) => `<li>${esc(a.texto)}${a.quem ? ` <small>(${esc(a.quem)})</small>` : ""}</li>`).join("")}</ul></li>`).join("")}</ol></section>` : ""}
      ${d.rodadas?.length ? `<section class="cartao"><span class="kick">As rodadas da semana</span>
        ${d.rodadas.slice().reverse().map((r) => `<details class="ci-rod"><summary><b>Semana de ${r.semana.split("-").reverse().join("/")}</b><small>${r.estado === "fechada" ? "fechada" : "não fechada"}${r.prioridade ? ` · prioridade: ${esc(r.prioridade)}` : ""}</small></summary>
          ${r.resumo ? `<p class="ci-txt">${esc(r.resumo)}</p>` : ""}
          ${r.entregas.filter((e) => e.agente !== "shepherd").map((e) => `<details class="ci-ent"><summary>A entrega da ${esc(nome(e.agente))}</summary><p class="ci-txt">${textoIA(e.texto)}</p></details>`).join("")}</details>`).join("")}</section>` : ""}
      ${d.entrevista?.length ? `<section class="cartao"><details class="ci-rod"><summary><b>A entrevista do Começar</b><small>${d.entrevista.length} mensagens</small></summary>
        ${d.entrevista.map((m) => `<p class="ci-fala ${m.papel === "dono" ? "eu" : ""}"><b>${m.papel === "dono" ? "Você" : "Shepherd"}:</b> ${m.papel === "dono" ? esc(m.texto) : textoIA(m.texto)}</p>`).join("")}</details></section>` : ""}
    </div>`, "comecar");
}

// ---------- O Plano da Excelência (os 90 dias) ----------
// Depois do Começar, o Shepherd consulta as ovelhas e monta o caminho semana a semana.
// O dono lê, ajusta conversando com o Shepherd (escrevendo ou falando) e aprova.
const FAZ_PLANO = {
  "aurora-rotina": ["Lendo o que você contou", "Escolhendo as tarefas do dia a dia", "Marcando quem faz e até quando"],
  "mimosa-equipe": ["Olhando quem é quem", "Pensando em como ouvir a equipe", "Marcando as conversas"],
  "clara-cliente": ["Pensando no seu cliente", "Montando como ouvir os clientes", "Marcando as primeiras respostas"],
  "firmina-acoes": ["Olhando os combinados", "Juntando o que ficou sem dono", "Marcando prazo e responsável"],
  "dolly-padrao": ["Olhando a tarefa que mais piora", "Escrevendo o passo a passo", "Marcando quem treina quem"],
  "lupita-auditoria": ["Pensando no que conferir", "Escolhendo os dias da conferência", "Marcando como provar"],
  "estrela-meta": ["Olhando o número do problema", "Pensando em como medir", "Pondo a meta no quadro"],
};
// O Shepherd costura as partes: as frases andam para a frente (não voltam ao começo) e citam as ovelhas.
const COSTURA = ["Lendo as sete partes", "Juntando o que se repete", "Cortando o que sobra",
  ...["Aurora", "Mimosa", "Clara", "Firmina", "Dolly", "Lupita", "Estrela"].map((n) => `Encaixando as ações da ${n}`),
  "Vendo se ninguém ficou com coisa demais", "Distribuindo nas 13 semanas", "Conferindo quem faz e até quando"];
const COSTURA_FIM = ["Revisando o plano inteiro", "Deixando as frases bem claras", "Conferindo os prazos de novo", "Falta pouco"];
const listaDeNomes = (ns) => (ns.length <= 1 ? ns.join("") : `${ns.slice(0, -1).join(", ")} e ${ns[ns.length - 1]}`);
function fraseDoShepherd(faltam, passo) {
  if (faltam.length) {
    if (faltam.length > 3) return passo % 2 ? "Acompanhando as ovelhas" : "Lendo as partes que chegaram";
    return `Esperando ${listaDeNomes(faltam.map((s) => "a " + ovelha(s).nome))}`;
  }
  const k = Math.floor((passo - (planoPreparando.costuraDesde ?? passo)) / 2); // cada frase fica uns 5 segundos
  return k < COSTURA.length ? COSTURA[k] : COSTURA_FIM[(k - COSTURA.length) % COSTURA_FIM.length];
}

async function telaPlano() {
  await carregaRebanho();
  if (!estado.motor.marco.feito) return telaAntesDoComecar("plano");
  plano(await api("/api/plano"));
}

function plano(P, opcoes = {}) {
  if (P.estado === "preparando") return planoPreparando(P);
  planoPreparando.desde = planoPreparando.costuraDesde = null;
  if (P.estado === "pronto" || P.estado === "aprovado") return planoPronto(P, opcoes);
  planoComeco(P);
}

function planoComeco(P) {
  casca(`<section class="heroi rd-heroi pl-heroi"><div class="kick">Plano da Excelência · 90 dias</div>
    <h1>O caminho dos próximos 90 dias,<br><span>semana a semana.</span></h1>
    <p>O Shepherd pergunta a cada ovelha o que ela faria na sua empresa e junta tudo num plano só: poucas ações por semana, cada uma com quem faz, até quando e como você sabe que foi feito. Você lê, ajusta conversando com ele e aprova.</p>
    ${P.erro ? `<p class="pl-erro">${esc(P.erro)}</p>` : ""}
    ${P.ia ? `<button class="btn" id="pl-monta">${P.erro ? "Tentar de novo" : "Montar o meu plano"} ${I.seta}</button>`
      : `<p class="pl-erro">O plano é montado pelo Shepherd com a API do Claude, que não está ligada neste portal. Siga pela rodada da semana.</p><a class="btn" href="/rodada" data-ir>Ir para a rodada da semana ${I.seta}</a>`}
  </section>`, "plano");
  if ($("#pl-monta")) $("#pl-monta").onclick = async (e) => {
    e.currentTarget.disabled = true;
    try { plano(await api("/api/plano", { method: "POST" })); } catch (err) { aviso(err.message); e.currentTarget.disabled = false; }
  };
}

function planoPreparando(P) {
  // As sete participam ao mesmo tempo: cada uma escreve as suas semanas.
  const ovs = P.fases.map((f) => f.ovelha);
  const todas = [...ovs, "shepherd"];
  const estadoDe = (s) => P.partes?.[s]?.estado;
  const prontas = ovs.filter((s) => estadoDe(s)).length;
  const desde = (planoPreparando.desde ??= Date.now());
  const tempo = Math.min(0.92, (Date.now() - desde) / 120000);
  const pct = Math.round(Math.max(prontas / todas.length, tempo) * 100);
  const passo = planoPreparando.passo || 0;
  const faltam = ovs.filter((s) => !estadoDe(s));
  if (faltam.length) planoPreparando.costuraDesde = null;
  else planoPreparando.costuraDesde ??= passo;
  const cartao = (s) => {
    const t = ovelha(s), e = estadoDe(s);
    const espera = s === "shepherd" && prontas < ovs.length;
    const frase = e === "pronta" ? "Parte pronta!" : e === "erro" ? "O Shepherd cobre esta parte" : (s === "shepherd" ? fraseDoShepherd(faltam, passo) : FAZ_PLANO[s][passo % FAZ_PLANO[s].length]) + "…";
    return `<div class="es-ov ${e === "pronta" ? "ok" : e === "erro" ? "aguarda" : espera ? "aguarda" : "trab"}" style="--c:${t.cor};--t:${t.tom}">
      <div class="es-av"><img src="/img/${t.imagem}" alt=""><span class="es-ok">${I.check}</span></div>
      <b>${esc(t.nome)}</b><small class="es-faz">${frase}</small></div>`;
  };
  const html = `<div class="es-pasto">${todas.map(cartao).join("")}</div>
    <div class="es-barra"><i style="width:${pct}%"></i></div>
    <p class="es-conta">${prontas ? `${prontas} de ${ovs.length} ovelhas já mandaram a sua parte` : "As ovelhas estão começando…"}</p>`;
  if ($("#espera.pl-espera")) $("#espera").innerHTML = html;
  else casca(`<section class="heroi rd-heroi es-heroi"><div class="kick">Plano da Excelência · 90 dias</div>
    <h1>O Shepherd está montando<br><span>o seu plano.</span></h1>
    <p>As sete ovelhas estão trabalhando ao mesmo tempo, cada uma escrevendo as suas semanas: Aurora, Mimosa, Clara, Firmina, Dolly, Lupita e Estrela, nessa ordem. Depois o Shepherd junta tudo em 13 semanas, e cada ação fica com a ovelha que vai acompanhá-la. Costuma levar uns dois minutos. Pode fechar a página: fica tudo guardado${P.avisa ? ", e avisamos por e-mail quando ficar pronto" : ""}.</p>
    <div id="espera" class="es pl-espera">${html}</div>${videoPratica()}</section>`, "plano");
  clearTimeout(planoPreparando.t);
  planoPreparando.t = setTimeout(async () => {
    if (location.pathname !== "/plano") { planoPreparando.desde = null; return; }
    planoPreparando.passo = passo + 1;
    try {
      const N = await api("/api/plano");
      if (N.estado !== "preparando") { await carregaRebanho(true); return plano(N); }
      planoPreparando(N);
    } catch { planoPreparando(P); }
  }, 2500);
}

// Uma ação do plano. Com o plano aprovado, a bolinha marca como feita (e desmarca);
// a ação que passou do prazo sem ser feita fica em vermelho, com a marca "atrasada".
const tagOvelha = (slug) => { const o = ovelha(slug); return o ? `<span class="pl-ov" style="--c:${o.cor};--t:${o.tom}" title="Quem acompanha na rodada"><img src="/img/${o.imagem}" alt="">${esc(o.nome)}</span>` : ""; };
function itemAcao(a, { marcavel = false, ovelhaTag = "" } = {}) {
  const feito = a.estado === "feito";
  const meta = [ovelhaTag, a.quem && `<span>${I.pessoa}${esc(a.quem)}</span>`, a.ate && `<span>${I.relogio}${esc(a.ate)}</span>`, a.prova && `<span>${I.check}${esc(a.prova)}</span>`,
    a.estado === "em_parte" && `<span class="ac-tag parte">em parte</span>`, a.estado === "nao" && !a.atrasada && `<span class="ac-tag atraso">não feito</span>`, a.atrasada && `<span class="ac-tag atraso">atrasada</span>`].filter(Boolean).join("");
  const bola = marcavel
    ? `<button type="button" class="pl-bola" data-acao="${esc(a.id)}" data-feito="${feito ? 1 : 0}" title="${feito ? "Desmarcar" : "Marcar como feito"}" aria-label="${feito ? "Desmarcar" : "Marcar como feito"}" aria-pressed="${feito}">${I.check}</button>`
    : `<button type="button" class="pl-bola trava" data-trava title="Aprove o plano para marcar" aria-label="Aprove o plano para marcar">${I.check}</button>`;
  return `<li class="ac${feito ? " feito" : ""}${a.atrasada ? " atrasada" : ""}" data-ac="${esc(a.id)}">${bola}<div><p>${esc(a.texto)}</p><div class="pl-meta">${meta}</div></div></li>`;
}
// A ação numa linha só: o título curto, quem e o dia. O texto inteiro e a prova abrem com um toque.
// Plano antigo, sem o título curto (enquanto a IA não escreve): o começo do texto, até a primeira pausa.
const tituloDe = (a) => {
  if (a.curto) return a.curto;
  const t = String(a.texto || "").split(/\s[(:–-]\s?|,\s|;\s/)[0].trim(), w = t.split(/\s+/);
  return w.length > 7 ? w.slice(0, 6).join(" ") + "…" : t;
};
const DIAS = { segunda: "seg", terça: "ter", terca: "ter", quarta: "qua", quinta: "qui", sexta: "sex", sábado: "sáb", sabado: "sáb", domingo: "dom" };
const diaCurto = (ate) => {
  const t = String(ate || "").toLowerCase();
  if (!t) return "";
  if (/todo dia|todos os dias|diariamente/.test(t)) { const h = t.match(/\b\d{1,2}h\d{0,2}\b/); return `todo dia${h ? " " + h[0] : ""}`; }
  // "de quarta, 09/12, a sexta, 11/12": o prazo é o último dia.
  const ds = [...t.matchAll(/(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?,?\s*(\d{2}\/\d{2})?/g)].pop();
  if (ds) return `${DIAS[ds[1]]}${ds[2] ? " " + ds[2] : ""}`;
  const d = t.match(/\d{2}\/\d{2}/);
  return d ? d[0] : t.split(/\s+/).slice(0, 3).join(" ");
};
const quemCurto = (quem) => {
  const ns = String(quem || "").split(/,\s*|\s+e\s+/).map((x) => x.trim()).filter(Boolean);
  return ns.length > 1 ? `${ns[0]} +${ns.length - 1}` : ns[0] || "";
};
function itemCurto(a, { marcavel = false, outra = null } = {}) {
  const feito = a.estado === "feito";
  const bola = marcavel
    ? `<button type="button" class="pl-bola" data-acao="${esc(a.id)}" data-feito="${feito ? 1 : 0}" title="${feito ? "Desmarcar" : "Marcar como feito"}" aria-label="${feito ? "Desmarcar" : "Marcar como feito"}" aria-pressed="${feito}">${I.check}</button>`
    : `<button type="button" class="pl-bola trava" data-trava title="Aprove o plano para marcar" aria-label="Aprove o plano para marcar">${I.check}</button>`;
  const tag = a.atrasada ? `<span class="ac-tag atraso">atrasada</span>` : a.estado === "em_parte" ? `<span class="ac-tag parte">em parte</span>` : "";
  return `<li class="ac ac-curto${feito ? " feito" : ""}${a.atrasada ? " atrasada" : ""}" data-ac="${esc(a.id)}">${bola}<div>
    <button type="button" class="ac-linha" aria-expanded="false">${outra ? `<img class="ac-ov" src="/img/${outra.imagem}" alt="${esc(outra.nome)}" title="${esc(outra.nome)} acompanha esta ação" style="--t:${outra.tom}">` : ""}<p>${esc(tituloDe(a))}</p>${tag}
      ${a.quem ? `<span class="ac-quem" title="${esc(a.quem)}">${esc(quemCurto(a.quem))}</span>` : ""}${a.ate ? `<span class="ac-dia" title="${esc(a.ate)}">${esc(diaCurto(a.ate))}</span>` : ""}<i class="ac-seta" aria-hidden="true">›</i></button>
    <div class="ac-mais" hidden><p>${esc(a.texto)}</p><div class="pl-meta">${a.quem ? `<span>${I.pessoa}${esc(a.quem)}</span>` : ""}${a.ate ? `<span>${I.relogio}${esc(a.ate)}</span>` : ""}${a.prova ? `<span>${I.check}Prova: ${esc(a.prova)}</span>` : ""}</div></div>
  </div></li>`;
}
const ligaCurtos = (raiz = document) => $$(".ac-linha", raiz).forEach((b) => (b.onclick = () => {
  const mais = b.nextElementSibling, abre = mais.hidden;
  mais.hidden = !abre; b.setAttribute("aria-expanded", abre); b.closest("li").classList.toggle("aberto", abre);
}));

// Liga as bolinhas: marca no servidor e redesenha só o item (a tela não pula).
function ligaAcoes(raiz = document, aoMudar = null) {
  ligaCurtos(raiz);
  // Antes de aprovar, a bolinha explica por que ainda não marca.
  $$("[data-trava]", raiz).forEach((b) => (b.onclick = () => {
    aviso("Aprove o plano para começar a marcar as ações como feitas.");
    const ap = $("#pl-aprova");
    if (ap) { ap.scrollIntoView({ behavior: "smooth", block: "center" }); ap.classList.add("pl-pisca"); setTimeout(() => ap.classList.remove("pl-pisca"), 1800); }
  }));
  $$("[data-acao]", raiz).forEach((b) => (b.onclick = async () => {
    const marcar = b.dataset.feito !== "1";
    b.disabled = true;
    try {
      const P = await api("/api/plano/acao", { method: "POST", body: { id: b.dataset.acao, feito: marcar } });
      const a = P.foco_acao || P.plano.semanas.flatMap((s) => s.acoes).find((x) => x.id === b.dataset.acao);
      $$(`li[data-ac="${b.dataset.acao}"]`).forEach((li) => {
        const novo = document.createElement("template");
        novo.innerHTML = li.classList.contains("ac-curto") ? itemCurto(a, { marcavel: true }) : itemAcao(a, { marcavel: true, ovelhaTag: li.querySelector(".pl-ov")?.outerHTML || "" });
        li.replaceWith(novo.content.firstElementChild);
      });
      ligaAcoes(document, aoMudar);
      if (marcar) aviso("Marcado como feito.");
      aoMudar?.(P);
    } catch (e) { aviso(e.message); b.disabled = false; }
  }));
}

// O progresso do plano. O número vai num selo ao lado do "Aprovado"; o andamento de cada ovelha
// enche o trecho dela na linha do tempo (não há uma segunda barra competindo com a linha).
// atrasadas: as que passaram do prazo e ainda não foram feitas.
const contaAcoes = (semanas) => {
  const todas = semanas.flatMap((s) => s.acoes), feitas = todas.filter((a) => a.estado === "feito").length;
  const atrasadas = todas.filter((a) => a.atrasada && a.estado !== "feito").length;
  return { feitas, atrasadas, total: todas.length, pct: todas.length ? Math.round((feitas / todas.length) * 100) : 0 };
};
const semanasDaFase = (S, f) => S.semanas.filter((s) => s.semana >= f.de && s.semana <= f.ate);
const nAtrasadas = (n) => `${n} ${n === 1 ? "atrasada" : "atrasadas"}`;
function seloProgresso(S) {
  const { feitas, atrasadas, total, pct } = contaAcoes(S.semanas);
  return `<span class="pl-prog" id="pl-prog" title="Ações do plano marcadas como feitas"><b>${pct}%</b> · ${feitas} de ${total} ${total === 1 ? "feita" : "feitas"}${atrasadas ? ` · <span class="pl-prog-atr">${nAtrasadas(atrasadas)}</span>` : ""}</span>`;
}
// O que a fase de uma ovelha mostra do andamento: no cabeçalho dela, no selo de "ações feitas" e na
// dica da linha do tempo. Antes de aprovar, só quantas ações ela tem.
function andamentoFase(P, f) {
  const c = contaAcoes(semanasDaFase(P.plano, f)), nome = ovelha(f.ovelha).nome;
  if (P.estado !== "aprovado") return { c, conta: `${c.total} ${c.total === 1 ? "ação" : "ações"}`, ok: "", dica: "" };
  const conta = `${c.feitas} de ${c.total} ${c.total === 1 ? "feita" : "feitas"}${c.atrasadas ? ` · <span class="pl-atr">${nAtrasadas(c.atrasadas)}</span>` : ""}`;
  // Ações feitas não querem dizer que a ovelha pegou: a próxima só entra com duas semanas seguidas com prova.
  const ok = c.total && c.feitas === c.total ? `<span class="pl-fase-ok" title="A próxima ovelha entra quando houver duas semanas seguidas com prova.">${I.check} ações feitas · <small>falta a prova</small></span>` : "";
  const dica = !c.total ? `${nome}: sem ações` : c.feitas === 0 && !c.atrasadas && P.semana_atual < f.de ? `${nome}: ainda não começou`
    : `${nome}: ${c.feitas} de ${c.total} ${c.total === 1 ? "feita" : "feitas"}${c.atrasadas ? ` · ${nAtrasadas(c.atrasadas)}` : ""}`;
  return { c, conta, ok, dica };
}
// Atualiza o selo e o andamento de cada ovelha, sem redesenhar a tela.
function atualizaProgresso(P) {
  const selo = $("#pl-prog");
  if (selo) selo.outerHTML = seloProgresso(P.plano);
  P.fases.forEach((f) => {
    const a = andamentoFase(P, f), tr = $(`.pl-tr[data-fase="${f.ovelha}"]`);
    if (tr) { tr.dataset.dica = a.dica; const em = $("em", tr); if (em) em.style.width = `${a.c.pct}%`; }
    const conta = $(`[data-conta="${f.ovelha}"]`), ok = $(`[data-ok="${f.ovelha}"]`);
    if (conta) conta.innerHTML = a.conta;
    if (ok) ok.innerHTML = a.ok;
  });
}
const semanasDe = (f) => (f.de === f.ate ? `Semana ${f.de}` : f.ate === f.de + 1 ? `Semanas ${f.de} e ${f.ate}` : `Semanas ${f.de} a ${f.ate}`);

function planoPronto(P, { esperando = false, ultimo = null } = {}) {
  const y = $("#pl-msgs") ? window.scrollY : null;
  const S = P.plano;
  const atual = P.semana_atual;
  const faseAtual = P.fases.find((f) => atual >= f.de && atual <= f.ate) || P.fases[0];
  const sh = ovelha("shepherd");
  const meta = (a) => [a.quem && `<span>${I.pessoa}${esc(a.quem)}</span>`, a.ate && `<span>${I.relogio}${esc(a.ate)}</span>`, a.prova && `<span>${I.check}${esc(a.prova)}</span>`].filter(Boolean).join("");
  const quemAcompanha = (a, s) => {
    const o = ovelha(a.ovelha || s.ovelha);
    return o ? `<span class="pl-ov" style="--c:${o.cor};--t:${o.tom}" title="Quem acompanha na rodada"><img src="/img/${o.imagem}" alt="">${esc(o.nome)}</span>` : "";
  };
  const semana = (s) => `<article class="pl-sem ${s.semana === atual ? "agora" : ""}" id="sem-${s.semana}">
      <header><b>Semana ${s.semana}</b><span class="pl-data">${s.inicio_br}</span>${s.semana === atual ? '<span class="pl-tag">esta semana</span>' : ""}${s.foco ? `<em>${esc(s.foco)}</em>` : ""}</header>
      ${s.acoes.length ? `<ul class="ov-plano-l curto">${s.acoes.map((a) => itemCurto(a, { marcavel: P.estado === "aprovado", outra: (a.ovelha || s.ovelha) !== s.ovelha ? ovelha(a.ovelha) : null })).join("")}</ul>` : '<p class="pl-vazia">Semana de folga: só a reunião semanal.</p>'}
    </article>`;
  const fase = (f) => {
    const t = ovelha(f.ovelha), sems = S.semanas.filter((s) => s.semana >= f.de && s.semana <= f.ate);
    const and = andamentoFase(P, f);
    return `<details class="pl-fase" style="--c:${t.cor};--t:${t.tom}" ${f === faseAtual ? "open" : ""}>
      <summary>${avatarDe(f.ovelha)}<div><b>${esc(f.nome)} · ${esc(f.engrenagem)}<span data-ok="${f.ovelha}">${and.ok}</span></b><small>${semanasDe(f)} · ${f.inicio_br} a ${f.fim_br} · <span data-conta="${f.ovelha}">${and.conta}</span></small>${f.foco ? `<strong class="pl-foco">${esc(f.foco)}</strong>` : ""}${f.objetivo ? `<span>${esc(f.objetivo)}</span>` : ""}</div><i class="pl-seta">${I.baixo}</i></summary>
      <div class="pl-sems">${sems.map(semana).join("")}</div>
      ${f.acompanha ? `<p class="pl-pega"><b>Depois, a ${esc(f.nome)} segue conferindo:</b> ${esc(f.acompanha)}</p>` : ""}
      ${f.pega_quando ? `<p class="pl-pega"><b>Quando a ${esc(f.nome)} pegou:</b> ${esc(f.pega_quando)}</p>` : ""}
    </details>`;
  };
  const linha = `<div class="pl-linha${P.estado === "aprovado" ? " com-prog" : ""}">${P.fases.map((f) => {
      const t = ovelha(f.ovelha), agora = f === faseAtual && atual >= 1;
      const and = andamentoFase(P, f), enche = P.estado === "aprovado" ? `<em style="width:${and.c.pct}%"></em>` : "";
      return `<div class="pl-tr ${agora ? "agora" : ""}" data-fase="${f.ovelha}"${and.dica ? ` data-dica="${esc(and.dica)}"` : ""} style="--c:${t.cor};--t:${t.tom};flex:${f.ate - f.de + 1}"><i>${enche}</i><b>${esc(f.nome)}</b><small>${f.inicio_br}</small></div>`;
    }).join("")}</div>`;
  // A mensagem nova do Shepherd aparece sendo escrita, como numa conversa: a resposta a um ajuste
  // e, na primeira vez que o plano aparece neste navegador, a abertura dele.
  const n = P.conversa.length, vistoKey = `rebanho-plano-visto:${P.plano.manchete || ""}`;
  if (!esperando && !ultimo && n === 1 && P.conversa[0].papel === "shepherd" && localStorage.getItem("rebanho-plano-visto") !== vistoKey) {
    ultimo = "abertura";
    localStorage.setItem("rebanho-plano-visto", vistoKey);
  }
  const escreve = !esperando && ultimo && P.conversa[n - 1]?.papel === "shepherd";
  const bolha = (m, i) => m.papel === "dono"
    ? `<div class="rd-m eu en-eu"><div class="b">${esc(m.texto)}</div></div>`
    : `<div class="rd-m" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${escreve && i === n - 1 ? `<span class="tx" data-texto="${esc(m.texto)}"${ultimo === true ? " data-rapido" : ""}></span>` : textoIA(m.texto)}${m.mudou ? '<span class="tg pl-mudou">plano atualizado</span>' : ""}</div></div>`;
  const digitando = esperando ? `<div class="rd-m rd-digitando" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><span class="rd-dig"><i></i><i></i><i></i></span><small class="pl-demora">Se for mudar o plano, leva uns 30 segundos.</small></div></div>` : "";
  const aprovado = P.estado === "aprovado";
  const aprovadoEm = aprovado && P.aprovado_em ? new Date(P.aprovado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "";
  casca(`<section class="heroi rd-heroi pl-heroi"><div class="kick">Plano da Excelência · 90 dias · ${P.inicio_br} a ${P.fim_br}</div>
      <h1>${esc(S.manchete)}</h1>
      ${S.meta ? `<p class="pl-alvo">${I.alvo}<span>${esc(S.meta)}</span></p>` : ""}
      <div class="pl-acoes">${aprovado
        ? `<span class="pl-ok">${I.check} Aprovado${aprovadoEm ? ` em ${aprovadoEm}` : ""}</span>${seloProgresso(S)}<a class="btn" href="/rodada" data-ir>Ir para a rodada da semana ${I.seta}</a>`
        : `<button class="btn" id="pl-aprova" ${esperando ? "disabled" : ""}>${I.check} Aprovar o plano</button><a class="btn sec" href="#pl-ajuste" id="pl-vai">Ajustar com o Shepherd</a>`}</div>
      ${linha}
    </section>
    <div class="pl-grade">
      <div class="pl-col">
        ${P.fases.map(fase).join("")}
        <p class="pl-nota" title="A próxima ovelha só entra quando a anterior pegou: duas semanas seguidas com prova. Quem já entrou não sai: continua acompanhando o que montou.">As datas são previsões: a próxima ovelha entra quando a anterior pegar.</p>
      </div>
      <aside class="pl-lado" id="pl-ajuste">
        <div class="cartao pl-chat"><span class="kick">Ajustar com o Shepherd</span>
          <p class="pl-dica">Peça do seu jeito: "a Marina entra de férias em janeiro", "quero começar pela equipe", "por que isso vem antes?".</p>
          <div class="rd-msgs pl-msgs" id="pl-msgs">${P.conversa.map(bolha).join("")}${digitando}</div>
          <form class="rd-texto" id="pl-form"><textarea rows="2" maxlength="4000" placeholder="${window.SpeechRecognition || window.webkitSpeechRecognition ? "Escreva aqui, ou toque no microfone e fale" : "Escreva aqui"}" ${esperando ? "disabled" : ""}></textarea>
            <div class="rd-linha"><span></span><button class="btn peq" type="submit" ${esperando ? "disabled" : ""}>Enviar ${I.enviar}</button></div></form>
          <p class="pl-refaz-linha">Prefere outro caminho? <button type="button" class="pl-refaz" id="pl-refaz">Montar o plano de novo do zero</button></p>
        </div>
      </aside>
    </div>`, "plano");
  const msgs = $("#pl-msgs");
  msgs.scrollTop = msgs.scrollHeight;
  msgs.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", () => (msgs.scrollTop = msgs.scrollHeight), { once: true }));
  if (y != null) window.scrollTo(0, y);
  if (ultimo === true) $(".pl-chat").scrollIntoView({ block: "nearest" });
  if (escreve) escreveUltima(msgs);
  // Ao marcar ou desmarcar, o progresso (no topo e em cada ovelha) acompanha, sem redesenhar a tela.
  ligaAcoes(document, (N) => { if (N?.plano) { P.plano = N.plano; atualizaProgresso(P); } });
  if ($("#pl-vai")) $("#pl-vai").onclick = (e) => { e.preventDefault(); $("#pl-ajuste").scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => $("#pl-form textarea")?.focus({ preventScroll: true }), 400); };
  if (esperando) return;
  if ($("#pl-aprova")) $("#pl-aprova").onclick = async (e) => {
    e.currentTarget.disabled = true;
    try { const N = await api("/api/plano/aprovar", { method: "POST" }); await carregaRebanho(true); aviso("Plano aprovado. Toda segunda, a rodada confere o que foi feito."); plano(N); window.scrollTo(0, 0); }
    catch (err) { aviso(err.message); e.currentTarget.disabled = false; }
  };
  $("#pl-refaz").onclick = async () => {
    if (!confirm("Montar o plano de novo, do zero? O plano atual e esta conversa serão substituídos.")) return;
    try { plano(await api("/api/plano", { method: "POST" })); window.scrollTo(0, 0); } catch (err) { aviso(err.message); }
  };
  const f = $("#pl-form"), ta = $("textarea", f);
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = ta.value.trim();
    if (!v) return aviso("Escreva ou fale o que quer mudar.");
    P.conversa.push({ papel: "dono", texto: v });
    planoPronto(P, { esperando: true });
    try {
      const N = await api("/api/plano/ajuste", { method: "POST", body: { texto: v } });
      if (N.conversa.at(-1)?.mudou) aviso("O Shepherd atualizou o plano.");
      plano(N, { ultimo: true });
    } catch (err) {
      aviso(err.message);
      P.conversa.pop();
      planoPronto(P);
      $("#pl-form textarea").value = v;
    }
  };
}

// ---------- A entrevista do Shepherd (o Começar em conversa) ----------
// O dono conta como está a empresa, escrevendo ou falando; ao lado, vê o que o Shepherd já anotou.
async function telaEntrevista() {
  const [E, C] = await Promise.all([api("/api/entrevista"), api("/api/ciclos").catch(() => ({ ciclos: [] }))]);
  if (!E.ia) return ir("/comecar?formulario", true);
  estado.cicloAnterior = C.ciclos[0] || null;
  entrevista(E);
}

// O Shepherd "escreve" a mensagem nova, como numa conversa: primeiro os três pontinhos, depois o
// texto aparecendo. Vale para a abertura (só na primeira vez neste navegador) e para cada resposta nova.
function escreveUltima(msgs) {
  const tx = msgs.querySelector(".rd-m:last-child .tx[data-texto]");
  if (!tx) return;
  const bruto = tx.dataset.texto, texto = semMarcas(bruto), espera = "rapido" in tx.dataset ? 120 : 900; // na resposta, os pontinhos já apareceram enquanto ele pensava
  delete tx.dataset.texto;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { tx.innerHTML = textoIA(bruto); return; }
  tx.innerHTML = '<span class="rd-dig"><i></i><i></i><i></i></span>';
  msgs.scrollTop = msgs.scrollHeight;
  let i = 0, fim = false;
  const passo = Math.max(1, Math.round(texto.length / 160)); // textos longos andam mais rápido (uns 3 segundos no máximo)
  const termina = () => { fim = true; tx.innerHTML = textoIA(bruto); msgs.scrollTop = msgs.scrollHeight; };
  tx.closest(".b").addEventListener("click", termina, { once: true });
  setTimeout(() => {
    if (fim) return;
    const t = setInterval(() => {
      if (fim || !tx.isConnected) return clearInterval(t);
      i = Math.min(texto.length, i + passo);
      tx.textContent = texto.slice(0, i);
      msgs.scrollTop = msgs.scrollHeight;
      if (i >= texto.length) { clearInterval(t); termina(); }
    }, 18);
  }, espera);
}

// O Shepherd escreve texto simples; se vier marcação (**negrito**), ela não aparece crua.
const semMarcas = (t) => String(t).replace(/^#+\s*/gm, "").replace(/^[-*]\s+/gm, "• ").replace(/\*\*/g, "");

// Respostas de um toque, pela pergunta que o Shepherd acabou de fazer.
function atalhosDaEntrevista(ultima, pedeDiag) {
  if (ultima?.papel !== "shepherd" || pedeDiag) return "";
  const t = semMarcas(ultima.texto).toLowerCase(), at = [];
  if (/por onde|empresa inteira|uma loja|uma área/.test(t)) at.push(["A empresa inteira"], ["Uma loja ou unidade", "Começar pela loja "], ["Uma área", "Começar pela área de "]);
  else if (/reuni/.test(t)) at.push(...["Segunda", "Terça", "Quarta", "Quinta", "Sexta"].map((d) => [d, `${d}, às `]), ["Ainda não temos reunião"]);
  if (/quanto|número|custa|tarefa|o que prometem|promessa/.test(t)) at.push(["Não sei ainda"]);
  if (!at.length) return "";
  return `<div class="en-ats">${at.map(([r, v]) => `<button type="button" class="en-at" data-en-at="${esc(v || r)}">${esc(r)}</button>`).join("")}</div>`;
}

function entrevista(E, { esperando = false, escreve = false } = {}) {
  const sh = ovelha("shepherd");
  // Primeira vez nesta tela: a abertura do Shepherd aparece sendo escrita.
  if (!escreve && !E.feito && E.mensagens.length === 1 && E.mensagens[0].papel === "shepherd" && !localStorage.getItem("rebanho-ola-visto")) {
    escreve = true;
    localStorage.setItem("rebanho-ola-visto", "1");
  }
  const obrig = E.assuntos.filter((a) => !a.opcional), feitos = obrig.filter((a) => a.feito).length;
  const novaDoShepherd = escreve && !esperando && E.mensagens[E.mensagens.length - 1]?.papel === "shepherd";
  const bolha = (m, i) => m.papel === "dono"
    ? `<div class="rd-m eu en-eu"><div class="b">${esc(m.texto)}${m.diagnostico ? '<span class="tg">relatório do Diagnóstico</span>' : ""}</div></div>`
    : `<div class="rd-m" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${novaDoShepherd && i === E.mensagens.length - 1 ? `<span class="tx" data-texto="${esc(m.texto)}"${escreve === "resposta" ? " data-rapido" : ""}></span>` : textoIA(m.texto)}</div></div>`;
  const ultima = E.mensagens[E.mensagens.length - 1];
  const pedeDiag = !E.feito && ultima?.papel === "shepherd" && ultima.pede_diagnostico;
  const digitando = esperando ? `<div class="rd-m rd-digitando" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><span class="rd-dig"><i></i><i></i><i></i></span></div></div>` : "";
  const lado = `<div class="cartao en-sabe"><span class="kick">O que o Shepherd já sabe</span>
      <div class="en-prog"><i style="width:${Math.round((feitos / obrig.length) * 100)}%"></i></div>
      <p class="en-conta">${feitos} de ${obrig.length} assuntos</p>
      <ul>${E.assuntos.map((a) => `<li class="${a.feito ? "ok" : ""}"><span class="en-ck">${a.feito ? I.check : ""}</span><div><b>${esc(a.titulo)}</b>${a.resumo ? `<small>${esc(a.resumo)}</small>` : ""}</div></li>`).join("")}</ul></div>
    ${E.feito && !estado.cicloAnterior ? "" : `<div class="en-atalhos">
      ${E.feito ? "" : `<a class="en-atalho" href="/comecar?formulario" data-ir><span class="ic">${I.formulario}</span><span><b>Prefiro um formulário</b><small>As perguntas numa página só</small></span>${I.seta}</a>`}
      ${estado.cicloAnterior ? `<a class="en-atalho" href="/ciclos/${estado.cicloAnterior.id}" data-ir><span class="ic">${I.relogio}</span><span><b>O ciclo anterior</b><small>Guardado em ${dataLonga(estado.cicloAnterior.guardado_em)}</small></span>${I.seta}</a>` : ""}
    </div>`}`;
  // Ao redesenhar no meio da conversa, a página fica onde estava (sem voltar para o topo).
  const y = $("#msgs.en-msgs") ? window.scrollY : null;
  casca(`<section class="heroi rd-heroi en-heroi"><div class="kick">Começar · uns 10 minutos</div>
    <h1>Conte ao Shepherd<br><span>como está a sua empresa.</span></h1>
    <p>Escreva ou fale. Dá para parar e voltar depois.</p>${linkBoasVindas}</section>
    <div class="rd-grade">
      <div class="rd-chat"><div class="rd-msgs en-msgs" id="msgs">${E.mensagens.map(bolha).join("")}${digitando}</div><div class="rd-resp" id="resp"></div></div>
      <div class="rd-lado">${lado}</div>
    </div>`, "comecar");
  const msgs = $("#msgs"), resp = $("#resp");
  // Rola para a última mensagem depois de montar a caixa de resposta (que encolhe a conversa) e quando os avatares carregam.
  const fim = () => {
    if (y != null) {
      window.scrollTo(0, y);
      encaixaChat();
    }
    msgs.scrollTop = msgs.scrollHeight;
  };
  msgs.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", () => (msgs.scrollTop = msgs.scrollHeight), { once: true }));
  if (E.feito) {
    resp.innerHTML = `<div class="rd-fecha en-fim"><span class="en-duo"><img src="/img/${sh.imagem}" alt=""><img src="/img/${ovelha("aurora-rotina")?.imagem || ""}" alt=""></span><div><b>O Shepherd e a Aurora entraram no seu time.</b><p>O seu plano de 90 dias já está sendo montado.</p></div>
      <a class="btn" href="/plano" data-ir>Ver o meu plano ${I.seta}</a></div>${videoPratica()}`;
    fim();
    return;
  }
  resp.innerHTML = `${pedeDiag ? `<div class="en-diag"><div><b>Tem o relatório do Diagnóstico?</b><span>O PDF ou o e-mail do resultado.</span></div>
      <label class="btn peq" for="en-arq">Enviar o relatório</label><a class="btn sec peq" id="en-fazer" href="https://cloone.app/diagnostico-da-excelencia/pesquisa" target="_blank" rel="noopener">Ainda não fiz: fazer agora</a><button class="btn fantasma peq" type="button" id="en-sem">Seguir sem</button></div>` : ""}
    ${atalhosDaEntrevista(ultima, pedeDiag)}
    <form class="rd-texto en-form-resp"><textarea rows="2" placeholder="${window.SpeechRecognition || window.webkitSpeechRecognition ? "Escreva aqui, ou toque no microfone e fale" : "Escreva aqui"}" maxlength="6000" ${esperando ? "disabled" : ""}></textarea>
      <div class="rd-linha"><label class="en-anexo" for="en-arq" title="Enviar o relatório do Diagnóstico">${I.clipe || ""}Relatório do Diagnóstico</label>
        <button class="btn peq" type="submit" ${esperando ? "disabled" : ""}>Enviar ${I.enviar}</button></div></form>
    <input type="file" id="en-arq" accept=".pdf,.eml,.html,.htm,.txt,application/pdf,message/rfc822,text/html,text/plain" hidden>`;
  fim();
  escreveUltima(msgs);
  if (esperando) return;
  const f = $("form", resp), ta = $("textarea", f);
  if (matchMedia("(pointer: fine)").matches) ta.focus({ preventScroll: true });
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); f.requestSubmit(); } };
  const envia = async (corpo, visivel) => {
    E.mensagens.push({ papel: "dono", texto: visivel, diagnostico: !!corpo.diagnostico_relatorio });
    entrevista(E, { esperando: true });
    try {
      const N = await api("/api/entrevista", { method: "POST", body: corpo });
      if (N.feito) await carregaRebanho(true);
      entrevista(N, { escreve: N.feito ? false : "resposta" });
    } catch (e) {
      aviso(e.message);
      E.mensagens.pop();
      entrevista(E);
      if (corpo.texto) $("#resp textarea").value = corpo.texto;
    }
  };
  f.onsubmit = (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return aviso("Escreva ou fale a sua resposta."); envia({ texto: v }, v); };
  if ($("#en-sem")) $("#en-sem").onclick = () => envia({ texto: "Não tenho o relatório do Diagnóstico." }, "Não tenho o relatório do Diagnóstico.");
  // Um toque responde; os que precisam de complemento (o dia da reunião, qual loja) começam a frase.
  $$("[data-en-at]", resp).forEach((b) => (b.onclick = () => {
    const v = b.dataset.enAt;
    if (!v.endsWith(" ")) return envia({ texto: v }, v);
    ta.value = v; ta.focus(); ta.setSelectionRange(v.length, v.length);
  }));
  $("#en-arq").onchange = async (e) => {
    const arq = e.target.files[0];
    if (!arq) return;
    if (arq.size > 8 * 1024 * 1024) return aviso("Esse arquivo é grande demais (até 8 MB).");
    aviso(`Lendo ${arq.name}…`);
    try {
      const r = await fetch("/api/diagnostico/ler", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: arq });
      const lido = await r.json();
      if (!r.ok) throw new Error(lido.erro || "Não deu para ler o arquivo.");
      envia({ diagnostico_relatorio: lido.texto }, `Enviei o relatório do Diagnóstico${lido.total != null ? ` (nota ${lido.total}/100)` : ""}.`);
    } catch (err) { aviso(err.message); }
  };
}

async function telaComecar(abrir = null) {
  const [r, cer] = await Promise.all([carregaRebanho(true), api("/api/cerebro")]);
  const basicos = cer.blocos.flatMap((b) => b.campos).filter((x) => x.basico);
  estado.camposLista = Object.fromEntries(basicos.filter((x) => x.tipo === "lista").map((x) => [x.id, x]));
  const m = estado.motor, d = m.marco.dados, diag = d.diagnostico || {};
  const campo = (id, extra = "") => {
    const c = m.marco.campos.find((x) => x.id === id);
    return `<label class="campo ${extra}"><span>${esc(c.rotulo)}${c.obrigatorio ? "" : ' <i class="opc">opcional</i>'}</span>
      <input name="${id}" value="${esc(d[id] || "")}" placeholder="Ex.: ${esc(c.exemplo)}" maxlength="300"></label>`;
  };
  const faltaEmp = r.empresa.minimo.filter((x) => !x.feito).length;
  const obrig = m.marco.campos.filter((c) => c.obrigatorio), faltaMarco = obrig.filter((c) => !String(d[c.id] || "").trim()).length;
  const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  casca(`<section class="heroi"><div class="kick">Começar · uns 10 minutos</div><h1>Conte ao Shepherd<br><span>onde a empresa está hoje.</span></h1>
    <p>Nada para instalar. Com estas respostas, o Shepherd e a Aurora entram no seu time, e a primeira rodada da semana já pode começar.</p>
    ${m.ia && !m.marco.feito ? `<a class="btn sec peq" href="/comecar" data-ir>Prefiro conversar com o Shepherd</a>` : ""}${linkBoasVindas}</section>
    <form class="cartao com-form com-etapa" id="fe" novalidate>
      <div class="com-passo sem"><span class="com-n ${r.empresa.ok ? "ok" : ""}">${r.empresa.ok ? "✓" : "1"}</span>
        <div><h3>O básico da empresa</h3><p>O nome, o que faz, quem atende, a promessa ao cliente e quem cuida de cada área. ${r.empresa.ok ? "Feito." : `Faltam ${faltaEmp} de ${r.empresa.minimo.length} itens.`}</p></div>
        <button type="button" class="btn ${r.empresa.ok ? "sec" : ""} peq abre" aria-expanded="false" aria-controls="fe-campos">${r.empresa.ok ? "Rever" : faltaEmp < r.empresa.minimo.length ? "Continuar" : "Preencher"} ${I.baixo}</button></div>
      <div class="com-campos" id="fe-campos" hidden>
        ${basicos.map((x) => perguntaCampo(x, cer.dados[x.id])).join("")}
        <div class="com-rodape"><button class="btn" type="submit">Salvar e seguir ${I.seta}</button>
          <a class="btn fantasma peq" href="/cerebro" data-ir>Quer contar mais? Minha empresa tem outras perguntas, opcionais</a></div>
      </div>
    </form>
    <form class="cartao com-form com-etapa" id="fm" novalidate>
      <div class="com-passo sem"><span class="com-n ${m.marco.feito ? "ok" : ""}">${m.marco.feito ? "✓" : "2"}</span>
        <div><h3>O ponto de partida</h3><p>Onde a empresa está hoje, para a gente ver depois o quanto andou. ${m.marco.feito ? "Feito." : `Faltam ${faltaMarco} de ${obrig.length} itens.`}</p></div>
        <button type="button" class="btn ${m.marco.feito ? "sec" : ""} peq abre" aria-expanded="false" aria-controls="fm-campos">${m.marco.feito ? "Rever" : faltaMarco < obrig.length ? "Continuar" : "Preencher"} ${I.baixo}</button></div>
      <div class="com-campos" id="fm-campos" hidden>
      ${campo("escopo")}
      <fieldset><legend>O problema que mais te custa</legend><div class="com-g3">${campo("dor", "largo")}${campo("dor_numero")}${campo("dor_fonte")}</div></fieldset>
      ${campo("processo")}
      <fieldset><legend>A reunião semanal com a equipe <small>uma conversa curta, sempre no mesmo dia e hora, para olhar a semana e combinar o que fazer</small></legend>
        <div class="com-g3"><label class="campo"><span>Dia</span><select name="reuniao_dia"><option value="">Escolha</option>${DIAS.map((x) => `<option ${d.reuniao_dia === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        ${campo("reuniao_hora")}${campo("reuniao_quem", "largo")}</div></fieldset>
      <fieldset id="diagnostico"><legend>Diagnóstico da Excelência <i class="opc">recomendado</i> <small>um teste gratuito de 10 minutos que mostra, em porcentagem, como está cada parte da empresa. O resultado chega no seu e-mail.</small></legend>
        <div class="com-importa ${d.diagnostico_relatorio ? "feito" : ""}">
          ${d.diagnostico_relatorio
            ? `<div><b>✓ Relatório importado${d.diagnostico_total != null ? ` · nota ${d.diagnostico_total}/100` : ""}${d.diagnostico_estagio ? ` · ${esc(d.diagnostico_estagio)}` : ""}</b>
              <p>As ovelhas leem o relatório inteiro e as porcentagens abaixo. Fez o Diagnóstico de novo? Envie o arquivo novo.</p></div>`
            : `<div><b>Importe o relatório e deixe as ovelhas mais inteligentes.</b>
              <p>Com ele, elas sabem onde a empresa está mais fraca e por onde começar. Envie o PDF do relatório (no fim do Diagnóstico, “Imprimir ou salvar em PDF”) ou o e-mail do resultado salvo em PDF.</p></div>`}
          <input type="hidden" name="diagnostico_relatorio" value="${esc(d.diagnostico_relatorio || "")}">
          <input type="file" id="diag-arq" accept=".pdf,.eml,.html,.htm,.txt,application/pdf,message/rfc822,text/html,text/plain" hidden>
          <div class="com-importa-acoes"><label for="diag-arq" class="btn peq" id="diag-le" tabindex="0" role="button">${I.baixar} ${d.diagnostico_relatorio ? "Enviar o arquivo novo" : "Escolher o arquivo"}</label>
            <span class="com-importa-dica">ou arraste o arquivo para cá</span>
            <a class="btn fantasma peq" href="https://cloone.app/diagnostico-da-excelencia/pesquisa" target="_blank" rel="noopener">${d.diagnostico_relatorio ? "Fazer de novo" : "Ainda não fiz: fazer o Diagnóstico"} ${I.seta}</a></div>
          <p class="com-importa-st" id="diag-st" role="status"></p>
        </div>
        <p class="com-ou">Ou digite as porcentagens:</p>
        <div class="com-diag">${m.marco.engrenagens.map(([k, n]) => `<label><span>${esc(n)}</span><span class="pct"><input name="diag_${k}" inputmode="numeric" value="${diag[k] ?? ""}" maxlength="3">%</span></label>`).join("")}</div></fieldset>
      <div class="com-rodape"><button class="btn" type="submit">${m.marco.feito ? "Salvar" : "Salvar e começar"} ${I.seta}</button><span id="fm-st" class="vazio"></span></div>
      </div>
    </form>
    <div id="ciclos"></div>`, "comecar");
  mostraCiclos(m.marco.feito);
  // As duas etapas começam recolhidas: cada uma abre quando o dono toca em Preencher, Continuar ou Rever.
  const alterna = (form, aberta) => {
    const c = $(".com-campos", form), b = $(".abre", form);
    c.hidden = !aberta;
    b.setAttribute("aria-expanded", String(aberta));
    b.classList.toggle("aberto", aberta);
  };
  $$(".com-etapa").forEach((f) => ($(".abre", f).onclick = () => alterna(f, $(".com-campos", f).hidden)));
  $$("#fe .campo-lista").forEach(ligaLista);
  if (abrir === "#diagnostico") { alterna($("#fm"), true); setTimeout(() => $("#diagnostico").scrollIntoView({ behavior: "smooth", block: "start" }), 50); }
  else if (abrir) { alterna($(abrir), true); $(abrir).scrollIntoView({ behavior: "smooth", block: "start" }); }
  // Importar o Diagnóstico: o servidor lê o arquivo (PDF, e-mail salvo ou página) e devolve
  // o texto e as porcentagens; aqui preenche os campos e guarda o texto para salvar.
  const importa = async (arq) => {
    const st = $("#diag-st"), bt = $("#diag-le");
    if (!arq) return;
    if (arq.size > 8 * 1024 * 1024) { st.className = "com-importa-st erro"; st.textContent = "Esse arquivo é grande demais (até 8 MB)."; return; }
    st.className = "com-importa-st"; st.textContent = `Lendo ${arq.name}…`; bt.classList.add("ocupado");
    let lido;
    try {
      const r = await fetch("/api/diagnostico/ler", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: arq });
      lido = await r.json();
      if (!r.ok) throw new Error(lido.erro || "Não deu para ler o arquivo.");
    } catch (err) {
      st.className = "com-importa-st erro"; st.textContent = err.message; return;
    } finally { bt.classList.remove("ocupado"); $("#diag-arq").value = ""; }
    const achou = lido.engrenagens, n = Object.keys(achou).length;
    $('#fm [name="diagnostico_relatorio"]').value = lido.texto;
    for (const [k, v] of Object.entries(achou)) { const i = $(`#fm [name="diag_${k}"]`); if (i) { i.value = v; i.closest("label").classList.add("lido"); } }
    const total = m.marco.engrenagens.length, nota = lido.total != null ? ` Nota geral: ${lido.total}/100.` : "";
    st.className = "com-importa-st ok";
    st.textContent = (n === total ? `Pronto: as ${total} partes foram preenchidas.` : `Achei ${n} de ${total}. Complete as que faltam.`) + nota
      + (m.marco.feito ? " Salvando para as ovelhas usarem…" : " Clique em Salvar e começar para as ovelhas usarem.");
    // Com o ponto de partida já feito, importar já salva: as ovelhas passam a usar na hora.
    if (m.marco.feito) $("#fm").requestSubmit();
  };
  $("#diag-arq").onchange = (e) => importa(e.target.files[0]);
  $("#diag-le").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#diag-arq").click(); } };
  // No computador, dá para arrastar o arquivo para a caixa.
  const caixa = $(".com-importa");
  caixa.addEventListener("dragover", (e) => { e.preventDefault(); caixa.classList.add("solta"); });
  caixa.addEventListener("dragleave", () => caixa.classList.remove("solta"));
  caixa.addEventListener("drop", (e) => { e.preventDefault(); caixa.classList.remove("solta"); importa(e.dataTransfer.files[0]); });
  $("#fe").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("#fe button[type=submit]"); b.disabled = true;
    const novos = Object.fromEntries(new FormData(e.target));
    try {
      // O formulário de Minha empresa grava tudo de uma vez: junta com o que já estava salvo.
      await api("/api/cerebro", { method: "PUT", body: { dados: { ...cer.dados, ...novos } } });
      const falta = basicos.filter((x) => !String(novos[x.id] || "").trim()).length;
      aviso(falta ? `Salvo. Falta${falta > 1 ? "m" : ""} ${falta} de ${basicos.length}.` : "Salvo. Agora, o ponto de partida.");
      telaComecar(falta ? "#fe" : m.marco.feito ? null : "#fm");
    } catch (err) { aviso(err.message); b.disabled = false; }
  };
  $("#fm").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), dados = { diagnostico: {} };
    for (const [k, v] of f) k.startsWith("diag_") ? (dados.diagnostico[k.slice(5)] = v.trim()) : (dados[k] = v.trim());
    const b = $("#fm button[type=submit]"); b.disabled = true;
    try {
      const res = await api("/api/marco-zero", { method: "PUT", body: { dados } });
      if (res.feito && !m.marco.feito) { aviso("O Shepherd e a Aurora entraram no seu time."); return ir("/rodada"); }
      if (res.feito) { aviso(dados.diagnostico_relatorio && dados.diagnostico_relatorio !== (d.diagnostico_relatorio || "") ? "Relatório importado. As ovelhas já estão usando." : "Salvo."); return telaComecar(dados.diagnostico_relatorio ? "#diagnostico" : null); }
      $("#fm-st").textContent = "Salvo. Para começar, falta: " + res.faltam.join(" · ");
    } catch (err) { aviso(err.message); }
    finally { b.disabled = false; }
  };
}

// ---------- A rodada da semana ----------
async function telaRodada() {
  await carregaRebanho(true);
  if (!estado.motor.marco.feito) return telaAntesDoComecar("rodada");
  const R = await api("/api/rodada");
  if (R.sem_plano) return rodadaSemPlano(R);
  // Semana de troca de ovelha: o primeiro passo é a conversa com o Shepherd.
  const Pg = R.ia ? await api("/api/passagem").catch(() => null) : null;
  if (Pg?.devida && !estado.pulouPassagem) return passagem(Pg);
  if (R.estado === "processando") rodadaPreparando(R);
  else if (R.estado === "fechada") rodadaFechada(R);
  else rodadaAberta(R);
  if (Pg?.devida) avisoPassagem(Pg);
}

// ---------- A passagem: o Shepherd conversa antes de a próxima ovelha entrar ----------
// Pulou a conversa? A rodada mostra um lembrete no topo, para voltar a ela.
function avisoPassagem(Pg) {
  const h = $("main .heroi");
  if (!h || $("#pg-aviso")) return;
  const t = ovelha(Pg.ovelha.slug);
  h.insertAdjacentHTML("afterend", `<div class="cartao pg-aviso" id="pg-aviso" style="--c:${t.cor};--t:${t.tom}">${avatarDe("shepherd")}
    <div><b>Falta a conversa com o Shepherd para a ${esc(Pg.ovelha.nome)} entrar.</b><span>Umas 3 a 5 perguntas, uns 3 minutos. Enquanto isso, as ovelhas que já estão no time seguem com você.</span></div>
    <button class="btn peq" type="button" id="pg-volta">Conversar agora ${I.seta}</button></div>`);
  $("#pg-volta").onclick = () => { estado.pulouPassagem = false; window.scrollTo(0, 0); passagem(Pg); };
}

function passagem(Pg, { esperando = false, escreve = false } = {}) {
  const sh = ovelha("shepherd"), A = ovelha(Pg.anterior.slug), B = ovelha(Pg.ovelha.slug);
  const ult = Pg.mensagens.length - 1;
  const bolha = (m, i) => m.papel === "dono"
    ? `<div class="rd-m eu en-eu"><div class="b">${esc(m.texto)}</div></div>`
    : `<div class="rd-m" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${escreve && !esperando && i === ult ? `<span class="tx" data-texto="${esc(m.texto)}" data-rapido></span>` : textoIA(m.texto)}</div></div>`;
  const digitando = esperando ? `<div class="rd-m rd-digitando" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><span class="rd-dig"><i></i><i></i><i></i></span></div></div>` : "";
  const n = Pg.numeros || { feitas: 0, total: 0 };
  const lado = `<div class="cartao pg-troca">
      <span class="kick">A troca desta semana</span>
      <div class="pg-par"><span class="pg-ov" style="--c:${A.cor};--t:${A.tom}">${avatarDe(Pg.anterior.slug)}<b>${esc(Pg.anterior.nome)}</b><small>${esc(Pg.anterior.engrenagem)}</small></span>
        <span class="pg-seta">${I.seta}</span>
        <span class="pg-ov" style="--c:${B.cor};--t:${B.tom}">${avatarDe(Pg.ovelha.slug)}<b>${esc(Pg.ovelha.nome)}</b><small>${esc(Pg.ovelha.engrenagem)}</small></span></div>
      ${n.total ? `<div class="pg-num"><b>${n.feitas} de ${n.total}</b> ações da ${esc(Pg.anterior.nome)} feitas${n.atrasadas ? ` · <span class="pl-atr">${n.atrasadas} atrasada${n.atrasadas > 1 ? "s" : ""}</span>` : ""}</div>` : ""}
      <p>O Shepherd confere se a parte da ${esc(Pg.anterior.nome)} pegou e pergunta o que a ${esc(Pg.ovelha.nome)} vai precisar saber. No fim, você decide se ela entra agora ou se fica mais uma semana com a ${esc(Pg.anterior.nome)}.</p>
    </div>
    <div class="en-atalhos"><button class="en-atalho" type="button" id="pg-pula"><span class="ic">${I.relogio}</span><span><b>Fazer a rodada primeiro</b><small>A conversa fica guardada para depois</small></span>${I.seta}</button></div>`;
  const y = $("#msgs.pg-msgs") ? window.scrollY : null;
  casca(`<section class="heroi rd-heroi pg-heroi"><div class="kick">Rodada da semana · antes de tudo</div>
    <h1>A ${esc(Pg.ovelha.nome)} entra agora.<br><span>Antes, uma conversa com o Shepherd.</span></h1>
    <p>${Pg.esperou ? `Na semana passada, vocês decidiram ficar mais uma semana com a ${esc(Pg.anterior.nome)}. O Shepherd confere de novo.` : `A cada troca de ovelha, o Shepherd para uns minutos com você: confere o que pegou e se aprofunda no que vem.`} Responda escrevendo ou falando; "não sei" também vale.</p></section>
    <div class="rd-grade">
      <div class="rd-chat"><div class="rd-msgs pg-msgs en-msgs" id="msgs">${Pg.mensagens.map(bolha).join("")}${digitando}</div><div class="rd-resp" id="resp"></div></div>
      <div class="rd-lado">${lado}</div>
    </div>`, "rodada");
  const msgs = $("#msgs"), resp = $("#resp");
  const fim = () => { if (y != null) { window.scrollTo(0, y); encaixaChat(); } msgs.scrollTop = msgs.scrollHeight; };
  msgs.querySelectorAll("img").forEach((i) => i.complete || i.addEventListener("load", () => (msgs.scrollTop = msgs.scrollHeight), { once: true }));
  $("#pg-pula").onclick = () => { estado.pulouPassagem = true; window.scrollTo(0, 0); telaRodada(); };
  if (Pg.fim && !esperando) {
    const seguir = `Seguir com a ${esc(Pg.ovelha.nome)}`, esperar = `Ficar mais uma semana com a ${esc(Pg.anterior.nome)}`;
    const rec = Pg.recomenda;
    const botao = (d, txt) => `<button class="btn ${rec === d ? "" : "sec"}" type="button" data-decide="${d}">${rec === d ? I.check + " " : ""}${txt}</button>`;
    resp.innerHTML = `<div class="pg-decide"><div><b>A decisão é sua.</b><span>${rec ? `O Shepherd recomenda ${rec === "seguir" ? `seguir com a ${esc(Pg.ovelha.nome)}` : `ficar mais uma semana com a ${esc(Pg.anterior.nome)}`}${Pg.muda_plano ? ", e ajusta o plano junto" : ""}.` : "Escolha como seguir."}</span></div>
      <div class="pg-botoes">${rec === "esperar" ? botao("esperar", esperar) + botao("seguir", seguir) : botao("seguir", seguir) + botao("esperar", esperar)}</div></div>`;
    fim();
    escreveUltima(msgs);
    $$("[data-decide]", resp).forEach((b) => (b.onclick = async () => {
      $$("[data-decide]", resp).forEach((x) => (x.disabled = true));
      try {
        const r = await api("/api/passagem/decidir", { method: "POST", body: { decisao: b.dataset.decide } });
        await carregaRebanho(true);
        aviso(r.decisao === "seguir" ? `A ${r.ovelha} entrou no time${r.plano_mudou ? ", e o plano foi ajustado" : ""}. Agora, a rodada da semana.` : `Combinado: mais uma semana com a ${r.anterior}${r.plano_mudou ? ". O plano desta semana foi ajustado" : ""}. Agora, a rodada da semana.`);
        estado.pulouPassagem = false;
        window.scrollTo(0, 0);
        telaRodada();
      } catch (e) { aviso(e.message); $$("[data-decide]", resp).forEach((x) => (x.disabled = false)); }
    }));
    return;
  }
  resp.innerHTML = `<form class="rd-texto"><textarea rows="2" maxlength="4000" placeholder="${window.SpeechRecognition || window.webkitSpeechRecognition ? "Escreva aqui, ou toque no microfone e fale" : "Escreva aqui"}" ${esperando ? "disabled" : ""}></textarea>
      <div class="rd-linha"><button class="btn fantasma peq" type="button" id="pg-naosei" ${esperando ? "disabled" : ""}>Não sei</button><button class="btn peq" type="submit" ${esperando ? "disabled" : ""}>Enviar ${I.enviar}</button></div></form>`;
  fim();
  escreveUltima(msgs);
  if (esperando) return;
  const f = $("form", resp), ta = $("textarea", f);
  if (matchMedia("(pointer: fine)").matches) ta.focus({ preventScroll: true });
  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); f.requestSubmit(); } };
  const envia = async (texto) => {
    Pg.mensagens.push({ papel: "dono", texto });
    passagem(Pg, { esperando: true });
    try { passagem(await api("/api/passagem", { method: "POST", body: { texto } }), { escreve: true }); }
    catch (e) { aviso(e.message); Pg.mensagens.pop(); passagem(Pg); $("#resp textarea").value = texto; }
  };
  f.onsubmit = (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return aviso("Escreva ou fale a sua resposta."); envia(v); };
  $("#pg-naosei").onclick = () => envia("Não sei.");
}

// Sem o Plano da Excelência aprovado, a rodada orienta a fazer o plano primeiro.
function rodadaSemPlano(R) {
  const [titulo, texto, botao] = R.plano === "pronto"
    ? ["Falta aprovar o seu plano.", "O Shepherd já montou o seu Plano da Excelência. Leia, ajuste o que precisar conversando com ele e aprove: a primeira rodada abre com as ações da semana.", "Ver e aprovar o plano"]
    : R.plano === "preparando"
      ? ["O seu plano está sendo montado.", "As ovelhas estão escrevendo as suas partes e o Shepherd junta tudo. Assim que você aprovar o plano, a rodada abre com as ações da semana.", "Acompanhar o plano"]
      : ["Primeiro, o Plano da Excelência.", "A rodada da semana confere o plano: toda segunda, cada ovelha pergunta pelas ações dela da semana que passou, e você vê o que o plano pede na semana que começa. Sem plano, não há o que conferir.", "Montar o plano"];
  casca(`<section class="heroi rd-heroi rd-semplano"><div class="kick">Rodada da semana</div>
    <h1>${esc(titulo)}</h1><p>${esc(texto)}</p>
    <ol class="rd-passos-plano"><li class="${R.plano ? "feito" : "agora"}"><b>1</b><span>O Shepherd monta o plano com as ovelhas</span></li>
      <li class="${R.plano === "pronto" ? "agora" : ""}"><b>2</b><span>Você ajusta e aprova</span></li>
      <li><b>3</b><span>Toda segunda, a rodada confere o plano da semana</span></li></ol>
    <a class="btn" href="/plano" data-ir>${esc(botao)} ${I.seta}</a></section>`, "rodada");
}

// O plano desta semana, ao lado da rodada: as ações e a ovelha que acompanha cada uma.
// Com o foco da semana escolhido na Árvore, ele aparece junto, com as ações dele.
const cartaoPlanoDaSemana = (P, foco = null, focoAcoes = []) => {
  const s = P?.agora;
  if (!s) return "";
  const antes = P.semana < 1;
  return `<div class="cartao rd-plano"><div class="ov-plano-cab"><span class="kick">${antes ? "O plano começa" : `Plano · semana ${P.semana} de ${P.total}`}</span><a href="/plano" data-ir>Ver o plano ${I.seta}</a></div>
    <h3>${antes ? `Semana 1 · ${s.inicio_br}` : "Esta semana"}${s.foco ? `: ${esc(s.foco)}` : ""}</h3>
    <ul class="ov-plano-l curto">${s.acoes.map((a) => itemCurto(a, { marcavel: true })).join("")}</ul>
    ${foco ? `<div class="ar-noplano"><span class="kick">O foco da semana</span><b>${esc(foco.titulo)}</b>${focoAcoes?.length ? `<ul class="ov-plano-l">${focoAcoes.map((a) => itemAcao(a, { marcavel: true, ovelhaTag: tagOvelha(a.ovelha) })).join("")}</ul>` : acoesDoFoco(foco)}</div>` : ""}</div>`;
};

const avatarDe = (slug) => { const t = ovelha(slug); return `<img src="/img/${t.imagem}" alt="${esc(t.nome)}" style="--t:${t.tom}">`; };
// Numa decisão do dono (p.sugere), "Não sei" quer dizer: a ovelha sugere e eu confirmo.
const respostaTxt = (r, p) => (!r.nao_sei ? r.texto : p.sugere ? `Não sei: ${ovelha(p.agente).nome}, sugira você` : p.nao_sei_rotulo || "Não sei");
const ORIGEM = { plano: "marcado no plano", aceita: "sugestão aceita", ajustada: "sugestão ajustada", recusada: "sugestão recusada" };
// A sugestão da ovelha, logo abaixo da pergunta.
const bolhaSugestao = (p) => { const t = ovelha(p.agente); return `<div class="rd-m rd-sug" style="--c:${t.cor};--t:${t.tom}">${avatarDe(p.agente)}<div class="b"><small>${esc(t.nome)} · minha sugestão</small><div class="sug-txt">${textoIA(p.sugestao.texto)}</div>${p.sugestao.porque ? `<p class="sug-porque">Por quê: ${textoIA(p.sugestao.porque)}</p>` : ""}</div></div>`; };
const bolhaPreparando = (p) => { const t = ovelha(p.agente); return `<div class="rd-m rd-sug" style="--c:${t.cor};--t:${t.tom}">${avatarDe(p.agente)}<div class="b"><small>${esc(t.nome)}</small>Estou preparando uma sugestão com o que já sei da empresa <span class="rd-dig"><i></i><i></i><i></i></span></div></div>`; };

function rodadaAberta(R, focoIdx = null) {
  const ps = R.perguntas;
  const atual = focoIdx ?? ps.findIndex((p) => !p.resposta);
  const ativas = [...new Set(ps.map((p) => p.agente))];
  const passos = ativas.map((s) => {
    const dela = ps.filter((p) => p.agente === s), t = ovelha(s);
    const st = dela.every((p) => p.resposta) ? "feito" : ps[atual]?.agente === s ? "agora" : "";
    return `<span class="rd-passo ${st}" style="--c:${t.cor}" title="${esc(t.nome)}"><img src="/img/${t.imagem}" alt=""></span>`;
  }).join('<span class="lin"></span>');
  const t0 = ovelha("shepherd");
  const doPlano = ps.filter((p) => p.fase === "plano");
  const temFoco = ps.some((p) => p.agente === "shepherd" && p.id === "foco");
  const abertura = `<div class="rd-m" style="--c:${t0.cor};--t:${t0.tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${
    R.plano ? (doPlano.length
      ? `Bom dia! ${temFoco ? "Primeiro, o foco da semana passada. Depois, a gente confere" : "Hoje a gente confere"} a semana ${doPlano[0].acao.semana} do Plano da Excelência: cada ovelha pergunta pelas ações dela. Ao lado, o que o plano pede nesta semana.`
      : `Bom dia! ${R.plano.semana <= 1 ? "O plano começa agora: nesta primeira rodada, a Aurora monta com você as tarefas do dia a dia." : "Nesta semana não há ação do plano para conferir."} Ao lado, o que o plano pede ${R.plano.semana < 1 ? "na semana 1" : "nesta semana"}.`)
    : R.perguntas.some((p) => p.agente === "shepherd") ? "Bom dia! Primeiro, duas perguntas sobre a semana passada. Depois, cada ovelha do time faz as dela."
      : "Bom dia! Esta é a sua primeira rodada. Nas primeiras semanas, só a Aurora pergunta: ela vai montar com você as tarefas do dia a dia. As outras ovelhas entram uma de cada vez."}</div></div>`;
  // Como numa conversa: só o que é novo entra com animação, e a próxima pergunta
  // chega depois de a ovelha "digitar" um instante.
  const primeira = rodadaAberta.rodada !== R.id;
  if (primeira) { rodadaAberta.rodada = R.id; rodadaAberta.vistos = new Set(); }
  const vistos = rodadaAberta.vistos;
  let digita = null;
  const novo = (chave) => { if (vistos.has(chave)) return ""; vistos.add(chave); return primeira ? "" : " novo"; };
  const bolhas = ps.map((p, k) => {
    if (k > atual && !p.resposta) return "";
    const t = ovelha(p.agente);
    const nq = novo(`q:${p.agente}/${p.id}`);
    if (nq && k === atual) digita = p.agente;
    const q = `<div class="rd-m${nq}${nq && k === atual ? " espera" : ""}" style="--c:${t.cor};--t:${t.tom}">${avatarDe(p.agente)}<div class="b"><small>${esc(t.nome)}</small>${textoIA(p.texto)}</div></div>`;
    const extra = (html, chave) => html.replace('class="rd-m', `class="rd-m${novo(chave)}${digita === p.agente && k === atual ? " espera" : ""}`);
    if (!p.resposta || k === atual) return q + (k === atual ? (p.sugestao ? extra(bolhaSugestao(p), `s:${p.agente}/${p.id}`) : p.rascunho && R.preparando.includes(p.agente) ? extra(bolhaPreparando(p), `p:${p.agente}/${p.id}`) : "") : "");
    // Depois da última pergunta do foco, a conferência do Shepherd: a tarefa e o resultado.
    const leitura = p.leitura ? `<div class="rd-m${novo(`l:${p.leitura.texto}`)}" style="--c:${ovelha("shepherd").cor};--t:${ovelha("shepherd").tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${esc(p.leitura.texto)}${evolucaoHtml(p.leitura.evolucao)}${p.leitura.recomendacao ? `<div class="leitura">Eu recomendo ${esc(ACAO_FOCO[p.leitura.recomendacao.acao])}, ${esc(p.leitura.recomendacao.porque)} Você decide no fim da rodada.</div>` : ""}</div></div>` : "";
    return q + `<div class="rd-m eu${novo(`r:${p.agente}/${p.id}:${p.resposta.texto}`)}"><button class="b" data-muda="${k}" title="Mudar a resposta">${esc(respostaTxt(p.resposta, p))}${p.resposta.prova ? `<span class="tg">${PROVA[p.resposta.prova]}</span>` : ""}${ORIGEM[p.resposta.origem] ? `<span class="tg">${ORIGEM[p.resposta.origem]}</span>` : ""}<span class="tg muda">mudar</span></button></div>` + leitura;
  }).join("") + (digita ? `<div class="rd-m novo rd-digitando" style="--c:${ovelha(digita).cor};--t:${ovelha(digita).tom}">${avatarDe(digita)}<div class="b"><span class="rd-dig"><i></i><i></i><i></i></span></div></div>` : "");
  const y = window.scrollY;
  const naoSei = ps.filter((p) => p.quem_sabe);
  const pendentes = ps.filter((p) => !p.resposta && p.sugestao).length;
  casca(`<section class="heroi rd-heroi"><div class="kick">Rodada da semana · semana de ${R.semana_br}${R.atrasada ? " · atrasada" : ""}</div>
    <h1>${doPlano.length ? `A semana ${doPlano[0].acao.semana} do plano:<br><span>o que foi feito?</span>` : "Algumas perguntas<br><span>sobre a semana.</span>"}</h1>
    <p>${R.ia ? "A ovelha já traz uma sugestão: confirme, ajuste ou toque em “Não sei”." : "Responda do jeito que vier. Se não souber, toque em “Não sei”."}</p>
    <div class="rd-passos">${passos}<span class="tempo">${ps.length - R.faltam} de ${ps.length} respondidas</span></div>
    ${pendentes > 1 ? `<div class="rd-todas"><button class="btn" id="todas">✓ Aceitar as ${pendentes} sugestões</button><span>Você pode mudar qualquer uma depois.</span></div>` : ""}</section>
    <div class="rd-grade">
      <div class="rd-chat"><div class="rd-msgs" id="msgs">${abertura}${bolhas}</div><div class="rd-resp" id="resp"></div></div>
      <div class="rd-lado">
        ${cartaoPlanoDaSemana(R.plano)}
        ${naoSei.length ? `<div class="cartao"><span class="kick">Perguntas para quem sabe</span>
          <ul class="rd-res">${naoSei.map((p) => `<li><div class="txt">${esc(p.quem_sabe)}</div><div class="bt"><button class="btn sec peq" data-copia="${esc(p.quem_sabe)}">${I.copiar} Copiar</button><a class="btn sec peq" href="${zap(p.quem_sabe)}" target="_blank" rel="noopener">${I.zap} WhatsApp</a></div></li>`).join("")}</ul></div>` : ""}
        ${ps.some((p) => p.prova) ? `<details class="cartao ov-det rd-como"><summary>Eu vi · Me contaram · Tenho prova?</summary><p class="rd-vazio" style="margin-top:8px">Só o que tem prova (foto, registro, planilha) conta para liberar a próxima ovelha.</p></details>` : ""}
      </div>
    </div>`, "rodada");
  $$("[data-muda]").forEach((b) => (b.onclick = () => rodadaAberta(R, Number(b.dataset.muda))));
  ligaAcoes();
  if ($("#todas")) $("#todas").onclick = async () => {
    $("#todas").disabled = true;
    try { const r = await api("/api/rodada/aceitar-sugestoes", { method: "POST", body: {} }); aviso(`${r.aceitas} sugestões aceitas.`); rodadaAberta(await api("/api/rodada")); }
    catch (e) { aviso(e.message); $("#todas").disabled = false; }
  };
  // Enquanto alguma ovelha prepara as sugestões, a tela confere de novo a cada 4 segundos,
  // sem apagar o que o dono está escrevendo.
  clearTimeout(rodadaAberta.t);
  const confere = async () => {
    if (location.pathname !== "/rodada") return;
    // Se o dono está escrevendo, espera mais um pouco.
    const campo = $("#resp textarea, #resp input");
    if (falando || $("#resp[data-ajustando]") || (campo && campo.value.trim())) { rodadaAberta.t = setTimeout(confere, 4000); return; }
    try { rodadaAberta(await api("/api/rodada"), focoIdx); } catch { rodadaAberta.t = setTimeout(confere, 8000); }
  };
  if (R.preparando.length) rodadaAberta.t = setTimeout(confere, 4000);
  $$("[data-copia]").forEach((b) => (b.onclick = () => copiar(b.dataset.copia, "Pergunta copiada.")));
  const msgs = $("#msgs");
  const resp = $("#resp");
  const fim = () => { msgs.scrollTop = msgs.scrollHeight; };
  // Depois de cada resposta, a tela continua na conversa (sem voltar para o topo).
  if (!primeira) {
    window.scrollTo(0, y);
    encaixaChat(true);
  }
  fim();
  if (digita) {
    resp.classList.add("espera");
    setTimeout(() => {
      $(".rd-digitando")?.remove();
      $$(".rd-m.espera").forEach((b) => b.classList.remove("espera"));
      resp.classList.remove("espera");
      fim();
    }, 750);
  }
  if (atual < 0) {
    resp.innerHTML = `<div class="rd-fecha"><div><b>Pronto, tudo respondido.</b><p>${R.ia ? `${quemPrepara([...new Set(R.perguntas.map((p) => p.agente))].filter((x) => x !== "shepherd")).vai} Costuma levar menos de um minuto.` : "As ovelhas ainda não foram ligadas no portal: as respostas ficam guardadas."}</p></div>
      <button class="btn" id="fechar">Fechar a rodada ${I.seta}</button></div>`;
    $("#fechar").onclick = async () => {
      $("#fechar").disabled = true;
      try { await api("/api/rodada/fechar", { method: "POST", body: {} }); telaRodada(); }
      catch (e) { aviso(e.message); $("#fechar").disabled = false; }
    };
    return;
  }
  respostaDe(R, ps[atual], resp);
}

function respostaDe(R, p, el, ajustando = false) {
  const origem = ajustando ? { origem: "ajustada" } : {};
  if (ajustando) el.dataset.ajustando = "1"; else delete el.dataset.ajustando;
  const envia = async (corpo) => {
    $$("button", el).forEach((b) => (b.disabled = true));
    try {
      const r = await api("/api/rodada/resposta", { method: "POST", body: { agente: p.agente, pergunta: p.id, ...origem, ...corpo } });
      // O texto tinha mais de um número: o Shepherd pergunta qual é o desta semana antes de gravar.
      if (r.confirmar) {
        el.innerHTML = `<p class="rd-q">${esc(r.confirmar.texto)}</p><div class="rd-ops">${r.confirmar.candidatos.map((c, k) => `<button class="rd-op" data-v="${k}">${esc(c.texto)}</button>`).join("")}<button class="rd-op nsei" id="rd-reescreve">Escrever de novo</button></div>`;
        $$("[data-v]", el).forEach((b) => (b.onclick = () => envia({ ...corpo, valor: r.confirmar.candidatos[b.dataset.v].valor })));
        $("#rd-reescreve", el).onclick = () => respostaDe(R, p, el, ajustando);
        return;
      }
      if (r.quem_sabe) aviso("Deixei a pergunta pronta ao lado, para mandar a quem sabe.");
      if (r.sugere) aviso(`Combinado: ${maiuscula(oA(ovelha(p.agente)))} sugere na entrega, e você confirma.`);
      rodadaAberta(await api("/api/rodada"));
    } catch (e) { aviso(e.message); $$("button", el).forEach((b) => (b.disabled = false)); }
  };
  // Depois da resposta, quando a pergunta pede: como você sabe?
  const pedeProva = (texto) => {
    if (!p.prova) return envia({ texto });
    el.innerHTML = `<p class="rd-q">Como você sabe?</p><div class="rd-ops">${Object.entries(PROVA).map(([k, n]) => `<button class="rd-op" data-p="${k}">${n}</button>`).join("")}</div>`;
    $$("[data-p]", el).forEach((b) => (b.onclick = () => envia({ texto, prova: b.dataset.p })));
  };
  // Responder do seu jeito: escrevendo ou falando (o microfone entra sozinho no campo).
  const temVoz = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const livre = ({ rotulo = "", valor = "", rodape = "", destaque = false } = {}) => `<form class="rd-texto${destaque ? "" : " rd-proprio"}">${rotulo ? `<label>${rotulo}</label>` : ""}
      <textarea rows="${destaque ? 3 : 2}" placeholder="${temVoz ? "Escreva aqui, ou toque no microfone e fale" : "Escreva aqui… pode colar o que tiver"}" maxlength="8000">${esc(valor)}</textarea>
      <div class="rd-linha">${rodape || "<span></span>"}<button class="btn peq" type="submit">Enviar ${I.enviar}</button></div></form>`;
  const ligaLivre = (foco, vazio) => {
    const f = $("form.rd-texto", el), ta = $("textarea", f);
    if (foco && matchMedia("(pointer: fine)").matches) ta.focus({ preventScroll: true });
    ta.onkeydown = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) f.requestSubmit(); };
    f.onsubmit = (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return aviso(vazio); pedeProva(f.dataset.prefixo ? `${f.dataset.prefixo}: ${v}` : v); };
  };
  const ou = temVoz ? "Ou responda do seu jeito: escreva ou fale" : "Ou responda do seu jeito";

  // A ovelha já sugeriu: o dono confirma, ajusta ou recusa com um toque,
  // ou responde do jeito dele, escrevendo ou falando.
  if (p.sugestao && !p.resposta && !ajustando) {
    el.innerHTML = `<div class="rd-ops sug-ops"><button class="rd-op sim" id="sug-sim">✓ Isso mesmo</button><button class="rd-op" id="sug-aj">Ajustar</button><button class="rd-op nsei" id="sug-nao">Não se aplica</button></div>
      ${livre({ rotulo: ou })}`;
    $("#sug-sim", el).onclick = () => envia({ texto: p.sugestao.texto, origem: "aceita" });
    $("#sug-nao", el).onclick = () => envia({ origem: "recusada" });
    $("#sug-aj", el).onclick = () => respostaDe(R, p, el, true);
    ligaLivre(false, "Escreva ou fale a sua resposta, ou toque em “Isso mesmo”.");
    return;
  }
  const valor = p.resposta && !p.resposta.nao_sei ? p.resposta.texto : ajustando && p.tipo !== "opcoes" ? p.sugestao.texto : "";
  const ajuda = p.ajuda && !ajustando ? `<small class="rd-ajuda">${esc(p.ajuda)}</small>` : "";
  const nsei = ajustando ? "" : `<button class="rd-op nsei" id="nsei">${p.sugere ? `Não sei: ${esc(ovelha(p.agente).nome)}, sugira você` : esc(p.nao_sei_rotulo || "Não sei")}</button>`;
  if (p.tipo === "opcoes") {
    const outra = p.resposta && !p.resposta.nao_sei && !p.opcoes.includes(p.resposta.texto) ? p.resposta.texto : "";
    el.innerHTML = `<div class="rd-ops">${p.opcoes.map((o, k) => `<button class="rd-op${p.resposta?.texto === o ? " on" : ""}" data-o="${k}">${esc(o)}</button>`).join("")}${nsei}</div>${ajuda}
      ${livre({ rotulo: ou, valor: outra })}`;
    $$("[data-o]", el).forEach((b) => (b.onclick = () => {
      const o = p.opcoes[b.dataset.o];
      if (!o.endsWith("…")) return pedeProva(o);
      // Opção com "…": marca o botão e usa o mesmo campo de baixo (um campo, um Enviar só).
      $$("[data-o]", el).forEach((x) => x.classList.toggle("on", x === b));
      const f = $("form.rd-texto", el), ta = $("textarea", f), pre = o.replace(/…$/, "").replace(/,\s*$/, "");
      f.dataset.prefixo = pre; ta.placeholder = `${pre}: conte em uma linha`;
      $("label", f).textContent = `${pre}: conte em uma linha`;
      ta.focus({ preventScroll: true }); f.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
    ligaLivre(false, "Escolha uma opção, ou escreva ou fale a sua resposta.");
  } else {
    el.innerHTML = livre({ valor, rodape: `${nsei}${ajuda}`, destaque: true });
    ligaLivre(true, temVoz ? "Escreva ou fale a resposta, ou toque em “Não sei”." : "Escreva a resposta, ou toque em “Não sei”.");
  }
  if ($("#nsei", el)) $("#nsei", el).onclick = () => envia({ nao_sei: true });
}

// A espera do fechamento: cada ovelha trabalhando no seu cartão, e o Shepherd juntando tudo no fim.
const FAZENDO = {
  "aurora-rotina": ["Lendo as suas respostas", "Montando o quadro das tarefas", "Marcando quem faz e a que horas", "Escrevendo a mensagem para a equipe"],
  "mimosa-equipe": ["Lendo as suas respostas", "Vendo quem cuida de quê", "Preparando a conversa com a equipe"],
  "clara-cliente": ["Lendo o que os clientes disseram", "Procurando onde o cliente reclama", "Montando o retorno ao cliente"],
  shepherd: ["Esperando as ovelhas", "Juntando as entregas", "Escolhendo a coisa mais importante da semana"],
  outra: ["Lendo as suas respostas", "Conferindo o Diagnóstico", "Montando o que fazer na semana"],
};
// A espera da rodada, numa linha só (a tela não cresce): as ovelhas lado a lado, uma seta, e o
// Shepherd no fim, porque ele vem depois e junta o que elas prepararem. O cartão da ovelha pronta
// mostra o que ela entregou. O título acompanha a etapa: primeiro as ovelhas preparam, depois o Shepherd junta.
function rodadaPreparando(R) {
  const ovelhas = [...new Set(R.perguntas.map((p) => p.agente))].filter((s) => s !== "shepherd");
  const entregas = new Map((R.entregas || []).map((e) => [e.agente, e]));
  const prontas = ovelhas.filter((s) => entregas.has(s));
  const juntando = prontas.length === ovelhas.length;
  const passo = rodadaPreparando.passo || 0;
  // O que a ovelha entregou: a primeira ação que ela propõe para a semana.
  const entregou = (e) => {
    const n = e.propostas?.length || 0;
    return n ? `${esc(e.propostas[0].titulo)}${n > 1 ? ` <i>+${n - 1}</i>` : ""}` : "";
  };
  const cartao = (s) => {
    const t = ovelha(s), e = entregas.get(s), f = FAZENDO[s] || FAZENDO.outra;
    return `<div class="es-ov ${e ? "ok" : "trab"}" data-ov="${s}" style="--c:${t.cor};--t:${t.tom}">
      <div class="es-av"><img src="/img/${t.imagem}" alt=""><span class="es-ok">✓</span></div>
      <div class="es-txt"><b>${esc(t.nome)}</b>${e ? `<small class="es-faz">Pronta</small>${entregou(e) ? `<span class="es-entregou">${entregou(e)}</span>` : ""}` : `<small class="es-faz">${f[passo % f.length]}…</small>`}</div></div>`;
  };
  const shT = ovelha("shepherd"), fSh = FAZENDO.shepherd;
  const faltam = ovelhas.filter((s) => !entregas.has(s));
  const shFaz = juntando ? fSh.slice(1)[passo % (fSh.length - 1)]
    : faltam.length === 1 ? `Esperando a ${ovelha(faltam[0]).nome}` : `Esperando ${faltam.length} ovelhas`;
  const sh = `<div class="es-ov es-junta ${juntando ? "trab" : "aguarda"}" data-ov="shepherd" style="--c:${shT.cor};--t:${shT.tom}" title="Junta o que ${ovelhas.length === 1 ? `a ${esc(ovelha(ovelhas[0]).nome)} preparar` : "as ovelhas prepararem"} e escolhe a coisa mais importante da semana">
      <div class="es-av"><img src="/img/${shT.imagem}" alt=""></div>
      <div class="es-txt"><b>Shepherd</b><small class="es-faz">${esc(shFaz)}…</small></div></div>`;
  const html = `<div class="es-pasto${ovelhas.length >= 4 ? " muitas" : ""}">${ovelhas.map(cartao).join("")}<span class="es-seta${juntando ? " vai" : ""}" aria-hidden="true">${I.seta}</span>${sh}</div>`;
  const q = quemPrepara(ovelhas);
  const [t1, t2] = juntando ? ["O Shepherd está", "juntando tudo."] : ovelhas.length === 1 ? [`A ${ovelha(ovelhas[0]).nome} está`, "preparando a semana."] : ["As ovelhas estão", "preparando a semana."];
  const texto = juntando
    ? `${ovelhas.length === 1 ? `A ${ovelha(ovelhas[0]).nome} já mandou a parte dela` : "As ovelhas já mandaram as partes delas"}. Agora o Shepherd junta tudo e escolhe a coisa mais importante da semana. Falta pouco.`
    : `${q.agora} Costuma levar menos de um minuto. Pode fechar a página: fica tudo guardado.`;
  if ($("#espera")) {
    $("#espera").innerHTML = html;
    $(".es-heroi h1").innerHTML = `${esc(t1)}<br><span>${esc(t2)}</span>`;
    $(".es-heroi > p").textContent = texto;
  } else casca(`<section class="heroi rd-heroi es-heroi"><div class="kick">Rodada da semana · semana de ${R.semana_br}</div>
    <h1>${esc(t1)}<br><span>${esc(t2)}</span></h1><p>${esc(texto)}</p>
    <div id="espera" class="es">${html}</div></section>`, "rodada");
  clearTimeout(rodadaPreparando.t);
  rodadaPreparando.t = setTimeout(async () => {
    if (location.pathname !== "/rodada") return;
    rodadaPreparando.passo = passo + 1;
    try {
      const N = await api("/api/rodada");
      if (N.estado !== "processando") return telaRodada();
      rodadaPreparando(N);
    } catch { rodadaPreparando(R); }
  }, 2500);
}
function botoesEntrega(id) {
  return `<div class="ent-bt"><button class="btn sec peq" data-copia-ent="${id}">${I.copiar} Copiar</button><button class="btn sec peq" data-zap-ent="${id}">${I.zap} WhatsApp</button><button class="btn sec peq" data-imp-ent="${id}">${I.imprimir} Imprimir</button></div>`;
}
function ligaEntregas(raiz = document) {
  const corpo = (id) => textoPuro($(`#ent-${id} .texto-md`, raiz).innerHTML);
  $$("[data-copia-ent]", raiz).forEach((b) => (b.onclick = () => copiar(corpo(b.dataset.copiaEnt), "Entrega copiada.")));
  $$("[data-zap-ent]", raiz).forEach((b) => (b.onclick = () => window.open(zap(corpo(b.dataset.zapEnt)), "_blank", "noopener")));
  $$("[data-imp-ent]", raiz).forEach((b) => (b.onclick = () => {
    const el = $(`#ent-${b.dataset.impEnt}`, raiz);
    el.classList.add("imprime"); document.body.classList.add("imprimindo");
    window.print();
    el.classList.remove("imprime"); document.body.classList.remove("imprimindo");
  }));
  $$("[data-aprova]", raiz).forEach((b) => (b.onclick = async () => {
    const sim = !b.classList.contains("on");
    try { await api(`/api/entregas/${b.dataset.aprova}/aprovar`, { method: "POST", body: { aprovada: sim } }); b.classList.toggle("on", sim); b.innerHTML = sim ? "✓ Aprovada" : "Aprovar"; }
    catch (e) { aviso(e.message); }
  }));
  $$("[data-abre]", raiz).forEach((b) => (b.onclick = () => { b.closest(".ent").classList.toggle("aberta"); const ab = b.closest(".ent").classList.contains("aberta"); b.textContent = ab ? "Fechar" : b.closest(".ent").classList.contains("ent-curta") ? "Ler a entrega inteira" : "Ver tudo"; }));
}
const cartaoEntrega = (e, { comNome = true } = {}) => {
  const t = ovelha(e.agente);
  const eng = e.engate;
  return `<article class="ent${e.propostas?.length ? " ent-curta" : ""}" id="ent-${e.id}" style="${corVars(t)}">
    <header>${comNome ? `<img src="/img/${t.imagem}" alt="">` : ""}<div>${comNome ? `<b>${esc(t.nome)}</b><small>${esc(t.engrenagem)}</small>` : `<b>Semana de ${esc(e.semana_br)}</b>`}</div>
      <button class="btn sec peq aprova ${e.aprovada_em ? "on" : ""}" data-aprova="${e.id}">${e.aprovada_em ? "✓ Aprovada" : "Aprovar"}</button></header>
    ${e.propostas?.length ? `<span class="kick apagado ent-k">O que eu proponho</span><ul class="ent-prop">${e.propostas.map((p) => `<li>${I.check}<div><b>${esc(p.titulo)}</b>${p.detalhe ? `<small>${esc(p.detalhe)}</small>` : ""}</div></li>`).join("")}</ul>` : ""}
    <div class="texto-md">${e.html}</div><button class="btn fantasma peq" data-abre>${e.propostas?.length ? "Ler a entrega inteira" : "Ver tudo"}</button>
    ${eng && e.agente !== "shepherd" ? `<p class="ent-eng ${eng.pronto ? "ok" : ""}" title="${esc(eng.motivo || "")}">${eng.pronto ? "✓ Pegou: pode liberar a próxima ovelha." : `Ainda não pegou${eng.motivo ? `: ${esc(eng.motivo.replace(/^Falta /, "falta ").replace(/\.$/, ""))}` : "."}`}</p>` : ""}
    ${botoesEntrega(e.id)}</article>`;
};

function rodadaFechada(R) {
  if (R.painel) return rodadaResumo(R);
  const sh = R.entregas.find((e) => e.agente === "shepherd");
  const outras = R.entregas.filter((e) => e.agente !== "shepherd");
  const ops = (sh?.propostas || []).map((p) => p.titulo);
  casca(`<section class="heroi rd-heroi"><div class="kick">Rodada da semana · semana de ${R.semana_br} · feita</div>
    <h1>A sua semana<br><span>está pronta.</span></h1>
    <p>Veja o que cada ovelha preparou. Aprove o que vai usar e escolha a coisa mais importante da semana: o Shepherd pergunta por ela na próxima rodada.</p></section>
    ${R.erro ? `<div class="alerta-rd"><div><b>Atenção</b><p>${esc(R.erro)}</p></div>${R.ia ? `<button class="btn peq" id="refaz">Tentar de novo</button>` : ""}</div>` : ""}
    ${sh ? `<div class="cartao rd-resumo"><div class="rd-m" style="--c:${ovelha("shepherd").cor};--t:${ovelha("shepherd").tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd · o resumo da semana</small><div class="texto-md">${R.resumo_html}</div></div></div></div>` : ""}
    ${R.ia && R.arvore ? cartaoDoFoco(R) : `<form class="cartao rd-prio" id="prio"><span class="kick">A coisa mais importante desta semana</span>
      ${ops.length ? `<div class="rd-ops">${ops.map((o) => `<button type="button" class="rd-op ${R.prioridade === o ? "on" : ""}" data-prio="${esc(o)}">${esc(o)}</button>`).join("")}</div>` : ""}
      <div class="rd-det"><input name="p" maxlength="300" placeholder="Ou escreva com as suas palavras" value="${esc(ops.includes(R.prioridade) ? "" : R.prioridade || "")}"><button class="btn peq">Salvar</button></div>
      ${R.prioridade ? `<p class="rd-vazio">Escolhida: <b>${esc(R.prioridade)}</b></p>` : ""}</form>`}
    ${outras.length ? `<div class="titulo-sec"><div><span class="kick">O que cada ovelha preparou</span><h2>As entregas da semana</h2></div></div><div class="ent-grade">${outras.map((e) => cartaoEntrega(e)).join("")}</div>` : ""}`, "rodada");
  ligaEntregas();
  const salva = async (texto) => {
    try { await api("/api/rodada/prioridade", { method: "POST", body: { texto } }); aviso("Combinado. O Shepherd pergunta por ela na próxima rodada."); telaRodada(); }
    catch (e) { aviso(e.message); }
  };
  // Sem o resumo do Shepherd, a Árvore (montada no fechamento) continua sendo o caminho para o foco.
  if ($("#rs-foco")) $("#rs-foco").onclick = () => { window.scrollTo(0, 0); telaArvore(R); };
  $$("[data-prio]").forEach((b) => (b.onclick = () => salva(b.dataset.prio)));
  if ($("#prio")) $("#prio").onsubmit = (e) => { e.preventDefault(); const v = e.target.p.value.trim(); if (v) salva(v); };
  if ($("#refaz")) $("#refaz").onclick = async () => {
    try { await api("/api/rodada/refazer", { method: "POST", body: {} }); telaRodada(); }
    catch (e) { aviso(e.message); telaRodada(); }
  };
}

// O resumo da semana em partes: a manchete, o que precisa do dono (decisões de um toque),
// os sinais da semana, a próxima ovelha e, no rodapé, as entregas e o resumo completo.
function rodadaResumo(R, aberto = {}) {
  const P = R.painel, m = estado.motor, sh = ovelha("shepherd");
  const dec = P.decisoes.map((d, i) => ({ ...d, i, r: R.decisoes?.[i]?.resposta || "" }));
  const falta = dec.filter((d) => !d.r).length;
  const cartaoDec = (d) => `<div class="cartao rs-dec ${d.r ? "feito" : ""}" data-dec="${d.i}">
      <p class="rs-q">${esc(d.pergunta)}</p>${d.porque && !d.r ? `<p class="rs-porque">${esc(d.porque)}</p>` : ""}
      ${d.r ? `<div class="rs-resp">${I.check}<span>${esc(d.r)}</span><button class="rs-muda" data-muda="${d.i}">mudar</button></div>`
        : `<div class="rs-bts">${d.opcoes.map((o, k) => `<button class="btn ${k ? "sec" : ""} peq" data-op="${k}">${esc(o.replace(/…$/, ""))}</button>`).join("")}<button class="btn fantasma peq" data-livre>Escrever ou falar</button></div>
          <form class="rs-livre" hidden><textarea rows="2" maxlength="1000" placeholder="Escreva aqui, ou toque no microfone e fale"></textarea><button class="btn peq">Enviar ${I.enviar}</button></form>`}
    </div>`;
  const sinal = (chave, rotulo, icone, cor) => {
    const x = P[chave];
    if (!x) return "";
    return `<div class="rs-sinal ${aberto[chave] ? "aberto" : ""}" style="--c:${cor}" data-sinal="${chave}"><div class="rs-l"><span class="rs-ic">${icone}</span><div><small>${rotulo}</small>${esc(x.curto)}</div>${x.detalhe ? `<button class="rs-ver">${aberto[chave] ? "fechar" : "ver"}</button>` : ""}</div>
      ${x.detalhe ? `<div class="rs-det">${esc(x.detalhe)}</div>` : ""}</div>`;
  };
  const sinais = [sinal("andou", "Andou", I.subiu, "var(--verde)"), sinal("travou", "Travou", I.travou, "var(--vermelho)"), sinal("nao_pode_falhar", "Não pode falhar", I.alerta, "var(--ambar)")].join("");
  // A próxima ovelha: a última que entrou, quanto das ações dela no plano já foi feito, e a fila.
  const time = (m.time || []).filter((t) => t.slug !== "shepherd");
  const daVez = [...time].reverse().find((t) => t.ativa);
  const prox = m.proxima ? ovelha(m.proxima) : null;
  const feitas = R.perguntas.filter((p) => p.fase === "plano" && p.acao?.ovelha === daVez?.slug);
  const ok = feitas.filter((p) => /^Feito/.test(p.resposta?.texto || "")).length;
  const pct = daVez?.pronta ? 100 : feitas.length ? Math.round((ok / feitas.length) * 100) : 0;
  const proxima = daVez ? `<div class="cartao rs-prox"><div class="rs-prox-l"><img src="/img/${daVez.imagem}" alt=""><div><p><b>${esc(daVez.nome)}</b> ${prox ? `libera ${esc(oA(prox))} quando:` : "é a última do time."}</p>
      ${prox && PEGA[daVez.slug] ? `<ul class="tr-chips prox-chips" title="${esc(daVez.libera || "")}">${PEGA[daVez.slug].map((c) => `<li>${daVez.pronta ? I.check : ""}${esc(c)}</li>`).join("")}</ul>` : ""}
      <div class="rs-barra"><i style="width:${pct}%"></i></div><small>${daVez.pronta ? "Pegou: pode liberar a próxima." : feitas.length ? `${ok} de ${feitas.length} ações ${deX(daVez)} feitas na semana que passou` : "Ainda sem ação do plano conferida"}</small></div></div>
      <div class="rs-fila">${time.map((t) => (t.ativa ? `<img src="/img/${t.imagem}" alt="" title="${esc(t.nome)}">` : t.slug === m.proxima ? `<img class="vem" src="/img/${t.imagem}" alt="" title="${esc(t.nome)}">` : `<span class="rs-cad" title="${esc(t.nome)}">${CAD}</span>`)).join('<span class="rs-seta"></span>')}</div></div>` : "";
  const outras = R.entregas.filter((e) => e.agente !== "shepherd");
  casca(`<div class="rs">
    <div class="kick">Rodada de ${R.semana_br}${R.plano ? (R.plano.semana < 1 ? ` · o plano começa em ${R.plano.agora?.inicio_br || "seguida"}` : ` · plano, semana ${R.plano.semana} de ${R.plano.total}`) : ""}</div>
    <div class="rs-topo" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<h1>${esc(P.manchete)}</h1></div>
    ${(() => { const temFoco = !!R.arvore?.escolha?.foco, p1 = !falta, p2 = !R.ia || temFoco;
      const passo = (n, txt, feito, agora, alvo) => `<a href="#${alvo}" class="rs-pp ${feito ? "feito" : agora ? "agora" : ""}"><span>${feito ? I.check : n}</span><b>${txt}</b></a>`;
      return `<nav class="rs-passos" aria-label="O que falta nesta rodada">${passo(1, falta ? `Decidir ${falta === 1 ? "1 coisa" : `${falta} coisas`}` : "Decidido", p1, !p1, "rs-p1")}<i></i>
        ${R.ia ? `${passo(2, temFoco ? "Foco escolhido" : "Escolher o foco", temFoco, p1 && !temFoco, "rs-p2")}<i></i>` : ""}
        ${passo(R.ia ? 3 : 2, p1 && p2 ? "Semana pronta!" : "Semana pronta", p1 && p2, false, "rs-p1")}</nav>`; })()}
    ${R.erro ? `<div class="alerta-rd"><div><b>Atenção</b><p>${esc(R.erro)}</p></div>${R.ia ? `<button class="btn peq" id="refaz">Tentar de novo</button>` : ""}</div>` : ""}
    <div class="rs-grade">
      <div class="rs-col">
        ${dec.length ? `<h2 id="rs-p1"><span class="rs-passo">1</span>Precisa de você ${falta ? `<span class="rs-n">${falta}</span>` : ""}</h2>${dec.map(cartaoDec).join("")}
          ${!falta ? `<div class="cartao rs-pronto">${I.check}<div><b>Tudo decidido.</b><span>As ovelhas recebem as suas respostas.</span></div></div>` : ""}`
          : `<h2 id="rs-p1"><span class="rs-passo">1</span>Precisa de você</h2><div class="cartao rs-pronto">${I.check}<div><b>Nada para decidir.</b><span>As ovelhas seguem o plano.</span></div></div>`}
        ${R.ia ? `<h2 id="rs-p2"><span class="rs-passo">2</span>O foco da semana</h2>${cartaoDoFoco(R)}` : ""}
        ${cartaoPlanoDaSemana(R.plano, R.arvore?.escolha?.foco, R.foco_acoes)}
      </div>
      <div class="rs-col">
        ${sinais ? `<h2>A semana</h2><div class="cartao rs-sinais">${sinais}</div>` : ""}
        ${proxima ? `<h2>Próxima ovelha</h2>${proxima}` : ""}
        <div class="rs-links">
          ${outras.length ? `<button class="cartao" id="rs-ent">O que cada ovelha preparou ${I.seta}</button>` : ""}
          <button class="cartao" id="rs-tudo">Resumo completo do Shepherd ${I.seta}</button>
        </div>
        <div class="cartao rs-completo" id="rs-completo" ${aberto.completo ? "" : "hidden"}><div class="texto-md">${R.resumo_html}</div></div>
      </div>
    </div>
    ${outras.length ? `<div class="titulo-sec" id="rs-entregas"><div><span class="kick">O que cada ovelha preparou</span><h2>As entregas da semana</h2></div></div><div class="ent-grade">${outras.map((e) => cartaoEntrega(e)).join("")}</div>` : ""}
  </div>`, "rodada");
  ligaEntregas();
  ligaAcoes(); // as ações do plano e do foco, no cartão do plano da semana
  const responde = async (i, resposta) => {
    try {
      const r = await api("/api/rodada/decisao", { method: "POST", body: { i, resposta } });
      R.decisoes = r.decisoes;
      const N = await api("/api/rodada").catch(() => null); // a decisão pode ter deixado a árvore desatualizada
      if (N) R.arvore = N.arvore;
      if (resposta) aviso("Resposta guardada.");
      rodadaResumo(R, aberto);
    } catch (e) { aviso(e.message); }
  };
  $$("[data-dec]").forEach((c) => {
    const d = dec[Number(c.dataset.dec)];
    $$("[data-op]", c).forEach((b) => (b.onclick = () => {
      const o = d.opcoes[Number(b.dataset.op)];
      if (!o.endsWith("…")) return responde(d.i, o);
      const f = $(".rs-livre", c); f.hidden = false; f.dataset.prefixo = o.replace(/…$/, ""); $("textarea", f).placeholder = `${o.replace(/…$/, "")}: conte em uma linha`; $("textarea", f).focus();
    }));
    if ($("[data-livre]", c)) $("[data-livre]", c).onclick = () => { const f = $(".rs-livre", c); f.hidden = false; delete f.dataset.prefixo; $("textarea", f).focus(); };
    if ($(".rs-livre", c)) $(".rs-livre", c).onsubmit = (e) => {
      e.preventDefault();
      const v = $("textarea", e.target).value.trim();
      if (!v) return aviso("Escreva ou fale a sua resposta.");
      responde(d.i, e.target.dataset.prefixo ? `${e.target.dataset.prefixo}: ${v}` : v);
    };
    if ($("[data-muda]", c)) $("[data-muda]", c).onclick = () => responde(d.i, "");
  });
  $$("[data-sinal] .rs-ver").forEach((b) => (b.onclick = () => { const k = b.closest("[data-sinal]").dataset.sinal; aberto[k] = !aberto[k]; rodadaResumo(R, aberto); }));
  if ($("#rs-foco")) $("#rs-foco").onclick = () => { window.scrollTo(0, 0); telaArvore(R); };
  $("#rs-tudo").onclick = () => { aberto.completo = !aberto.completo; $("#rs-completo").hidden = !aberto.completo; if (aberto.completo) $("#rs-completo").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  if ($("#rs-ent")) $("#rs-ent").onclick = () => $("#rs-entregas").scrollIntoView({ behavior: "smooth", block: "start" });
  $$(".rs-pp").forEach((a) => (a.onclick = (e) => { e.preventDefault(); $(a.getAttribute("href"))?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  if ($("#refaz")) $("#refaz").onclick = async () => {
    try { await api("/api/rodada/refazer", { method: "POST", body: {} }); telaRodada(); }
    catch (e) { aviso(e.message); telaRodada(); }
  };
}

// ---------- A Árvore de Decisão: o último passo da rodada ----------
// O Shepherd montou as perguntas no fechamento. O dono toca nas opções (ou escreve) até o foco da semana.
const acoesDoFoco = (f) => f.acoes?.length ? `<ul class="ov-plano-l">${f.acoes.map((a) => `<li class="ac"><span class="pl-bola trava" aria-hidden="true">${I.check}</span><div><p>${esc(a.texto)}</p>
    <div class="pl-meta">${f.ovelha ? tagOvelha(f.ovelha) : ""}${a.quem ? `<span>${I.pessoa}${esc(a.quem)}</span>` : ""}${a.ate ? `<span>${I.relogio}${esc(a.ate)}</span>` : ""}</div></div></li>`).join("")}</ul>` : "";
// A evolução do número do foco, semana a semana: 15% → 11% → 9% · meta 8%.
const evolucaoHtml = (e) => e ? `<div class="evol">${e.pontos.map((v) => `<span>${esc(v)}</span>`).join("<i>→</i>")}${e.meta ? `<i class="meta">· meta <span>${esc(e.meta)}</span></i>` : ""}</div>` : "";
const ACAO_FOCO = { firmar: "firmar o foco mais uma semana", ajustar: "manter o número e atacar outra causa", menor: "fazer menor: só o primeiro passo", medir: "firmar o foco e combinar como medir", trocar: "trocar de foco" };
// O nome da engrenagem como o dono vê no portal (o mesmo do Começar).
const nomeEngrenagem = (id) => (estado.motor?.marco?.engrenagens || []).find(([k]) => k === id)?.[1] || id;
const DIRECAO = (d) => !d ? "" : d.direcao === "menor" ? "quanto menor, melhor" : d.direcao === "maior" ? "quanto maior, melhor" : `melhor entre ${d.min} e ${d.max}`;
const numeroDoFoco = (f) => f.numero ? `<div class="ar-num"><b>${esc(f.numero.nome)}</b><span class="ar-hm"><span><i>hoje</i>${esc(f.numero.hoje)}</span>${f.numero.meta ? `<span class="ar-seta" aria-hidden="true">→</span><span><i>meta</i>${esc(f.numero.meta)}</span>` : ""}</span>${f.numero.direcao ? `<small>${esc(DIRECAO(f.numero.direcao))}</small>` : ""}</div>` : "";
// Como medir o número (quando ele ainda não é medido): o jeito, quem e quando, e a folha para imprimir.
const medicaoDoFoco = (f) => { const m = f.numero?.medicao; return m ? `<div><span class="kick apagado">Como medir</span><ul class="ar-porque"><li>${esc(m.como)}</li>${m.quem || m.quando ? `<li>${esc([m.quem, m.quando].filter(Boolean).join(", "))}</li>` : ""}</ul>
    <div class="rs-bts"><button class="btn sec peq" type="button" data-folha>${I.imprimir} Imprimir a folha de medição</button></div></div>` : ""; };
// A folha de medição: só aparece na impressão (o mesmo jeito de imprimir das entregas).
const folhaDeMedicao = (f) => { const n = f.numero, m = n?.medicao; if (!m) return "";
  return `<div class="ar-folha" id="ar-folha"><h2>Folha de medição: ${esc(n.nome)}</h2><p>${esc(f.titulo)}</p>
    <p><b>Como medir:</b> ${esc(m.como)}${m.quem ? ` · <b>Quem:</b> ${esc(m.quem)}` : ""}${m.quando ? ` · <b>Quando:</b> ${esc(m.quando)}` : ""}${n.meta ? ` · <b>Meta:</b> ${esc(n.meta)}` : ""}${n.direcao ? ` (${esc(DIRECAO(n.direcao))})` : ""}</p>
    <table><thead><tr><th>Dia</th><th>${esc(n.nome)}</th><th>Quem anotou</th><th>Observação</th></tr></thead><tbody>${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].map((d) => `<tr><td>${d}</td><td></td><td></td><td></td></tr>`).join("")}</tbody></table>
    <p>Na rodada de segunda, é este o número que o Shepherd pergunta.</p></div>`; };
const ligaFolha = (raiz = document) => $$("[data-folha]", raiz).forEach((b) => (b.onclick = () => {
  const el = $("#ar-folha"); if (!el) return;
  el.classList.add("imprime"); document.body.classList.add("imprimindo");
  window.print();
  el.classList.remove("imprime"); document.body.classList.remove("imprimindo");
}));

function cartaoDoFoco(R) {
  if (!R.ia) return "";
  const f = R.arvore?.escolha?.foco;
  if (f) return `<div class="cartao rs-dec feito ar-cartao"><span class="kick">O foco da semana</span><p class="rs-q">${esc(f.titulo)}</p>${numeroDoFoco(f)}
    <div class="rs-bts"><button class="btn sec peq" id="rs-foco">Ver ou trocar o foco</button></div></div>`;
  const ctx = R.arvore?.estado === "pronta" && R.arvore.contexto;
  return `<div class="cartao rs-dec ar-cartao ar-pede"><span class="kick">Uns 2 minutos</span><p class="rs-q">Qual vai ser o foco desta semana?</p>
    <p class="rs-porque">${ctx ? esc(ctx) + " " : ""}2 ou 3 toques e o foco fica pronto.</p>
    <div class="rs-bts"><button class="btn peq" id="rs-foco">Escolher o foco ${I.seta}</button></div></div>`;
}

async function telaArvore(R, st = { caminho: [], no: null, foco: null }) {
  const A = R.arvore;
  const sh = ovelha("shepherd");
  const moldura = (miolo) => casca(`<div class="rs ar" id="ar">
    <button class="btn fantasma peq ar-volta" type="button" id="ar-resumo">Voltar ao resumo</button>
    <div class="kick">Rodada de ${R.semana_br} · o foco da semana</div>
    <div class="rs-topo" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<h1>${esc(A?.estado === "pronta" && A.contexto ? A.contexto : "Vamos fechar o foco da semana.")}</h1></div>
    ${miolo}</div>`, "rodada");
  const liga = () => { $("#ar-resumo").onclick = () => { window.scrollTo(0, 0); telaRodada(); }; };
  // Ainda não está pronta: pede ao Shepherd (se for preciso) e confere de novo a cada 3 segundos.
  if (A?.estado !== "pronta") {
    if (A?.estado === "erro" && !st.pediu) {
      moldura(`<div class="cartao alerta-rd"><div><b>Não consegui montar as perguntas desta vez.</b><p>O serviço de IA está instável. As respostas da rodada estão guardadas.</p></div><button class="btn peq" id="ar-refaz">Tentar de novo</button></div>`);
      liga();
      $("#ar-refaz").onclick = () => telaArvore({ ...R, arvore: null }, { ...st, pediu: false });
      return;
    }
    moldura(`<div class="cartao ar-pensa">${avatarDe("shepherd")}<div><b>O Shepherd está montando as perguntas com o que você respondeu na rodada.</b><span>Costuma levar menos de um minuto. <span class="rd-dig"><i></i><i></i><i></i></span></span></div></div>`);
    liga();
    try {
      if (!st.pediu) { await api("/api/rodada/arvore", { method: "POST", body: {} }); st.pediu = true; }
      clearTimeout(telaArvore.t);
      telaArvore.t = setTimeout(async () => {
        if (!$("#ar")) return;
        const N = await api("/api/rodada").catch(() => null);
        if (!$("#ar") || !N) return;
        telaArvore(N, N.arvore?.estado === "erro" ? { ...st, pediu: false } : st);
      }, 3000);
    } catch (e) {
      moldura(`<div class="cartao alerta-rd"><div><b>Não consegui montar as perguntas agora.</b><p>${esc(e.message)}</p></div><button class="btn peq" id="ar-refaz">Tentar de novo</button></div>`);
      liga();
      $("#ar-refaz").onclick = () => telaArvore({ ...R, arvore: null }, { ...st, pediu: false });
    }
    return;
  }
  // O caminho até aqui: cada pergunta e o que o dono tocou ou escreveu.
  const feito = st.caminho.map((c) => `<div class="ar-feito"><small>${esc(c.pergunta)}</small><span class="ar-esc">${esc(c.resposta)}</span></div>`).join("");
  const escolha = A.escolha;
  let atual;
  if (escolha && !st.trocando) {
    const f = escolha.foco;
    st.caminho = [];
    atual = (escolha.caminho || []).map((c) => `<div class="ar-feito"><small>${esc(c.pergunta)}</small><span class="ar-esc">${esc(c.resposta)}</span></div>`).join("") + focoCartao(f, true);
  } else if (st.pensando) {
    atual = `<div class="cartao ar-pensa">${avatarDe("shepherd")}<div><b>O Shepherd está montando o foco com o que você escreveu.</b><span><span class="rd-dig"><i></i><i></i><i></i></span></span></div></div>`;
  } else if (st.foco) {
    atual = focoCartao(st.foco, false);
  } else {
    const n = A.perguntas[st.no || A.raiz];
    atual = `<div class="cartao ar-perg"><div class="ar-fala">${avatarDe("shepherd")}<div><small>Shepherd</small><p class="ar-q">${esc(n.pergunta)}</p>${n.contexto ? `<p class="ar-ctx">${esc(n.contexto)}</p>` : ""}${evolucaoHtml(n.evolucao)}</div></div>
      <div class="ar-ops">${n.opcoes.map((o, i) => `<button class="ar-opt${o.recomenda ? " rec" : ""}" type="button" data-op="${i}"><span class="ar-topo"><span class="t">${esc(o.texto)}</span>${o.recomenda ? `<span class="ar-rec">Shepherd recomenda</span>` : ""}</span>
        ${o.evidencia || o.recomenda ? `<span class="ev">${esc(o.evidencia)}${o.recomenda ? ` <b>${esc(o.evidencia ? "· " : "")}${esc(o.recomenda)}</b>` : ""}</span>` : ""}</button>`).join("")}</div>
      <form class="ar-livre" id="ar-livre"><input maxlength="1000" placeholder="Ou escreva com as suas palavras" aria-label="Ou escreva com as suas palavras"><button class="btn sec peq">Enviar ${I.enviar}</button></form>
      ${st.caminho.length ? `<button class="btn fantasma peq ar-volta" type="button" id="ar-volta">Voltar uma pergunta</button>` : ""}</div>`;
  }
  moldura(`<div class="ar-raiz"><small>Árvore de decisão</small><span>${escolha && !st.trocando ? "O foco que você escolheu" : "Fechar o foco da semana"}</span></div>
    <div class="ar-tronco">${escolha && !st.trocando ? "" : feito}${atual}</div>`);
  liga();
  const de = (no) => A.perguntas[no || A.raiz];
  $$("[data-op]").forEach((b) => (b.onclick = () => {
    const n = de(st.no), o = n.opcoes[Number(b.dataset.op)];
    st.caminho.push({ no: st.no, pergunta: n.pergunta, resposta: o.texto });
    if (A.focos[o.leva_a]) st.foco = { id: o.leva_a, ...A.focos[o.leva_a] };
    else st.no = o.leva_a;
    telaArvore(R, st);
  }));
  if ($("#ar-volta")) $("#ar-volta").onclick = () => { const c = st.caminho.pop(); st.no = c.no; st.foco = null; telaArvore(R, st); };
  if ($("#ar-livre")) $("#ar-livre").onsubmit = async (e) => {
    e.preventDefault();
    const texto = $("input", e.target).value.trim();
    if (!texto) return aviso("Escreva o que é mais importante nesta semana.");
    const n = de(st.no);
    const caminho = [...st.caminho, { no: st.no, pergunta: n.pergunta, resposta: texto }];
    telaArvore(R, { ...st, pensando: true });
    try {
      const r = await api("/api/rodada/foco/livre", { method: "POST", body: { texto, caminho } });
      telaArvore(R, { ...st, caminho, foco: r.foco, pensando: false });
    } catch (err) { aviso(err.message); telaArvore(R, { ...st, pensando: false }); }
  };
  ligaFolha();
  if ($("#ar-sim")) $("#ar-sim").onclick = async () => {
    $("#ar-sim").disabled = true;
    try {
      const r = await api("/api/rodada/foco", { method: "POST", body: { id: st.foco.id, caminho: st.caminho } });
      R.arvore = { ...A, escolha: r.escolha };
      R.prioridade = r.escolha.foco.titulo;
      aviso("Combinado. O Shepherd pergunta por ele na próxima rodada.");
      window.scrollTo(0, 0);
      rodadaResumo(R);
    } catch (err) {
      aviso(err.message);
      const N = await api("/api/rodada").catch(() => null);
      if (N?.arvore?.estado === "desatualizada") return telaArvore(N, { caminho: [], no: null, foco: null });
      $("#ar-sim").disabled = false;
    }
  };
  if ($("#ar-outra")) $("#ar-outra").onclick = () => { const c = st.caminho.pop(); st.no = c?.no || null; st.foco = null; telaArvore(R, st); };
  if ($("#ar-troca")) $("#ar-troca").onclick = async () => {
    try {
      await api("/api/rodada/foco", { method: "POST", body: { id: "" } });
      R.arvore = { ...A, escolha: null }; R.prioridade = null;
      telaArvore(R, { caminho: [], no: null, foco: null });
    } catch (err) { aviso(err.message); }
  };
}
// O foco, como o Shepherd propõe (com os botões) ou como ficou escolhido.
function focoCartao(f, escolhido) {
  return `<div class="cartao ar-foco"><span class="kick">${escolhido ? "O foco da semana" : "Shepherd · o foco da semana"}</span><h3>${esc(f.titulo)}</h3>
    ${f.livre ? `<p class="ar-ctx">Você escreveu: “${esc(f.livre)}”</p>` : ""}${numeroDoFoco(f)}
    ${f.acoes?.length ? `<div><span class="kick apagado">O que fazer${f.ovelha ? ` · acompanha: ${esc(ovelha(f.ovelha)?.nome || "")}` : ""}</span>${acoesDoFoco(f)}</div>` : ""}
    ${f.porque?.length || f.numero?.medicao ? `<details class="ar-mais"><summary>${[f.porque?.length && "Por que este foco", f.numero?.medicao && "como medir"].filter(Boolean).join(" e ")}</summary>
      ${f.porque?.length ? `<ul class="ar-porque">${f.porque.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}${medicaoDoFoco(f)}
      ${f.engrenagem ? `<p class="ar-eng">Engrenagem: ${esc(nomeEngrenagem(f.engrenagem))}</p>` : ""}</details>` : ""}
    ${escolhido ? `<div class="rs-bts"><button class="btn sec peq" type="button" id="ar-troca">Trocar o foco</button></div>`
      : `<div class="rs-bts"><button class="btn" type="button" id="ar-sim">${I.check} Esse é o foco</button><button class="btn sec" type="button" id="ar-outra">Voltar uma pergunta</button></div>`}</div>${folhaDeMedicao(f)}`;
}

// ---------- A página de cada ovelha, no seu time ----------
async function telaTime(slug) {
  const r = await carregaRebanho(true);
  const m = estado.motor, t = ovelha(slug);
  if (!t) return ir("/", true);
  const a = r.agentes.find((x) => x.slug === slug);
  const [info, P, ag] = await Promise.all([api(`/api/ovelhas/${slug}/entregas`), m.plano ? api("/api/plano").catch(() => null) : null,
    api(`/api/agentes/${slug}`).catch(() => null)]);
  if (ag) estado.agentes[slug] = ag;
  const noPlano = P?.plano && slug !== "shepherd" ? cartaoNoPlano(P, slug) : "";
  const dep = t.depende ? ovelha(t.depende.slug) : null;
  const ela = slug === "shepherd" ? "ele" : "ela";
  const kick = t.ativa ? `Seu time · ${slug === "shepherd" ? "ativo" : "ativa"} desde ${dataCurta(t.ativada_em)}${t.antecipada ? " · ativada antes da hora" : ""}`
    : slug === m.proxima ? "Seu time · próxima a entrar" : "Seu time · apagada";
  const perguntas = info.perguntas ? (info.entregas.length || !info.perguntas.montagem.length ? info.perguntas.semana : info.perguntas.montagem) : [];
  const listaPerg = perguntas.length ? `<ol class="ov-perg">${perguntas.map((p) => `<li>${esc(p.texto.replace("{prioridade}", "…").replace(" ({reuniao})", ""))}</li>`).join("")}</ol>` : "";
  const trilha = trilhaDaOvelha(m, t, P);
  // Na rodada: uma fala curta da ovelha; as perguntas ficam recolhidas.
  const nPerg = perguntas.length;
  const naRodada = (fala) => `<div class="cartao ov-rodada"><div class="rd-m" style="--c:${t.cor};--t:${t.tom}">${avatarDe(slug)}<div class="b"><small>${esc(t.nome)} · na rodada</small>${fala}</div></div>
    ${nPerg ? `<details class="ov-det"><summary>Ver ${nPerg === 1 ? "a pergunta" : `as ${nPerg} perguntas`}</summary>${listaPerg}</details>` : ""}</div>`;
  let corpo;
  if (!t.ativa) {
    const pode = m.marco.feito && slug === m.proxima;
    corpo = `${trilha}<div class="ov-grade"><div>${noPlano || ""}
      <div class="cartao ov-entra"><div class="ov-bt">${!m.marco.feito ? `<a class="btn" href="/comecar" data-ir>Começar primeiro ${I.seta}</a>`
          : pode ? `<button class="btn" id="ativar" style="background:var(--cor)">${t.recomendada ? `Ativar ${esc(oA(t))}` : `Ativar ${esc(oA(t))} antes da hora`}</button>`
          : `<span class="chip trava">${CAD} Antes, ${esc(oA(dep))} precisa entrar</span>`}</div>
        <p class="rd-vazio">Quem manda é o critério, não o calendário.</p></div></div>
      <div class="ov-lado">${naRodada(nPerg ? `Quando eu entrar, faço ${nPerg === 1 ? "1 pergunta" : `${nPerg} perguntas`} para montar a minha parte.` : "Quando eu entrar, faço as minhas perguntas na rodada.")}</div></div>`;
  } else {
    const pesq = slug === "clara-cliente" ? "cliente" : slug === "mimosa-equipe" ? "equipe" : null;
    const temEntrega = info.entregas.length > 0;
    const esquerda = `${noPlano}
        ${pesq ? `<div class="cartao pesq" id="pesq"><span class="kick">${pesq === "cliente" ? "Pesquisa com clientes" : "Pesquisa da equipe · sem identificação"}</span><p class="rd-vazio">Carregando…</p></div>` : ""}
        ${temEntrega ? `<div class="titulo-sec"><div><span class="kick">O que ${ela} preparou</span><h2>Entregas</h2></div></div>
          <div class="ent-grade um">${info.entregas.map((e) => cartaoEntrega({ ...e, agente: slug }, { comNome: false })).join("")}</div>` : ""}`;
    const lado = `${naRodada(slug === "shepherd" ? "Abro a rodada toda semana e, no fim, resumo o que andou e o que travou."
          : `${nPerg ? `Faço ${nPerg === 1 ? "1 pergunta" : `${nPerg} perguntas`} e confiro` : "Confiro"} as ações da semana, com a prova.`)}
        ${!temEntrega ? `<div class="cartao ov-vazio"><span class="ov-caixa" aria-hidden="true">${I.livro}</span><div><b>Primeira entrega</b><p>Chega quando você fechar a rodada.</p>
          <a href="/rodada" data-ir>Ir para a rodada ${I.seta}</a></div></div>` : ""}`;
    // Sem nada à esquerda (o Shepherd antes da primeira entrega), os dois cartões ficam lado a lado.
    corpo = `${trilha}${esquerda.trim() ? `<div class="ov-grade"><div>${esquerda}</div><div class="ov-lado">${lado}</div></div>` : `<div class="grade g2 ov-par">${lado}</div>`}`;
  }
  casca(`<div style="${corVars(t)}"><section class="ag-cab ${t.ativa ? "" : "ag-trava"}"><div><div class="kick">${kick}</div>
    <h1>${esc(t.nome)} <span>· ${esc(t.engrenagem)}</span></h1><p>${esc(PAPEL[slug] || a?.o_que_faz || "")}</p>
    <div class="chips"><span class="chip ${t.ativa ? "verde" : ""}">${t.ativa ? "✓ No seu time" : "Apagada"}</span>${t.ativa && t.pronta && slug !== "shepherd" ? `<span class="chip verde">✓ Pegou</span>` : ""}
      ${t.ativa ? `<a class="btn peq" href="/agentes/${slug}/usar/conversar" data-ir data-ov-ir="usar/conversar" style="background:var(--cor)">Conversar ${I.seta}</a>` : ""}</div></div>
    <img src="/img/${t.imagem}" alt="${esc(t.nome)}"></section>
    ${ag ? abasDaOvelha(ag) : ""}
    <div id="ov-subs"></div><div id="ov-time">${corpo}</div><div id="ov-aba" hidden></div></div>`, slug);
  ligaEntregas();
  andaNaTrilha();
  ligaCurtos();
  if ($("#ativar")) $("#ativar").onclick = () => ativaOvelha(t);
  if ($("#pesq")) carregaPesquisa(slug === "clara-cliente" ? "cliente" : "equipe", $("#pesq"));
  ligaAcoes();
  if (ag) $$("#ov-abas button").forEach((b) => (b.onclick = () => (b.classList.contains("travada") ? aviso(`Libera depois ${deX(ag.depende)}.`) : abaDaOvelha(ag, b.dataset.ov))));
  // Os atalhos do cartão Conversar abrem a aba aqui mesmo, sem sair da página.
  if (ag) $$("[data-ov-ir]").forEach((l) => l.addEventListener("click", (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const [aba, sub] = l.dataset.ovIr.split("/");
    abaDaOvelha(ag, aba, sub);
    $("#ov-abas").scrollIntoView({ behavior: "smooth", block: "start" });
  }, true));
}

// As abas da página da ovelha, logo abaixo do cabeçalho: "No seu time" (o trabalho dela agora: o
// plano, as entregas, as perguntas) e as mesmas abas da página do Claude: Entender, Usar e Instalar.
const ABAS_OV = [["time", "No seu time"], ["entender", "Entender"], ["usar", "Usar"], ["instalar", "Instalar no Claude"]];
function abasDaOvelha(a) {
  const inst = a.progresso.status === "Instalado";
  const travada = (k) => !a.liberado && (k === "usar" || k === "instalar");
  return `<nav class="abas3 ov-abas3" id="ov-abas">${ABAS_OV.map(([k, n]) => `<button type="button" data-ov="${k}" class="${k === "time" ? "on" : ""} ${travada(k) ? "travada" : ""}">${travada(k) ? CAD : ""}${k === "entender" ? `Entender ${oA(a)}` : n}${k === "instalar" && a.liberado ? `<span class="c">${inst ? "✓" : a.progresso.n + "/" + a.progresso.total}</span>` : ""}</button>`).join("")}</nav>`;
}
function abaDaOvelha(a, aba, sub) {
  $$("#ov-abas button").forEach((b) => b.classList.toggle("on", b.dataset.ov === aba));
  const time = $("#ov-time"), el = $("#ov-aba"), subsEl = $("#ov-subs");
  time.hidden = aba !== "time";
  el.hidden = aba === "time";
  const subs = aba === "time" ? [] : subsDe(aba);
  if (!subs.length) sub = null;
  else if (!subs.some(([k]) => k === sub)) sub = subs[0][0];
  subsEl.innerHTML = subs.length ? `<div class="subabas">${subs.map(([k, n]) => `<button type="button" data-sub="${k}" class="${k === sub ? "on" : ""}">${n}</button>`).join("")}</div>` : "";
  $$("#ov-subs button").forEach((b) => (b.onclick = () => abaDaOvelha(a, aba, b.dataset.sub)));
  if (aba === "time") return;
  el.innerHTML = "";
  ({ instalar: abaInstalar, conversar: abaConversar, "primeiro-teste": abaTeste, exemplos: abaExemplos, "visao-geral": abaVisao,
    arquitetura: abaArquitetura, templates: abaTemplates, "resultado-esperado": abaResultado })[sub || aba](a, el);
}

// O que é da ovelha no Plano da Excelência: o foco dela e as ações que ela acompanha nesta semana
// (ou, se nesta semana não tem nenhuma, as da próxima semana em que tiver).
function cartaoNoPlano(P, slug) {
  const f = P.fases.find((x) => x.ovelha === slug);
  if (!f) return "";
  const t = ovelha(slug), atual = Math.max(1, P.semana_atual);
  const dela = (s) => s.acoes.filter((a) => (a.ovelha || s.ovelha) === slug);
  const sem = P.plano.semanas.find((s) => s.semana === atual && dela(s).length) || P.plano.semanas.find((s) => s.semana > atual && dela(s).length);
  const nesta = sem?.semana === atual && P.semana_atual >= 1;
  const marcavel = P.estado === "aprovado";
  // As ações dela que passaram do prazo sem ser feitas, de semanas antes da que aparece.
  const atrasadas = P.plano.semanas.filter((s) => s.semana < (sem?.semana ?? 99)).flatMap((s) => dela(s)).filter((a) => a.atrasada);
  if (!sem && !atrasadas.length) return "";
  return `<div class="cartao ov-plano" style="--c:${t.cor};--t:${t.tom}">
    <div class="ov-plano-cab"><h3>${sem ? (nesta ? "Nesta semana" : `Semana ${sem.semana}`) : "Atrasadas"} ${sem ? `<span class="pl-data">${sem.inicio_br}</span>` : ""}${P.estado === "aprovado" ? "" : `<span class="ov-rasc">plano não aprovado</span>`}</h3><a href="/plano" data-ir>Ver o plano ${I.seta}</a></div>
    ${atrasadas.length && sem ? `<h4 class="ac-atrasadas">Atrasadas <span class="pl-data">${atrasadas.length}</span></h4>` : ""}
    ${atrasadas.length ? `<ul class="ov-plano-l curto">${atrasadas.map((a) => itemCurto(a, { marcavel })).join("")}</ul>` : ""}
    ${sem ? `<ul class="ov-plano-l curto">${dela(sem).map((a) => itemCurto(a, { marcavel })).join("")}</ul>` : ""}
  </div>`;
}

// O critério de cada ovelha "pegar", em três pedaços curtos (o texto inteiro fica no título).
const PEGA = {
  shepherd: ["Ponto de partida escrito", "Número de hoje anotado", "1ª reunião marcada"],
  "aurora-rotina": ["8 de 10 tarefas feitas, com prova", "Zero falha nas críticas", "2 semanas sem você lembrar"],
  "mimosa-equipe": ["Cada processo com um dono", "Equipe ouvida e com retorno", "Alerta virou ação"],
  "clara-cliente": ["30 respostas de clientes", "Reclamações por tema", "Retorno a quem reclamou"],
  "firmina-acoes": ["Ações num lugar só", "Cobrança toda semana", "Feita = com prova"],
  "dolly-padrao": ["Padrão em uso", "Novato fez só lendo", "Duas notas iguais"],
  "lupita-auditoria": ["2 rondas na data", "Todo 0 ou 1 vira ação", "Correções conferidas"],
  "estrela-meta": ["Realizado lançado todo dia", "Você sabe se bate a meta", "Uma alavanca por número"],
};

// A trilha da ovelha, desenhada: três paradas num caminho (como no livro) e a ovelha andando nele.
// paradas: [{ img, icone, titulo, sub, cinza, chips }]; pos: de 0 a 1, onde a ovelha está.
const TRILHA_D = "M100 104C230 34 370 154 500 94C630 34 770 154 900 104";
function trilhaHtml({ titulo, kick, paradas, pos, andando, cor, tom }) {
  return `<section class="cartao ov-trilha" style="--c:${cor};--t:${tom}">
    <div class="tr-cab"><span class="kick">${esc(kick)}</span>${titulo ? `<h2>${esc(titulo)}</h2>` : ""}</div>
    <div class="tr-cena${paradas.some((p) => p.chips) ? "" : " tr-baixa"}">
      <svg viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true">
        <path d="${TRILHA_D}" class="tr-chao"/><path d="${TRILHA_D}" class="tr-feito" pathLength="1" style="stroke-dasharray:${pos} 1"/>
        <path d="${TRILHA_D}" class="tr-pontos"/></svg>
      ${paradas.map((p, i) => `<div class="tr-parada p${i}${p.cinza ? " tr-cinza" : ""}${p.ok ? " tr-ok" : ""}">
        <span class="tr-marca">${p.img ? `<img src="/img/${p.img}" alt="">` : p.icone}</span>
        <b>${esc(p.titulo)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ""}
        ${p.chips ? `<ul class="tr-chips" title="${esc(p.dica || "")}">${p.chips.map((c) => `<li>${p.ok ? I.check : ""}${esc(c)}</li>`).join("")}</ul>` : ""}</div>`).join("")}
      ${andando ? `<img class="tr-andando" data-pos="${pos}" src="/img/${andando}" alt="">` : ""}
    </div></section>`;
}
// Põe a ovelha em cima do caminho, no ponto certo (o SVG estica; a posição vai em %).
function andaNaTrilha(raiz = document) {
  $$(".tr-andando", raiz).forEach((img) => {
    const path = img.parentElement.querySelector(".tr-chao"), L = path.getTotalLength();
    const pt = path.getPointAtLength(L * Number(img.dataset.pos));
    img.style.left = `${pt.x / 10}%`; img.style.top = `${(pt.y / 170) * 100}%`;
  });
}
const ICO_BANDEIRA = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>';
const ICO_TROFEU = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';

function trilhaDaOvelha(m, t, P) {
  // O Shepherd: o caminho do dono até a rodada virar hábito.
  if (t.slug === "shepherd") {
    const aprovado = P?.estado === "aprovado", rodou = !!m.rodada;
    return trilhaHtml({ kick: "O caminho com o Shepherd", titulo: "Do ponto de partida à rodada toda semana", cor: t.cor, tom: t.tom, andando: t.imagem,
      pos: !m.marco.feito ? 0.06 : !aprovado ? 0.3 : !rodou ? 0.62 : 0.94,
      paradas: [{ icone: `<span class="tr-n">1</span>`, titulo: "Ponto de partida", sub: m.marco.feito ? "✓ Feito" : "Começar", ok: m.marco.feito },
        { icone: ICO_BANDEIRA, titulo: "Plano aprovado", sub: aprovado ? "✓ Aprovado" : P?.plano ? "Pronto para você aprovar" : "Montando", ok: aprovado },
        { icone: I.rodada, titulo: "Rodada da semana", sub: rodou ? "✓ Rodando" : "Toda semana, no seu dia", ok: rodou }] });
  }
  const i = m.time.findIndex((x) => x.slug === t.slug), prox = m.time[i + 1], dep = t.depende ? ovelha(t.depende.slug) : null;
  const f = P?.fases?.find((x) => x.ovelha === t.slug);
  const quando = f ? `${semanasDe(f)} · ${f.inicio_br} a ${f.fim_br}` : `Por volta da semana ${t.semana}`;
  const pega = { icone: ICO_BANDEIRA, titulo: t.pronta ? "Pegou" : "Pegar", chips: PEGA[t.slug], dica: t.libera, ok: t.pronta };
  const fim = prox ? { img: prox.imagem, titulo: `${prox.nome} entra`, sub: prox.engrenagem, cinza: !prox.ativa } : { icone: ICO_TROFEU, titulo: "90 dias", sub: "O Motor girando" };
  if (!t.ativa) {
    const depPronta = dep?.pronta;
    return trilhaHtml({ kick: `O caminho ${deX(t)}`, titulo: f?.foco || "", cor: t.cor, tom: t.tom, pos: depPronta ? 0.5 : 0.22, andando: null,
      paradas: [dep ? { img: dep.imagem, titulo: `${dep.nome} pega`, sub: depPronta ? "✓ Já pegou" : "Ainda não pegou", ok: depPronta } : { icone: ICO_BANDEIRA, titulo: "Começar" },
        { img: t.imagem, titulo: `${t.nome} entra`, sub: quando, cinza: true }, pega] });
  }
  // Onde ela está: montando (anda pelas semanas dela), pegou (na bandeira), passou (a próxima já entrou).
  const S = Math.max(1, P?.semana_atual || 1);
  const dentro = f ? Math.min(1, Math.max(0, (S - f.de + 0.5) / (f.ate - f.de + 1))) : 0.3;
  const pos = prox?.ativa ? 0.92 : t.pronta ? 0.5 : 0.06 + 0.4 * dentro;
  return trilhaHtml({ kick: `O caminho ${deX(t)}`, titulo: f?.foco || "", cor: t.cor, tom: t.tom, pos, andando: t.imagem,
    paradas: [{ icone: `<span class="tr-n">1</span>`, titulo: "Montar", sub: quando, ok: true }, pega, fim] });
}

async function ativaOvelha(t, antecipar = false) {
  const r = await fetch(`/api/ovelhas/${t.slug}/ativar`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ antecipar }) });
  const d = await r.json().catch(() => ({}));
  if (r.ok) { aviso(`${maiuscula(oA(t))} entrou no seu time. As perguntas ${deX(t)} ${estado.motor.rodada?.estado === "aberta" ? "já estão na rodada desta semana" : "entram na próxima rodada"}.`); return telaTime(t.slug); }
  if (!d.aviso) return aviso(d.erro || "Não deu para ativar agora.");
  const sh = ovelha("shepherd");
  document.body.insertAdjacentHTML("beforeend", `<div class="modal" role="dialog" aria-modal="true"><div class="modal-caixa" style="max-width:520px">
    <div class="rd-m" style="--c:${sh.cor};--t:${sh.tom}">${avatarDe("shepherd")}<div class="b"><small>Shepherd</small>${esc(d.erro)}</div></div>
    <div class="ov-bt" style="margin-top:18px"><button class="btn" id="esperar">Vou esperar</button><button class="btn sec" id="mesmo">Ativar mesmo assim</button></div></div></div>`);
  $("#esperar").onclick = () => $(".modal").remove();
  $("#mesmo").onclick = () => { $(".modal").remove(); ativaOvelha(t, true); };
}

async function carregaPesquisa(tipo, el) {
  const p = await api(`/api/pesquisas/${tipo}`);
  const cliente = tipo === "cliente";
  const res = !p.n ? `<p class="rd-vazio">Nenhuma resposta ainda. Coloque o QR no balcão ou mande o link ${cliente ? "para os clientes" : "no grupo da equipe"}.</p>`
    : `<div class="pesq-num"><div><span>Respostas (14 dias)</span><b>${p.n}</b></div><div><span>Nota 9 ou 10</span><b>${p.promotores}</b></div><div><span>Nota até 6</span><b>${p.detratores}</b></div><div><span>Saldo</span><b>${p.nps}</b></div></div>
      ${cliente && p.n < 30 ? `<p class="rd-vazio">Com menos de 30 respostas, é só uma primeira leitura.</p>` : ""}
      ${p.escondido ? `<p class="rd-vazio">Os comentários aparecem a partir de ${p.minimo_anonimo} respostas, para ninguém ser identificado.</p>`
        : `<ul class="pesq-lista">${p.itens.slice(0, 20).map((i) => `<li><span class="nota n${i.nota >= 9 ? "p" : i.nota <= 6 ? "d" : "n"}">${i.nota}</span><span>${esc(i.motivo || "(sem motivo)")}${i.contato ? `<small>Deixou contato: ${esc(i.contato)}</small>` : ""}</span></li>`).join("")}</ul>`}`;
  el.innerHTML = `<span class="kick">${cliente ? "Pesquisa com clientes" : "Pesquisa da equipe · sem identificação"}</span>
    <div class="pesq-topo"><div class="qr">${p.qr}</div><div>
      <p>${cliente ? "Duas perguntas: uma nota de 0 a 10 e o motivo. O cliente responde pelo celular, sem baixar nada." : "Duas perguntas, sem nome. Ninguém sabe quem respondeu, nem você."}</p>
      <div class="pesq-link"><input readonly value="${esc(p.link)}"><button class="btn sec peq" id="cp-link">${I.copiar} Copiar</button></div>
      <div class="ov-bt"><a class="btn sec peq" href="${zap((cliente ? "Pode nos ajudar? São 30 segundos: " : "Pesquisa rápida da equipe, sem identificação: ") + p.link)}" target="_blank" rel="noopener">${I.zap} Mandar no WhatsApp</a>
        <button class="btn fantasma peq" id="baixa-qr">${I.baixar} Baixar o QR</button></div></div></div>
    ${res}`;
  $("#cp-link", el).onclick = () => copiar(p.link, "Link copiado.");
  $("#baixa-qr", el).onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([p.qr], { type: "image/svg+xml" }));
    a.download = `qr-pesquisa-${tipo}.svg`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// ---------- Falar em vez de escrever ----------
// Todo campo de texto ganha um microfone: o navegador transcreve a fala em português
// direto no campo, e o dono confere antes de enviar. Sem custo e sem mandar áudio ao servidor.
// Onde o navegador não reconhece fala, o botão não aparece (o microfone do teclado do celular continua valendo).
const Reconhece = window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>';
let falando = null; // { rec, campo, botao }

function paraDeOuvir() {
  if (!falando) return;
  const f = falando; falando = null;
  try { f.rec.stop(); } catch { /* já parou */ }
  f.botao.classList.remove("on"); f.botao.title = "Falar em vez de escrever";
}

function ouve(campo, botao) {
  if (falando?.campo === campo) return paraDeOuvir();
  paraDeOuvir();
  const rec = new Reconhece();
  rec.lang = "pt-BR"; rec.continuous = true; rec.interimResults = true;
  const base = campo.value.replace(/\s+$/, "");
  const junta = (t) => (base ? base + " " : "") + t;
  rec.onresult = (e) => {
    let t = "";
    for (const r of e.results) t += r[0].transcript;
    t = t.trim();
    if (t) t = t[0].toUpperCase() + t.slice(1);
    campo.value = junta(t);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") aviso("Libere o microfone para este site nas permissões do navegador.");
    else if (e.error === "no-speech") aviso("Não ouvi nada. Toque no microfone e fale de novo.");
    else if (e.error !== "aborted") aviso("Não deu para ouvir agora. Tente de novo ou escreva.");
  };
  rec.onend = () => { if (falando?.rec === rec) paraDeOuvir(); };
  falando = { rec, campo, botao };
  botao.classList.add("on"); botao.title = "Parar de ouvir";
  try { rec.start(); } catch { paraDeOuvir(); }
}

function ligaVoz(campo) {
  if (campo.dataset.voz || campo.hidden || campo.readOnly || campo.type === "hidden") return;
  campo.dataset.voz = "1";
  const tinhaFoco = document.activeElement === campo;
  const caixa = document.createElement("span");
  caixa.className = "voz-caixa" + (campo.tagName === "INPUT" ? " linha" : "");
  campo.before(caixa); caixa.append(campo);
  const b = document.createElement("button");
  b.type = "button"; b.className = "voz"; b.title = "Falar em vez de escrever"; b.setAttribute("aria-label", "Falar em vez de escrever");
  b.innerHTML = MIC + '<span class="voz-onda"><i></i><i></i><i></i></span>';
  b.onclick = () => { ouve(campo, b); if (falando) campo.focus({ preventScroll: true }); };
  caixa.append(b);
  if (tinhaFoco) campo.focus({ preventScroll: true });
}

if (Reconhece) {
  const CAMPOS = "textarea:not([hidden]):not([data-voz]), .rd-det input:not([data-voz]), input.cx:not([data-voz])";
  const varre = () => {
    if (falando && !document.contains(falando.campo)) paraDeOuvir();
    document.querySelectorAll(CAMPOS).forEach(ligaVoz);
  };
  new MutationObserver(varre).observe(document.body, { childList: true, subtree: true });
  varre();
  // Enviar o formulário para de ouvir.
  document.addEventListener("submit", paraDeOuvir, true);
}
