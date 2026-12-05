# Teste da Aurora · Padaria Trigo Bom (caso inventado)

> Caso **fictício**, montado para testar a Aurora com uma operação realista. As
> pessoas, os números e a empresa não existem. Serve de régua: é assim que uma
> entrega da Aurora deve sair.

## O contexto (o que a Aurora leu antes de começar)

**Do CEREBRO.md**
- **Empresa:** Padaria e Confeitaria Trigo Bom, 2 lojas (Centro e Bairro), 31
  pessoas. A Loja Centro fatura cerca de R$ 290 mil por mês. Ela abre de segunda
  a sábado, das 6h às 21h, e fecha no domingo e nos feriados nacionais, menos
  25/12 e 1/1, os dias de mais encomenda do ano.
- **Cliente principal:** quem mora e trabalha a até 1 km, no café da manhã e no
  fim da tarde, e quem faz encomendas de bolo para festas.
- **Promessa:** pão quente nos dois picos (6h–8h e 17h–19h) e encomenda pronta no horário combinado.
- **Mapa de cadeiras da Loja Centro:**

| Cargo | Quem ocupa | Turno | Cobre na folga |
|---|---|---|---|
| Gerente de loja | Marina | seg–sáb, 8h–17h | — (o dono, Roberto) |
| Padeiro-chefe da manhã | Seu Antônio | 4h–12h | Diego |
| Padeiro da tarde | Diego | 12h–20h | Seu Antônio |
| Confeiteira | Carla | 7h–15h | — |
| Líder de balcão da manhã | Joana | 5h30–13h30 | Lia (balconista) |
| Líder de balcão da tarde | Paulo | 13h–21h15 | Lia (balconista) |
| Operador de caixa da tarde | Bruno | 13h–21h30 | Rafa (balconista) |
| Auxiliar de limpeza | Rita | 7h–16h | — |
| Comprador (atende as 2 lojas) | Fábio | central | — |

**Do painel (Marco Zero)**
- **Escopo:** a Loja Centro. A Loja Bairro entra depois que as rotinas engatarem aqui.
- **Engrenagem crítica:** Rotina, com 31% no Diagnóstico (faixa Fundação).
- **Resultado que mais dói:** as perdas. Em outubro foram R$ 11.400 entre
  descarte de vitrine e encomendas não retiradas, pela soma dos lançamentos de
  "perda" no sistema do caixa. Esses lançamentos só são feitos quando alguém
  lembra, então o número real é maior.
- **Processo mais crítico:** a produção do pão francês, do planejamento das fornadas à vitrine.
- **Reunião de cadência:** terça, 15h, com Roberto, Marina, Carla e Paulo.

**O que o dono despejou** (áudio transcrito, do jeito que veio)

> "Vou falando o que eu vivo lembrando. Lembrar o Seu Antônio de olhar as
> encomendas antes da primeira fornada. Conferir a validade da vitrine de doce e
> de frios; a vigilância pede geladeira até 5 graus e freezer em menos 18 ou
> menos. Salgado é do dia, doce de vitrine 3 dias, torta inteira 4 dias. Pedir
> farinha antes de acabar, que sábado acabou lá no Bairro. O Bruno fechar o
> caixa e mandar o relatório no grupo, às vezes manda, às vezes não. Ninguém
> anota o que sobra e vai pro lixo. Ligar na véspera pra quem encomendou bolo,
> semana passada ficaram dois bolos sem ninguém buscar. Banheiro tá sempre sujo
> de tarde, cliente reclamou. O freezer da confeitaria desligou de noite na
> quinta e perdemos R$ 2.300 de torta. Sábado um cliente reclamou de pão cru.
> A Marina me liga pra autorizar desconto pra cliente que reclama, tipo 20, 30
> reais, e pra comprar fermento no mercado quando falta. Quero que mandem no
> grupo o faturamento por hora todo dia às 22h. Fazer uma reunião rápida às 16h
> com todo mundo. Preventiva do forno, acho que a cada 3 meses, não sei quando
> foi a última. Fechar a escala da semana até quinta. Trocar dinheiro pro troco.
> Lembrar o pessoal de atender com sorriso. O menino novo do balcão não sabe
> fazer a abertura. E tenho que decidir se a gente abre domingo de manhã. Tem
> uma lista de estoque mínimo que fizemos ano passado, mas ninguém usa."

---

## Entrega 1 · Criar as rotinas (Função 1)

### 1. Triagem

**Sussurros** (previsíveis, se repetem, ninguém cobra), que são candidatos a rotina:
conferir as encomendas antes da fornada · conferir a validade e a etiqueta da
vitrine · medir a temperatura das câmaras e freezers · fazer o pedido de insumos
antes de acabar · fechar o caixa com relatório · registrar a sobra e o descarte
do dia · confirmar as encomendas na véspera · limpar o salão e os banheiros ·
mandar o faturamento por hora · reunião das 16h · preventiva do forno · fechar a
escala · trocar dinheiro para troco · "lembrar de atender com sorriso".

**Gritos** (já aconteceram), que não viram rotina e vão para a Firmina. Para cada
um, o sussurro que deixou de ser ouvido antes:

| Grito | Sussurro que faltou |
|---|---|
| Freezer da confeitaria desligou à noite, com R$ 2.300 de perda | Conferir, ao fechar, se cada equipamento está ligado, de porta fechada e na faixa (vira a R03) |
| Pão cru no sábado | Nenhuma rotina resolve. O problema é o ponto de forneamento, que mora na cabeça do padeiro: é caso para a Dolly (Padrão) |
| Dois bolos encomendados não retirados | Confirmar com o cliente na véspera (vira a R05) |
| Farinha acabou na Loja Bairro no sábado | Pedido pelo estoque mínimo (vira a R11). Fica registrado para quando a Bairro entrar no escopo |
| O balconista novo não sabe fazer a abertura | O "como" da abertura não está escrito. É caso para a Dolly; até lá, a R01 e a R02 cobrem o que é crítico na abertura |

**Decisões que sobem até o dono**, que viram regra de alçada (ver item 6):
desconto e cortesia a cliente que reclama · compra emergencial de insumo ·
equipamento parado.

**Decisão única**, que não vira rotina: abrir aos domingos de manhã. É uma
decisão do dono, tomada uma vez. Para decidir, faltam três dados: a venda média
de sábado das 6h às 13h, o custo de uma equipe mínima de domingo e o que a
concorrência a 1 km faz. PREENCHER.

### 2. A pergunta de legitimidade

Três candidatos não passam:

| Candidato | Revela realidade? | Protege de risco? | Gera valor / move resultado? | Veredito |
|---|---|---|---|---|
| Faturamento por hora no grupo às 22h | Não: o dono confirmou que ninguém lê e que nenhuma decisão depende dele | Não | Não | **Morre.** O resultado de ontem entra na diária, onde alguém age sobre ele |
| Reunião das 16h com todo mundo | Repete o que a diária faz | Não | Cai no pico do café da tarde e tira gente do balcão | **Morre.** Um rito só: a diária |
| "Lembrar de atender com sorriso" | — | — | — | **Não é tarefa verificável.** Vira padrão de atendimento (Dolly) e escuta do cliente (Clara) |

Os outros passam em pelo menos uma pergunta, e a finalidade de cada um está na rotina.

### 3. As rotinas da primeira leva: 12 rotinas, 6 cargos

> **Por que estas.** A dor são as perdas, e hoje ninguém registra a sobra. As
> primeiras rotinas fazem duas coisas: **revelam** a perda (R04, R06) e **fecham
> as torneiras** que já custaram dinheiro (R03, R05, R11). As rotinas de
> temperatura e de validade são **críticas**: falha nelas pode estragar produto
> ou chegar ao cliente, e a vigilância cobra.

**R01 · Medir a temperatura dos equipamentos na abertura** · ⚠ CRÍTICA
- **Finalidade:** nenhum produto fora da temperatura segura (protege de risco sanitário e de perda).
- **Cargo:** Líder de balcão da manhã (hoje, Joana; na folga, Lia).
- **Quando:** seg–sáb, às 5h45. **Prazo:** até 6h, antes de abrir as portas. Aqui o horário é a própria tarefa.
- **Como** (folha de temperatura colada na porta da câmara 1):
  1. Ler o termômetro de cada equipamento, na ordem da folha: câmara 1, câmara 2, freezer da confeitaria, freezer de pães, vitrine refrigerada.
  2. Anotar cada leitura na folha, com a hora.
  3. Refrigerado acima de 5 °C ou congelado acima de −18 °C: fechar a porta, conferir tomada e disjuntor e medir de novo em 30 minutos.
  4. Se continuar fora da faixa: **ligar** (não mandar mensagem) para a gerente de loja e mudar os produtos para um equipamento que esteja na faixa.
  5. Anotar na folha o que foi feito e a hora.
- **Evidência:** foto da folha preenchida no grupo "Rotinas Centro" até 6h. Quando houver leitura fora da faixa, também a foto do visor.
- **Conferência:** gerente de loja, **todo dia** (rotina crítica), na R10.
- **Gatilho:** alarme no celular da loja às 5h40 e linha no quadro de rotinas do balcão.

**R02 · Conferir validade e etiqueta da vitrine** · ⚠ CRÍTICA
- **Finalidade:** nenhum produto vencido ou sem data chega ao cliente.
- **Cargo:** Líder de balcão da manhã.
- **Quando:** seg–sáb, às 5h50. **Prazo:** até 6h, antes de abrir.
- **Como:**
  1. Percorrer a vitrine refrigerada, a confeitaria e a prateleira de embalados, nessa ordem.
  2. Retirar todo item sem etiqueta com a data de produção.
  3. Retirar todo item fora da validade da tabela colada na vitrine: salgado do dia, doce de vitrine 3 dias, torta inteira 4 dias.
  4. Lançar o que foi retirado na planilha de perdas, na categoria "vitrine".
  5. Fotografar a vitrine pronta.
- **Evidência:** foto da vitrine no grupo até 6h.
- **Conferência:** gerente de loja, todo dia, na R10.
- **Gatilho:** o mesmo alarme das 5h40 e a linha do quadro do balcão, logo abaixo da R01.

**R03 · Medir a temperatura e conferir os equipamentos no fechamento** · ⚠ CRÍTICA
- **Finalidade:** nenhum equipamento desligado ou aberto durante a noite. Foi assim que se perderam os R$ 2.300.
- **Cargo:** Líder de balcão da tarde (hoje, Paulo; na folga, Lia).
- **Quando:** seg–sáb, às 20h45. **Prazo:** até 21h.
- **Como:**
  1. Ler e anotar o termômetro de cada equipamento, na ordem da folha.
  2. Conferir, com a mão, que cada plugue está na tomada e que cada porta está fechada.
  3. Fora da faixa: fechar a porta, conferir tomada e disjuntor e medir de novo antes de sair.
  4. Se continuar fora: ligar para a gerente de loja e mudar os produtos de equipamento, antes de fechar a loja.
  5. Anotar na folha o que foi feito e a hora.
- **Evidência:** foto da folha preenchida no grupo até 21h.
- **Conferência:** gerente de loja, todo dia, na R10.
- **Gatilho:** alarme no celular da loja às 20h40 e quadro do balcão.

**R04 · Registrar a sobra e o descarte do dia**
- **Finalidade:** revela o tamanho real da perda, por produto. É o dado que falta para a tabela de produção.
- **Cargo:** Líder de balcão da tarde.
- **Quando:** seg–sáb, às 20h30. **Prazo:** até 21h, no mesmo dia.
- **Como:**
  1. Separar a sobra em três caixas: doação, descarte e "volta amanhã" (só o que a tabela de validade permite).
  2. Contar ou pesar cada produto.
  3. Lançar na planilha de perdas: produto, quantidade, destino e motivo (sobrou, quebrou, venceu).
- **Evidência:** a linha do dia lançada na planilha até 21h.
- **Conferência:** gerente de loja, por amostra, na R10.
- **Gatilho:** alarme às 20h25 e quadro do balcão.

**R05 · Confirmar as encomendas do dia seguinte**
- **Finalidade:** nenhum bolo pronto sem cliente para buscar. Gera valor para o cliente e corta perda.
- **Cargo:** Líder de balcão da tarde.
- **Quando:** seg–sáb, a partir das 14h. **Prazo:** até 17h. No sábado, confirma as encomendas de segunda.
- **Como:**
  1. Abrir a planilha de encomendas e filtrar as do próximo dia de funcionamento.
  2. Mandar a mensagem pronta de confirmação pelo WhatsApp da loja a cada cliente.
  3. Ligar para quem não respondeu até 16h.
  4. Preencher a coluna "Confirmado": sim, não ou alterou.
  5. Em caso de alteração: anotar no quadro de produção para a confeitaria e o padeiro.
  6. Sem confirmação até 17h: marcar "não confirmou" e avisar a gerente, que decide se produz.
- **Evidência:** a coluna "Confirmado" preenchida em todas as encomendas do dia seguinte.
- **Conferência:** gerente de loja, por amostra, na R10.
- **Gatilho:** alarme às 14h e quadro do balcão.

**R06 · Fechar o quadro de produção e passar o turno**
- **Finalidade:** revela quanto foi produzido por fornada. Comparado com a R04, mostra onde nasce a sobra. Também garante que o padeiro da tarde comece sabendo o que ficou pendente.
- **Cargo:** Padeiro-chefe da manhã (hoje, Seu Antônio).
- **Quando:** seg–sáb, às 11h50. **Prazo:** até 12h. O horário é a tarefa: às 12h o turno troca.
- **Como:**
  1. Conferir se o quadro de produção tem cada fornada da manhã: horário, produto e quantidade.
  2. Anotar o que sobrou do pão da manhã no balcão às 11h30.
  3. Anotar as encomendas pendentes para a tarde e qualquer problema de equipamento.
  4. Ler o quadro com o padeiro da tarde, na bancada, antes de sair.
- **Evidência:** foto do quadro no grupo até 12h.
- **Conferência:** gerente de loja, por amostra.
- **Gatilho:** alarme às 11h45 e o próprio quadro na parede da produção.

**R07 · Conferir as encomendas antes da primeira fornada**
- **Finalidade:** nenhuma encomenda esquecida ou feita errada.
- **Cargo:** Padeiro-chefe da manhã.
- **Quando:** seg–sáb, às 4h15. **Prazo:** até 4h30, antes da primeira fornada.
- **Como:**
  1. Abrir a planilha de encomendas do dia.
  2. Copiar cada encomenda de produção (pães especiais, salgados) para o quadro de produção, com o horário de retirada.
  3. Marcar na planilha a coluna "Na produção".
- **Evidência:** foto do quadro com as encomendas, no grupo, até 4h30.
- **Conferência:** gerente de loja, por amostra.
- **Gatilho:** alarme às 4h10.

**R08 · Fechar o caixa**
- **Finalidade:** revela a diferença de caixa no mesmo dia, enquanto ainda dá para explicar.
- **Cargo:** Operador de caixa da tarde (hoje, Bruno; na folga, Rafa).
- **Quando:** seg–sáb, às 21h. **Prazo:** até 21h15.
- **Como:**
  1. Contar o dinheiro.
  2. Conferir o valor com o relatório de fechamento do sistema.
  3. Anotar a diferença, mesmo que seja zero.
  4. Guardar o dinheiro no cofre.
  5. Fotografar o relatório assinado.
- **Evidência:** foto do relatório com a diferença anotada, no grupo, até 21h15.
- **Conferência:** gerente de loja, todo dia de manhã (dinheiro não espera amostra).
- **Gatilho:** alarme às 20h55 e o passo a passo colado dentro da gaveta do caixa.

**R09 · Limpar e conferir o salão e os banheiros**
- **Finalidade:** banheiro e salão limpos nos horários de cliente. A reclamação era à tarde.
- **Cargo:** Auxiliar de limpeza (hoje, Rita).
- **Quando:** seg–sáb, às 8h, às 11h30 e às 15h30. **Prazo:** 8h30, 12h e 16h.
- **Como:** o checklist de 8 pontos colado na porta do banheiro: papel, sabonete, lixo e piso do banheiro; espelho; mesas, piso e lixeiras do salão.
- **Evidência:** foto do banheiro pronto no grupo, a cada horário.
- **Conferência:** gerente de loja, por amostra, olhando o banheiro de verdade e não só a foto.
- **Gatilho:** alarmes no celular de Rita.

**R10 · Conferir as rotinas (amostra + críticas)**
- **Finalidade:** o feito ser bem-feito. Concluído não é o mesmo que bem-feito.
- **Cargo:** Gerente de loja.
- **Quando:** seg–sáb, às 9h30. **Prazo:** até 10h.
- **Como:**
  1. Abrir as fotos das rotinas críticas de ontem à noite e de hoje cedo (R01, R02, R03) e a do caixa (R08). Todas, todo dia.
  2. Sortear 3 outras rotinas de ontem e conferir a evidência. Quando der, conferir no lugar (o banheiro, a planilha).
  3. Registrar o veredito na planilha de conferência: conforme ou não conforme.
  4. Para cada não conforme, abrir uma ação na lista única (Firmina).
- **Evidência:** as linhas do dia na planilha de conferência.
- **Conferência:** o dono, na reunião de cadência de terça.
- **Gatilho:** agenda da gerente, recorrente.

**R11 · Fazer o pedido pelo estoque mínimo**
- **Finalidade:** nenhum insumo acaba (protege de risco).
- **Cargo:** Gerente de loja.
- **Quando:** segunda e quinta, às 10h. **Prazo:** até 11h, o horário de corte do comprador.
- **Como:**
  1. Contar os itens da lista de estoque mínimo. A lista de 2025 precisa ser revisada: os mínimos de cada item estão em PREENCHER, a revisar com o comprador.
  2. Para cada item abaixo do mínimo, pedir a quantidade que leva até o máximo.
  3. Mandar o pedido no grupo "Compras", para Fábio.
- **Evidência:** foto da folha de contagem e o pedido enviado no grupo até 11h.
- **Conferência:** o dono, por amostra.
- **Gatilho:** agenda da gerente.

**R12 · Conduzir a reunião diária**
- **Finalidade:** revela, todo dia, o que travou a operação e transforma isso em ação no mesmo dia.
- **Cargo:** Gerente de loja.
- **Quando:** seg–sáb, das 13h05 às 13h20, na troca de turno e fora dos picos. Participam: líder de balcão da manhã, líder de balcão da tarde, padeiro da tarde e confeiteira.
- **Como:** pauta fixa: o resultado de ontem (venda e perda lançada), a prioridade nº 1 de cada pessoa e os impedimentos. Fecha com "bateu? se não, que ação nasce antes de a gente levantar?". A meta do dia só entra com a engrenagem Meta (semana 13 do plano).
- **Evidência:** a mensagem da diária no grupo até 13h40 (a Aurora monta a mensagem; ver Entrega 3).
- **Conferência:** o dono, na reunião de cadência.
- **Gatilho:** agenda da gerente e alarme às 13h.

### 4. O corte

| Cargo | Rotinas agora | Observação |
|---|---|---|
| Gerente de loja | R10, R11, R12 | Fica com folga para receber a F1 da fila |
| Líder de balcão da manhã | R01 ⚠, R02 ⚠ | As duas são críticas |
| Líder de balcão da tarde | R03 ⚠, R04, R05 | |
| Padeiro-chefe da manhã | R06, R07 | |
| Operador de caixa da tarde | R08 | |
| Auxiliar de limpeza | R09 (3 vezes por dia) | |

Nenhum cargo passa de 5. São 12 rotinas e 80 ocorrências por semana.

**Fila** (só entra quando as anteriores estiverem acontecendo sem lembrete):
1. **F1 · Fechar a escala da semana com o ocupante de cada cargo por turno, inclusive as coberturas** (gerente de loja, quinta até 18h).
2. **F2 · Preventiva do forno, a cada 3 meses** (gerente de loja). Antes dela, uma ação para a Firmina: agendar a primeira preventiva, porque a data da última é desconhecida.
3. **F3 · Repor o balcão de pão nos picos** (líder de balcão). Depende da tabela de produção, que nasce dos dados da R04 e da R06 (Dolly).
4. **F4 · Trocar dinheiro para troco** (gerente de loja, segunda e sexta).
5. **F5 · Levar para a Loja Bairro** as rotinas que engatarem aqui.

### 5. Quadro da semana (para imprimir)

| Cargo | Seg a sáb | Só seg e qui |
|---|---|---|
| Padeiro-chefe da manhã | 4h15 Encomendas no quadro (R07) · 11h50 Quadro de produção e passagem (R06) | |
| Líder de balcão da manhã | 5h45 Temperaturas ⚠ (R01) · 5h50 Validade e etiqueta ⚠ (R02) | |
| Auxiliar de limpeza | 8h · 11h30 · 15h30 Salão e banheiros (R09) | |
| Gerente de loja | 9h30 Conferência (R10) · 13h05 Diária (R12) | 10h Pedido pelo estoque mínimo (R11) |
| Líder de balcão da tarde | 14h–17h Confirmar encomendas (R05) · 20h30 Sobra e descarte (R04) · 20h45 Temperaturas e equipamentos ⚠ (R03) | |
| Operador de caixa da tarde | 21h Fechar o caixa (R08) | |

Domingo: loja fechada. O quadro fica colado na produção e no balcão, com o
**cargo**, e não o nome, na primeira coluna.

### 6. Regras de alçada

| Situação | Quem decide | Até quanto | Prazo | Como |
|---|---|---|---|---|
| Cortesia ou desconto a cliente que reclamou | Líder de balcão do turno | R$ 30 por cliente | Na hora | Anota no caderno de cortesias (data, cliente, motivo, valor). De R$ 30 a R$ 150 decide a gerente; acima disso, o dono |
| Compra emergencial de insumo (fermento, etiqueta, produto de limpeza) | Gerente de loja | R$ 300 por compra | No mesmo dia | Com nota fiscal, avisando no grupo "Compras" |
| Equipamento parado | Gerente de loja | R$ 800 por chamado | Na hora | Chama um técnico da lista (os técnicos estão em PREENCHER). Acima de R$ 800, liga para o dono. À noite, o líder de balcão da tarde liga para a gerente e muda os produtos de equipamento |

### 7. Mensagem para a equipe

> Pessoal, a partir de segunda a loja vai ter um quadro de rotinas no balcão e na produção.
> Em outubro perdemos R$ 11.400 em produto, e nem sabemos tudo, porque ninguém anota a sobra.
> As rotinas de temperatura e de validade protegem o cliente e evitam outra perda como a da torta na quinta.
> Anotar a sobra e o que sai do forno mostra onde a gente produz demais.
> Confirmar as encomendas na véspera evita bolo pronto sem dono.
> Cada rotina é do cargo, não da pessoa: quem estiver no posto naquele dia faz, e a foto no grupo prova.
> Se algo estiver fora do lugar (temperatura, validade), avise na hora. Ninguém vai ser cobrado por apontar um problema.
> Dúvida, fala com a Marina.

**Resumo:** 12 rotinas · 6 cargos · 3 críticas · a que mais protege: R03 (o fechamento dos equipamentos).

Quer ajustar alguma? Posso trocar cargo, horário, prazo, evidência ou o passo a passo.

---

## Entrega 2 · Aderência e desvios, semana 1 (Função 3)

**O que o dono colou:** o grupo "Rotinas Centro" de segunda a sábado, a planilha
de perdas, a planilha de encomendas e a planilha de conferência da gerente.

### Aderência por rotina

Conta: ocorrências cumpridas **no prazo e com evidência** ÷ ocorrências previstas.

| Rotina | Cargo | Previstas | No prazo, com prova | Aderência | Tendência |
|---|---|---|---|---|---|
| R01 Temperaturas na abertura ⚠ | Líder manhã | 6 | 6 | 100% | linha de base |
| R02 Validade e etiqueta ⚠ | Líder manhã | 6 | 5 | 83,3% | linha de base |
| R03 Temperaturas no fechamento ⚠ | Líder tarde | 6 | 4 | 66,7% | linha de base |
| R04 Sobra e descarte | Líder tarde | 6 | 4 | 66,7% | linha de base |
| R05 Confirmar encomendas | Líder tarde | 6 | 4 | 66,7% | linha de base |
| R06 Quadro de produção e passagem | Padeiro manhã | 6 | 4 | 66,7% | linha de base |
| R07 Encomendas antes da fornada | Padeiro manhã | 6 | 6 | 100% | linha de base |
| R08 Fechar o caixa | Caixa tarde | 6 | 5 | 83,3% | linha de base |
| R09 Salão e banheiros | Limpeza | 18 | 14 | 77,8% | linha de base |
| R10 Conferência | Gerente | 6 | 4 | 66,7% | linha de base |
| R11 Pedido pelo estoque mínimo | Gerente | 2 | 2 | 100% | linha de base |
| R12 Diária | Gerente | 6 | 5 | 83,3% | linha de base |
| **Total** | | **80** | **63** | **78,8%** | |

**Por cargo:** líder de balcão da manhã 11/12 (91,7%) · padeiro-chefe da manhã
10/12 (83,3%) · operador de caixa da tarde 5/6 (83,3%) · gerente de loja 11/14
(78,6%) · auxiliar de limpeza 14/18 (77,8%) · líder de balcão da tarde 12/18 (66,7%).

**Críticas (R01–R03):** 15 de 18 ocorrências. **Houve 3 falhas em rotina
crítica**, e o critério de passagem não tolera nenhuma. Mesmo que o total
chegasse a 80%, a semana não contaria.

**Tendência:** é a semana 1, então isto é a linha de base. A curva começa na
semana que vem. Não tire conclusão de uma semana só.

**Critério de passagem:** semana 1 de 2. Total de 78,8%, abaixo dos 80%, e 3
falhas em rotina crítica. **Não engatou.** O relógio das duas semanas seguidas
recomeça na semana que vem.

### Destaques
- **Mais firmes:** R01, R07 e R11, com 100%. Um alerta honesto: são as rotinas
  mais curtas e com o horário mais claro. Isso é o horário fixo funcionando. Na
  R01, porém, os 100% esconderam um problema (ver abaixo).
- **A que mais caiu:** o **líder de balcão da tarde**, com 66,7% nas três
  rotinas, uma delas crítica. Antes de sugerir solução, a pergunta para o Paulo
  e a Marina: **duas das três rotinas dele (R04 e R03) caem entre 20h30 e 21h,
  no mesmo intervalo em que ele fecha o balcão. Cabe tudo em 30 minutos?**

### Os desvios (17)

| Tipo de falha | Quantas | Onde |
|---|---|---|
| **Não apareceu para quem executa** (o cargo estava coberto por alguém que não sabia que ocupava o posto) | 3 | R03 e R04 na quinta (Paulo saiu às 18h e Lia cobriu); R08 no sábado (Bruno faltou e Rafa cobriu) |
| **Feita fora do prazo** | 5 | R02 no sábado (6h25, depois de abrir) ⚠ · R04 de sexta, lançada no sábado às 9h · R06 na terça e no sábado (12h20, depois da troca de turno) · R09 na sexta (11h30 feita às 12h40) |
| **Feita sem prova** | 5 | R03 na terça ("medi, mas esqueci a foto") ⚠ · R05 na quarta e na sexta (ligou, mas não marcou a coluna) · R09 na segunda e na quarta às 15h30 |
| **Apareceu e não foi feita** | 4 | R09 no sábado às 15h30 (acabou o produto de limpeza) · R10 na terça e no sábado · R12 no sábado |

**Padrões que a Aurora enxerga:**
1. **O sábado concentra 6 das 17 falhas** (R02, R06, R08, R09, R10, R12), e
   metade delas cai antes do meio-dia. É o dia de mais movimento, e o sistema
   cede justamente onde o pico aperta. A gerente também não fez a conferência
   nem a diária no sábado.
2. **As coberturas falharam as 3 vezes.** Toda vez que outra pessoa ocupou o
   cargo, a rotina não apareceu para ela. O quadro diz o cargo, mas ninguém
   disse à Lia e ao Rafa que naquele dia eles **eram** o cargo. A causa está na
   escala, e não nas pessoas. **Recomendação: trazer a F1 da fila para agora.**
   A gerente tem 3 rotinas, então cabe uma quarta.
3. **Os 100% da R01 esconderam uma leitura ruim.** Na quarta, às 5h45, a câmara
   2 marcou 7 °C. Joana anotou, mas não remediu nem ligou (passos 3 e 4). A
   conferência de quarta, às 9h30, abriu a foto, mas não leu os números: viu
   que a foto existia. A leitura só foi notada na conferência de quinta, mais
   de 27 horas depois. A causa
   provável é a borracha da porta, que já tinha aparecido como impedimento na
   diária de terça. A rotina foi "feita", mas a resposta não aconteceu.
4. **Faltou insumo de rotina.** A R09 de sábado caiu porque o produto de limpeza
   acabou. Ele não está na lista de estoque mínimo, e a etiqueta da impressora
   também não (ver a diária de terça).

### Qualidade (conferência por amostra)

Diferente da aderência: mostra se o feito foi bem-feito.

| Conferências feitas | Amostras | Conformes | Não conformes |
|---|---|---|---|
| 4 dias (seg, qua, qui, sex) | 12 | 10 (83,3%) | 2: R09 de quarta às 11h30 (foto ok, mas o banheiro estava sem papel) · R04 de sexta (doação e descarte lançados juntos, sem separar) |

### As três perguntas para a reunião de terça
1. **Qual rotina caiu e por quê?** As rotinas do líder de balcão da tarde e o
   sábado inteiro. Para o Paulo: cabem a R04 e a R03 entre 20h30 e 21h, junto do fechamento do balcão? Para a Marina:
   como a semana vai ser no sábado, com o pico e sem a conferência?
2. **Alguma já funciona com constância e pode exigir menos intervenção do
   gestor?** Ainda não. É a semana 1. R07 e R11 são candidatas se repetirem
   100% com prova por mais 2 semanas.
3. **Faltou rotina onde houve incêndio?** Sim: a escala com as coberturas (F1)
   e o estoque mínimo dos insumos das próprias rotinas (produto de limpeza,
   etiqueta).

### Entrega para a Firmina
```
DESVIO · ROTINA · CARGO · TIPO DE FALHA · DESDE QUANDO · CRÍTICO?
Cobertura não sabia que ocupava o cargo · R03, R04 · Líder de balcão da tarde · não apareceu · qui (semana 1) · SIM
Cobertura não sabia que ocupava o cargo · R08 · Operador de caixa da tarde · não apareceu · sáb (semana 1) · NÃO
Leitura de 7 °C sem resposta (câmara 2) · R01 · Líder de balcão da manhã · feita sem a resposta prevista · qua (semana 1) · SIM
Vitrine conferida depois de abrir · R02 · Líder de balcão da manhã · fora do prazo · sáb (semana 1) · SIM
Temperatura de fechamento sem foto · R03 · Líder de balcão da tarde · sem prova · ter (semana 1) · SIM
Duas rotinas no intervalo do fechamento do balcão (20h30–21h) · R03, R04 · Líder de balcão da tarde · fora do prazo / sem prova · semana 1 · SIM
Encomenda confirmada sem marcar a coluna · R05 · Líder de balcão da tarde · sem prova · qua e sex (semana 1) · NÃO
Passagem de turno depois das 12h · R06 · Padeiro-chefe da manhã · fora do prazo · ter e sáb (semana 1) · NÃO
Produto de limpeza acabou · R09 · Auxiliar de limpeza · apareceu e não foi feita · sáb (semana 1) · NÃO
Conferência e diária não feitas no sábado · R10, R12 · Gerente de loja · apareceu e não foi feita · ter e sáb (semana 1) · NÃO
Banheiro sem papel com a foto aprovada · R09 · Auxiliar de limpeza · reprovada na conferência · qua (semana 1) · NÃO
```

**Para o Shepherd (painel):** Rotina, semana 1 de 2, em montagem. 78,8% no
prazo e com prova; 3 falhas em rotina crítica. Não engatou.

Você aprova? Se aprovar, o Shepherd pode chamar a Firmina com estes desvios.

---

## Entrega 3 · A diária de terça (Função 4)

**O que a gerente colou** (anotação do celular, do jeito que saiu):

> vendeu 9.870 ontem. perda lançada 312, muito pão francês sobrando de tarde uns
> 4kg. joana: prioridade validade e ajudar no pico. paulo: as 6 encomendas de
> quarta. diego: fornada da tarde menor? carla: 2 bolos de encomenda + repor
> torta. impedimento: porta da câmara 2 não fecha direito (carla). acabou a
> etiqueta da impressora, tão escrevendo à mão. bruno vai faltar sábado, quem
> fecha caixa?

**O que a Aurora devolve**, pronto para colar no grupo:

> **Diária · terça**
> **Ontem (segunda):** venda de R$ 9.870 · perda lançada de R$ 312 (3,2% da venda). Sobraram cerca de 4 kg de pão francês à tarde.
> **Prioridade nº 1 de hoje:**
> · Joana (balcão manhã): validade e etiqueta da vitrine sem falha; apoio no pico.
> · Paulo (balcão tarde): confirmar as 6 encomendas de quarta até 17h.
> · Diego (padeiro tarde): registrar a sobra de cada fornada da tarde no quadro.
> · Carla (confeitaria): 2 bolos de encomenda e reposição de torta.
> **Ações:**
> 1. Consertar a porta da câmara 2 · Marina · até qui 12h · prova: nota do técnico e leitura ≤ 5 °C duas horas depois.
> 2. Mudar as tortas da câmara 2 para a câmara 1 enquanto a porta não for consertada · Carla · hoje, 14h · prova: foto da câmara 1.
> 3. Comprar bobina de etiqueta (alçada da gerente, até R$ 300) · Marina · hoje · prova: vitrine etiquetada amanhã às 5h50.
> 4. Definir quem ocupa o caixa da tarde no sábado e entregar a essa pessoa o passo a passo do fechamento · Marina · até qui 18h · prova: escala de sábado no quadro com o cargo e o nome.
> **Pão francês da tarde:** SEM AÇÃO ainda. Reduzir a fornada exige dado, e não palpite. Diego registra a sobra por fornada até sexta, e a decisão sai na diária de sábado.

**Observações da Aurora para a gerente** (fora do grupo):
- Não comparei com meta: a meta do dia só entra na diária com a engrenagem Meta (semana 13 do plano).
- A etiqueta e a porta da câmara são **insumo e equipamento das rotinas
  críticas** (R02 e R01/R03). Se essas ações atrasarem, as rotinas críticas
  falham junto. Na semana 1, a porta atrasou, e a leitura de 7 °C de quarta é
  consequência direta.

---

## O que o teste ensinou à Aurora (aplicado na skill, v1.1)

| Achado no teste | Mudança na skill |
|---|---|
| As 3 falhas de cobertura vieram de quem ocupava o cargo sem saber | O Modelo de Rotina passa a ter **"quem ocupa e quem cobre na folga"**, e a análise trata "cobertura" como causa própria de "não apareceu", com a recomendação de amarrar a cobertura à escala |
| A conferência de quarta viu a foto da R01, mas não leu os números | Na conferência de rotina crítica, a Aurora pede para **ler cada valor contra a faixa**, e não só ver se a evidência existe |
| Na R01, a rotina foi feita com 100%, mas a leitura fora da faixa não teve resposta | Rotina de **verificação** passa a exigir o campo **"se der fora"**: o limite, o que fazer, quem avisar, por qual meio e em quanto tempo. A análise procura leituras fora da faixa mesmo nas rotinas com 100% |
| Reprovação na amostra se misturava com aderência | A aderência fica só com **no prazo e com prova**; a **qualidade** (conforme ÷ conferidas) vira uma tabela à parte |
| 6 das 17 falhas caíram no sábado | A análise passa a procurar **concentração por dia da semana e por turno** |
| Semana 1 não tem curva | A análise declara a **linha de base** e não tira conclusão de uma semana só |
| A escala estava na fila e era a causa de 3 falhas | A análise pode recomendar **trazer um item da fila para agora** quando ele for a causa dos desvios, respeitando o limite de 5 por cargo |
| Faltaram produto de limpeza e etiqueta | Ao criar rotinas, a Aurora lista os **insumos de cada rotina** e manda para o estoque mínimo (R11 ou equivalente) |
| Duas rotinas do mesmo cargo no mesmo intervalo de 30 minutos, em cima do fechamento do balcão | No corte, a Aurora confere a **carga por janela de horário** do cargo, além da contagem de rotinas |
