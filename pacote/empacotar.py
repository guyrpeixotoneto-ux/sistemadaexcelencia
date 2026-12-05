"""Monta o pacote do rebanho do Shepherd para instalar no Claude do cliente.

Uso: python3 pacote/empacotar.py <pasta-de-saida> [versao]

Gera, dentro da pasta de saída:
  rebanho-shepherd-<versao>/
    LEIA-ME.pdf                guia de instalação de uma página
    claude-ai/<skill>.zip      um zip por skill, para enviar em Configurações › Capacidades
    claude-code/skills/<skill> as pastas, para copiar em ~/.claude/skills/
    modelos/                   planilhas em branco, mapa do circuito e cartaz do padrão
  rebanho-shepherd-<versao>.zip o pacote inteiro, para mandar ao cliente

Confere antes de empacotar o que o Claude.ai exige de cada skill: SKILL.md na
raiz da pasta, nome em minúsculas com hífen (até 64) e descrição de até 1024
caracteres.
"""
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SHEPHERD = AQUI.parent
SKILLS = SHEPHERD / "skills"
MODELOS = SHEPHERD / "modelos"
RENDER = SHEPHERD / "materiais" / "render.cjs"
ORDEM = [
    "shepherd", "aurora-rotina", "mimosa-equipe", "clara-cliente",
    "firmina-acoes", "dolly-padrao", "lupita-auditoria", "estrela-meta",
]


def confere(pasta):
    s = (pasta / "SKILL.md").read_text(encoding="utf-8")
    m = re.match(r"---\nname: (.+)\ndescription: (.+)\n---\n", s)
    if not m:
        sys.exit(f"{pasta.name}: SKILL.md sem front matter name/description")
    nome, desc = m.group(1).strip(), m.group(2).strip()
    if nome != pasta.name or not re.fullmatch(r"[a-z0-9-]{1,64}", nome):
        sys.exit(f"{pasta.name}: nome inválido ({nome})")
    if len(desc) > 1024:
        sys.exit(f"{pasta.name}: descrição com {len(desc)} caracteres (máximo 1024)")
    for alvo in re.findall(r"\]\(([^)#:]+\.md)\)", s):
        if not (pasta / alvo).exists():
            sys.exit(f"{pasta.name}: link para arquivo que não existe ({alvo})")


def zipa(origem, destino, raiz):
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(origem.rglob("*")):
            if f.is_file() and "__pycache__" not in f.parts:
                z.write(f, Path(raiz) / f.relative_to(origem))


def main():
    saida = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    versao = sys.argv[2] if len(sys.argv) > 2 else "v1.1"
    nome = f"rebanho-shepherd-{versao}"
    pac = saida / nome
    if pac.exists():
        shutil.rmtree(pac)
    (pac / "claude-ai").mkdir(parents=True)
    (pac / "claude-code" / "skills").mkdir(parents=True)

    presentes = sorted(p.name for p in SKILLS.iterdir() if (p / "SKILL.md").exists())
    if sorted(ORDEM) != presentes:
        sys.exit(f"skills fora da lista: {sorted(set(presentes) ^ set(ORDEM))}")
    for i, s in enumerate(ORDEM):
        pasta = SKILLS / s
        confere(pasta)
        # O zip leva a pasta da skill na raiz, como o Claude.ai pede.
        zipa(pasta, pac / "claude-ai" / f"{i:02d}-{s}.zip", s)
        shutil.copytree(pasta, pac / "claude-code" / "skills" / s)

    # Modelos em branco: planilhas e os dois PDFs para imprimir.
    mod = pac / "modelos"
    mod.mkdir()
    subprocess.run([sys.executable, str(MODELOS / "gerar_modelos.py"), str(mod)],
                   check=True, stdout=subprocess.DEVNULL)
    for html, titulo, w, h in [
        ("mapa-do-circuito.html", "Modelo 04 · Mapa do circuito.pdf", 1123, 794),
        ("cartaz-do-padrao.html", "Modelo 07 · Cartaz do padrão.pdf", 794, 1123),
    ]:
        subprocess.run(["node", str(RENDER), str(MODELOS / html), str(mod / titulo),
                        str(w), str(h), "0", "0", "0"], check=True)

    # Guia de instalação, com a versão no rodapé.
    guia = (AQUI / "guia-de-instalacao.html").read_text(encoding="utf-8")
    tmp = pac / ".guia.html"
    tmp.write_text(guia.replace("VERSAO", versao), encoding="utf-8")
    subprocess.run(["node", str(RENDER), str(tmp), str(pac / "LEIA-ME.pdf"),
                    "794", "1123", "0", "0", "0"], check=True)
    tmp.unlink()

    final = saida / f"{nome}.zip"
    zipa(pac, final, nome)
    print(final, f"{final.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
