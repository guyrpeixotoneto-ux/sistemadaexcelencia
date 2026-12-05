"""Gera os PDFs dos materiais do rebanho no visual dos Materiais 01-07.

Uso:  python3 materiais/gerar.py <material.py> <saida.pdf>

Cada material é um módulo Python com: NUM, SLUG (texto do cabeçalho), TITULO
(duas linhas), SUB, DENTRO (4 itens), CORPO (HTML das páginas internas) e
PROXIMO (HTML do cartão final). O corpo flui de página em página; o cabeçalho
e o rodapé são carimbados depois, com a numeração contando a capa.
"""
import importlib.util
import os
import re
import sys
import subprocess
import tempfile

from pypdf import PdfReader, PdfWriter

W, H = 1080, 1350  # px; 810 x 1012,5 pt, o mesmo tamanho dos materiais
TOP, BOTTOM, SIDE = 120, 120, 88
ESCALA = 1.22  # o corpo é desenhado maior, como nos materiais 01-07
RENDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "render.cjs")

CSS = """
@font-face{font-family:I;src:local('Inter')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:'Inter',sans-serif;color:#1c1a3a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mono{font-family:'JetBrains Mono',monospace}
.kick{font-family:'JetBrains Mono',monospace;font-size:15px;letter-spacing:.18em;text-transform:uppercase;color:#3b1fd9;font-weight:500}
.sec{display:flex;justify-content:space-between;border-bottom:1px solid #e6e4f2;padding-bottom:14px;margin:0 0 34px}
.sec .r{color:#6b6987}
h1.t{font-size:58px;line-height:1.02;letter-spacing:-.045em;font-weight:800;color:#211c63;margin-bottom:28px}
h1.t span{color:#8b82cc}
h2{font-size:32px;letter-spacing:-.035em;font-weight:800;color:#211c63;margin:34px 0 14px}
p,li{font-size:22px;line-height:1.55;color:#3a3858}
p+p{margin-top:14px}
b{color:#1c1a3a}
.page{break-before:page}
.step{display:flex;gap:26px;padding:26px 0;border-bottom:1px solid #e6e4f2;break-inside:avoid}
.step .n{flex:none;width:42px;height:42px;border-radius:10px;background:#efedfb;color:#3b1fd9;font:500 15px 'JetBrains Mono';display:flex;align-items:center;justify-content:center}
.step h3{font-size:25px;letter-spacing:-.02em;color:#211c63;margin-bottom:6px}
.cards{display:grid;gap:12px;margin:10px 0 8px}
.card{background:#f6f5fb;border:1px solid #e6e4f2;border-radius:14px;padding:18px 16px;break-inside:avoid}
.card .n{font:500 13px 'JetBrains Mono';color:#3b1fd9}
.card h4{font-size:21px;color:#211c63;margin:6px 0 6px;letter-spacing:-.02em}
.card p{font-size:15px;line-height:1.45;color:#56546f}
.box{border:1px solid #e6e4f2;border-radius:18px;padding:30px 32px;margin:26px 0;box-shadow:0 14px 30px -22px rgba(33,28,99,.35);break-inside:avoid}
.box.lav{background:#efedfb;border-color:#efedfb;box-shadow:none}
.box .kick{display:block;margin-bottom:10px}
.box p{font-size:22px}
.quote{font-size:22px;line-height:1.55;color:#1c1a3a}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:26px}
.cols li{list-style:none;font-size:19px;margin:0 0 9px;padding-left:28px;position:relative;line-height:1.45}
.cols li:before{position:absolute;left:0;font-weight:700}
.ok li:before{content:'✓';color:#3b1fd9}
.no li:before{content:'✕';color:#b4b2c8}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #e6e4f2;border-radius:18px;overflow:hidden;break-inside:avoid}
.metrics div{padding:24px 24px 28px;border-right:1px solid #e6e4f2}
.metrics div:last-child{border:none}
.metrics strong{display:block;font-size:44px;letter-spacing:-.04em;color:#211c63;font-weight:800}
.metrics span{font-size:18px;color:#6b6987;line-height:1.6}
table{width:100%;border-collapse:collapse;margin:14px 0;break-inside:avoid}
th{font:500 13px 'JetBrains Mono';letter-spacing:.14em;text-transform:uppercase;color:#3b1fd9;text-align:left;padding:10px 12px;border-bottom:1px solid #d9d6ee}
td{font-size:18px;line-height:1.45;color:#3a3858;padding:12px;border-bottom:1px solid #eeecf6;vertical-align:top}
.cut{border-top:2px dashed #3b1fd9;margin-top:10px;padding-top:14px;display:flex;justify-content:space-between}
.code{background:#f6f5fb;border:1px solid #e6e4f2;border-radius:12px;padding:30px 30px;margin-top:18px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.code pre{font:15px/1.58 'JetBrains Mono',monospace;color:#2b2945;white-space:pre-wrap;word-wrap:break-word}
.code pre i{font-style:normal;color:#3b1fd9;font-weight:500}
.next{background:radial-gradient(circle at 92% 10%,#4b39a8 0,#2a2275 26%,#211c63 52%);border-radius:28px;padding:56px 52px 40px;color:#fff;break-inside:avoid}
.next .kick{color:#b9b2f0}
.next h1{font-size:50px;line-height:1.04;letter-spacing:-.045em;font-weight:800;margin:26px 0 30px}
.next h1 span{color:#8b82cc}
.next p{color:#e5e3f7;font-size:21px}
.next b{color:#fff}
.btn{display:inline-block;background:#3b1fd9;color:#fff;font-weight:700;font-size:22px;border-radius:12px;padding:20px 34px;margin:30px 0 34px}
.next .foot{border-top:1px solid rgba(255,255,255,.18);padding-top:28px;color:#b9b2f0}
"""

COVER = """<!doctype html><html><head><meta charset="utf-8"><style>{css}
body{{width:{W}px;height:{H}px;background:radial-gradient(circle at 105% 8%,#5a48c2 0,#3a2c96 22%,#211c63 50%);color:#fff;position:relative;overflow:hidden}}
.pill{{position:absolute;left:62px;top:62px;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:8px 18px 8px 8px;font-size:17px;display:flex;gap:12px;align-items:center}}
.pill .m{{background:#efedfb;color:#3b1fd9;border-radius:999px;padding:4px 12px;font:500 14px 'JetBrains Mono';letter-spacing:.1em}}
.at{{position:absolute;right:62px;top:74px;font:400 15px 'JetBrains Mono';letter-spacing:.12em;color:#b9b2f0}}
h1{{position:absolute;left:62px;top:190px;right:62px;font-size:108px;line-height:1.0;letter-spacing:-.05em;font-weight:800}}
h1 span{{color:#8b82cc}}
.sub{{position:absolute;left:62px;top:{subtop}px;width:760px;font-size:28px;line-height:1.5;color:#e5e3f7}}
.inside{{position:absolute;left:62px;right:62px;bottom:120px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);border-radius:18px;padding:26px 26px 22px}}
.inside .k{{font:500 14px 'JetBrains Mono';letter-spacing:.18em;color:#b9b2f0;margin-bottom:18px}}
.inside ul{{display:grid;grid-template-columns:1fr 1fr;gap:12px 30px;list-style:none}}
.inside li{{font-size:19px;line-height:1.35;color:#fff;display:flex;gap:12px}}
.inside li i{{font:normal 500 13px 'JetBrains Mono';color:#b9b2f0;padding-top:4px}}
.f{{position:absolute;bottom:50px;font:500 14px 'JetBrains Mono';letter-spacing:.22em;color:#b9b2f0}}
</style></head><body>
<div class="pill"><span class="m">MATERIAL {num}</span>Grátis · Método da Excelência</div>
<div class="at">@guypeixoto</div>
<h1>{titulo}</h1>
<div class="sub">{sub}</div>
<div class="inside"><div class="k">O QUE TEM AQUI DENTRO</div><ul>{dentro}</ul></div>
<div class="f" style="left:62px">NO RITMO DA EXCELÊNCIA</div><div class="f" style="right:62px">GUY PEIXOTO</div>
</body></html>"""

STAMP = """<div style="width:{W}px;height:{H}px;position:relative;break-after:page;font-family:Inter">
<div style="position:absolute;left:66px;top:62px;font:700 14px Inter;letter-spacing:.16em;color:#3b1fd9">@GUYPEIXOTO</div>
<div style="position:absolute;right:66px;top:62px;font:700 14px Inter;letter-spacing:.14em;color:#1c1a3a">MATERIAL {num} · {slug}</div>
<div style="position:absolute;left:66px;bottom:58px;font:700 14px Inter;letter-spacing:.16em;color:#1c1a3a">NO RITMO DA EXCELÊNCIA · O MÉTODO</div>
<div style="position:absolute;right:66px;bottom:58px;font:700 14px Inter;letter-spacing:.14em;color:#1c1a3a">{p} / {t}</div>
</div>"""


def reflow(html):
    """Junta as linhas quebradas à mão dentro de <pre>; mantém itens e títulos."""
    def junta(m):
        out = []
        for ln in m.group(1).split("\n"):
            novo = (not ln.strip() or not out or not out[-1].strip()
                    or re.match(r"\s*(•|\d+\)|<i>|---|# |(name|description): |[A-ZÇÃÉ ·]+$)", ln)
                    or out[-1].strip() == "---"
                    or (re.search(r"(\]|^[A-ZÀ-Ú0-9 ·?()/,—-]+)$", out[-1].rstrip())
                        and re.match(r"\s*[A-ZÀ-Ú]", ln))
                    or out[-1].rstrip().endswith("</i>")
                    or (re.search(r"[.:?!]\"?$", out[-1].rstrip())
                        and re.match(r"\s*[A-ZÀ-Ú0-9]", ln)))
            if novo:
                out.append(ln)
            else:
                out[-1] = out[-1].rstrip() + " " + ln.strip()
        return "<pre>" + "\n".join(out) + "</pre>"
    return re.sub(r"<pre>(.*?)</pre>", junta, html, flags=re.S)


def carregar(caminho):
    spec = importlib.util.spec_from_file_location("material", caminho)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main(src, out):
    m = carregar(src)
    tmp = tempfile.mkdtemp()
    titulo = "<br>".join(
        [m.TITULO[0]] + [f"<span>{t}</span>" for t in m.TITULO[1:]]
    )
    linhas = sum(1 for _ in m.TITULO) + getattr(m, "LINHAS_EXTRA", 0)
    dentro = "".join(
        f"<li><i>0{i + 1}</i>{d}</li>" for i, d in enumerate(m.DENTRO)
    )
    cover = COVER.format(
        css=CSS, W=W, H=H, num=m.NUM, titulo=titulo, sub=m.SUB,
        dentro=dentro, subtop=190 + linhas * 110 + 40,
    )
    body = (
        f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}{getattr(m, 'CSS_EXTRA', '')}</style>"
        f"</head><body>{reflow(m.CORPO)}<div class='page'><div class='next'>{m.PROXIMO}"
        f"</div></div></body></html>"
    )
    def render(html, nome, t=0, bt=0, lado=0, escala=1):
        with open(f"{tmp}/{nome}.html", "w") as f:
            f.write(html)
        subprocess.run(
            ["node", RENDER, f"{tmp}/{nome}.html", f"{tmp}/{nome}.pdf",
             str(W), str(H), str(t), str(bt), str(lado), str(escala)],
            check=True,
        )

    render(cover, "capa")
    render(body, "corpo", TOP, BOTTOM, SIDE, ESCALA)
    n = len(PdfReader(f"{tmp}/corpo.pdf").pages)
    total = n + 1
    stamps = "".join(
        STAMP.format(W=W, H=H, num=m.NUM, slug=m.SLUG, p=i + 2, t=total)
        for i in range(n)
    )
    render(
        "<!doctype html><html><head><meta charset='utf-8'><style>*{margin:0}"
        f"</style></head><body>{stamps}</body></html>",
        "carimbo",
    )

    w = PdfWriter()
    w.append(f"{tmp}/capa.pdf")
    corpo = PdfReader(f"{tmp}/corpo.pdf")
    carimbo = PdfReader(f"{tmp}/carimbo.pdf")
    for i, p in enumerate(corpo.pages):
        p.merge_page(carimbo.pages[i])
        w.add_page(p)
    w.add_metadata({"/Title": m.TITULO_PDF, "/Author": "Guy Peixoto"})
    with open(out, "wb") as f:
        w.write(f)
    print(out, total, "páginas")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
