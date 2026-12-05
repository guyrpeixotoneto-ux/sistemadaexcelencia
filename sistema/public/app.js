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
    const m = p.match(/^\/agentes\/([a-z-]+)(?:\/([a-z-]+))?$/);
    if (m) return await telaAgente(m[1], m[2] || "visao-geral");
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
    <p class="sub">Peça um código novo ao suporte${estado.eu?.suporte ? ` (<a href="mailto:${esc(estado.eu.suporte)}">${esc(estado.eu.suporte)}</a>)` : ""}, informando o e-mail da compra. Com o código em mãos, crie a senha nova em “Ativar minha licença”: é o mesmo caminho do primeiro acesso.</p>
    <a class="btn" href="/ativar" data-ir>Já tenho o código novo ${I.seta}</a>
    <div class="login-links"><a href="/entrar" data-ir>Voltar para entrar</a></div>`;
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
const stClasse = (pr) => (pr.status === "Instalado" ? "instalado" : pr.status === "Em instalação" ? "andamento" : "");
const stTexto = (pr) => (pr.status === "Instalado" ? "OK" : pr.status === "Em instalação" ? pr.pct + "%" : "INSTALAR");
const corVars = (a) => `--cor:${a.cor};--tom:${a.tom}`;

function casca(html, ativo = "") {
  const r = estado.rebanho;
  const eu = estado.eu;
  const nav = (href, ico, txt, chave, selo = "") => `<a href="${href}" data-ir class="${ativo === chave ? "ativo" : ""}"><span class="ico">${ico}</span><span>${txt}</span>${selo}</a>`;
  // O selo de Minha empresa mostra quanto do cérebro já foi respondido (OK quando completo).
  const seloEmpresa = r ? (r.cerebro.pendentes ? `<span class="st-emp" title="${r.cerebro.pendentes} campos pendentes">${r.cerebro.total - r.cerebro.pendentes}/${r.cerebro.total}</span>` : `<span class="st-emp ok-emp">OK</span>`) : "";
  app.innerHTML = `<div class="casca ${estado.recolhida ? "recolhida" : ""}">
    <aside class="lateral">
      <a class="marca" href="/" data-ir><img src="/img/cloone-indigo.svg" alt=""><span><b>Rebanho</b><small>Método da Excelência · ${esc(eu.versao)}</small></span></a>
      <nav class="nav">
        ${nav("/", I.painel, "Painel", "painel")}
        ${nav("/rebanho", I.rebanho, "O rebanho", "rebanho")}
        ${nav("/cerebro", I.cerebro, "Minha empresa", "cerebro", seloEmpresa)}
        ${nav("/materiais", I.livro, "Materiais e modelos", "materiais")}
        ${eu.admin ? nav("/admin", I.chave, "Licenças", "admin") : ""}
      </nav>
      <div class="nav-titulo">OS AGENTES</div>
      <nav class="nav nav-ag">
        ${r ? r.agentes.map((a) => `<a href="/agentes/${a.slug}" data-ir class="${ativo === a.slug ? "ativo" : ""}" title="${esc(a.nome)} · ${esc(a.engrenagem)}">
          <span class="num">${a.numero}</span><img class="mini" src="/img/${a.imagem}" alt="" style="${corVars(a)}">
          <span class="nome">${esc(a.nome)}<small>${esc(a.engrenagem)}</small></span>
          <span class="st ${stClasse(a.progresso)}">${stTexto(a.progresso)}</span></a>`).join("") : ""}
      </nav>
      ${r ? `<div class="cartao-op"><div class="kick">Operação ${r.instalados === r.total ? "completa" : "ativa"}</div>
        <b>Instalação ${r.instalados} de ${r.total} concluída</b>
        <div class="barra"><i style="width:${Math.round((r.instalados / r.total) * 100)}%"></i></div></div>` : ""}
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
    const det = estado.agentes[a.slug];
    if (det) det.funcoes.forEach((f) => itens.push({ tipo: "Função", titulo: `${f.titulo}`, sub: a.nome, href: `/agentes/${a.slug}/arquitetura` }));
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
async function telaPainel() {
  const r = await carregaRebanho(true);
  const eu = estado.eu;
  const prox = r.agentes.find((a) => a.slug === r.proximo);
  const hora = new Date().getHours();
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const primeiro = (eu.nome || "").split(" ")[0];
  casca(`
    <section class="heroi com-ovelha">
      <div class="kick">Painel · ${esc(eu.empresa || "sua empresa")}</div>
      <h1>${saud}${primeiro ? ", " + esc(primeiro) : ""}.<br><span>O rebanho está pronto.</span></h1>
      <p>Comece cadastrando a sua empresa: as respostas viram o cérebro que personaliza os oito agentes. Depois, instale um de cada vez, na ordem do Motor. Você não trabalha no circuito. Você aprova.</p>
      <div class="acoes">
        <a class="btn" href="/cerebro" data-ir>${r.cerebro.pendentes === r.cerebro.total ? "Cadastrar minha empresa" : r.cerebro.pendentes ? "Completar minha empresa" : "Rever minha empresa"} ${I.seta}</a>
        <a class="btn sec" href="/baixar/pacote">${I.baixar} Baixar o pacote completo</a>
      </div>
      <img class="ovelha" src="/img/shepherd.webp" alt="">
    </section>
    ${pastoHtml(r, eu.empresa)}
    ${prox ? `<a class="proximo-cartao" href="/agentes/${prox.slug}/${prox.progresso.n ? "como-instalar" : "visao-geral"}" data-ir>
      <img src="/img/${prox.imagem}" alt="">
      <div><div class="kick">${prox.progresso.n ? "Continue a instalação" : "Próximo a instalar"} · ${prox.numero}</div><h3>${esc(prox.nome)} · ${esc(prox.engrenagem)}</h3><p>${esc(prox.pessoa)} · semana ${esc(prox.semana)} do Plano de 90 Dias</p></div>
      <span class="btn">${prox.progresso.n ? "Continuar instalação" : "Instalar agora"} ${I.seta}</span></a>`
    : `<div class="alerta verde"><div><b>Os oito agentes estão instalados.</b>Chame só o Shepherd no seu Claude: ele sabe qual ovelha é a da vez.</div></div>`}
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
    <div class="corpo"><span class="eng">${esc(a.engrenagem)} · semana ${esc(a.semana)}</span><h3>${esc(a.nome)}</h3><p>${esc(a.o_que_faz)}</p>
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
    <div class="arq-grade">${r.agentes.map((a) => cartaoArquivo({ tipo: "zip", titulo: `${a.nome} · ${a.engrenagem}`, nome: `${a.numero}-${a.slug}.zip`, texto: "Envie em Configurações › Capacidades › Skills do Claude.ai. Não descompacte.", href: `/baixar/skill/${a.slug}` })).join("")}</div>`, "materiais");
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
  const ex = String(x.exemplo || "").split(/\s*·\s*/);
  return `<div class="lc-linha"><b class="lc-n">${i + 1}</b>
    ${partesDe(x).map((p, k) => `<label class="lc-parte">${partesDe(x).length > 1 ? `<i>${esc(p)}</i>` : ""}<input class="lc-in" data-k="${k}" value="${esc(valores[k] || "")}" placeholder="${esc(i === 0 && ex[k] ? (partesDe(x).length > 1 ? `${p} (ex.: ${ex[k]})` : "Ex.: " + ex[k]) : p)}" aria-label="${esc(p)}"></label>`).join("")}
    <button type="button" class="lc-tira" title="Remover" aria-label="Remover">×</button></div>`;
};
const campoLista = (x, valor) => `<div class="campo campo-lista" data-lista="${x.id}" style="--cols:${partesDe(x).length}">
  <span>${esc(x.rotulo)}</span>
  ${partesDe(x).length > 1 ? `<div class="lc-cab"><b></b>${partesDe(x).map((p) => `<b>${esc(p)}</b>`).join("")}<b></b></div>` : ""}
  <div class="lc-linhas">${linhasDe(x, valor).map((v, i) => linhaLista(x, v, i)).join("")}</div>
  <button type="button" class="lc-mais">+ Adicionar ${esc(x.item || "item")}</button>
  <textarea name="${x.id}" hidden>${esc(valor || "")}</textarea></div>`;
function ligaLista(caixa) {
  const campo = estado.camposLista[caixa.dataset.lista];
  const linhas = $(".lc-linhas", caixa), saida = $("textarea", caixa);
  const sincroniza = () => {
    saida.value = $$(".lc-linha", linhas).map((l) => $$(".lc-in", l).map((i) => i.value.replace(/\s*·\s*/g, ", ").trim()))
      .filter((p) => p.some(Boolean)).map((p) => { while (p.length > 1 && !p[p.length - 1]) p.pop(); return p.join(" · "); }).join("\n");
    $$(".lc-n", linhas).forEach((n, i) => { n.textContent = i + 1; });
  };
  const adiciona = () => {
    linhas.insertAdjacentHTML("beforeend", linhaLista(campo, [], $$(".lc-linha", linhas).length));
    $(".lc-linha:last-child .lc-in", linhas).focus();
  };
  $(".lc-mais", caixa).onclick = adiciona;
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

async function formCerebro(destino, { cor = null, aoSalvar } = {}) {
  const c = await api("/api/cerebro");
  let bloco = 0;
  const dados = { ...c.dados };
  estado.camposLista = Object.fromEntries(c.blocos.flatMap((b) => b.campos).filter((x) => x.tipo === "lista").map((x) => [x.id, x]));
  const faltam = (b) => b.campos.filter((x) => !String(dados[x.id] || "").trim()).length;
  const desenha = () => {
    const b = c.blocos[bloco];
    destino.innerHTML = `<div class="ini">
      <div class="ini-blocos">${c.blocos.map((x, k) => `<button data-b="${k}" class="${k === bloco ? "ativo" : ""}"><span class="n">${x.n}</span>${esc(x.titulo)}<span class="falta ${faltam(x) ? "" : "zero"}">${faltam(x) ? faltam(x) + " pend." : "ok"}</span></button>`).join("")}</div>
      <form class="cartao ini-form" id="fc">
        <span class="kick">Bloco ${b.n} de 06</span><h3 style="font-size:24px">${esc(b.titulo)}</h3><p class="serifa" style="margin:0 0 18px">${esc(b.ajuda)}</p>
        ${b.campos.map((x) => x.tipo === "lista" ? campoLista(x, dados[x.id]) : `<label class="campo"><span>${esc(x.rotulo)}</span>
          ${x.tipo === "linha" ? `<input name="${x.id}" value="${esc(dados[x.id] || "")}" placeholder="${esc(x.exemplo || "")}">`
            : `<textarea name="${x.id}" placeholder="${esc(x.exemplo ? "Ex.: " + x.exemplo : "")}">${esc(dados[x.id] || "")}</textarea>`}</label>`).join("")}
        <div class="ini-nav">
          <button type="button" class="btn sec" id="ant" ${bloco === 0 ? "disabled" : ""}>Voltar</button>
          <div style="display:flex;gap:8px"><button type="submit" class="btn sec" data-ficar="1">Salvar</button>
          <button type="submit" class="btn">${bloco < c.blocos.length - 1 ? "Salvar e seguir" : "Salvar o cérebro"} ${I.seta}</button></div>
        </div>
        <p class="vazio" style="margin:14px 0 0">Use só o que é verdade hoje. O que ficar em branco vira PREENCHER no cérebro e os agentes perguntam antes de usar.</p>
      </form></div>`;
    if (cor) destino.style.cssText = cor;
    $$(".campo-lista", destino).forEach(ligaLista);
    $$("[data-b]", destino).forEach((x) => x.onclick = () => { coleta(); bloco = Number(x.dataset.b); desenha(); });
    $("#ant", destino).onclick = () => { coleta(); bloco--; desenha(); };
    $("#fc", destino).addEventListener("submit", async (e) => {
      e.preventDefault(); coleta();
      const ficar = e.submitter?.dataset.ficar;
      try {
        const r = await api("/api/cerebro", { method: "PUT", body: { dados } });
        aviso(r.pendentes.length ? `Salvo · faltam ${r.pendentes.length} campos.` : "Minha empresa completa e salva.");
        // Atualiza o selo de Minha empresa no menu sem redesenhar a tela.
        carregaRebanho(true).then((rb) => {
          const selo = $('.nav a[href="/cerebro"] .st-emp');
          if (!selo) return;
          selo.className = "st-emp" + (rb.cerebro.pendentes ? "" : " ok-emp");
          selo.textContent = rb.cerebro.pendentes ? `${rb.cerebro.total - rb.cerebro.pendentes}/${rb.cerebro.total}` : "OK";
        }).catch(() => { estado.rebanho = null; });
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
  await carregaRebanho();
  casca(`<section class="heroi com-ovelha"><div class="kick">Inicialização · a entrevista do primeiro dia</div>
    <h1>O cérebro<br><span>da sua empresa.</span></h1>
    <p>O segredo não é o Claude. É o cérebro que você dá a ele. Seis blocos de perguntas viram o CEREBRO.md que personaliza os oito agentes: quem vocês servem, quem ocupa cada cadeira, o que não pode falhar.</p>
    <div class="passos-fichas" id="fichas"></div>
    <div class="acoes"><a class="btn sec" href="/baixar/cerebro">${I.baixar} Baixar o CEREBRO.md</a></div>
    <img class="ovelha" src="/img/shepherd.webp" alt=""></section><div id="form"></div>`, "cerebro");
  const c = await formCerebro($("#form"), { aoSalvar: () => ir("/agentes/shepherd/core") });
  $("#fichas").innerHTML = c.blocos.map((b) => `<span class="ficha ${b.campos.every((x) => String(c.dados[x.id] || "").trim()) ? "feito" : ""}">${esc(b.titulo)}</span>`).join('<span class="tr">—</span>');
}

// ---------- Página do agente ----------
const ABAS = [
  ["visao-geral", "Visão Geral"], ["arquitetura", "Arquitetura"], ["inicializacao", "Inicialização"], ["core", "Core"],
  ["conversar", "Conversar"], ["como-instalar", "Como Instalar"], ["primeiro-teste", "Primeiro Teste"],
  ["exemplos", "Exemplos"], ["templates", "Templates"], ["resultado-esperado", "Resultado Esperado"],
];

async function telaAgente(slug, aba) {
  await carregaRebanho();
  const a = await api(`/api/agentes/${slug}`);
  estado.agentes[slug] = a;
  if (!ABAS.some(([k]) => k === aba)) aba = "visao-geral";
  const pr = a.progresso;
  casca(`<div style="${corVars(a)}">
    <section class="dep-cabeca">
      <div class="marca-dagua">${a.numero}</div>
      <div class="linha1"><span class="kick">Agente ${a.numero}</span><span class="etiqueta">${esc(a.engrenagem)}</span>
        <span class="selo ${pr.status === "Instalado" ? "verde" : pr.status === "Em instalação" ? "ambar" : "cinza"}"><span class="ponto"></span>${esc(pr.status)}${pr.status === "Em instalação" ? " · " + pr.pct + "%" : ""}</span></div>
      <h1>${esc(a.nome)}</h1>
      <p class="serifa">${esc(subtitulo(a))}</p>
      <div class="status-linha">
        <div><small>Status</small><b>${esc(pr.status)}</b></div>
        <div><small>Versão</small><b>${esc(a.versao)}</b></div>
        <div><small>Skill</small><b>${esc(a.status_skill)}</b></div>
        <div><small>Tempo de instalação</small><b>3–5 min</b></div>
        <div><small>Semana no plano</small><b>${esc(a.semana)}</b></div>
      </div>
      <img class="ovelha" src="/img/${a.imagem}" alt="${esc(a.nome)}">
    </section>
    <nav class="abas" id="abas">${ABAS.map(([k, n]) => `<button data-aba="${k}" class="${k === aba ? "ativo" : ""}">${n}${k === "core" && a.core.pendentes.length ? `<span class="bolinha">${a.core.pendentes.length}</span>` : ""}${k === "como-instalar" ? `<span class="bolinha" style="background:var(--verde-bg);color:var(--verde)">${pr.n}/${pr.total}</span>` : ""}</button>`).join("")}</nav>
    <div id="aba"></div>
    ${rodapeAgente(a)}
  </div>`, slug);
  $$("#abas button").forEach((b) => b.onclick = () => { history.replaceState({}, "", `/agentes/${slug}/${b.dataset.aba}`); mostraAba(a, b.dataset.aba); });
  mostraAba(a, aba);
}

function subtitulo(a) {
  const tag = (a.titulo.split(" — ")[1] || a.pessoa).replace(/^./, (x) => x.toUpperCase());
  if (a.slug === "shepherd") return `${tag}. Conduz o dono até a ovelha certa, na ordem certa.`;
  const pessoa = a.pessoa.toLowerCase();
  const rito = a.rito && a.rito !== "—" ? ` Prepara o rito: ${a.rito.replace(/^./, (x) => x.toLowerCase())}.` : "";
  return `${tag}.${tag.toLowerCase().includes(pessoa) ? "" : ` Faz o trabalho de ${pessoa}.`}${rito}`;
}

function rodapeAgente(a) {
  const r = estado.rebanho;
  return `${a.proximo ? `<a class="instalar-prox" href="/agentes/${a.proximo.slug}" data-ir>
      <div><div class="kick">${a.progresso.status === "Instalado" ? `${esc(a.nome)} instalad${a.slug === "shepherd" ? "o" : "a"}` : "Depois desta engrenagem"}</div><h3>Instalar o próximo · ${a.proximo.numero} ${esc(a.proximo.nome)} · ${esc(a.proximo.engrenagem)}</h3></div>
      <span class="btn">Ir para ${esc(a.proximo.nome)} ${I.seta}</span></a>` : ""}
    <div class="nav-fichas">${r.agentes.map((x) => `<a href="/agentes/${x.slug}" data-ir class="${x.slug === a.slug ? "atual" : ""}"><span class="ponto" style="background:${x.cor}"></span><span class="n">${x.numero}</span>${esc(x.nome)}</a>`).join("")}</div>`;
}

function mostraAba(a, aba) {
  $$("#abas button").forEach((b) => b.classList.toggle("ativo", b.dataset.aba === aba));
  const el = $("#aba");
  const f = {
    "visao-geral": abaVisao, arquitetura: abaArquitetura, inicializacao: abaInicializacao, core: abaCore, conversar: abaConversar,
    "como-instalar": abaInstalar, "primeiro-teste": abaTeste, exemplos: abaExemplos, templates: abaTemplates, "resultado-esperado": abaResultado,
  }[aba];
  el.innerHTML = "";
  f(a, el);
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

async function abaInicializacao(a, el) {
  el.innerHTML = `<section class="heroi" style="background:linear-gradient(150deg,var(--tom),#fff)"><span class="kick">Inicialização</span>
    <h1 style="font-size:32px">Vamos escrever o cérebro<br><span>que ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} vai ler.</span></h1>
    <p>Seis blocos de perguntas. As respostas viram o CEREBRO.md que vai junto com o Core: um só cérebro para os oito agentes. Responda no seu tempo; dá para salvar e voltar.</p>
    <div class="passos-fichas" id="fichas-ini"></div></section><div id="form-ini"></div>`;
  const c = await formCerebro($("#form-ini"), { aoSalvar: () => { estado.agentes[a.slug] = null; telaAgente(a.slug, "core"); } });
  $("#fichas-ini").innerHTML = c.blocos.map((b) => `<span class="ficha ${b.campos.every((x) => String(c.dados[x.id] || "").trim()) ? "feito" : ""}">${esc(b.titulo)}</span>`).join('<span class="tr">—</span>');
}

function abaCore(a, el) {
  const c = a.core;
  const arquivos = { "SKILL.md": c.skill, "CEREBRO.md": c.cerebro };
  let atual = "SKILL.md", aberto = false;
  const nomeSkill = `${a.slug}/SKILL.md`;
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Núcleo de inteligência</span><h3 style="font-size:24px">O Core ${a.slug === "shepherd" ? "do Shepherd" : "da " + esc(a.nome)}</h3>
    <p style="color:var(--suave);margin:0">A skill fechada (o jeito de trabalhar, igual para todo cliente) mais o cérebro da sua empresa (o que muda de uma empresa para outra). Os dois juntos são o que o Claude lê.</p></div>
    <div class="core-num">
      <div class="numero"><span class="kick">Caracteres</span><b>${c.caracteres.toLocaleString("pt-BR")}</b><small>skill + cérebro</small></div>
      <div class="numero"><span class="kick">${a.slug === "shepherd" ? "Partes" : "Funções"}</span><b>${c.funcoes}</b><small>na arquitetura</small></div>
      <div class="numero"><span class="kick">Regras</span><b>${c.regras}</b><small>que não se quebram</small></div>
      <div class="numero"><span class="kick">Venenos</span><b>${c.venenos}</b><small>que ${a.slug === "shepherd" ? "ele" : "ela"} recusa</small></div>
    </div>
    <div class="cartao" style="margin-bottom:18px"><span class="kick">Especializações</span><div class="fichas" style="margin-top:12px">${c.especializacoes.map((s) => `<span class="ficha">${esc(s)}</span>`).join("")}</div></div>
    ${c.pendentes.length ? `<div class="alerta"><div style="flex:1"><span class="selo ambar">${c.pendentes.length} ${c.pendentes.length === 1 ? "campo pendente" : "campos pendentes"}</span>
      <b style="margin-top:8px">Core incompleto: responda a Inicialização.</b>Onde falta dado, o cérebro diz PREENCHER e o agente pergunta antes de usar. Funciona, mas personaliza menos.
      <div class="vars">${c.pendentes.map((p) => `<span class="ficha">${esc(p.rotulo)}</span>`).join("")}</div>
      <button class="btn peq" id="abrir-ini">Abrir Inicialização ${I.seta}</button></div></div>`
    : `<div class="alerta verde"><div><b>Core completo.</b>O cérebro não tem nenhum campo pendente.</div></div>`}
    <div class="visor" id="visor"><div class="barra-visor"><span class="bolas"><i></i><i></i><i></i></span>
      <span class="abas-visor"><button data-arq="SKILL.md" class="ativo">${esc(nomeSkill)}</button><button data-arq="CEREBRO.md">CEREBRO.md</button></span>
      <span class="dir"><span id="linhas"></span><button class="btn peq" id="copiar-core">${I.copiar} Copiar</button><a class="btn peq" id="baixar-core" href="#">${I.baixar} Baixar</a></span></div>
      <pre id="codigo"></pre><button class="expandir" id="expandir">EXPANDIR NÚCLEO COMPLETO</button></div>`;
  const desenha = () => {
    const txt = arquivos[atual];
    $("#codigo").innerHTML = txt.split("\n").map((l) => {
      const cls = l.includes("PREENCHER") ? "pend" : /^#{1,3} /.test(l) ? "h" : "";
      return `<span class="${cls}">${esc(l) || " "}</span>`;
    }).join("");
    $("#linhas").textContent = `${txt.split("\n").length} linhas`;
    $("#baixar-core").href = atual === "CEREBRO.md" ? "/baixar/cerebro" : `/baixar/skill/${a.slug}`;
    $("#baixar-core").lastChild.textContent = atual === "CEREBRO.md" ? " Baixar" : " Baixar .zip";
    $$("[data-arq]").forEach((b) => b.classList.toggle("ativo", b.dataset.arq === atual));
  };
  $$("[data-arq]").forEach((b) => b.onclick = () => { atual = b.dataset.arq; desenha(); });
  $("#copiar-core").onclick = () => copiar(arquivos[atual], `${atual} copiado.`);
  $("#expandir").onclick = () => { aberto = !aberto; $("#visor").classList.toggle("aberto", aberto); $("#expandir").textContent = aberto ? "RECOLHER NÚCLEO" : "EXPANDIR NÚCLEO COMPLETO"; };
  $("#abrir-ini")?.addEventListener("click", () => $('[data-aba="inicializacao"]').click());
  desenha();
}

async function abaInstalar(a, el) {
  let sel = Math.max(0, a.etapas.findIndex((e) => !a.progresso.feitas.includes(e.id)));
  const desenha = () => {
    const feitas = a.progresso.feitas;
    const e = a.etapas[sel];
    const feita = feitas.includes(e.id);
    const tudo = feitas.length >= a.etapas.length;
    el.innerHTML = `<div class="cartao"><div class="inst-topo"><div><span class="kick">Instalação rápida · faça você mesmo</span>
      <h3 style="font-size:24px">Instale ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} no Claude da empresa.</h3>
      <p style="color:var(--suave);margin:0">Instalação guiada, incluída no seu acesso, sem custo adicional. Tempo estimado: 3 a 5 minutos.</p></div>
      <button class="btn" id="continuar" ${tudo ? "disabled" : ""}>${tudo ? "Instalação concluída" : feitas.length ? "Continuar instalação" : "Começar instalação"} ${tudo ? "" : I.seta}</button></div>
      <div class="grade g3" style="margin-top:18px">
        <div class="numero" style="box-shadow:none;background:var(--fundo)"><span class="kick">Tempo estimado</span><b style="font-size:22px">3–5 min</b></div>
        <div class="numero" style="box-shadow:none;background:var(--fundo)"><span class="kick">Nível</span><b style="font-size:22px">Iniciante</b></div>
        <div class="numero" style="box-shadow:none;background:var(--fundo)"><span class="kick">Ferramenta</span><b style="font-size:22px">Claude</b></div>
      </div>
      <div class="barra clara" style="margin-top:18px"><i style="width:${a.progresso.pct}%"></i></div>
      <div class="seletor">${a.etapas.map((x, k) => `<button data-e="${k}" class="${k === sel ? "ativo" : ""} ${feitas.includes(x.id) ? "feito" : ""}">${String(k + 1).padStart(2, "0")}</button>`).join("")}</div>
    </div>
    <div class="etapa ${feita ? "feita" : ""}" style="margin-top:14px"><span class="n">${feita ? "✓" : String(sel + 1).padStart(2, "0")}</span><div>
      <span class="kick">Etapa ${String(sel + 1).padStart(2, "0")} de ${String(a.etapas.length).padStart(2, "0")}</span><h3>${esc(e.titulo)}</h3><p>${esc(e.texto)}</p>
      <div class="acoes">
        ${e.baixar ? `<a class="btn sec" href="/baixar/skill/${a.slug}">${I.baixar} ${esc(a.zip)}</a>` : ""}
        ${e.cerebro ? `<a class="btn sec" href="/baixar/cerebro">${I.baixar} CEREBRO.md</a>` : ""}
        ${e.id === "abrir" ? `<a class="btn sec" href="https://claude.ai" target="_blank" rel="noopener">Abrir o Claude ↗</a>` : ""}
        ${e.id === "testar" ? `<button class="btn sec" data-ir-aba="primeiro-teste">Ver os prompts de teste</button>` : ""}
        <button class="btn" id="concluir">${feita ? "Desmarcar etapa" : "Etapa concluída"} ${feita ? "" : I.seta}</button>
      </div></div></div>
    <div class="caixa-cc"><span class="kick">Usa o Claude Code no computador?</span>
      <p style="margin:8px 0 0">Baixe o <a href="/baixar/pacote">pacote completo</a>, copie a pasta <code>claude-code/skills/${esc(a.slug)}</code> para a pasta de skills do seu usuário e abra o Claude Code na pasta da empresa. ${a.slug === "shepherd" ? "Digite <code>/shepherd</code>." : `Chame o Shepherd com <code>/shepherd</code>: ele chama a ${esc(a.nome)} na hora certa.`} O cérebro e as entregas ficam na pasta <code>motor/</code>.</p></div>`;
    $$("[data-e]", el).forEach((b) => b.onclick = () => { sel = Number(b.dataset.e); desenha(); });
    $("#continuar").onclick = () => { sel = Math.max(0, a.etapas.findIndex((x) => !a.progresso.feitas.includes(x.id))); desenha(); $(".etapa", el).scrollIntoView({ behavior: "smooth", block: "center" }); };
    $("[data-ir-aba]", el)?.addEventListener("click", () => $('[data-aba="primeiro-teste"]').click());
    $("#concluir").onclick = async () => {
      try {
        const p = await api(`/api/agentes/${a.slug}/etapas/${e.id}`, { method: "POST", body: { feito: !feita } });
        a.progresso = p;
        if (estado.rebanho) estado.rebanho.agentes.find((x) => x.slug === a.slug).progresso = p;
        if (!feita) { const prox = a.etapas.findIndex((x) => !p.feitas.includes(x.id)); if (prox >= 0) sel = prox; }
        if (p.status === "Instalado" && !feita) { aviso(`${a.nome} instalad${a.slug === "shepherd" ? "o" : "a"}!`); estado.rebanho = null; return telaAgente(a.slug, "como-instalar"); }
        desenha();
        atualizaLateral();
      } catch (err) { aviso(err.message); }
    };
  };
  desenha();
}

async function atualizaLateral() {
  const r = await carregaRebanho(true);
  const nav = $(".nav-ag");
  if (!nav) return;
  r.agentes.forEach((a) => { const st = $(`a[href="/agentes/${a.slug}"] .st`, nav); if (st) { st.className = `st ${stClasse(a.progresso)}`; st.textContent = stTexto(a.progresso); } });
  const op = $(".cartao-op b"); if (op) op.textContent = `Instalação ${r.instalados} de ${r.total} concluída`;
  const bar = $(".cartao-op .barra i"); if (bar) bar.style.width = Math.round((r.instalados / r.total) * 100) + "%";
}

function abaTeste(a, el) {
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Primeiro teste</span><h3 style="font-size:24px">Três pedidos para ver ${a.slug === "shepherd" ? "o Shepherd" : "a " + esc(a.nome)} trabalhar.</h3>
    <p style="color:var(--suave);margin:0">Cole num chat do projeto do Motor, no seu Claude, ou converse aqui no portal. Troque o que está entre colchetes pelo seu caso.</p></div>
    ${a.primeiro_teste.map((p, k) => `<div class="prompt"><div class="cab"><span class="selo">Teste ${String(k + 1).padStart(2, "0")}</span><b>${esc(p.titulo)}</b>
      <div class="acoes"><button class="btn sec peq" data-copiar="${k}">${I.copiar} Copiar</button>${estado.eu.ia ? `<button class="btn peq" data-usar="${k}" style="background:var(--cor)">Testar aqui ${I.seta}</button>` : ""}</div></div>
      <pre>${esc(p.prompt)}</pre></div>`).join("")}`;
  $$("[data-copiar]", el).forEach((b) => b.onclick = () => copiar(a.primeiro_teste[b.dataset.copiar].prompt, "Prompt copiado."));
  $$("[data-usar]", el).forEach((b) => b.onclick = () => { sessionStorage.setItem("rascunho:" + a.slug, a.primeiro_teste[b.dataset.usar].prompt); $('[data-aba="conversar"]').click(); });
}

function abaExemplos(a, el) {
  el.innerHTML = `<div class="cartao" style="margin-bottom:14px"><span class="kick">Exemplo real de uso · caso inventado</span><h3 style="font-size:24px">Padaria Trigo Bom</h3>
    <p style="color:var(--suave);margin:0">A régua de qualidade ${a.slug === "shepherd" ? "do Shepherd" : "da " + esc(a.nome)}: uma entrega completa num caso fictício (as pessoas e os números não existem). A entrega na sua empresa deve sair com o mesmo nível de precisão.</p></div>
    <div class="cartao exemplo"><div class="texto-md">${a.exemplo_html}</div></div>`;
}

function abaTemplates(a, el) {
  const cartoes = [
    cartaoArquivo({ tipo: "zip", titulo: `Skill ${a.slug === "shepherd" ? "do Shepherd" : "da " + a.nome}`, nome: a.zip, texto: "Para enviar em Configurações › Capacidades › Skills do Claude.ai.", href: `/baixar/skill/${a.slug}` }),
    cartaoArquivo({ tipo: "md", titulo: "Cérebro da empresa", nome: "CEREBRO.md", texto: "O que você respondeu na Inicialização, no formato que os agentes leem.", href: "/baixar/cerebro" }),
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
    <div class="cartao"><span class="kick">Critério de engate · semana ${esc(a.semana)}</span><h3>Só avance quando…</h3><p style="font-size:16px;margin:0">${esc(a.criterio)}</p></div>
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
      <button class="btn" data-ir-aba="como-instalar">Como instalar ${I.seta}</button></div>`;
    $("[data-ir-aba]", el).onclick = () => $('[data-aba="como-instalar"]').click();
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
    <p>Crie a licença com o e-mail da compra e mande o código de ativação ao cliente junto com o link do portal. O código vale 14 dias. Para trocar uma senha esquecida, gere um código novo.</p></section>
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
      <td>${!l.ativa ? '<span class="selo cinza">Suspensa</span>' : l.ativada ? '<span class="selo verde">Ativa</span>' : '<span class="selo ambar">Aguardando ativação</span>'}${l.codigo_pendente ? '<br><small>código pendente</small>' : ""}</td>
      <td>${l.etapas}/${d.total_etapas}</td><td>${data(l.validade)}</td><td>${data(l.ultimo_acesso)}</td>
      <td style="white-space:nowrap"><button class="btn fantasma peq" data-editar="${l.id}" data-nome="${esc(l.nome)}" data-empresa="${esc(l.empresa)}">Editar</button> <button class="btn sec peq" data-cod="${l.id}">Novo código</button> <button class="btn fantasma peq" data-ativa="${l.id}" data-v="${l.ativa ? "0" : "1"}">${l.ativa ? "Suspender" : "Reativar"}</button></td></tr>`).join("")}
    </tbody></table></div>`, "admin");
  const mostra = (r) => { $("#codigo-novo").innerHTML = `<div class="ok" style="margin:14px 0 0">Código de ativação de <b>${esc(r.email)}</b>:<br><span class="codigo-gerado">${esc(r.codigo)}</span><br>Ele aparece só agora. Mande ao cliente com o link ${esc(location.origin)}/ativar</div>`; };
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
