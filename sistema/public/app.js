// Portal do Rebanho do Shepherd · app do navegador (JS puro, sem build).
import { pastoHtml } from "./pasto.js";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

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
  livro: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/></svg>',
  chave: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 9.2-9.2M17 6l3 3M15 8l2 2"/></svg>',
  menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  recolher: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
  busca: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  seta: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  baixo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  baixar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  olho: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  copiar: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  enviar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>',
  alvo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  engrenagem: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  relogio: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  elos: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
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
    if (p === "/" || p === "/painel") return await telaPainel();
    if (p === "/rebanho") return await telaRebanho();
    if (p === "/cerebro") return await telaCerebroGeral();
    if (p === "/materiais") return await telaMateriais();
    if (p === "/admin" && estado.eu.admin) return await telaAdmin();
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
      <p>O Shepherd e as sete ovelhas que tocam as engrenagens do Motor da Excelência, prontos para instalar no Claude da sua empresa e usar aqui mesmo.</p>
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
    <div class="login-links"><a href="/entrar" data-ir>Já tenho senha. Entrar</a></div>`;
  else form = `
    <span class="kick">Recuperar acesso</span>
    <h2>Esqueceu sua senha?</h2>
    <p class="sub">Digite o e-mail da compra. Mandamos um código novo para ele; com o código, você cria a senha nova em “Ativar minha licença”.</p>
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
  if (!estado.rebanho || forcar) estado.rebanho = await api("/api/rebanho");
  return estado.rebanho;
}
// ---------- A jornada: Minha empresa e os oito agentes, um passo de cada vez ----------
const CAD = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const oA = (x) => (x.slug === "minha-empresa" ? "Minha empresa" : x.slug === "shepherd" ? "o Shepherd" : "a " + x.nome);
const deX = (x) => (x.slug === "minha-empresa" ? "de Minha empresa" : x.slug === "shepherd" ? "do Shepherd" : "da " + x.nome);
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ESTADO_TXT = { "s-ok": "Feito", "s-agora": "Agora", "s-livre": "Em andamento", "s-trava": "Bloqueado" };

function passosJornada(r) {
  const lista = [{ slug: "minha-empresa", nome: "Minha empresa", engrenagem: "O cérebro", href: "/cerebro", feito: r.empresa.ok, liberado: true, passo: 1 },
    ...r.agentes.map((a) => ({ ...a, href: `/agentes/${a.slug}`, feito: a.progresso.status === "Instalado" }))];
  return lista.map((x) => ({ ...x, st: x.feito ? "s-ok" : x.slug === r.proximo ? "s-agora" : x.liberado ? "s-livre" : "s-trava" }));
}
const tituloJornada = (r) => `SUA JORNADA · ${passosJornada(r).filter((x) => x.feito).length} DE 9`;
const iconePasso = (x) => (x.slug === "minha-empresa" ? `<span class="ji ji-emp">${I.cerebro}</span>` : `<span class="ji" style="${corVars(x)}"><img src="/img/${x.imagem}" alt=""></span>`);
const seloPasso = (x) => (x.st === "s-ok" ? `<span class="jst jst-ok">OK</span>` : x.st === "s-agora" ? `<span class="jst jst-agora">AGORA</span>`
  : x.st === "s-livre" ? `<span class="jst jst-vem">${x.progresso.pct}%</span>` : `<span class="jst jst-trava" title="Bloqueado">${CAD}</span>`);
const jornadaNav = (r, ativo) => passosJornada(r).map((x, i) => `<a href="${x.href}" data-ir class="${x.st} ${ativo === x.slug || (x.slug === "minha-empresa" && ativo === "cerebro") ? "ativo" : ""}" title="${esc(x.nome)} · ${esc(x.engrenagem)}">
  <span class="jn">${i + 1}</span>${iconePasso(x)}<span class="jt">${esc(x.nome)}<small>${esc(x.engrenagem)}</small></span>${seloPasso(x)}</a>`).join("");
const corVars = (a) => `--cor:${a.cor};--tom:${a.tom}`;

function casca(html, ativo = "") {
  const r = estado.rebanho;
  const eu = estado.eu;
  const nav = (href, ico, txt, chave, selo = "") => `<a href="${href}" data-ir class="${ativo === chave ? "ativo" : ""}"><span class="ico">${ico}</span><span>${txt}</span>${selo}</a>`;
  estado.ativo = ativo;
  app.innerHTML = `<div class="casca ${estado.recolhida ? "recolhida" : ""}">
    <aside class="lateral">
      <a class="marca" href="/" data-ir><img src="/img/cloone-indigo.svg" alt=""><span><b>Rebanho</b><small>Método da Excelência · ${esc(eu.versao)}</small></span></a>
      <nav class="nav">
        ${nav("/", I.painel, "Painel", "painel")}
        ${nav("/materiais", I.livro, "Materiais e modelos", "materiais")}
        ${eu.admin ? nav("/admin", I.chave, "Licenças", "admin") : ""}
      </nav>
      ${r ? `<div class="nav-titulo" id="jor-titulo">${tituloJornada(r)}</div><nav class="nav jor" id="jor">${jornadaNav(r, ativo)}</nav>` : ""}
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
    { tipo: "Página", titulo: "Materiais e modelos", href: "/materiais" },
  ];
  for (const a of r.agentes) {
    itens.push({ tipo: "Agente", titulo: `${a.nome} · ${a.engrenagem}`, sub: a.pessoa, href: `/agentes/${a.slug}` });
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
// Uma decisão só no topo (o próximo passo), a trilha da jornada e o pasto como retrato.
function cartaoPasso(r) {
  const passos = passosJornada(r);
  const i = passos.findIndex((x) => x.slug === r.proximo);
  if (i < 0) return `<section class="passo"><div><div class="kick">Jornada completa · 9 de 9</div><h1>O rebanho está no pasto.</h1>
    <p>Os oito agentes estão instalados. Chame só o Shepherd no seu Claude: ele sabe qual ovelha é a da vez.</p>
    <a class="btn" href="/agentes/shepherd/usar" data-ir>Usar o Shepherd ${I.seta}</a></div><img src="/img/shepherd.webp" alt=""></section>`;
  const x = passos[i], ant = passos[i - 1];
  let titulo, texto, chips, href, img, botao;
  if (x.slug === "minha-empresa") {
    const falta = r.empresa.minimo.filter((m) => !m.feito).length;
    titulo = falta === r.empresa.minimo.length ? "Cadastrar Minha empresa" : "Completar Minha empresa";
    texto = "Responda o básico sobre a sua empresa: o nome, o que faz, quem atende, a promessa e quem ocupa cada cadeira. As respostas viram o cérebro que personaliza os oito agentes e liberam o Shepherd.";
    chips = ["⏱ Leva uns 10 min", `Faltam ${falta} de ${r.empresa.minimo.length} itens básicos`, "Dá para salvar e voltar"];
    href = "/cerebro"; img = "shepherd.webp"; botao = falta === r.empresa.minimo.length ? "Começar" : "Continuar";
  } else {
    const pr = x.progresso;
    titulo = `${pr.n ? "Continuar" : "Instalar"} ${oA(x)}`;
    texto = x.slug === "shepherd" ? "Minha empresa está pronta. Agora instale o Shepherd, o pastor que conduz as outras sete ovelhas na ordem do Motor."
      : `${maiuscula(oA(ant))} já está no pasto. Agora é a vez ${deX(x)} (${x.engrenagem}): ${x.pessoa.toLowerCase()}. Um passo de cada vez, em poucos minutos.`;
    chips = ["⏱ Leva 3 a 5 min", pr.n ? `Etapa ${pr.n + 1} de ${pr.total}` : `${pr.total} etapas guiadas`, `✓ ${ant.nome} ${ant.slug === "minha-empresa" ? "feita" : ant.slug === "shepherd" ? "instalado" : "instalada"}`];
    href = `/agentes/${x.slug}/instalar`; img = x.imagem; botao = pr.n ? "Continuar" : "Começar";
  }
  return `<section class="passo"><div><div class="kick">Seu próximo passo · Passo ${i + 1} de 9</div><h1>${esc(titulo)}</h1><p>${esc(texto)}</p>
    <div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("")}</div>
    <a class="btn" href="${href}" data-ir>${botao} ${I.seta}</a></div><img src="/img/${img}" alt=""></section>`;
}

const trilhaHtml = (r) => `<div class="cartao trilha-cartao"><div class="kick">Sua jornada · um passo de cada vez</div>
  <div class="trilha">${passosJornada(r).map((x) => `<a class="tr ${x.st}" href="${x.href}" data-ir title="${esc(x.nome)} · ${ESTADO_TXT[x.st]}">
    <span class="bola">${x.slug === "minha-empresa" ? I.cerebro : `<img src="/img/${x.imagem}" alt="">`}${x.st === "s-ok" ? '<span class="selo-ok">✓</span>' : ""}</span>
    <b>${esc(x.nome)}</b><small>${ESTADO_TXT[x.st]}</small></a>`).join("")}</div></div>`;

async function telaPainel() {
  const r = await carregaRebanho(true);
  const eu = estado.eu;
  const hora = new Date().getHours();
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const primeiro = (eu.nome || "").split(" ")[0];
  casca(`
    <p class="saudacao">${saud}${primeiro ? ", " + esc(primeiro) : ""}.${eu.empresa ? ` <span>${esc(eu.empresa)}</span>` : ""}</p>
    ${cartaoPasso(r)}
    ${trilhaHtml(r)}
    ${pastoHtml(r, eu.empresa)}
    <div class="titulo-sec"><div><span class="kick">Biblioteca</span><h2>Materiais do Método</h2></div><a class="btn fantasma" href="/materiais" data-ir>Ver a biblioteca ${I.seta}</a></div>
    <div class="mat-grade">${r.materiais.slice(0, 6).map(cartaoMaterial).join("")}</div>
  `, "painel");
  const rolo = $(".pasto-rolo");
  if (rolo) rolo.scrollLeft = (rolo.scrollWidth - rolo.clientWidth) / 2;
  ligaMateriais();
}

const gradeAgentes = (lista) => `<div class="ag-grade">${lista.map((a) => `
  <a class="ag-cartao" href="/agentes/${a.slug}" data-ir style="${corVars(a)}">
    <div class="topo-ag"><span class="numg">${a.numero}</span><span class="selo ${a.progresso.status === "Instalado" ? "verde" : a.progresso.status === "Em instalação" ? "ambar" : "cinza"}">${a.progresso.status === "Em instalação" ? a.progresso.pct + "%" : esc(a.progresso.status)}</span><img src="/img/${a.imagem}" alt=""></div>
    <div class="corpo"><span class="eng">${esc(a.engrenagem)}</span><h3>${esc(a.nome)}</h3><p>${esc(a.o_que_faz)}</p>
    <div class="barra clara"><i style="width:${a.progresso.pct}%"></i></div></div>
  </a>`).join("")}</div>`;

async function telaRebanho() {
  const r = await carregaRebanho(true);
  casca(`<section class="heroi"><div class="kick">O rebanho do Shepherd</div><h1>Uma engrenagem<br><span>de cada vez.</span></h1>
    <p>O Shepherd conduz; cada ovelha cuida de uma engrenagem do Motor da Excelência e substitui uma pessoa que a sua empresa ainda não tem. A entrega de uma é a entrada da próxima.</p></section>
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

async function telaMateriais() {
  const r = await carregaRebanho();
  const porAgente = (slug) => r.agentes.find((a) => a.slug === slug);
  casca(`<section class="heroi"><div class="kick">Biblioteca do Método</div><h1>Materiais<br><span>e modelos em branco.</span></h1>
    <p>Os ${r.materiais.length} materiais do Método da Excelência, na versão em vigor, e os modelos que cada ovelha usa. Leia aqui ou baixe para a sua equipe.</p>
    <div class="acoes"><a class="btn" href="/baixar/pacote">${I.baixar} Pacote completo (.zip)</a><a class="btn sec" href="/baixar/guia?ver=1" data-pdf="1" data-titulo="Guia de instalação">${I.olho} Guia de instalação</a></div></section>
    <div class="titulo-sec"><div><span class="kick">${r.materiais.length} PDFs</span><h2>Materiais</h2></div></div>
    <div class="mat-grade">${r.materiais.map((m) => cartaoMaterial(m).replace("</small>", ` · ${esc(porAgente(m.agente)?.nome || "")}</small>`)).join("")}</div>
    <div class="titulo-sec" id="modelos"><div><span class="kick">${r.modelos.length} arquivos</span><h2>Modelos em branco</h2></div></div>
    <div class="arq-grade">${r.modelos.map(cartaoModelo).join("")}</div>
    <div class="titulo-sec"><div><span class="kick">Para instalar</span><h2>As skills</h2></div></div>
    <div class="arq-grade">${r.agentes.map((a) => cartaoArquivo({ tipo: "zip", titulo: `${a.nome} · ${a.engrenagem}`, nome: `${a.numero}-${a.slug}.zip`, texto: "Envie no Claude em Plugins › Adicionar. Não descompacte.", href: `/baixar/skill/${a.slug}` })).join("")}</div>`, "materiais");
  ligaMateriais();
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
  casca(`<section class="heroi com-ovelha"><div class="kick">Passo 1 de 9 · Minha empresa</div>
    <h1>Conte sobre<br><span>a sua empresa.</span></h1>
    <p>Só 5 perguntas são obrigatórias para liberar o Shepherd. O resto ajuda, mas pode ficar para depois: onde faltar, o agente pergunta na hora certa. As respostas viram o CEREBRO.md que os oito agentes leem.</p>
    <div class="tempo-emp"><span class="b">5 perguntas básicas · uns 10 min</span><span>O resto é opcional</span><span>Dá para salvar e voltar</span></div>
    <div class="acoes"><a class="btn sec" href="/baixar/cerebro">${I.baixar} Baixar o CEREBRO.md</a></div>
    <img class="ovelha" src="/img/shepherd.webp" alt=""></section><div id="minimo"></div><div id="form"></div>`, "cerebro");
  let c = null;
  const minimo = (rb) => {
    const e = rb.empresa, sh = rb.agentes[0];
    const blocoDe = (id) => c.blocos.findIndex((b) => b.campos.some((x) => x.id === id));
    $("#minimo").innerHTML = !e.ok ? `<div class="minimo"><div class="minimo-txt"><span class="kick">Para liberar o Shepherd</span><h3>Preencha estes ${e.minimo.length} itens básicos</h3>
        <p>O resto pode ficar para depois: onde faltar dado, o agente pergunta antes de usar.</p></div>
        <ul>${e.minimo.map((m) => `<li class="${m.feito ? "m-ok" : ""}"><button type="button" data-ir-bloco="${blocoDe(m.id)}"><span class="mk">${m.feito ? "✓" : ""}</span>${esc(m.rotulo)}</button></li>`).join("")}</ul></div>`
      : sh.progresso.status !== "Instalado" ? `<a class="minimo-ok" href="/agentes/shepherd/instalar" data-ir><img src="/img/${sh.imagem}" alt=""><div><span class="kick">Passo 2 de 9 · liberado</span>
        <h3>O Shepherd está liberado</h3><p>Minha empresa já tem o básico. O resto você completa quando puder.</p></div><span class="btn">Instalar o Shepherd ${I.seta}</span></a>` : "";
    $$("[data-ir-bloco]").forEach((b) => b.onclick = () => { $(`#form [data-b="${b.dataset.irBloco}"]`)?.click(); $("#form").scrollIntoView({ behavior: "smooth" }); });
  };
  c = await formCerebro($("#form"), {
    aoSalvar: () => ir(estado.rebanho?.empresa.ok && estado.rebanho.agentes[0].progresso.status !== "Instalado" ? "/agentes/shepherd/instalar" : "/"),
    aoMudar: (rb) => minimo(rb),
  });
  minimo(estado.rebanho);
}

// ---------- Página do agente ----------
// Três abas: Instalar (um assistente, uma etapa por tela), Usar e Entender.
const ABAS = [["instalar", "Instalar"], ["usar", "Usar"], ["entender", "Entender"]];
const SUBS = {
  usar: [["conversar", "Conversar"], ["primeiro-teste", "Primeiro teste"], ["exemplos", "Exemplos"]],
  entender: [["visao-geral", "Visão geral"], ["arquitetura", "Como trabalha"], ["templates", "Arquivos e modelos"], ["resultado-esperado", "Resultado esperado"]],
};
// Endereços antigos (das dez abas) continuam abrindo no lugar certo.
const ANTIGAS = { "como-instalar": "instalar", conversar: "usar", "primeiro-teste": "usar", exemplos: "usar", "visao-geral": "entender",
  arquitetura: "entender", templates: "entender", "resultado-esperado": "entender", core: "entender", inicializacao: "entender" };
const subsDe = (aba) => (SUBS[aba] || []).filter(([k]) => k !== "conversar" || estado.eu.ia);

function cabAgente(a) {
  const pr = a.progresso, inst = pr.status === "Instalado", dep = a.depende, o = a.slug === "shepherd" ? "o" : "a";
  const kick = inst ? "instalad" + o : !a.liberado ? "bloqueado" : pr.n ? "em instalação" : "agora";
  return `<section class="ag-cab ${a.liberado ? "" : "ag-trava"}"><div>
    <div class="kick">Passo ${a.passo} de 9 · ${kick}</div>
    <h1>${esc(a.nome)} <span>· ${esc(a.engrenagem)}</span></h1>
    <p>${esc(subtitulo(a))}</p>
    <div class="chips"><span class="chip">⏱ Leva 3 a 5 min</span>
      ${dep.falta === 0 ? `<span class="chip verde">✓ ${esc(dep.nome)}: feito</span>` : `<span class="chip trava">${CAD} Vem depois ${esc(deX(dep))}</span>`}
      <span class="chip ${inst ? "verde" : ""}">${inst ? "✓ Instalad" + o : pr.n ? `Etapa ${pr.n + 1} de ${pr.total}` : "Não instalad" + o}</span></div></div>
    <img src="/img/${a.imagem}" alt="${esc(a.nome)}"></section>`;
}

function travaCard(a) {
  const r = estado.rebanho, dep = a.depende, ele = a.slug === "shepherd" ? "ele" : "ela";
  const passos = passosJornada(r), k = passos.findIndex((x) => x.slug === r.proximo), atual = passos[k];
  let texto, botao, href;
  if (dep.slug === r.proximo || !atual) {
    const falta = `falta${dep.falta > 1 ? "m" : ""} ${dep.falta}`;
    texto = dep.slug === "minha-empresa"
      ? `Preencha o básico de Minha empresa (${falta} de ${r.empresa.minimo.length} itens) e ${ele} fica disponível aqui.`
      : `${maiuscula(ele)} usa o que ${oA(dep)} monta. Termine a instalação ${deX(dep)} (${falta} ${dep.falta > 1 ? "etapas" : "etapa"}) e ${oA(a)} fica disponível aqui.`;
    botao = dep.slug === "minha-empresa" ? "Ir para Minha empresa" : `Continuar ${oA(dep)}`;
    href = dep.slug === "minha-empresa" ? "/cerebro" : `/agentes/${dep.slug}/instalar`;
  } else {
    texto = `Um passo de cada vez: ${oA(a)} é o passo ${a.passo} de 9. Agora é a vez ${deX(atual)} (passo ${k + 1}).`;
    botao = "Ir para o passo atual";
    href = atual.slug === "minha-empresa" ? "/cerebro" : `/agentes/${atual.slug}/instalar`;
  }
  return `<div class="trava-card"><span class="cad">${CAD}</span><div><h3>${esc(maiuscula(oA(a)))} libera depois ${esc(deX(dep))}</h3><p>${esc(texto)}</p></div>
    <a class="btn" href="${href}" data-ir>${esc(botao)} ${I.seta}</a></div>`;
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

function abaVisao(a, el) {
  const ehShepherd = a.slug === "shepherd";
  el.innerHTML = `<div class="visao"><div class="grade">
    <div class="grade g2">
      <div class="cartao"><div class="rotulo"><span class="icone">${I.alvo}</span><span class="kick">O que faz</span></div><div class="texto-md" style="margin-top:12px">${a.intro_html}</div></div>
      <div class="grade">
        <div class="cartao"><div class="rotulo"><span class="icone">${I.engrenagem}</span><span class="kick">Como trabalha</span></div>
          <p style="margin:12px 0 8px">${esc(a.o_que_faz)}</p>
          <div class="fichas">${a.funcoes.slice(0, 8).map((f) => `<span class="ficha">${esc(f.titulo)}</span>`).join("")}</div></div>
        <div class="cartao"><div class="rotulo"><span class="icone">${I.relogio}</span><span class="kick">Quando usar</span></div>
          <p style="margin:12px 0 6px">Chame quando o assunto for: <b>${esc(a.chame_quando)}</b>.</p>
          <p style="margin:0;color:var(--suave);font-size:14px">${esc(a.use_quando)}</p>
          ${a.rito && a.rito !== "—" ? `<p style="margin:10px 0 0"><span class="ficha">Rito que prepara: ${esc(a.rito)}</span></p>` : ""}</div>
      </div>
    </div>
    <div class="cartao"><div class="rotulo"><span class="icone">${I.elos}</span><span class="kick">Como se conecta</span></div>
      ${ehShepherd ? `<p style="margin:12px 0 0">O Shepherd não executa as tarefas de gestão: conduz o dono até a ovelha certa, na ordem certa, e garante que a entrega de uma vire a entrada da próxima. Todas as ovelhas devolvem a ele o estado do critério de engate e as datas do painel.</p>` : `
      <div class="troca" style="margin-top:12px">
        <div><div class="kick apagado" style="margin-bottom:8px">Consome</div>${a.consome.length ? a.consome.map((c) => `<div class="item"><b>de ${esc(c.de)}</b><br>${esc(c.o_que)}</div>`).join("") : `<div class="item">O cérebro da empresa e o painel do Shepherd.</div>`}</div>
        <div><div class="kick apagado" style="margin-bottom:8px">Entrega</div>${a.entrega_para.map((c) => `<div class="item"><b>para ${esc(c.para)}</b><br>${esc(c.o_que)}</div>`).join("")}<div class="item"><b>para o Shepherd</b><br>o estado do critério de engate e as datas que o painel precisa</div></div>
      </div>`}
    </div>
    ${a.conceitos ? `<div class="cartao"><span class="kick">${esc(a.conceitos.titulo)}</span><div class="texto-md" style="margin-top:12px">${a.conceitos.html}</div></div>` : ""}
    ${a.quando_html ? `<div class="cartao"><span class="kick">Quando cada função entra</span><div class="texto-md" style="margin-top:12px">${a.quando_html}</div></div>` : ""}
  </div>
  <aside class="cartao" style="position:sticky;top:140px"><span class="kick">Fluxo do sistema</span>
    <div class="fluxo" style="margin-top:14px"><div><span class="ponto" style="background:var(--apagado)"></span>Empresa (o cérebro)</div>
    ${a.fluxo.map((x) => `<div class="seta">▼</div><a href="/agentes/${x.slug}" data-ir class="${x.slug === a.slug ? "atual" : ""}"><span class="ponto" style="background:${x.slug === a.slug ? "#fff" : x.cor}"></span>${esc(x.nome)} · ${esc(x.engrenagem)}<span class="n">${x.numero}</span></a>`).join("")}</div></aside></div>`;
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
  el.innerHTML = `<section class="pronto"><div class="grande-ok">✓</div><h1>${esc(a.nome)} instalad${o}!</h1>
    <p>${a.slug === "shepherd" ? "O pastor já está no pasto. A partir de agora, chame só o Shepherd no seu Claude: ele sabe qual ovelha é a da vez."
      : `A ${esc(a.nome)} já está no pasto, no mesmo projeto do Motor. O Shepherd chama a ${esc(a.nome)} na hora certa.`}</p>
    ${prox ? `<a class="prox-mini" href="/agentes/${prox.slug}/instalar" data-ir><img src="/img/${prox.imagem}" alt=""><div><div class="kick">Próximo passo · ${prox.passo} de 9</div>
      <h3>${esc(prox.nome)} · ${esc(prox.engrenagem)}</h3><p>Liberad${prox.slug === "shepherd" ? "o" : "a"} · leva 3 a 5 min</p></div><span class="btn">Instalar ${esc(oA(prox))} ${I.seta}</span></a>`
      : !r.proximo ? `<div class="alerta verde pronto-fim"><div><b>O rebanho está completo.</b>Os oito agentes estão instalados.</div></div>` : ""}
    <div class="pronto-acoes"><button class="btn sec" id="usar-agora">Usar ${esc(oA(a))} agora</button><button class="btn fantasma" id="rever">Rever as etapas</button></div></section>`;
  $("#usar-agora", el).onclick = () => mostraAba(a, "usar");
  $("#rever", el).onclick = () => abaInstalar(a, el, true);
}

async function atualizaLateral(r) {
  r = r || (await carregaRebanho(true));
  const j = $("#jor");
  if (!j) return;
  j.innerHTML = jornadaNav(r, estado.ativo);
  $("#jor-titulo").textContent = tituloJornada(r);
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
    <p style="color:var(--suave);margin:0">A skill para instalar, o cérebro, os modelos em branco que ${a.slug === "shepherd" ? "ele usa" : "ela usa"} e os materiais do Método que contam a mesma história.</p></div>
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
async function abaConversar(a, el, conversaId = null) {
  const info = await api(`/api/agentes/${a.slug}/conversas`);
  if (!info.ia) {
    el.innerHTML = `<div class="cartao chat-off"><span class="kick">Conversar</span><h3 style="font-size:24px">Use ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} no seu Claude.</h3>
      <p>A conversa dentro do portal ainda não foi ligada nesta conta. ${a.slug === "shepherd" ? "O Shepherd" : "A " + esc(a.nome)} trabalha igual no Claude da sua empresa: instale em 3 a 5 minutos e cole o primeiro teste.</p>
      <button class="btn" data-ir-aba="instalar">Instalar ${I.seta}</button></div>`;
    $("[data-ir-aba]", el).onclick = () => mostraAba(a, "instalar");
    return;
  }
  el.innerHTML = `<div class="chat">
    <div class="chat-lista"><button class="btn peq" id="nova" style="background:var(--cor);justify-content:center">+ Nova conversa</button>
      ${info.conversas.map((c) => `<a href="#" data-c="${c.id}" class="${c.id === conversaId ? "ativo" : ""}" title="${esc(c.titulo)}">${esc(c.titulo)}</a>`).join("") || `<p class="vazio" style="padding:6px">Nenhuma conversa ainda.</p>`}
      <div class="uso">${info.uso} de ${info.limite} mensagens este mês</div></div>
    <div class="chat-janela"><div class="chat-msgs" id="msgs"></div>
      <form class="chat-entrada" id="fe"><textarea id="txt" rows="1" placeholder="Escreva para ${esc(a.nome)}… (Enter envia, Shift+Enter quebra a linha)"></textarea>
      <button class="btn" type="submit" aria-label="Enviar">${I.enviar}</button></form></div></div>`;
  const msgs = $("#msgs"), txt = $("#txt");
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
  } else vazio();
  const rascunho = sessionStorage.getItem("rascunho:" + a.slug);
  if (rascunho) { txt.value = rascunho; sessionStorage.removeItem("rascunho:" + a.slug); ajusta(); }
  window.scrollTo({ top: $("#abas").offsetTop - 70 });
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
      const r = await fetch(`/api/agentes/${a.slug}/conversar`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto, conversa: conversaId }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || "Não consegui enviar.");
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
      $(".uso", l).textContent = `${lista.uso} de ${lista.limite} mensagens este mês`;
      $$("[data-c]", el).forEach((x) => x.onclick = (ev) => { ev.preventDefault(); abaConversar(a, el, Number(x.dataset.c)); });
    } catch (err) {
      alvo.innerHTML = `<div class="erro" style="margin:0">${esc(err.message)}</div>`;
      $("#resp")?.removeAttribute("id"); alvo.removeAttribute("id");
      enviando = false;
    }
  });
}

// ---------- Admin ----------
async function telaAdmin() {
  await carregaRebanho();
  const d = await api("/api/admin/licencas");
  const data = (x) => (x ? new Date(x).toLocaleDateString("pt-BR") : "—");
  casca(`<section class="heroi"><div class="kick">Administração</div><h1>Licenças<br><span>do rebanho.</span></h1>
    <p>${d.vendas.asaas ? "Quem compra pelo Asaas recebe a licença e o código por e-mail, sem você fazer nada. " : ""}${d.vendas.email ? "Ao criar uma licença ou gerar um código novo aqui, o código também vai por e-mail ao cliente." : "Crie a licença com o e-mail da compra e mande o código de ativação ao cliente junto com o link do portal."} O código vale 14 dias.</p>
    <div class="lista-ovelhas" style="margin-top:14px"><span class="selo ${d.vendas.asaas ? "verde" : "cinza"}">Venda pelo Asaas ${d.vendas.asaas ? "ligada" : "desligada"}</span><span class="selo ${d.vendas.email ? "verde" : "cinza"}">E-mail pelo Resend ${d.vendas.email ? "ligado" : "desligado"}</span></div></section>
    <form class="cartao" id="nova-lic" style="margin-bottom:18px"><span class="kick">Nova licença</span>
      <div class="form-linha" style="margin-top:12px">
        <label class="campo"><span>E-mail da compra</span><input name="email" type="email" required></label>
        <label class="campo"><span>Nome</span><input name="nome"></label>
        <label class="campo"><span>Empresa</span><input name="empresa"></label>
        <label class="campo"><span>Válida até</span><input name="validade" type="date"></label>
        <button class="btn" type="submit">Criar</button>
      </div><div id="codigo-novo"></div></form>
    <div class="cartao" style="overflow-x:auto"><table class="tabela"><thead><tr><th>Cliente</th><th>Empresa</th><th>Situação</th><th>Instalação</th><th>Validade</th><th>Último acesso</th><th></th></tr></thead><tbody>
    ${d.licencas.map((l) => `<tr><td><b>${esc(l.nome || "—")}</b><br><small>${esc(l.email)}</small></td><td>${esc(l.empresa || "—")}</td>
      <td>${l.asaas ? '<small>Asaas</small><br>' : ""}${!l.ativa ? '<span class="selo cinza">Suspensa</span>' : l.ativada ? '<span class="selo verde">Ativa</span>' : '<span class="selo ambar">Aguardando ativação</span>'}${l.codigo_pendente ? '<br><small>código pendente</small>' : ""}</td>
      <td>${l.etapas}/${d.total_etapas}</td><td>${data(l.validade)}</td><td>${data(l.ultimo_acesso)}</td>
      <td style="white-space:nowrap"><button class="btn fantasma peq" data-editar="${l.id}" data-nome="${esc(l.nome)}" data-empresa="${esc(l.empresa)}">Editar</button> <button class="btn sec peq" data-cod="${l.id}">Novo código</button> <button class="btn fantasma peq" data-ativa="${l.id}" data-v="${l.ativa ? "0" : "1"}">${l.ativa ? "Suspender" : "Reativar"}</button></td></tr>`).join("")}
    </tbody></table></div>
    ${d.vendas.asaas || d.vendas.eventos.length ? `<div class="cartao" style="margin-top:18px;overflow-x:auto"><span class="kick">Últimos avisos do Asaas</span>
      ${d.vendas.eventos.length ? `<table class="tabela" style="margin-top:10px"><thead><tr><th>Quando</th><th>Evento</th><th>Cliente</th><th>O que o portal fez</th></tr></thead><tbody>
      ${d.vendas.eventos.map((e) => `<tr><td>${new Date(e.criado_em).toLocaleString("pt-BR")}</td><td><small>${esc(e.evento)}</small></td><td>${esc(e.email || "—")}</td><td>${esc(e.resultado)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="apagado" style="margin:10px 0 0">Nenhum aviso ainda. Assim que o Asaas mandar o primeiro, ele aparece aqui.</p>`}</div>` : ""}`, "admin");
  const mostra = (r) => {
    const foi = r.envio === "e-mail enviado";
    $("#codigo-novo").innerHTML = `<div class="ok" style="margin:14px 0 0">${foi ? `Enviamos o código por e-mail para <b>${esc(r.email)}</b>. Se precisar, ele está aqui` : `Código de ativação de <b>${esc(r.email)}</b>`}:<br><span class="codigo-gerado">${esc(r.codigo)}</span><br>${foi ? "Ele aparece só agora." : `Ele aparece só agora. Mande ao cliente com o link ${esc(location.origin)}/ativar`}${r.envio && r.envio.startsWith("e-mail falhou") ? `<br><b>O e-mail não saiu:</b> ${esc(r.envio.slice(15))}` : ""}</div>`;
  };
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
  $$("[data-ativa]").forEach((b) => b.onclick = async () => { await api(`/api/admin/licencas/${b.dataset.ativa}`, { method: "PATCH", body: { ativa: b.dataset.v === "1" } }); telaAdmin(); });
}

rota();
