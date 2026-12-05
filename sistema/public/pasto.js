// O pasto do rebanho: o módulo do Painel. O Shepherd no centro, as sete ovelhas
// espalhadas pelo campo e a trilha do Motor ligando uma à outra, na ordem.
// Instalada = no pasto (colorida); em instalação = chegando; o resto espera fora.

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const L = 1200, A = 720; // tamanho da cena (unidades do SVG)

// Onde cada um pisa (x, y dos pés) e a altura da figura. Quem está mais ao fundo é menor.
const POS = {
  "shepherd":         { x: 600, y: 400, h: 220 },
  "aurora-rotina":    { x: 390, y: 318, h: 112 },
  "mimosa-equipe":    { x: 175, y: 420, h: 132 },
  "clara-cliente":    { x: 335, y: 568, h: 146 },
  "firmina-acoes":    { x: 600, y: 612, h: 136 },
  "dolly-padrao":     { x: 865, y: 568, h: 146 },
  "lupita-auditoria": { x: 1025, y: 420, h: 132 },
  "estrela-meta":     { x: 810, y: 318, h: 112 },
};

// Gerador fixo: a grama e as flores ficam sempre no mesmo lugar.
function sorteio(semente) {
  return () => { semente |= 0; semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const estadoDe = (a) => a.progresso.status === "Instalado" ? "no-pasto" : a.progresso.status === "Em instalação" ? "chegando" : "fora";

// Trilha fechada (Catmull-Rom → Bézier) passando pelos pés de cada um, na ordem do Motor.
function trilha(agentes) {
  const p = agentes.map((a) => [POS[a.slug].x, POS[a.slug].y + 10]);
  const n = p.length, f = (v) => v.toFixed(1);
  return p.map((p1, i) => {
    const p0 = p[(i - 1 + n) % n], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    return `M${f(p1[0])} ${f(p1[1])}C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  });
}

function cenario(agentes) {
  const r = sorteio(7);
  let grama = "", flores = "";
  for (let i = 0; i < 90; i++) {
    const x = r() * L, y = 330 + r() * (A - 330), s = 0.7 + (y - 330) / (A - 330) * 0.8;
    grama += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q${2 * s} ${-9 * s} ${4 * s} 0q${2 * s} ${-12 * s} ${4 * s} 0q${2 * s} ${-8 * s} ${4 * s} 0"/>`;
  }
  const cores = ["#ffffff", "#d9d2ff", "#fff1b8", "#ffd9e6"];
  for (let i = 0; i < 55; i++) {
    const x = r() * L, y = 315 + r() * (A - 315), c = cores[Math.floor(r() * cores.length)], s = 1.6 + (y - 315) / (A - 315) * 2;
    flores += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="${c}"/>`;
  }
  let cerca = "";
  const yc = (x) => 262 + 7 * Math.sin(x / 150);
  for (let x = 24; x <= L - 20; x += 46) cerca += `<rect x="${x - 2.5}" y="${(yc(x) - 30).toFixed(1)}" width="5" height="34" rx="1.5"/>`;
  const trilho = (dy) => { let d = ""; for (let x = 20; x <= L - 20; x += 20) d += `${x === 20 ? "M" : "L"}${x} ${(yc(x) + dy).toFixed(1)}`; return d; };

  const seg = trilha(agentes);
  // O trecho que chega em cada ovelha tem o estado dela; o último volta ao Shepherd (o Motor gira).
  const tudo = agentes.every((a) => estadoDe(a) === "no-pasto");
  const estados = agentes.map((_, i) => i + 1 < agentes.length ? estadoDe(agentes[i + 1]) : (tudo ? "no-pasto" : "fora"));

  return `<svg viewBox="0 0 ${L} ${A}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="pc-ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ebe7ff"/><stop offset=".45" stop-color="#f4f2fe"/><stop offset="1" stop-color="#fbfaff"/></linearGradient>
    <radialGradient id="pc-sol"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#fff3cf" stop-opacity=".7"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>
    <linearGradient id="pc-campo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9e6bf"/><stop offset="1" stop-color="#a9d49d"/></linearGradient>
    <radialGradient id="pc-luz" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${L}" height="${A}" fill="url(#pc-ceu)"/>
  <circle cx="1030" cy="95" r="150" fill="url(#pc-sol)"/><circle cx="1030" cy="95" r="34" fill="#fff4cc"/>
  <g class="pc-nuvens" fill="#fff">
    <g class="pc-nuvem" style="animation-duration:110s;animation-delay:-20s"><ellipse cx="0" cy="80" rx="70" ry="20"/><ellipse cx="-28" cy="68" rx="34" ry="22"/><ellipse cx="22" cy="62" rx="40" ry="28"/></g>
    <g class="pc-nuvem" style="animation-duration:150s;animation-delay:-95s;opacity:.85"><ellipse cx="0" cy="150" rx="56" ry="15"/><ellipse cx="-18" cy="140" rx="28" ry="17"/><ellipse cx="18" cy="136" rx="30" ry="21"/></g>
    <g class="pc-nuvem" style="animation-duration:130s;animation-delay:-60s;opacity:.7"><ellipse cx="0" cy="45" rx="46" ry="12"/><ellipse cx="12" cy="36" rx="26" ry="16"/></g>
  </g>
  <path d="M0 250C200 196 380 214 560 236S900 200 1200 238V${A}H0Z" fill="#dcefd9"/>
  <g fill="#c8ad8c" opacity=".85">${cerca}</g>
  <g fill="none" stroke="#c8ad8c" stroke-width="4" stroke-linecap="round" opacity=".85"><path d="${trilho(-22)}"/><path d="${trilho(-8)}"/></g>
  <g><rect x="80" y="214" width="11" height="76" rx="4" fill="#a8866a"/><circle cx="86" cy="200" r="44" fill="#a7d29c"/><circle cx="58" cy="222" r="30" fill="#98c98d"/><circle cx="114" cy="224" r="32" fill="#9fcd94"/></g>
  <path d="M0 290C220 252 420 300 640 276S1000 256 1200 292V${A}H0Z" fill="#cfe9c8"/>
  <g><circle cx="1150" cy="300" r="30" fill="#a3cf98"/><circle cx="1118" cy="308" r="22" fill="#97c88c"/><circle cx="1180" cy="312" r="20" fill="#9fcd94"/></g>
  <path d="M0 322C300 296 520 336 760 314S1060 296 1200 326V${A}H0Z" fill="url(#pc-campo)"/>
  <ellipse cx="600" cy="408" rx="190" ry="46" fill="#bde0b2"/><ellipse cx="600" cy="402" rx="150" ry="30" fill="url(#pc-luz)"/>
  <g fill="none" stroke-linecap="round">
    ${seg.map((d) => `<path d="${d}" stroke="#e9dcc4" stroke-width="24"/>`).join("")}
    ${seg.map((d) => `<path d="${d}" stroke="#f3ead9" stroke-width="15"/>`).join("")}
  </g>
  <g fill="none" stroke="#8fc386" stroke-width="1.6" stroke-linecap="round">${grama}</g>
  <g>${flores}</g>
  <g fill="none" stroke-linecap="round">${seg.map((d, i) => `<path class="pc-trilha ${estados[i]}" d="${d}"/>`).join("")}</g>
</svg>`;
}

function figura(a, proximo, i) {
  const p = POS[a.slug], st = estadoDe(a), prox = a.slug === proximo;
  const pill = st === "no-pasto" ? `<em class="pl pl-ok">No pasto</em>`
    : st === "chegando" ? `<em class="pl pl-vem">Chegando · ${a.progresso.pct}%</em>`
    : prox ? `<em class="pl pl-prox">Próxima</em>` : `<em class="pl pl-fora">A instalar</em>`;
  const dica = `${a.nome} · ${a.engrenagem}: ${a.progresso.status.toLowerCase()} (${a.progresso.n} de ${a.progresso.total} etapas). Clique para abrir.`;
  return `<a class="pc-ov ${st}${prox ? " prox" : ""}${a.slug === "shepherd" ? " pastor" : ""}" href="/agentes/${a.slug}" data-ir title="${esc(dica)}"
    style="left:${(p.x / L * 100).toFixed(2)}%;top:${(p.y / A * 100).toFixed(2)}%;--h:${(p.h / L * 100).toFixed(2)}cqw;z-index:${p.y};--atraso:${(-i * 0.7).toFixed(1)}s">
    <span class="pc-sombra"></span>
    <span class="pc-corpo"><img src="/img/${esc(a.imagem)}" alt="${esc(a.nome)}"></span>
    <span class="pc-rotulo"><span><b>${esc(a.nome)}</b> <small>${esc(a.slug === "shepherd" ? "O pastor" : a.engrenagem)}</small></span>${pill}</span>
  </a>`;
}

const quando = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) + ", " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
};

// O pasto do time: no pasto quem está ativa; "pegou" quando já pode liberar a próxima.
function figuraTime(t, proxima, i) {
  const p = POS[t.slug], st = t.ativa ? "no-pasto" : "fora", prox = t.slug === proxima;
  const pill = t.ativa ? (t.pronta && t.slug !== "shepherd" ? `<em class="pl pl-ok">Pegou</em>` : `<em class="pl pl-ok">Ativa</em>`)
    : prox ? `<em class="pl pl-prox">Próxima</em>` : `<em class="pl pl-fora">Apagada</em>`;
  return `<a class="pc-ov ${st}${prox ? " prox" : ""}${t.slug === "shepherd" ? " pastor" : ""}" href="/time/${t.slug}" data-ir title="${esc(t.nome)} · ${esc(t.engrenagem)}. Clique para abrir."
    style="left:${(p.x / L * 100).toFixed(2)}%;top:${(p.y / A * 100).toFixed(2)}%;--h:${(p.h / L * 100).toFixed(2)}cqw;z-index:${p.y};--atraso:${(-i * 0.7).toFixed(1)}s">
    <span class="pc-sombra"></span>
    <span class="pc-corpo"><img src="/img/${esc(t.imagem)}" alt="${esc(t.nome)}"></span>
    <span class="pc-rotulo"><span><b>${esc(t.nome)}</b> <small>${esc(t.slug === "shepherd" ? "O pastor" : t.engrenagem)}</small></span>${pill}</span>
  </a>`;
}
export function pastoTimeHtml(m, r, empresa) {
  const ag = m.time.map((t) => ({ ...t, progresso: { status: t.ativa ? "Instalado" : "Não instalado" } }));
  const ativas = ag.filter((t) => t.ativa).length, pegou = ag.filter((t) => t.ativa && t.pronta && t.slug !== "shepherd").length;
  return `<section class="pasto">
    <div class="pasto-cab"><h2>O pasto ${empresa ? "da " + esc(empresa) : "do rebanho"}</h2><p>O seu time no Motor da Excelência</p></div>
    <div class="pasto-num">
      <div><span>Ativas</span><b>${ativas} <i>de ${ag.length}</i></b></div>
      <div><span>Já pegaram</span><b>${pegou}</b></div>
      <div><span>Apagadas</span><b>${ag.length - ativas}</b></div>
      <div><span>Próxima</span><b class="peq">${esc((m.marco.feito && ag.find((t) => t.slug === m.proxima)?.nome) || "—")}</b></div>
      <div><span>Minha empresa</span><b>${r.cerebro.total - r.cerebro.pendentes} <i>de ${r.cerebro.total}</i></b></div>
      <div><span>Rodada</span><b class="peq">${m.rodada ? (m.rodada.estado === "fechada" ? "feita" : m.rodada.estado === "processando" ? "preparando" : `faltam ${m.rodada.faltam}`) : "—"}</b></div>
    </div>
    <div class="pasto-rolo"><div class="pasto-cena">${cenario(ag)}${ag.map((t, i) => figuraTime(t, m.proxima, i)).join("")}</div></div>
    <div class="pasto-leg"><span><i class="lg-ok"></i>No pasto (ativa)</span><span><i class="lg-prox"></i>Próxima a entrar</span><span><i class="lg-fora"></i>Apagada</span><span class="dica">Clique em uma ovelha para abrir</span><span class="dica-toque">Arraste para ver o pasto inteiro · toque em uma ovelha para abrir</span></div>
  </section>`;
}

export function pastoHtml(r, empresa) {
  const ag = r.agentes;
  const no = ag.filter((a) => estadoDe(a) === "no-pasto").length;
  const vem = ag.filter((a) => estadoDe(a) === "chegando").length;
  const feitas = ag.reduce((s, a) => s + a.progresso.n, 0), total = ag.reduce((s, a) => s + a.progresso.total, 0);
  const pct = total ? Math.round(feitas / total * 100) : 0;
  return `<section class="pasto">
    <div class="pasto-cab"><h2>O pasto ${empresa ? "da " + esc(empresa) : "do rebanho"}</h2><p>O rebanho no Motor da Excelência</p></div>
    <div class="pasto-num">
      <div><span>No pasto</span><b>${no} <i>de ${ag.length}</i></b></div>
      <div><span>Chegando</span><b>${vem}</b></div>
      <div><span>Fora do pasto</span><b>${ag.length - no - vem}</b></div>
      <div><span>Progresso geral</span><b>${pct}%</b></div>
      <div><span>Minha empresa</span><b>${r.cerebro.total - r.cerebro.pendentes} <i>de ${r.cerebro.total}</i></b></div>
      <div><span>Última atividade</span><b class="peq">${quando(r.ultima)}</b></div>
    </div>
    <div class="pasto-rolo"><div class="pasto-cena">${cenario(ag)}${ag.map((a, i) => figura(a, r.proximo, i)).join("")}</div></div>
    <div class="pasto-leg"><span><i class="lg-ok"></i>No pasto (instalada)</span><span><i class="lg-vem"></i>Chegando (em instalação)</span><span><i class="lg-prox"></i>Próxima da fila</span><span><i class="lg-fora"></i>Fora do pasto</span><span class="dica">Clique em uma ovelha para abrir</span><span class="dica-toque">Arraste para ver o pasto inteiro · toque em uma ovelha para abrir</span></div>
  </section>`;
}
