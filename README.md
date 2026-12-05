# Sistema da Excelência — o Shepherd e o rebanho

Tudo o que é do Shepherd e das 7 ovelhas, num repositório só: as skills, os
materiais, os modelos em branco, o pacote para o cliente e o portal onde o
cliente entra, instala e usa os agentes.

| Pasta | O que tem |
|---|---|
| [`skills/`](skills/) | as 8 skills (Shepherd e as 7 ovelhas), com os exemplos da Padaria Trigo Bom |
| [`materiais/`](materiais/README.md) | o gerador dos Materiais em PDF (04, 05, 07 v2 e 08 a 12) |
| [`modelos/`](modelos/) | o gerador dos modelos em branco (planilhas, mapa do circuito, cartaz do padrão) |
| [`pacote/`](pacote/README.md) | monta o .zip que vai para o cliente instalar no Claude |
| [`sistema/`](sistema/README.md) | o portal do rebanho (Node + Postgres) |
| [`livro/`](livro/texto.md) | o texto do livro 2.x, a fonte de verdade |

Veio de `docs/shepherd/` do repositório do Cloone em 05/12/2026; dali em
diante o trabalho segue aqui.

## O Shepherd e o rebanho de agentes

O time de gestão do livro *No Ritmo da Excelência* dentro do Claude. Ele foi
montado do jeito que o estrategista orientou: cada função que antes era de uma
pessoa vira um agente (uma **ovelha**), e um orquestrador (o **Shepherd**, o
pastor) chama cada uma na hora certa. Com um `/shepherd`, ele cumprimenta o
dono, diz em que ponto o Motor está e pergunta: *"Posso chamar a Aurora?"*.

Serve a dois usos: o do Guy, aplicando o método, e o de produto, entregue a
clientes. A base (as skills) é a mesma para todos; o que muda de empresa para
empresa é o `CEREBRO.md`, que o próprio Shepherd monta numa entrevista.

## Fonte de verdade

**O livro #13, na versão 2.x**, a que está à venda no site:
[`livro/texto.md`](livro/texto.md) (cópia do `docs/livro-nova-versao/texto.md` do
repositório do Cloone). Não use a versão 1.0.1, anterior. Os Materiais 01 a 07 do Drive
(pasta "Método da Excelência") entram como prompts de apoio. Quando o material
e o livro discordarem, vale o livro.

## O rebanho

| Nº | Ovelha | Engrenagem | Skill | Capítulo | Estado |
|---|---|---|---|---|---|
| — | **Shepherd** | Orquestrador, Cérebro, Marco Zero | `skills/shepherd/` | 6, 14, Ap. I e III | v1.1 testado de ponta a ponta ([exemplo](skills/shepherd/exemplo-padaria-trigo-bom.md)) · aguardando o "pode fechar" |
| 01 | **Aurora** | Rotina | `skills/aurora-rotina/` | 7 | **fechada** · v1.1 (04/12/2026), testada num caso inventado ([exemplo](skills/aurora-rotina/exemplo-padaria-trigo-bom.md)) |
| 02 | **Mimosa** | Equipe | `skills/mimosa-equipe/` | 8 | **fechada** · v1.1 (04/12/2026), testada num caso inventado ([exemplo](skills/mimosa-equipe/exemplo-padaria-trigo-bom.md)) |
| 03 | **Clara** | Cliente | `skills/clara-cliente/` | 9 | **fechada** · v1.1 (04/12/2026), testada num caso inventado ([exemplo](skills/clara-cliente/exemplo-padaria-trigo-bom.md)) |
| 04 | **Firmina** | Ações | `skills/firmina-acoes/` | 10 | **fechada** · v1.1 (04/12/2026), testada num caso inventado ([exemplo](skills/firmina-acoes/exemplo-padaria-trigo-bom.md)) |
| 05 | **Dolly** | Padrão | `skills/dolly-padrao/` | 11 | **fechada** · v1.1 (04/12/2026), testada num caso inventado ([exemplo](skills/dolly-padrao/exemplo-padaria-trigo-bom.md)) |
| 06 | **Lupita** | Auditoria | `skills/lupita-auditoria/` | 12 | **fechada** · v1.1 (05/12/2026), testada num caso inventado ([exemplo](skills/lupita-auditoria/exemplo-padaria-trigo-bom.md)) |
| 07 | **Estrela** | Meta | `skills/estrela-meta/` | 13 | **fechada** · v1.1 (05/12/2026), testada num caso inventado ([exemplo](skills/estrela-meta/exemplo-padaria-trigo-bom.md)) |

Uma ovelha por vez: rascunho a partir do livro e dos materiais, revisão do Guy,
teste com um caso real, e só então "pode fechar". A próxima começa depois disso.

## Materiais

Cada ovelha tem pelo menos um material gratuito no Drive. O mapa e o
gerador estão em [`materiais/`](materiais/README.md).

## Como instalar

- **Claude Code:** copie as pastas de `skills/` para `~/.claude/skills/` (para
  todos os projetos) ou para `.claude/skills/` da pasta da empresa. Depois é só
  digitar `/shepherd`. O Shepherd guarda o cérebro, o painel e as entregas em
  `motor/`.
- **claude.ai:** compacte cada pasta de `skills/` num .zip (uma skill por zip)
  e envie na área de Skills das configurações do claude.ai. Crie um projeto para a
  empresa: o `CEREBRO.md`, o `PAINEL.md` e as entregas que o Shepherd gerar vão
  para os arquivos desse projeto.
