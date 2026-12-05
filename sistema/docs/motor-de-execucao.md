# Motor de execução: disponibilidade, implantação e condição das engrenagens

Especificação para aprovação antes da implementação.
**Versão 3:** os 13 ajustes do gestor, as duas decisões que ele tomou depois da revisão independente e as correções dessa revisão.

Fontes do método: `skills/shepherd/SKILL.md` (SKILL), `livro/texto.md` (livro, com o número da linha), `skills/<ovelha>/SKILL.md`.

---

## 0. Princípios do método

| # | Princípio | Fonte |
|---|---|---|
| P1 | A ordem é fixa: Rotina, Equipe, Cliente, Ações, Padrão, Auditoria, Meta. "Não muda a ordem: a montagem começa pela Rotina." | SKILL §4 l.137-138 |
| P2 | "O Critério de Engate manda, não o calendário. […] se o critério ainda não foi cumprido, fique mais uma semana naquela engrenagem e corrija o que falta." | livro l.3196; SKILL §4 l.197 |
| P3 | "Uma engrenagem por vez. Você instala uma, sustenta até ela girar sem lembrete seu e só então engata a seguinte, sem largar a anterior. Nada de amontoar quatro num mês." | livro l.3195 |
| P4 | "Melhor terminar com duas engrenagens vivas do que sete pela metade." "Não empilhe a próxima engrenagem sobre uma que ainda não firmou. Volte uma casa, sustente, e siga." | livro l.3196, l.3398 |
| P5 | "As semanas andam com o engate": o painel registra as semanas reais. | SKILL §4 l.193-195 |
| P6 | "Só o risco não espera": risco imediato (segurança, saúde, cliente em risco, equipamento que ameaça o produto) vira ação com dono, prazo e prova, em qualquer semana. Antes da semana das Ações, a Firmina entra só para o crítico. | SKILL §3 item 6; livro l.3196 |
| P7 | Pular uma engrenagem: o Shepherd explica o risco em uma frase, a decisão é do dono e fica registrada ("pulou Equipe por agora, ciente do risco"). | SKILL §4 l.201-202, §5 l.232 |
| P8 | "Engatada" só com prova: o arquivo ou o número que mostra o critério batido. | SKILL §5 l.235 |
| P9 | A entrega de uma ovelha é a entrada da próxima (o mapa das entregas). | SKILL §3.1 |
| P10 | A reunião de cadência "começa na Semana 0 e nunca mais para". | livro l.3197; SKILL §4 l.154-165 |
| P11 | Os ritos entram com a engrenagem a que servem (a diária com a Rotina, o um a um com a Equipe, a reunião de gestão com as Ações, a auditoria com a Auditoria, o trimestral depois do dia 90). | SKILL §4 l.167-176 |
| P12 | Peça licença: nunca encadear duas ovelhas sem a aprovação do dono no meio. | SKILL §3 l.66-67, §8 l.287 |
| P13 | A Estrela escreve a direção no primeiro dia, mas "se as seis engrenagens anteriores não estão engatadas, […] não monta meta cobrável" (Teste da Ordem). | skills/estrela-meta l.22-25, l.54-77; livro l.2190 |
| P14 | "Concluído quando": as sete com o critério cumprido e mantido; a reunião de cadência nunca pulada nos últimos dois meses; o Diagnóstico refeito e comparado. No dia 90 (ou quando a Meta engatar), refaz-se o Diagnóstico; depois, a semana do circuito, o rito trimestral e o Diagnóstico a cada trimestre. | livro l.3399-3403, l.3011, l.2484; SKILL §4 |
| P15 | Engrenagem ainda não engatada fica fora do circuito. Depois dos 90 dias, aprofundar "uma camada por vez, começando pela engrenagem que o risco e o impacto apontam". | SKILL §6 l.256; livro l.3407 |

**Como esta especificação lida com os pedidos do gestor que encostam no texto:**

- **Disponibilidade das sete desde a aprovação.** Fica valendo. P12 é atendido porque **aprovar o plano é a licença do dono** para que cada ovelha entre na sua semana; a tela de aprovação diz isso por escrito. Uma ovelha Programada pode ser usada (Entender, Conversar, Instalar), com o aviso de risco do método ("isto é da semana 7; agora, só o crítico").
- **O plano não para sem resposta.** O gestor escolheu a regra do livro: **+1 semana, já autorizada ao aprovar o plano, uma vez por engrenagem** (P2). Não é reprogramação sem aprovação: é uma regra aprovada junto com o plano, escrita na tela de aprovação. Depois dessa semana extra, a próxima entra e as duas seguem em execução.
- **Duas simultâneas.** O limite padrão é 2, e as duas contam: uma engrenagem sem o critério **nunca** é chamada de "Em sustentação" (P4, P8). Com as duas vagas ocupadas por engrenagens que ainda não engataram, a terceira **espera vaga** (escolha do gestor), e o calendário dela anda com o engate (P5). Mais de duas, só com autorização justificada.

---

## 1. Três camadas separadas

| Camada | Valores | Muda quando |
|---|---|---|
| **Disponibilidade** | disponível / indisponível | Ao aprovar o plano, as sete ficam disponíveis, para sempre |
| **Status de implantação** | **Programada** (motivo: no calendário · aguardando vaga · aguardando dependência · adiada por decisão) · **Em execução** · **Em sustentação** | Pelas transições da seção 4 |
| **Maturidade** | Histórico: critério conquistado (data, prova, origem). Condição atual: Não avaliada · Em instalação · Funcionando · Em atenção · Em regressão · A confirmar (migração) | Pela seção 5 |

**Invariantes, conferidas pelo servidor depois de toda transição:**
- I1. Em sustentação ⇒ critério conquistado no histórico.
- I2. Número de engrenagens Em execução ≤ limite autorizado (padrão 2).
- I3. Nenhuma engrenagem está Em execução enquanto uma anterior na ordem (P1) está Programada, salvo decisão registrada de pular (P7) ou de antecipar (4.H).
- I4. Em execução ⇒ `de ≤ S` no calendário atual.
- I5. Toda mudança tem um evento no histórico com a origem (regra, decisão, calendário, migração).

O Shepherd aparece como **Coordenando**. O ciclo tem um estado: **Implantação**, até o "Concluído quando" (4.I), e depois **Melhoria contínua**.

---

## 2. Dados

| Onde | O que guarda |
|---|---|
| `ciclos_motor` (nova) | Ciclo e escopo: id, licença, escopo, iniciado em, estado (implantação, melhoria contínua), concluído em. Novo escopo (P14) abre outro ciclo. |
| `plano_versoes` (nova) | Cada versão do plano **inteiro**: o calendário das fases **e as ações**. Guarda o número, o motivo, a origem (aprovação, regra +1 semana, aguardando vaga, dependência, decisão), quem propôs, quem aprovou e quando, a rodada e a recomendação do Shepherd. A versão 1 é o plano aprovado; não muda nunca. |
| `planos` | O plano atual e o número da versão atual. `revisao` (inteiro) sobe a cada transição de implantação, para o controle de concorrência. |
| `implantacao` (nova) | Por (ciclo, ovelha): status, motivo, desde, inicio_real, fim_real, `mais_uma_usada` (a semana extra já autorizada), critério conquistado em, prova e origem, condição atual e desde quando. |
| `implantacao_eventos` (nova) | Cada mudança: tipo, de, para, semana, motivo, origem, id da decisão. A chave de idempotência é `(ciclo, ovelha, tipo, de, para, semana, origem, decisao_id)`. |
| `decisoes` (nova) | tipo, ovelha(s), opções (geradas pelo servidor), recomendação do Shepherd (ou "indisponível"), estado (aberta, respondida, expirada, superada), prazo em rodadas vistas, resposta, justificativa, revisão a que se refere. Só uma decisão aberta por (ciclo, tipo, ovelha). |
| `avaliacoes` (nova) | Por (ciclo, ovelha, semana avaliada): o resultado de cada parte do critério (atingida, não atingida, sem evidência), as evidências citadas, o que foi checado de forma determinística, e a origem (servidor, ovelha via IA). |
| `artefatos` (nova) | O que as entregas aprovadas produziram de forma estruturada (padrão com nome, versão e itens; mapa das cadeiras; rotina de registro; lista de ações...). As dependências obrigatórias são verificadas aqui. |

**Planejado × realizado:** da versão 1 contra a atual e contra `implantacao` e os eventos saem, por engrenagem:
- início e fim planejados e reais;
- semanas de diferença;
- engate planejado e real;
- ações do plano feitas no prazo;
- cada versão do plano, com o motivo e quem aprovou.

---

## 3. Dependências: três classes

**Obrigatória para começar:** sem ela, a engrenagem não consegue começar. Verificada no servidor, em `artefatos` e no cérebro.

| Engrenagem | Precisa de | Fonte |
|---|---|---|
| Todas | Cérebro montado e Marco Zero feito | SKILL §1 l.20 ("Nenhuma ovelha trabalha antes disso"); §4 Semana 0 |
| Rotina (Aurora) | Mapa de cargos no cérebro | aurora l.22-24 ("pare até o dono responder") |
| Auditoria (Lupita) | Ao menos um padrão aprovado da Dolly (artefato `padrao` com versão e itens) | lupita l.25-26 ("só audita o que tem critério escrito"); SKILL §3.1 Dolly → Lupita |

**Obrigatória para o critério:** a engrenagem pode começar, mas só conquista o critério quando a dependência existe.

| Engrenagem | Só conquista quando | Fonte |
|---|---|---|
| Meta (Estrela) | As seis anteriores com o critério conquistado (o Teste da Ordem). Antes disso, ela escreve a direção e o desdobramento, sem meta cobrável. | estrela l.22-25, l.54-77; livro l.2190 |
| Auditoria (Lupita) | Quem audita definido e diferente de quem executa (do mapa das cadeiras da Mimosa) | lupita l.20-21 |

**De desempenho:** melhora o resultado, não bloqueia nada. Vira pendência entre ovelhas e contexto do Shepherd. Exemplos: Aurora → Firmina, Mimosa → Dolly, Clara → Firmina, Firmina → Dolly, Lupita → Firmina, Estrela → Aurora.

A tabela fica em `dependencias.js`, com a fonte de cada linha. É a única base que o servidor usa para bloquear. A IA pode apontar outra relação, mas só como recomendação.

---

## 4. Máquina de estados

### O ciclo de cada semana

O tempo é o da semana do plano `S` (segunda a domingo, America/Sao_Paulo). A rodada da semana S trata da semana S-1.

1. **Abertura da rodada S** (`abreSemana`): aplica as **entradas** (regra B), com base no estado deixado pelo fechamento anterior.
2. **Fechamento da rodada S** (`fechaSemana`): grava as avaliações da semana S-1 (seção 5) e aplica, nesta ordem, as **conquistas** (E), as **saídas** (C), o **fim de período sem critério** (D), a **condição** (seção 5) e as **decisões**.
3. **Semanas puladas** (rodada atrasada): processadas em ordem, uma por uma, sem inventar avaliação. Decisões não expiram por semanas que o gestor não viu.

Tudo numa transação com trava na linha do plano. Cada transição sobe `planos.revisao`. Rodar de novo não duplica nada.

### A. Aprovar o plano
1. Se o início do plano já passou (o plano ficou pronto e foi aprovado semanas depois), a tela mostra o calendário **re-datado para começar nesta semana**, e o gestor aprova esse.
2. É criada a versão 1 (fases + ações). As sete ficam disponíveis.
3. A semana 1 começa: a primeira engrenagem da ordem cujas dependências para começar estão atendidas fica Em execução. As demais ficam Programadas, com o motivo "no calendário".
4. A tela de aprovação lista as regras automáticas que o gestor aprova junto: +1 semana sem resposta, espera por vaga e espera por dependência.

### B. Programada → Em execução (na abertura da semana `de` dela, ou depois)
Ela entra se **todas** as condições valerem:
- B1. As dependências para começar estão atendidas (seção 3).
- B2. Todas as anteriores na ordem já estão Em execução ou Em sustentação, ou foram puladas por decisão (I3).
- B3. Há vaga (I2).

Se alguma falhar, ela continua Programada, com o motivo ("aguardando dependência: o padrão da Dolly" ou "aguardando vaga"), e o calendário dela e das seguintes anda uma semana: uma nova versão com origem "regra". Na falta de dependência, abre também a decisão B (seção 4.J).

Ao entrar: `inicio_real = S`, e o rito da engrenagem entra na lista do gestor (P11).

### C. Em execução → Em sustentação (no fechamento)
- C1. **Critério conquistado e período terminado** (`S-1 ≥ ate`): vai para sustentação. Vale também para a conquista tardia, depois de D.
- C2. **Antes do prazo:** critério conquistado **e** todas as ações do plano dela **previstas para o período** feitas, com prova: vai para sustentação. O Shepherd pode recomendar antecipar a próxima (decisão; sem resposta, nada muda).

### D. Fim do período sem o critério (no fechamento em que `S-1 = ate` e sem conquista)
Ela continua **Em execução** (P2, P4). Em seguida:
1. **A semana extra ainda não foi usada:** abre a decisão D, com a recomendação do Shepherd e as opções:
   - **Reforçar 1 semana**;
   - **Reforçar 2 semanas**;
   - **Avançar mantendo-a em execução** (só se houver vaga e a próxima não depender dela para começar);
   - **Pular por agora, ciente do risco** (P7): volta a Programada com o motivo "adiada por decisão", e o Shepherd propõe onde recolocá-la;
   - **Reprogramar** (o Shepherd propõe o calendário inteiro; o gestor vê o antes e o depois).

   **Sem resposta até a abertura da próxima rodada:** aplica-se a **+1 semana já autorizada**. Ela é a prioridade, o calendário seguinte anda 1 semana (nova versão com origem "regra +1 semana") e `mais_uma_usada = true`. A decisão fica "expirada", com o registro.
2. **A semana extra já foi usada e o critério ainda falta:** abre a decisão D de novo, sem a semana automática. Sem resposta, a próxima entra pela regra B, se houver vaga, e as duas seguem em execução. O registro diz: "seguiu sem o critério da Rotina, sem decisão do gestor". Ela continua sendo acompanhada e cobrada até conquistar o critério.

**Reforçar, quando a próxima já começou de fato** (tem ação do plano marcada, montagem respondida ou entrega aprovada): a próxima continua em execução, e o reforço só desloca as que ainda não começaram. **Quando não começou:** a próxima volta a Programada ("no calendário"), com o `inicio_real` apagado e o evento registrado.

### E. Conquista do critério (no fechamento)
Pela regra da engrenagem (seção 5): grava a data, a prova e a origem no histórico, que nunca é apagado. Pode disparar C. Decisões abertas que perderam o sentido (D, ou a recomendação de reforço) ficam "superadas".

### F. Regressão
Ver seção 5. Em regressão, abre a decisão F: **intervir** (voltar a executar por 1 ou 2 semanas, ocupando uma vaga) ou **acompanhar mais uma semana**.
- Sem resposta: continua em sustentação, com a condição sinalizada em toda rodada e no Painel; a decisão é reaberta a cada 2 rodadas vistas enquanto a regressão durar.
- A intervenção termina quando a condição volta a "Funcionando" ou quando acaba o prazo (então volta a sustentação, com a condição como estiver).
- Risco crítico (P6) vira, além disso, ação imediata com a Firmina.

### G. Mais de duas em execução
Só com uma decisão que **exige justificativa escrita** e mostra a avaliação de capacidade do Shepherd (ações atrasadas, pessoas com ações demais). A autorização tem prazo próprio: até as engrenagens envolvidas conquistarem o critério, ou no máximo 4 semanas. Ao vencer, nenhuma nova entra até sobrar vaga; as que estão em execução não são tiradas.

### H. Antecipar
"Começar agora" numa Programada (pelo gestor, ou pela recomendação do Shepherd aceita) respeita B1 e B3 (ou G). Se pular a ordem (B2), conta como decisão de pular registrada (P7). Gera nova versão do plano.

### I. Depois da semana 13 e a conclusão
- **O Motor não para na semana 13.** As rodadas continuam, o calendário pode ter passado da 13 (reforços, esperas) e o plano tem quantas semanas precisar.
- **Diagnóstico refeito:** pedido **no dia 90 ou quando a Meta engatar, se vier depois**. Depois, a cada trimestre (P14).
- **Implantação concluída** quando valem as três condições do livro:
  1. as sete com o critério conquistado e mantido, sem nenhuma em regressão;
  2. nenhuma reunião de cadência pulada nas últimas 8 semanas (a pergunta da rodada; remarcada na mesma semana não conta como pulada);
  3. o Diagnóstico refeito e comparado.

  Então o ciclo passa a **Melhoria contínua**: as sete em sustentação, acompanhadas toda semana, a semana do circuito (só com as engatadas, P15) e o rito trimestral (a prioridade número um do trimestre).
- **Ciclos de melhoria:** o Shepherd pode propor voltar **uma** engrenagem por vez a execução, com objetivo e prazo (P15). Regra de saída: objetivo atingido ou prazo vencido. Precisa de aprovação.
- **Novo escopo:** outro ciclo, com novo Marco Zero; as rotinas e os padrões vão junto, mas o engate se mede de novo (P14).

### J. Decisões: prazos e o que acontece sem resposta

| Decisão | Abre quando | Sem resposta |
|---|---|---|
| D (sem critério no prazo) | D.1 e D.2 | 1ª vez: +1 semana autorizada. 2ª vez: a próxima entra se houver vaga, com o registro |
| B (dependência para começar) | B1 falha | Continua esperando (a única espera de verdade, porque a dependência é objetiva). Reaberta toda rodada como pergunta obrigatória pela evidência que falta; depois de 2 rodadas, o Shepherd propõe uma reprogramação |
| F (regressão) | Seção 5 | Continua sinalizada; reaberta a cada 2 rodadas |
| C2 / antecipar | O Shepherd recomenda | Nada muda; expira em 2 rodadas |
| G (mais de duas) | O gestor pede | Não se aplica |

- **Prazos:** contados em **rodadas que o gestor abriu**.
- **Superada:** quando o estado muda e a decisão perde o sentido (por exemplo, o critério foi conquistado). Responder a uma decisão expirada ou superada dá 409, com o estado atual.
- **Decisões que a regra exige** (B, D, F) abrem **mesmo se a IA falhar**, com as opções do servidor e a recomendação "indisponível nesta semana".

---

## 5. Maturidade

### Os critérios, com o texto literal

Os critérios são os da tabela "A ordem dos 90 dias" (SKILL §4 l.182-191) e do livro (l.3252-3376). Ficam em `dependencias.js` **com o texto literal**. A constante `LIBERA` do portal será corrigida para esse texto (hoje ela simplifica Mimosa, Lupita e Estrela). Para cada engrenagem, o **tipo de regra**, as **partes** e o que é checado sem IA:

| Engrenagem | Tipo | Partes do critério | Checagem determinística | Sinal de manutenção |
|---|---|---|---|---|
| Rotina | Sequência: 2 semanas seguidas | ≥80% das ocorrências no prazo e com evidência; nenhuma falha em item crítico; sem lembrete do dono | O % e "precisou lembrar?" vêm de respostas com número; falha crítica = resposta "sim" | % semanal; alarme: aderência caindo 3 semanas (aurora l.166-169) |
| Equipe | Evento | Todo processo crítico com dono nomeado no mapa das cadeiras; primeira escuta feita, devolvida e com a próxima marcada; alerta virou ação com dono e prazo | Escuta: respostas do link de equipe e data da próxima | A próxima escuta acontece na data |
| Cliente | Janela de 2 semanas (soma) | ≥30 respostas com motivos no ponto escolhido; reclamações agrupadas por tema; cada uma que pedia ação com dono, prazo e retorno | Contagem das respostas do link de clientes | Coleta contínua; NPS da semana |
| Ações | Janela do período | Toda ação no lugar único, com dono, prazo e causa-raiz; cobrança semanal nas duas semanas; ação concluída com evidência e data de reverificação | A cobrança semanal = rodada fechada com a parte das Ações | Nenhuma ação crítica vencida sem resposta |
| Padrão | Evento | O padrão virou rotina; um novato executou só com o padrão, e o que o fez tropeçar foi corrigido; duas pessoas deram a mesma nota em todos os itens | Artefato `padrao` aprovado, com versão | Padrão em uso; nota de auditoria |
| Auditoria | Contagem: ≥2 rondas | Duas rondas nas datas, com quem audita definido; todo 0 ou 1 virou ação; correções vencidas reverificadas | Rondas registradas; auditor ≠ executor (mapa das cadeiras) | Rondas nas datas |
| Meta | Contínuo, mais a dependência do critério | Realizado lançado todo dia a partir dos registros; o dono sabe hoje se bate a meta; uma alavanca ao lado de cada número | As seis anteriores com critério (Teste da Ordem) | Lançamento diário; comparação com a curva |

### A avaliação semanal

- **A IA interpreta, o servidor decide.** No fechamento, cada ovelha em execução ou sustentação devolve, para a **semana S-1** (e não o critério inteiro), o resultado **de cada parte**, com as evidências citadas.
- O servidor junta isso às checagens determinísticas, que prevalecem sobre a IA quando o dado existe, e aplica o tipo de regra.
- **Conquista** = todas as partes atingidas, na contagem do tipo, **com prova** (o arquivo ou o número: P8).
- Sem avaliação válida (a IA falhou, o json não serve): "não avaliado". Não conta para a sequência nem a quebra; a semana é ignorada.

### A condição atual (precedência de cima para baixo)

| Condição | Regra |
|---|---|
| Em regressão | Com conquista no histórico: o sinal de manutenção falhou em 2 avaliações válidas seguidas, ou houve risco crítico determinístico (Rotina: falha em item crítico; Auditoria: 0 em item eliminatório; resposta marcada pelo dono como risco imediato) |
| Em atenção | Com conquista no histórico: 1 falha do sinal de manutenção, ou um alarme de tendência |
| A confirmar | Conquista vinda da migração ainda não confirmada por uma avaliação válida |
| Funcionando | Com conquista e a última avaliação válida mantendo |
| Em instalação | Em execução, sem conquista |
| Não avaliada | Programada, ou sem nenhuma avaliação |

"Sem evidência" ou "não avaliado" no meio de uma sequência não contam e não quebram. Duas semanas seguidas sem evidência numa engrenagem em sustentação geram uma pergunta obrigatória.

---

## 6. A rodada adaptativa

**Primeiro o que o sistema já sabe.** As evidências da semana (ações marcadas com prova, respostas dos links, entregas e artefatos aprovados, decisões respondidas) respondem perguntas sem que elas sejam feitas.

**Obrigatórias, sempre, fora da referência:**
1. Decisões abertas (B, D, F).
2. Riscos críticos e regressões.
3. A evidência indispensável para avaliar o critério no fim do período de uma engrenagem.
4. A evidência de uma dependência que está travando o calendário.
5. A reunião de cadência aconteceu? (P10)
6. Sustentação com 2 semanas sem evidência.

**Referência de 12, por prioridade:**
7. Ações atrasadas.
8. Ações da semana que passou ainda sem marca.
9. Em execução: as perguntas da ovelha, menos as que as evidências respondem.
10. Em sustentação: 1 pergunta de acompanhamento, só se as evidências não bastarem.
11. Programada: só se tiver ação do plano na semana.

O que passa da referência fica para a semana seguinte **com prioridade acima** do que é novo, para nada ficar adiado para sempre. A tela mostra o que ficou para depois.

---

## 7. O Shepherd coordenando

- **Contexto que ele recebe:** status, condição e histórico de cada engrenagem; as avaliações por parte; as versões do plano (original e atual); as dependências, com a classe e a fonte; as ações e os atrasos; as decisões (abertas, expiradas, superadas); os eventos recentes; os ritos e a cadência.
- **O que ele devolve, em json validado:**
  - o **diagnóstico da semana**: causas (com a evidência), dependências em jogo, riscos, regressões, gargalos (como a mesma pessoa com ações demais) e oportunidades, cada um ligado a uma engrenagem e a uma fonte do método;
  - as **recomendações** para as decisões que estão abertas ou que ele propõe: reforçar 1 ou 2, avançar, pular, reprogramar com o calendário completo, antecipar, intervir, mais de duas, ciclo de melhoria.
- **O servidor descarta** a recomendação que:
  - não é uma opção válida no estado atual;
  - ignora uma dependência obrigatória;
  - quebra uma invariante;
  - traz um calendário incompleto, fora da ordem, mexendo em semanas passadas ou em engrenagens já em sustentação sem motivo de regressão;
  - cita uma engrenagem inexistente.

  O descarte fica registrado. A decisão que a regra exige abre mesmo assim, com "recomendação indisponível".

---

## 8. Concorrência, idempotência e falhas

- **Idempotência:** chaves únicas nos eventos (com de, para, origem e decisão), nas avaliações `(ciclo, ovelha, semana)` e nas decisões abertas `(ciclo, tipo, ovelha)`. O "Tentar de novo" do fechamento não duplica avaliação nem decisão.
- **Concorrência:**
  - A resposta a uma decisão leva a `revisao` que o gestor viu e pega a mesma trava; se a revisão mudou, devolve 409 com o estado atual.
  - Fechar a rodada e responder uma decisão ao mesmo tempo: quem pegar a trava primeiro vale; a outra operação vê o estado novo.
- **Falha da IA:** as entradas (B), a +1 semana (D) e as esperas acontecem igual. Nada é conquistado nem regride na semana sem avaliação válida. As decisões exigidas pela regra abrem com as opções do servidor.

---

## 9. Migração das contas existentes

Idempotente. Roda na subida.

1. **Contas com plano aprovado:**
   - a versão 1 é o calendário padrão das 7 fases mais as ações atuais (é com ele que foram aprovadas); a migração **reconstitui as semanas desde o início com as regras novas** (B, D...), em vez de olhar só a semana atual, e por isso respeita a vaga e as dependências;
   - a conquista vinda de `engatada_em` ou do último "pronto" da IA vira **"conquista migrada, a confirmar"**: a próxima avaliação válida confirma; 2 avaliações válidas contrárias a desfazem;
   - `antecipada` vira uma decisão registrada de antecipar;
   - o Shepherd fica de fora;
   - contas além da semana 13 seguem a seção I.
2. **Contas com plano pronto mas não aprovado:** nada muda até aprovarem.
3. **Contas sem plano, ou portal sem IA:** o caminho antigo fica intacto.

---

## 10. Testes automatizados

Postgres de teste, relógio da semana controlado e IA simulada.

**Aprovação e entradas**
- A1 Aprovar: as 7 disponíveis; Aurora Em execução, as outras Programadas; Usar e Instalar livres para todas; versão 1 com fases e ações; a tela de aprovação traz as regras automáticas.
- A2 Aprovar um plano que ficou pronto há 3 semanas: o calendário é re-datado para esta semana.
- A3 Usar uma Programada: aviso de risco; a Firmina antes da semana 7 só para o crítico.
- B1 Semana 3, com a Aurora conquistada: a Mimosa entra sozinha.
- B2 Lupita sem padrão aprovado: fica Programada aguardando, o calendário anda, a Estrela não entra antes dela (I3), e abre a decisão B; com o padrão aprovado, entra na rodada seguinte.
- B3 Duas em execução sem critério: a terceira espera vaga e o calendário dela anda; quando uma conquista, a terceira entra na abertura seguinte.
- B4 A Aurora sem mapa de cargos no cérebro: não começa.

**Saídas e fim de período**
- C1 Critério na última semana do período: sustentação no fechamento, não na abertura (o momento da avaliação).
- C2 Critério e todas as ações do período antes do prazo: sustentação; só o critério sem as ações: continua.
- C3 Conquista tardia depois da semana extra: vai para sustentação.
- D1 Fim sem critério, primeira vez, gestor responde "Reforçar 2": o calendário anda 2 semanas, nova versão, a versão 1 intacta.
- D2 Fim sem critério, primeira vez, sem resposta: +1 semana automática, decisão expirada, `mais_uma_usada`.
- D3 Segunda vez sem critério e sem resposta: a próxima entra se houver vaga, e o registro diz "sem decisão do gestor"; sem vaga, a próxima espera.
- D4 "Pular por agora": volta a Programada adiada, com o risco registrado; a seguinte pode entrar (I3 respeitada pela decisão).
- D5 Reforçar com a próxima já começada de fato: a próxima continua; sem ter começado: volta a Programada, com o `inicio_real` apagado.
- D6 "Avançar" não é oferecido quando a próxima depende da atual para começar.
- D7 Reprogramar: recusar mantém; aprovar aplica e versiona fases e ações; o servidor recusa calendário fora da ordem ou mexendo no passado.

**Maturidade**
- E1 Conquista grava a prova e torna as decisões abertas superadas; responder a uma decisão superada dá 409.
- M1 Rotina: 2 semanas seguidas; a avaliação da semana não conta em dobro; uma semana "não avaliado" no meio não quebra nem conta.
- M2 Cliente: 30 respostas somadas em 2 semanas, contadas no link, não pela IA.
- M3 Auditoria: 2 rondas; auditor igual ao executor não conquista.
- M4 Meta: com as partes atingidas, mas sem as seis anteriores, não conquista (Teste da Ordem).
- M5 Equipe e Padrão: evento, conquista com uma avaliação completa e com prova; "atingido" sem prova não conta.
- M6 Regressão: 1 falha da manutenção vira Em atenção, 2 seguidas viram Em regressão, 1 boa volta a Funcionando; o histórico mantém a data da conquista; risco crítico vira regressão na hora e gera ação da Firmina.
- M7 Alarme da Rotina: aderência caindo 3 semanas vira Em atenção.
- M8 Precedência da condição: os casos limite da tabela.

**Decisões e o gestor sem responder**
- J1 B sem resposta: continua esperando, pergunta obrigatória toda rodada, e reprogramação proposta depois de 2 rodadas, sem aplicar.
- J2 F sem resposta: continua sinalizada e é reaberta a cada 2 rodadas; intervir aprovado termina pelo objetivo ou pelo prazo.
- J3 Expiração conta só as rodadas abertas pelo gestor; a rodada atrasada não expira nada.
- J4 G sem justificativa: 400; com justificativa: aceita, com prazo; ao vencer, nenhuma nova entra até sobrar vaga.

**Concorrência e idempotência**
- K1 `abreSemana` e `fechaSemana` chamadas duas vezes e em paralelo: os mesmos eventos, uma vez só.
- K2 Duas respostas à mesma decisão: uma vale, a outra recebe 409.
- K3 Resposta com revisão antiga: 409.
- K4 Fechamento e resposta ao mesmo tempo: o resultado é consistente com a ordem da trava.
- K5 Duas transições diferentes do mesmo tipo na mesma semana: as duas ficam registradas.
- K6 Rodada atrasada 3 semanas: as semanas puladas processadas em ordem, sem avaliação inventada.

**IA**
- IA1 Recomendações inválidas (opção proibida, dependência ignorada, calendário incompleto, ordem trocada, semana passada, engrenagem inventada): descartadas e registradas.
- IA2 A IA falha na semana de um fim de período: a decisão D abre com as opções do servidor e "recomendação indisponível"; a +1 semana corre igual.
- IA3 Avaliação com json inválido: "não avaliado".
- IA4 O "Tentar de novo" não duplica avaliação nem decisão.
- IA5 O Shepherd recebe todo o contexto da seção 7.

**Rodada adaptativa**
- R1 Programada sem ação: nada. Sustentação com evidência: nada. Sem evidência: 1 pergunta. Em execução: as dela, menos as que as evidências respondem.
- R2 Cliente com respostas no link: não pergunta o que o link já diz.
- R3 Acima de 12: as obrigatórias sempre; o resto adiado, e o adiado vem primeiro na semana seguinte.
- R4 Só as obrigatórias passando de 12: todas feitas.
- R5 A pergunta da reunião de cadência sempre presente.

**Depois da semana 13 e a conclusão**
- I1 Calendário passando da 13 (reforços e esperas): o plano tem as semanas novas, com as ações; nada quebra.
- I2 Semana 14 com uma engrenagem sem critério: o ciclo continua em implantação, e ela continua em execução.
- I3 As três condições do "Concluído quando": o ciclo passa a Melhoria contínua; faltando uma, não passa (cadência pulada há 5 semanas; Diagnóstico não refeito).
- I4 Diagnóstico pedido no dia 90, ou quando a Meta engatar, se vier depois.
- I5 Ciclo de melhoria: uma por vez, com aprovação, com saída pelo objetivo ou pelo prazo.

**Migração e caminho antigo**
- MG1 Conta na semana 9, com a Aurora "pronta" pela IA: semanas reconstituídas com as regras, respeitando a vaga e as dependências; Aurora "a confirmar"; Shepherd fora; rodar de novo não muda nada.
- MG2 `antecipada` vira decisão registrada.
- MG3 Conta além da semana 13.
- MG4 Plano pronto não aprovado: nada muda.
- MG5 Sem plano, ou sem IA: os testes atuais passam sem alteração.
- MG6 Migração rodando junto com uma rodada sendo fechada: consistente (a trava).

**Planejado × realizado**
- PR1 Depois de uma +1 semana, um reforço de 2 e uma reprogramação: a versão 1, a atual e todas as versões com o motivo, a origem e quem aprovou; o atraso por engrenagem; as ações de cada versão.

---

## 11. Ordem de implementação

1. `dependencias.js` (critérios literais, tipos, partes, dependências com fonte) e a correção da `LIBERA`.
2. Banco: tabelas novas e versões do plano; a migração.
3. O motor de regras (`abreSemana` e `fechaSemana`), puro e testável, com os testes A–K e M.
4. A avaliação por parte e as checagens determinísticas; os artefatos estruturados nas entregas.
5. A rodada adaptativa (R).
6. O Shepherd coordenando (contexto, json, validação; IA).
7. As telas: status e condição, decisões, planejado × realizado, aprovação com as regras e o aviso de risco.
8. A conclusão e a melhoria contínua (I); a migração em produção.

Cada parte é entregue com os testes passando e com prints.
