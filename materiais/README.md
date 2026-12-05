# Materiais do rebanho

Cada ovelha tem pelo menos um material gratuito na pasta "Método da Excelência"
do Drive, no mesmo visual dos Materiais 01 a 07. O material é a porta de
entrada: uma versão enxuta da ovelha, pronta para colar num projeto do Claude.
A skill completa fica em `../skills/`.

| Ovelha | Engrenagem | Material no Drive | Estado |
|---|---|---|---|
| Shepherd | Orquestrador | 02 · A semana do dono em 5 ritos · 06 · O Motor em 90 dias com IA | já existia |
| Aurora | Rotina | 01 · Rotinas ilimitadas com o Claude | já existia |
| Mimosa | Equipe | **08 · Ouça o time. Decida com fato.** | criado em 04/12/2026 |
| Clara | Cliente | **09 · Escute quem vai embora calado.** | criado em 04/12/2026 |
| Firmina | Ações | **10 · Quem, e até quando?** | criado em 04/12/2026 |
| Dolly | Padrão | 05 · Grave. Mande. Padronize. · 07 · Um padrão, todos os lugares | já existia · **v2** em 05/12/2026 |
| Lupita | Auditoria | **11 · Cadê a prova?** | criado em 05/12/2026 |
| Estrela | Meta | **12 · No ritmo de hoje, a gente bate?** | criado em 05/12/2026 |

Os Materiais 03 (o time de gestão inteiro) e 04 (o circuito de 5 agentes)
cobrem o rebanho todo.

## Versões 2 (04, 05 e 07)

Os Materiais 04, 05 e 07 foram reconstruídos no gerador em 05/12/2026
(`material-04-circuito.py`, `material-05-padrao.py`, `material-07-lugares.py`)
e subiram ao Drive com "(v2)" no nome. Os originais continuam lá. O conteúdo é
o mesmo, com o alinhamento ao livro 2.x e às ovelhas fechadas:

- **04:** CRÍTICO? na entrega da Rotina; "por que ela não anda?" nas ações
  remarcadas; o padrão que sustenta o novato e o teste das duas notas; a falha
  numa unidade só vira hipótese, conferida contra a autoconferência; uma meta
  por vez e o Teste da Ordem também para a rotina que produz o dado; o lugar
  de Mimosa, Clara e Shepherd ao redor do circuito; a linha do rebanho.
- **05:** o critério passa a ser o padrão sustentar o novato; entram o teste
  das duas notas e o teste dos Dois Books; "bem-feito" e "adequado" entram nas
  palavras proibidas; a gravação pede dois dias diferentes; a linha do rebanho.
- **07:** o checklist do turno leva o critério inteiro do padrão-mãe (o caso
  da luva "nas duas mãos" da Lupita); os dois testes do padrão; a linha do
  rebanho; a palavra-chave passa de EQUIPE para CARTAZ, que não repete a do
  Material 08 e bate com o modelo entregue.

O gerador aceita `CSS_EXTRA` no material (o 04 e o 07 usam código em 14 px
para cada prompt caber numa página) e a `reflow` passou a respeitar o front
matter da skill, as linhas que terminam em "]" e os formatos em MAIÚSCULAS.

Os Materiais 08 a 12 terminam com uma linha do rebanho ("A Lupita é uma das 7
ovelhas do rebanho do Método, conduzidas pelo Shepherd..."), acrescentada em
05/12/2026 e reenviada ao Drive.

## Modelos em branco

Todo material promete um modelo em branco no fim ("comente X que eu te envio").
Eles ficam na pasta "Modelos", dentro da pasta do Método no Drive, e são
gerados por `../modelos/` a partir da skill fechada de cada ovelha, com as
mesmas colunas.

| Material | Palavra-chave | Modelo | Formato |
|---|---|---|---|
| 04 | CIRCUITO | Mapa do circuito | PDF para imprimir (`modelos/mapa-do-circuito.html`) |
| 05 | PADRÃO | Padrão com a régua 0-1-3 (Dolly) | Planilha Google |
| 07 | CARTAZ (era EQUIPE na v1) | Cartaz do padrão · Checklist do turno | PDF para imprimir (`modelos/cartaz-do-padrao.html`) · Planilha Google |
| 08 | EQUIPE | Mapa das cadeiras (Mimosa) | Planilha Google |
| 09 | CLIENTE | Registro da voz do cliente (Clara) | Planilha Google |
| 10 | AÇÃO | Registro de ações (Firmina) | Planilha Google |
| 11 | AUDITORIA | Checklist de auditoria 0-1-3 (Lupita) | Planilha Google |
| 12 | META | Painel da meta (Estrela), com uma aba de exemplo que refaz a conta do caso | Planilha Google |

As planilhas: amarelo é o que se preenche, cinza é fórmula. A primeira linha
de cada tabela é um exemplo da Padaria Trigo Bom, em itálico, para apagar.
Gerar de novo: `python3 modelos/gerar_modelos.py <pasta>`
(precisa de `openpyxl`); os PDFs, com `node materiais/render.cjs
<html> <pdf> <largura> <altura> 0 0 0` (mapa 1123 × 794, cartaz 794 × 1123).

**Ordem:** o material nasce da skill fechada, nunca o contrário. Assim o que é
dado de graça não contradiz o que a ovelha faz.

## Como gerar

```
python3 materiais/gerar.py materiais/material-08-mimosa.py saida.pdf
```

Precisa de Python com `pypdf`, Node com `playwright` e das fontes Inter e
JetBrains Mono instaladas. O conteúdo de cada material fica no seu arquivo
`material-NN-<ovelha>.py`; o visual, em `gerar.py`.
