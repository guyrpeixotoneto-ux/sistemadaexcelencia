// Renderiza um HTML em PDF com o Chromium do Playwright.
// Uso: node render.js <entrada.html> <saida.pdf> <largura> <altura> <topo> <base> <lado> [escala]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [inp, out, w, h, t, bt, s, sc] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(fs.readFileSync(inp, 'utf8'), { waitUntil: 'networkidle' });
  await p.pdf({ path: out, width: w + 'px', height: h + 'px', printBackground: true, scale: Number(sc || 1),
    margin: { top: t + 'px', bottom: bt + 'px', left: s + 'px', right: s + 'px' } });
  await b.close();
})();
