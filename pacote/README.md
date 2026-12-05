# Pacote do rebanho

O que vai para o cliente: as 8 skills (Shepherd e as 7 ovelhas) prontas para
instalar no Claude da empresa, os modelos em branco e um guia de instalação de
uma página.

```
python3 pacote/empacotar.py <pasta-de-saida> [versao]
```

Gera `rebanho-shepherd-<versao>.zip` com:

| Pasta | Para quem | Como instala |
|---|---|---|
| `LEIA-ME.pdf` | todos | o guia (`guia-de-instalacao.html`), uma página A4 |
| `claude-ai/` | quem usa o Claude no navegador ou no app | um `.zip` por skill, enviado em Configurações › Capacidades › Skills; o cérebro e as entregas ficam nos arquivos de um Projeto |
| `claude-code/skills/` | quem usa o Claude Code | copiar as pastas para a pasta de skills do usuário e digitar `/shepherd`; o cérebro e as entregas ficam em `motor/` |
| `modelos/` | todos | as planilhas de `../modelos/gerar_modelos.py`, o mapa do circuito e o cartaz do padrão |

Antes de empacotar, o script confere em cada skill o que o Claude.ai exige
(SKILL.md com `name` igual ao nome da pasta, em minúsculas com hífen, e
`description` de até 1024 caracteres) e se todo link para outro `.md` aponta
para um arquivo que existe. Por causa desse limite, a descrição da Estrela foi
enxugada em 05/12/2026 (de 1091 para 1012 caracteres), sem mexer no corpo.

Pacote no Drive: pasta "Pacote do rebanho do Shepherd", dentro da pasta do
Método, com o `.zip` e o guia em PDF. Ao mudar uma skill, gere de novo e
suba uma versão nova; não sobrescreva a que já foi entregue a um cliente.
