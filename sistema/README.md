# Portal do Rebanho do Shepherd

O sistema onde o cliente que comprou o rebanho usa os agentes do Método da
Excelência, sem instalar nada, e acessa os materiais. Separado do Cloone (não usa
nada de `client/`, `server/` ou `shared/`) e no visual do site do Cloone.

## O Motor no portal (sem instalar)

O dono não instala nada: as ovelhas trabalham aqui, pela API do Claude.

1. **Começar** (`/comecar`): o básico da empresa (o cérebro) e o ponto de
   partida (o Marco Zero do livro): escopo, o problema que mais custa com o
   número de hoje, a tarefa que mais piora o problema, o dia e a hora da reunião
   semanal e o Diagnóstico da Excelência. O dono envia o arquivo do resultado
   (o PDF do relatório, ou o e-mail salvo em PDF, .eml ou .html; `arquivoDiagnostico.js`
   tira o texto e `diagnostico.js` lê as porcentagens, a nota e o estágio) ou digita
   as porcentagens; o que ele digitou vale. O relatório inteiro e as
   porcentagens vão para as ovelhas na rodada, na conversa e no `CEREBRO.md`.
   Enquanto o relatório não foi importado, o Painel convida a importar. Salvo,
   o Shepherd e a Aurora entram no time.

   Com a chave da API, o Começar é uma **entrevista do Shepherd** (`entrevista.js`,
   `entrevistaResponde` em `ia.js`, tabela `entrevistas`): ele pergunta uma coisa
   por vez, o dono responde escrevendo ou falando, e cada resposta preenche o
   mesmo cérebro e o mesmo Marco Zero do formulário (ao lado, "O que o Shepherd
   já sabe"). No meio da conversa ele pede o relatório do Diagnóstico, que o dono
   envia ali mesmo. Dá para parar e continuar depois. Quando o obrigatório está
   completo, o Shepherd encerra e o Shepherd e a Aurora entram no time. O
   formulário continua em `/comecar?formulario` e em Minha empresa, para corrigir;
   sem a chave da API, o Começar é só o formulário.

   **O Plano da Excelência** (`/plano`, `plano.js`, `parteDoPlano` e `planoDoShepherd`
   em `ia.js`, tabela `planos`): terminado o Começar, o Shepherd pede às sete
   ovelhas a sua parte, todas ao mesmo tempo, na ordem do livro (Aurora nas semanas
   1 e 2, Mimosa 3 e 4, Clara 5 e 6, Firmina 7 e 8, Dolly 9 e 10, Lupita 11 e 12,
   Estrela na 13). Quem já entrou não sai: continua acompanhando o que montou. O
   Shepherd costura um plano só: 13 semanas, até 3 ações por semana, cada uma com
   quem faz, até quando, a prova e a ovelha que acompanha a ação na rodada. A página
   de cada ovelha mostra o foco dela e as ações dela nesta semana. As datas são
   previsões: a próxima ovelha só entra quando a anterior pegou. O dono ajusta conversando com o Shepherd
   (escrevendo ou falando) e aprova. Depois da entrevista, o plano começa sozinho;
   quem fez o Começar pelo formulário monta pelo botão em `/plano`.

   **Recomeçar** (`ciclos.js`, tabela `ciclos`): em Minha empresa, o dono começa um
   ciclo novo do zero (nova entrevista, novo plano, o time de volta à Aurora). Antes
   de limpar, o que foi feito (cérebro, Marco Zero, entrevista, plano, rodadas e
   entregas) fica guardado em Ciclos anteriores, para consultar. Os links de
   pesquisa e as conversas continuam. O admin faz o mesmo em Licenças, para testar
   do zero.
2. **Rodada da semana** (`/rodada`): toda segunda, cada ovelha ativa faz as
   perguntas dela (`perguntas.js`: as de montagem na primeira rodada depois de
   ativada, as de toda semana depois). "Não sei" numa pergunta de fato deixa
   uma mensagem pronta para mandar a quem sabe; numa decisão do dono, a ovelha
   sugere na entrega e o dono confirma. Algumas perguntas pedem "Eu vi / Me contaram / Tenho
   prova". Na montagem, a ovelha sugere a resposta primeiro: ao abrir a
   rodada, ela lê o cérebro, o Começar e o Diagnóstico e deixa uma sugestão
   nas perguntas de rascunho (`rascunho` em `perguntas.js`, `sugestoesDaRodada`
   em `ia.js`, tabela `sugestoes`). O dono toca em "Isso mesmo", "Ajustar" ou
   "Não se aplica", ou aceita todas de uma vez; a entrega sabe o que veio de
   sugestão (coluna `respostas.origem`). Ao fechar, cada ovelha faz a sua entrega (`entregaDaRodada` em
   `ia.js`) e o Shepherd resume a semana e sugere a coisa mais importante.
   Sem a chave da API, a rodada fecha guardando as respostas.

   **A rodada parte do Plano da Excelência:** com a API ligada, a rodada só abre
   com o plano aprovado; antes disso, `/rodada` orienta a montar e aprovar o
   plano. Toda segunda, cada ação da semana que passou vira uma pergunta
   ("Feito", "Em parte", "Não feito", com a prova), feita pela ovelha que a
   acompanha (pelo Shepherd, se ela ainda não entrou no time). Ao lado, o que o
   plano pede na semana que começa. As perguntas de toda semana ficam só com a
   ovelha que está entrando; as outras acompanham pelas ações do plano. Ao
   fechar, as ovelhas recebem as suas ações do plano, e o Shepherd devolve o
   resumo em partes (coluna `rodadas.painel`): a manchete, até 3 decisões com
   respostas de um toque (coluna `rodadas.decisoes`, rota
   `POST /api/rodada/decisao`), os sinais Andou, Travou e Não pode falhar e a
   próxima ovelha. As decisões vão para a próxima rodada.

   **A Árvore de Decisão (o último passo da rodada):** enquanto escreve o resumo,
   o Shepherd monta de uma vez as perguntas e os focos possíveis (`arvoreDaRodada`
   em `ia.js`, `preparaArvore` em `motor.js`, coluna `rodadas.arvore`). No resumo,
   o cartão "Qual vai ser o foco desta semana?" leva o dono à árvore: 2 ou 3
   perguntas com opções em cartões (uma recomendada, cada uma com o dado que a
   sustenta), até um foco com número, meta e de 1 a 3 ações. O que a IA devolve
   passa por `arvore.js`: toda opção leva a um foco, sem volta, com no máximo 3
   perguntas, e só acompanha o foco uma ovelha que já está no time. O dono também
   pode escrever com as palavras dele (`POST /api/rodada/foco/livre`). Ao confirmar
   (`POST /api/rodada/foco`), o título vai para `rodadas.prioridade`, o campo de
   sempre, e o foco inteiro fica em `rodadas.arvore.escolha`: aparece no cartão do
   plano da semana e na conversa com as ovelhas. Se a árvore não ficar pronta no
   fechamento, ela é montada quando o dono pede (`POST /api/rodada/arvore`). O que
   ela gasta entra no custo do mês.

   **A rodada seguinte confere o foco:** com um foco escolhido na Árvore, a próxima
   rodada abre com duas perguntas do Shepherd (`perguntasDoFoco` em `arvore.js`):
   se o combinado foi feito (com a prova) e qual foi o número ("Não medi" vale e
   gera a pergunta pronta para quem sabe). Elas tomam o lugar da pergunta antiga
   da prioridade. O servidor compara o número com o de antes e a meta
   (`leituraDoFoco`) e separa tarefa de resultado: feita e o número andou, feita
   e não andou, andou sem o combinado, sem medida. A leitura aparece na conversa,
   logo depois do número, e vai para o resumo do Shepherd e para a nova árvore.

   **Os números da empresa (indicadores):** o número de um foco é da empresa,
   não do foco (`indicadores.js`, tabela `indicadores`). Ao confirmar o foco, o
   número vira um indicador ou reencontra o que já existe (pelo id que a IA
   aponta, "mz" para o problema do Marco Zero, ou pelo nome). Trocar de foco e
   voltar ao assunto semanas depois mantém o histórico. As medidas não são
   copiadas: vêm das respostas da rodada e da linha de base do foco, cada uma
   com a origem ("rodada de 23/11: o dono respondeu (com prova)"), que vai para
   o Shepherd junto com o número. Tudo filtrado pela licença.

   **O número que o dono escreveu:** `interpretaNumero` acha o valor desta semana
   ("caiu de 15% para 11%" é 11%, a meta e as datas não contam). Quando há mais de
   um número sem dizer qual é o de agora, a rota não grava: devolve `confirmar`
   com os candidatos, e a tela pergunta "Qual é o desta semana?". O valor
   confirmado fica em `respostas.valor`. Uma faixa ("15-20") também pede
   confirmação; "2,5 mil" é 2.500; a meta escrita como "de 15% para 10%" vale 10%.
   A conferência compara com a última medida do indicador (mesmo de outro foco),
   não com o "hoje" que a IA escreveu no foco. Os indicadores são do ciclo: o
   Recomeçar guarda e apaga.

   **A direção do número é explícita:** menor é melhor, maior é melhor ou faixa
   (entre min e max). Vem do foco que o dono confirmou (está escrita no cartão) ou
   da pergunta da rodada "o que é melhor?", que só aparece enquanto não foi
   combinada. Sem direção, a leitura mostra os números e não conclui se andou.

   **A evolução e a recomendação do foco:** a evolução é o histórico do
   indicador (`evolucaoDe`: 15% → 11% → 9%). O servidor decide o que recomendar
   (`recomendacaoDoFoco`), com o porquê e a regra do Método: firmar (andou, bateu
   a meta pela primeira vez, primeira medida), atacar outra causa (feito, e o
   número não andou), fazer menor (o combinado não coube na semana), medir (não
   mediu: combinar quem mede, quando e como) ou trocar (só na meta duas semanas
   seguidas). Número parado há 3 medidas não manda trocar: com o combinado feito,
   investigar outra causa; sem ele, mudar a intervenção; e se é o problema do
   Marco Zero, insistir mudando o jeito. Na Árvore, a primeira pergunta passa a
   ser do portal (`montaQ0`): "O que fazer com o foco…?", com a recomendação dele.
   A IA só escreve os focos de cada caminho (`f_firmar`, `f_ajustar`, `f_menor`)
   e as perguntas de quem decidir trocar, no máximo 2.

   **Medir o que não é medido:** o foco de um número que não é medido traz
   "como medir" (como, quem e quando). O cartão do foco mostra isso e imprime a
   folha de medição da semana (a mesma impressão das entregas).

   **O Método no foco:** cada foco é de uma das sete engrenagens
   (`dependencias.js`), e só entra na árvore se for de uma engrenagem já montada
   (`etapaDe`). A próxima só entra depois que a última montada pegou (o engate da
   ovelha dela). O foco atual, mesmo de antes dessa regra, ainda pode ser firmado,
   ajustado ou feito menor; a troca segue a etapa. A engrenagem diz quem acompanha.
   A IA recebe a etapa e o critério de cada engrenagem montada.

   **Os padrões do dono:** `padroes.js` junta fatos das últimas semanas (cumpriu o
   combinado? mediu? trocou de número? seguiu a recomendação? fechou a rodada
   atrasado? respondeu muito "Não sei"?). Um padrão só aparece com pelo menos 3
   semanas de dado, sempre com as semanas que o mostram, e vai para a Árvore para
   calibrar a recomendação. Não aparece na tela.

   **As ações do foco:** são marcadas como as do plano (mesmas marcas em
   `planos.marcas`, id `f<rodada>a<n>`, rota `POST /api/plano/acao`), no cartão do
   plano da semana. Todas marcadas: a rodada seguinte já chega com "Feito" na
   pergunta do foco.

   **Marcar as ações do plano:** cada ação tem um círculo que o dono toca para
   marcar como feita (no plano, na página da ovelha e na rodada; rota
   `POST /api/plano/acao`, coluna `planos.marcas`, `acoes.js`). A ação marcada já
   chega respondida "Feito" na rodada, e a resposta da rodada marca o plano. O
   prazo é a última data (dd/mm) escrita em "até quando" ou, sem data, o domingo
   da semana da ação; passou do prazo sem estar feita, fica em vermelho com
   "atrasada", e a página da ovelha mostra as atrasadas dela no topo.
3. **Seu time** (`/time/<ovelha>`): ativa ou apagada, as ações dela no plano, as
   entregas, as perguntas, o critério para liberar a próxima e o botão Ativar.
   Logo abaixo do cabeçalho, as abas: No seu time (abre primeiro), Entender
   (Visão geral, Como trabalha, Arquivos e modelos, Resultado esperado), Usar e
   Instalar no Claude, as mesmas de `/agentes/<ovelha>`, sem sair da página. As ovelhas entram uma de
   cada vez; ativar antes de a anterior pegar mostra o aviso do Shepherd e a
   decisão é do dono. A Clara e a Mimosa têm o link e o QR da pesquisa
   (`/p/<token>`, página pública): clientes com nota, motivo e contato
   opcional; equipe sem identificação, com os comentários só a partir de 5
   respostas.
4. **Lembretes:** com o Resend e `PORTAL_URL`, e-mail na segunda de manhã
   (a rodada) e na quarta, se a rodada ainda estiver aberta.
5. **Usar no seu Claude** fica como opcional (as páginas de instalação de antes).

O código está em `motor.js` (rotas e regras), `perguntas.js` (as perguntas
aprovadas e o critério de cada ovelha em palavras simples) e no fim de
`public/app.js` (as telas).

## O que o cliente encontra

- **Entrar** com e-mail e senha. **Primeiro acesso** com o e-mail da compra e o
  código de ativação (ele cria a senha). **Esqueceu a senha:** pede um código
  novo em `/esqueci` (chega por e-mail, com o Resend ligado) ou ao suporte, e usa
  o mesmo caminho do primeiro acesso.
- **Painel:** a saudação, o Motor da semana (a rodada ou o Começar), **A sua
  semana** (com o plano aprovado: a coisa mais importante escolhida na rodada, as
  ações desta semana e as que ficaram para trás, com a bolinha para marcar como
  feito; `semanaDoDono` em `acoes.js`, no `/api/motor` como `semana_plano`), a próxima
  ovelha a entrar, o pasto do time, o convite para o Cloone e a biblioteca.
- **Começar, Rodada da semana e Seu time:** ver a seção acima.
- **Minha empresa:** o cérebro dos agentes. O básico vem do Começar; os blocos
  opcionais da entrevista do Shepherd (`skills/shepherd/cerebro.md`) ficam aqui.
  As respostas viram o `CEREBRO.md` no formato da skill.
- **Materiais:** os 12 materiais do Drive (versão em vigor, com leitor de PDF),
  os 9 modelos em branco, o pacote completo e, como opcional, as 8 skills com o
  guia de instalação.
- **Usar no seu Claude (opcional, `/rebanho` e `/agentes/<slug>`):** para quem
  quer as ovelhas também no próprio Claude. Cada agente tem três abas:

| Aba | O que tem |
|---|---|
| Instalar no Claude | 6 etapas guiadas para o Claude.ai, salvas por licença |
| Usar | Conversar (pela API do Claude, só com chave), Primeiro teste (`PRIMEIRO_TESTE` em `conteudo.js`) e Exemplos (o `exemplo-padaria-trigo-bom.md` da skill) |
| Entender | Visão geral, Como trabalha (as seções "Função N" da skill), Arquivos e modelos, Resultado esperado |

- **Licenças** (só para os e-mails de `ADMIN_EMAILS`): criar licença, gerar
  código novo, suspender e reativar.

Tudo o que o portal mostra sobre os agentes é lido das skills fechadas em
`../skills/` na hora em que o servidor sobe. Mudou uma skill: rode
`npm run arquivos` (refaz os .zip e os modelos) e reinicie.

## Rodar

```
npm install
DATABASE_URL=postgres://... ADMIN_EMAILS=voce@empresa.com npm start
```

O schema é criado no boot. Para criar uma licença pela linha de comando:

```
npm run licenca -- cliente@empresa.com "Nome" "Empresa" [AAAA-MM-DD]
```

O código de ativação aparece uma vez só (vale 14 dias; o de troca de senha, para quem já ativou, vale 24 horas). Mande ao cliente com o
link `https://<portal>/ativar`.

Testes: `DATABASE_URL=postgres://.../banco_de_teste npm test` (o banco de teste
é apagado e recriado; sem `DATABASE_URL`, rodam só os testes de conteúdo).

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Postgres (obrigatória) |
| `DATABASE_SSL=1` | Postgres gerenciado que exige SSL |
| `ADMIN_EMAILS` | e-mails, separados por vírgula, que veem a tela de Licenças |
| `CODIGO_ADMIN` | primeiro acesso do dono num banco novo (ex.: o do app publicado): cada e-mail de `ADMIN_EMAILS` sem senha ativa em `/ativar` com esse código (8+ letras ou números). Depois de criar a senha, o código deixa de valer e pode sair dos Segredos |
| `NODE_ENV=production` | cookie de sessão só em HTTPS |
| `PORT` | porta (padrão 3000) |
| `SUPORTE` | e-mail mostrado em "Esqueceu sua senha?" |
| `ANTHROPIC_API_KEY` | liga as entregas da rodada e a aba Conversar. Sem ela, a rodada fecha guardando as respostas |
| `CLAUDE_MODEL` | modelo da conversa (padrão `claude-opus-5-5`) |
| `MENSAGENS_POR_CONVERSA` | mensagens do dono que cabem numa conversa com a ovelha (padrão 10). No limite, o portal oferece abrir uma nova conversa que continua de onde parou |
| `ASAAS_PLANOS` | qual link de pagamento é qual plano: `lnk_a:essencial,lnk_b:crescimento,lnk_c:rede`. A venda por esses links já cria a licença com o plano |
| `ASAAS_PACOTE` | id do link de pagamento do pacote de +10 conversas (R$ 39). O pagamento soma 10 conversas no mês da licença com o mesmo cliente ou e-mail |
| `PACOTE_URL` | o endereço desse mesmo link, para o botão "Comprar +10 conversas" que o cliente vê quando a franquia acaba |
| `DOLAR` | cotação usada na coluna "Custo de IA no mês" do admin (padrão 5.5) |
| `SITE_LINK_ESSENCIAL`, `SITE_LINK_CRESCIMENTO` | links de pagamento do Asaas dos botões "Começar no…" do site (mensal). Também são os botões "Assinar o…" em Minha assinatura |
| `SITE_LINK_ESSENCIAL_ANUAL`, `SITE_LINK_CRESCIMENTO_ANUAL` | os mesmos botões quando o visitante escolhe "Anual". Vazio: usa o link mensal |
| `SITE_CONTATO` | "Falar com Vendas" e "Falar sobre a Rede" (ex.: `https://wa.me/55...`). Também é o destino dos botões de plano sem link |
| `SITE_LIVRO`, `SITE_METODO` | links do topo do site "Ler o livro" e "Conhecer o Método" (padrão: cloone.app) |
| `ASAAS_WEBHOOK_TOKEN` | liga a venda pelo Asaas: o mesmo token que você põe no webhook do Asaas |
| `ASAAS_API_KEY` | chave da API do Asaas (o portal lê o e-mail e o nome do cliente) |
| `ASAAS_API_URL` | padrão `https://api.asaas.com/v3`; no teste, `https://api-sandbox.asaas.com/v3` |
| `ASAAS_LINKS` | ids dos links de pagamento do rebanho, separados por vírgula. Vazio: toda venda da conta vira licença |
| `CAKTO_WEBHOOK_SECRET` | liga a venda pela Cakto (rota `/api/cakto/webhook`): a chave secreta do webhook, copiada em Integrações › Webhooks › Portal Rebanho (engrenagem) na Cakto. Sem ela, a rota responde 404 |
| `CAKTO_PRODUTOS` | qual produto da Cakto é qual coisa do portal, pelo id do produto: `uuid:claude,uuid:essencial,uuid:crescimento,uuid:rede,uuid:pacote`. Vazio: os 5 produtos do Rebanho na conta Cakto do Guy (em `vendas.js`) |
| `CAKTO_CUPOM_PONTE` | o cupom do 1º mês do Essencial com desconto (padrão `4323ME94MD7G`). A compra do Essencial com esse cupom marca a ponte e, se o comprador não tinha o download, fica avisada nos eventos |
| `MESES_AVULSO` | pagamento único: meses de acesso. Vazio: acesso sem prazo |
| `DIAS_TOLERANCIA` | assinatura: dias além do ciclo antes de travar quem atrasou (padrão 7) |
| `RESEND_API_KEY` | liga o e-mail pelo Resend |
| `EMAIL_DE` | remetente, num domínio verificado no Resend. Ex.: `Rebanho do Shepherd <rebanho@cloone.app>` |
| `PORTAL_URL` | endereço do portal nos links do e-mail (padrão: o endereço que recebeu o pedido). Também liga os lembretes da rodada (o de segunda lista as ações do plano que ficaram para trás) |
| `REBANHO_ESTANTE_SEGREDO` | liga a "Minha estante" da Loja: o portal pergunta ao cloone.app o que o e-mail da licença comprou (livro, baralhos) e mostra com o botão Abrir. O MESMO valor vai nos Secrets do cloone.app; no mínimo 24 caracteres. Sem ele, a estante não aparece |
| `CLOONE_URL` | endereço do cloone.app para a estante (padrão: `https://cloone.app`) |

## A conversa com os agentes (aba Conversar)

Com `ANTHROPIC_API_KEY`, cada mensagem vai para a API do Claude com a skill
inteira do agente (mais o exemplo da padaria, que é a régua de qualidade), o
CEREBRO.md da empresa e uma nota sobre o portal (não há pasta `motor/`: o
agente entrega os arquivos em blocos para copiar e manda o dono abrir a próxima
ovelha no portal). A resposta chega em streaming. A skill e o cérebro vão com
cache de prompt, o que barateia as mensagens seguintes da mesma conversa.

**Site:** quem abre o endereço do portal sem estar logado vê o site de vendas
(`site.html`, também em `/site`); quem já entrou vai direto para o painel.

**Custo:** quem paga a API é o dono do portal, não o cliente. A skill com o
exemplo tem de 30 a 50 mil caracteres por agente; com o cache, a primeira
mensagem de uma conversa custa mais e as seguintes bem menos. A franquia do plano
segura o custo: Essencial 20, Crescimento 50 e Rede 100 conversas por mês (licença
sem plano: 50), com até `MENSAGENS_POR_CONVERSA` mensagens cada, e o plano pode ser
montado de novo 3, 5 ou 9 vezes no mês. O Começar, a primeira montagem do plano e a
rodada não contam. Na tela de Licenças, a coluna "Custo de IA no mês" mostra o gasto
de cada cliente (um teto, pelo preço cheio) e fica vermelha acima de 20% do plano;
confira também o console da Anthropic. Sem a chave, o
portal funciona, mas as ovelhas não fazem as entregas da rodada.

**O download (plano No seu Claude):** os oito agentes no Claude do próprio cliente,
pagos uma vez e para sempre. Os links e preços ficam em **Administração → Vendas**,
não nas variáveis: um link de pagamento único do Asaas para o preço
normal, outro para o de lançamento e outro para o 1º mês do Essencial com desconto
(a ponte). Nada vale até o admin apertar **Ativar normal** ou **Ativar lançamento**.
Passado o último dia do lançamento, vale o normal sozinho. Nos dois modos, quem tem o
download vê o convite do 1º mês uma vez (apague o link do 1º mês para tirar o convite). Os pagamentos dos links configurados valem em qualquer
modo. A licença do download (`licencas.vitalicio`) entra no portal só para baixar,
instalar, preencher Minha empresa e ler os Materiais: o que usa a IA do portal
responde 402 e mostra os planos mensais. Quando o mês da ponte ou uma assinatura
acabam, a licença não trava: volta para o plano No seu Claude (`planoEfetivo` em
`assinatura.js`). Até 3 dias antes do fim do 1º mês, o portal manda um e-mail (uma vez)
com o botão de assinar o Essencial (`SITE_LINK_ESSENCIAL`). O estorno do 1º mês tira
só o mês; o do download suspende a licença de quem não assina (quem assina perde só o
"para sempre").

**Administração → Vendas:** todos os links de pagamento e preços num lugar só: o
download (normal e lançamento), o 1º mês do Essencial, as assinaturas Essencial,
Crescimento e Rede, o pacote de +10 conversas e o link das aulas. O preço é o que o
cliente vê no portal. Um link de assinatura posto aqui vale no lugar de
`SITE_LINK_*` e de `ASAAS_PLANOS`, e o do pacote no lugar de `PACOTE_URL` e
`ASAAS_PACOTE`; sem link aqui, as variáveis antigas continuam valendo.

**As aulas de implementação:** incluídas para todos os clientes (download e
assinatura). O cartão em destaque aparece em Seus agentes no Claude, em Usar no seu
Claude e no Painel antes do Começar; os planos em Minha assinatura também as listam.
O link fica em Administração → Vendas → Aulas de implementação; sem link,
o cartão diz "em breve".

## Hospedar no Replit

O repositório já traz o `.replit` na raiz: o Replit instala e roda o portal de
`sistema/` sozinho.

1. **Banco:** no projeto do Replit, abra a ferramenta **Database** (ou
   **PostgreSQL**) e crie o banco. O Replit cria a `DATABASE_URL` sozinho.
2. **Secrets** (ícone do cadeado): crie `ADMIN_EMAILS` com o seu e-mail. Se
   quiser, `SUPORTE` (o e-mail de "Esqueceu sua senha?") e `ANTHROPIC_API_KEY`
   (liga a aba Conversar).
3. **Run:** o portal sobe na aba Webview. O schema do banco é criado no boot.
4. **Primeiro acesso do admin:** no **Shell** do Replit, rode
   `cd sistema && npm run licenca -- seu@email.com "Seu nome" "Cloone"`.
   Abra `/ativar` no portal, use o código que apareceu e crie a sua senha.
   Daí em diante, as licenças dos clientes saem da tela **Licenças**.
5. **Publicar:** em **Deploy**, escolha **Autoscale** (o build e o comando já
   estão no `.replit`). Confira que os Secrets estão também no deploy. O
   endereço `https://<nome>.replit.app` é o que vai para o cliente; um domínio
   próprio (ex.: `rebanho.cloone.app`) entra em Deploy › Settings › domínios.

Ao mudar o código no GitHub, puxe no Replit (aba Git › Pull) e publique de novo.

### Outros serviços

Qualquer serviço com Node 20+ e Postgres serve (Render, Railway, Fly.io):
comando de início `npm start`, pasta raiz `sistema`. O portal lê as skills de
`../skills/`, então o deploy precisa do repositório inteiro (ou copie `skills/`
para junto e aponte `SKILLS_DIR`). Os arquivos para download já estão no
repositório (`materiais/` e `arquivos/`), então o servidor não precisa de Python.

## Arquivos

| Arquivo | O que é |
|---|---|
| `servidor.js` | Express: rotas de entrada, conteúdo, progresso, cérebro, downloads, conversa e admin |
| `conteudo.js` | lê as skills, a tabela dos 90 dias, materiais e modelos; o cérebro e as etapas |
| `auth.js` | scrypt, códigos de ativação, sessões (cookie com token aleatório, guardado como sha256), limite de tentativas |
| `db.js` | Postgres e o schema |
| `ia.js` | a conversa e as entregas da rodada pela API do Claude |
| `acoes.js` | as ações do plano no dia a dia: o prazo, a marca de feito e o atraso |
| `scripts/auditoria-ia.mjs` | a auditoria com a IA de verdade: uma empresa fictícia (pequena, média ou grande) passa por todas as etapas, com um dono simulado, num schema separado do banco que é apagado no fim, sem e-mail. Grava o relatório em `auditoria-ia/` |
| `jornada.js` | o caminho dos clientes no admin: a etapa de cada conta (ativou, Começar, plano aprovado, rodadas), quem parou (10 dias sem entrar ou sem fechar rodada) e o funil |
| `dependencias.js` | o que o método diz de cada engrenagem, com a fonte (livro e skills): o Critério de Engate literal, as partes, o tipo de regra, o sinal de manutenção e as dependências em três classes (para começar, para o critério, de desempenho). A `LIBERA` e os prompts saem daqui |
| `plano.js` | o Plano da Excelência: as partes das ovelhas, o plano de 13 semanas, o ajuste e a aprovação |
| `ciclos.js` | recomeçar do zero, guardando o ciclo anterior |
| `entrevista.js` | o Começar em conversa: a entrevista do Shepherd, que preenche o cérebro e o Marco Zero |
| `motor.js` | Começar (Marco Zero), o time, a rodada, as entregas, as pesquisas por link e os lembretes |
| `perguntas.js` | as perguntas da rodada de cada ovelha e o que libera a próxima |
| `public/` | o app do navegador (JS puro, sem build): `index.html`, `app.js`, `estilo.css`, imagens e capas |
| `materiais/` | os 12 PDFs do Drive (pasta "Método da Excelência"), baixados em 05/12/2026 |
| `arquivos/` | saída de `npm run arquivos`: os .zip das skills, os modelos, o guia e o pacote completo |
| `scripts/licenca.js` | cria licença pela linha de comando |
| `testes/` | `npm test` |

Quando um material mudar no Drive, troque o PDF em `materiais/` (mesmo nome) e
gere a capa: `pdftoppm -f 1 -l 1 -r 40 -png <pdf> capa` e converta para
`public/capas/<nome>.webp`.

## Ainda não tem

- Webhook do Asaas para criar a licença sozinha na compra (hoje é manual, pela
  tela de Licenças ou pelo script).
- E-mail automático com o código de ativação e para "Esqueceu sua senha?".

## Venda pelo Asaas e e-mail pelo Resend

Com as variáveis ligadas, a venda anda sozinha:

1. O cliente paga no link de pagamento do Asaas (pagamento único ou assinatura).
2. O Asaas avisa o portal em `POST /api/asaas/webhook`.
3. O portal lê o cliente na API do Asaas, cria a licença com o e-mail dele e
   o Resend manda o link `/ativar` e o código de ativação.

| Aviso do Asaas | O que o portal faz |
|---|---|
| `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED` | cria a licença e manda o código (no cartão chegam os dois: vale o primeiro). Se o e-mail já tem licença ativada, só estende o prazo |
| `PAYMENT_REFUNDED`, contestação aberta | suspende a licença e derruba as sessões |
| `PAYMENT_CHARGEBACK_REVERSAL` | reativa |
| os outros | registra e ignora |

**Prazo do acesso.** Na assinatura, cada pagamento dá um ciclo a partir do
vencimento, mais `DIAS_TOLERANCIA`. Quem cancela perde o acesso quando o
prazo acaba. No pagamento único, `MESES_AVULSO` (vazio: para sempre).

**Esqueceu a senha.** Com o e-mail ligado, o cliente pede o código novo em
`/esqueci` e ele chega por e-mail (vale 24 horas). Quem ainda não ativou chega
ao mesmo lugar por "Não recebeu o código?", na tela de ativação, e recebe um
código de ativação novo (vale 14 dias). Na tela Licenças, "Criar" e "Novo código"
também mandam o e-mail. A mesma tela mostra os últimos avisos do Asaas e o que
o portal fez com cada um.

**Ligar.**
1. Resend: verifique o domínio do remetente e crie uma API key.
2. Asaas: em Integrações › Webhooks, crie um webhook com a URL
   `https://<portal>/api/asaas/webhook`, um token seu (o mesmo de
   `ASAAS_WEBHOOK_TOKEN`) e os eventos de cobrança. Crie também uma chave de API.
3. Ponha as variáveis nos Segredos do Replit e publique de novo.
4. Faça uma compra de teste no sandbox (`ASAAS_API_URL` do sandbox) antes de
   apontar para a conta de produção.
