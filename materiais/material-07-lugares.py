"""Material 07 v2 · Um padrão, todos os lugares.

Reconstrução do Material 07 original (o PDF que já estava no Drive), com o
mesmo conteúdo e os alinhamentos ao livro 2.x e à Dolly fechada: o checklist
do turno carrega o critério inteiro de cada item (nunca um "fez?" no lugar
do critério), os dois testes do padrão (o do novato e o das duas notas), a
linha do rebanho e a palavra-chave CARTAZ, que bate com o que se entrega.
"""
NUM = "07"
SLUG = "UM PADRÃO, TODOS OS LUGARES"
TITULO = ["Um padrão,", "todos os lugares."]
TITULO_PDF = "Material 07 · Um padrão, todos os lugares. (v2)"
SUB = (
    "Guia passo a passo para escrever o padrão uma vez e o Claude entregar "
    "em cada lugar onde a equipe lê: no ponto de execução, no grupo do turno, "
    "no treinamento e na auditoria."
)
DENTRO = [
    "O padrão-mãe",
    "Os 7 lugares",
    "O prompt básico e as fotos",
    "O vídeo e a nova versão",
]

CSS_EXTRA = ".code pre{font-size:14px;line-height:1.5}"

CORPO = """
<div class="sec"><span class="kick">Neste guia</span><span class="kick r">2 partes · 20 minutos</span></div>
<h1 class="t">Padrão que mora numa pasta<br><span>não é padrão.</span></h1>
<p>O padrão vira burocracia empoeirada quando fica escrito em um lugar só,
longe de quem executa. Ele precisa estar onde a tarefa acontece, no formato
que cada momento pede, e dizer sempre a mesma coisa.</p>
<div class="metrics"><div><strong>1</strong><span>padrão-mãe, a fonte da verdade</span></div>
<div><strong>7</strong><span>lugares onde a equipe lê</span></div>
<div><strong>0</strong><span>versões diferentes circulando</span></div></div>
<div class="cols" style="margin-top:26px"><div><span class="kick">Parte 1 · O motor</span>
<p>O padrão-mãe: um arquivo, uma versão, um responsável. Tudo nasce dele.</p></div>
<div><span class="kick">Parte 2 · A distribuição</span>
<p>O Claude transforma o padrão-mãe em cada formato, sem mudar o conteúdo.</p></div></div>

<div class="page"></div>
<div class="sec"><span class="kick">Parte 1 · O padrão-mãe</span><span class="kick r">A fonte da verdade</span></div>
<h1 class="t">Um arquivo. Uma versão.<br><span>Um dono.</span></h1>
<div class="step"><div class="n">01</div><div><h3>Itens verificáveis</h3>
<p>Cada passo responde sim ou não, com o critério de 0, 1 e 3, e passa nos
dois testes: o do novato e o das duas notas. Se ainda não tem, use o
Material 05 para extrair.</p></div></div>
<div class="step"><div class="n">02</div><div><h3>Cabeçalho completo</h3>
<p>Processo, cargo que executa, versão, data e responsável. Sem versão, você
não sabe qual cartaz está vencido.</p></div></div>
<div class="step"><div class="n">03</div><div><h3>Guardado num lugar só</h3>
<p>No projeto do Claude “Padrões” e no Book da Operação. Os outros formatos
são cópias; o padrão-mãe é o original.</p></div></div>


<div class="page"></div>
<div class="sec"><span class="kick">Parte 2 · Os 7 lugares</span><span class="kick r">Mesmo conteúdo, formato certo</span></div>
<h1 class="t">Onde a equipe<br><span>de fato lê.</span></h1>
<table>
<tr><th></th><th>Lugar</th><th>O que vai nele</th></tr>
<tr><td>01</td><td>Cartaz no ponto de execução</td><td>Os passos em uma folha, letra grande, com a foto do certo. Onde as mãos estão trabalhando.</td></tr>
<tr><td>02</td><td>Checklist do turno</td><td>Cada item com o critério inteiro do padrão-mãe, para marcar sim ou não, com espaço para a evidência e a assinatura.</td></tr>
<tr><td>03</td><td>Mensagem para o grupo</td><td>Até 8 linhas: o porquê, os 3 passos que mais falham e onde está o cartaz.</td></tr>
<tr><td>04</td><td>Treinamento de 5 minutos</td><td>Roteiro para o líder apresentar na diária: demonstração, erro comum, pergunta.</td></tr>
<tr><td>05</td><td>Teste do novato</td><td>5 perguntas para conferir se a pessoa entendeu antes de executar sozinha.</td></tr>
<tr><td>06</td><td>Checklist de auditoria</td><td>Os itens na régua 0-1-3, com a evidência exigida e os eliminatórios.</td></tr>
<tr><td>07</td><td>Rotina que sustenta</td><td>Se o padrão exige uma tarefa recorrente, ela no Modelo de Rotina: cargo, dia, horário e prova.</td></tr>
</table>


<div class="page"></div>
<div class="sec"><span class="kick">Passo 1 · O prompt básico</span><span class="kick r">Tudo na mesma conversa</span></div>
<h1 class="t">Um pedido.<br><span>Sete formatos.</span></h1>
<p>Com o padrão-mãe nos arquivos do projeto, você não precisa reescrever nada
à mão. Tudo acontece dentro da conversa.</p>
<div class="box lav"><span class="kick">A regra que evita a bagunça</span>
<p>Nenhum formato muda o conteúdo. Se alguém quer mudar um passo no cartaz, a
mudança vai para o padrão-mãe, sobe a versão, e todos os formatos são gerados
de novo.</p></div>
<div class="box"><span class="kick">O erro mais comum no checklist do turno</span>
<p>Encurtar o item até sobrar só “fez?”. O padrão diz “luva térmica nas
duas mãos”; o checklist pergunta “usou luva térmica?”. O padeiro com a luva
numa mão só marca sim, e a queimadura fica a um turno de distância. O
checklist do turno leva o critério inteiro.</p></div>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt · Copie a partir daqui</span><span class="kick">Distribuição</span></div>
<div class="code"><pre>Este é o padrão-mãe de [PROCESSO], versão [vN]: [COLE OU USE O ARQUIVO DO PROJETO].

Gere os 7 formatos, sem mudar o conteúdo de nenhum passo:
1. Cartaz para o ponto de execução: título, os passos numerados em frases
de até 8 palavras, espaço para a foto de cada passo, rodapé com versão e
data. Em HTML para imprimir em A4, letra grande.
2. Checklist do turno: cada item com o critério inteiro do padrão-mãe (não
encurte para "fez?"), para marcar sim ou não, coluna de evidência,
assinatura e data.
3. Mensagem para o grupo da equipe: até 8 linhas, começando pelo porquê,
depois os 3 passos que mais falham. Tom de parceria.
4. Roteiro de treinamento de 5 minutos para o líder apresentar na reunião
diária: demonstrar, mostrar o erro comum, perguntar.
5. Teste do novato: 5 perguntas, cada uma com a resposta certa e o erro mais
provável.
6. Checklist de auditoria na régua 0-1-3, com evidência e eliminatórios.
7. Se o padrão exigir tarefa recorrente: a rotina no Modelo de Rotina
(cargo, dia, horário, evidência, quem confere).

Regras: o cargo, nunca o nome. Nenhuma palavra vaga ("capriche", "com
atenção", "corretamente", "bem-feito", "adequado"). Se dois formatos
parecerem contraditórios, pare e me avise. Todos levam a mesma versão no
rodapé.
<i>ATÉ AQUI ✂</i></pre></div>
<div class="box lav"><span class="kick">Depois, você pode pedir</span>
<p>A versão do cartaz em espanhol para o turno que precisa, o checklist em
formato de planilha, ou só a mensagem do grupo de novo, mais curta. Tudo na
mesma conversa.</p></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 2 · As fotos do certo</span><span class="kick r">A parte que ninguém explica</span></div>
<h1 class="t">O Claude não mostra<br><span>o que não tem.</span></h1>
<p>Um cartaz sem a foto do certo vira texto que ninguém lê. A foto precisa
existir antes de você pedir o cartaz.</p>
<div class="step"><div class="n">01</div><div><h3>Fotografe o certo</h3>
<p>Cada passo crítico, do jeito que o padrão exige: a vitrine arrumada, a
etiqueta no lugar, o pedido conferido. Celular na vertical, luz de frente,
fundo limpo.</p></div></div>
<div class="step"><div class="n">02</div><div><h3>Fotografe também o errado</h3>
<p>Os dois erros mais comuns. A diferença lado a lado ensina mais do que um
parágrafo.</p></div></div>
<div class="step"><div class="n">03</div><div><h3>Anexe na conversa</h3>
<p>Com o nome do passo em cada foto (passo-03-certo.jpg). Ele encaixa cada
foto no item certo do cartaz e do checklist.</p></div></div>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt · Copie a partir daqui</span><span class="kick">Fotos</span></div>
<div class="code"><pre>Anexei as fotos dos passos do padrão de [PROCESSO], com o nome do passo em
cada arquivo. Abra cada uma e confira se ela mostra o que o item pede. Monte
o cartaz com a foto do certo ao lado de cada passo e, nos 2 passos que mais
falham, a foto do errado ao lado, com um ✕. Se alguma foto não mostra o
item, me diga qual e por quê, e não use.
<i>ATÉ AQUI ✂</i></pre></div>
<div class="box"><span class="kick">Isso não funciona</span>
<p>Foto de banco de imagem ou gerada por IA no lugar da sua operação. O
cartaz precisa mostrar o seu balcão, a sua etiqueta, o seu jeito. É o que faz
o novato reconhecer o certo na hora.</p></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 3 · Vídeo curto</span><span class="kick r">Sem passos extras</span></div>
<h1 class="t">O treinamento<br><span>em 60 segundos.</span></h1>
<p>O mesmo padrão vira um vídeo vertical que o veterano grava no celular e
que fica fixado no grupo. Quem entra na equipe assiste antes do primeiro
turno.</p>
<div class="box lav"><span class="kick">O que você precisa saber</span>
<p>Vertical, de até 60 segundos, gravado no lugar real. Sem música e sem
efeito: é instrução, não propaganda. Se o padrão mudar, o vídeo é gravado de
novo junto com os outros formatos.</p></div>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt · Copie a partir daqui</span><span class="kick">Vídeo</span></div>
<div class="code"><pre>Escreva o roteiro de um vídeo vertical de até 60 segundos sobre o padrão de
[PROCESSO], para o [CARGO DO VETERANO] gravar no celular.

• Abertura (até 5 s): o resultado que o padrão protege, numa frase.
• Os passos, um por cena: o que mostrar na câmera e o que falar, em frases
curtas.
• Os 2 erros mais comuns, mostrados.
• Fechamento: onde está o cartaz e quem procurar em caso de dúvida (o
cargo).

Inclua o texto que aparece na tela em cada cena (até 6 palavras) e a versão
do padrão no último quadro.
<i>ATÉ AQUI ✂</i></pre></div>


<div class="page"></div>
<div class="sec"><span class="kick">Passo 4 · Quando o padrão muda</span><span class="kick r">Nenhuma versão velha</span></div>
<h1 class="t">Mudou um passo?<br><span>Mudam os sete lugares.</span></h1>
<p>O pior padrão é o que existe em duas versões: o cartaz diz uma coisa, o
grupo diz outra, a auditoria cobra uma terceira. A troca acontece toda de uma
vez.</p>
<div class="cut"><span class="kick">✂ Prompt · Copie a partir daqui</span><span class="kick">Nova versão</span></div>
<div class="code"><pre>O padrão de [PROCESSO] mudou: [O QUE MUDOU E POR QUÊ].

1. Atualize o padrão-mãe para a próxima versão, mudando só os itens
afetados, e marque o que mudou.
2. Gere de novo os 7 formatos com a nova versão no rodapé.
3. Escreva a mensagem "o que mudou" para o grupo: até 5 linhas, o passo
antigo × o passo novo e o porquê.
4. Monte a lista de recolhimento: onde estão os cartazes e checklists da
versão anterior e quem (cargo) troca cada um, até quando.
5. Diga quais itens da auditoria mudaram, para a próxima auditoria já cobrar
a versão nova.
<i>ATÉ AQUI ✂</i></pre></div>

<div class="page"></div>
<div class="sec"><span class="kick">Checklist final</span><span class="kick r">Marque o que já está no lugar</span></div>
<h1 class="t">O padrão está vivo<br><span>quando está em todo lugar.</span></h1>
<ul class="ok">
<li>Padrão-mãe com itens verificáveis, versão, data e responsável</li>
<li>Aprovado nos dois testes: o novato segue sem ajuda e duas pessoas dão a mesma nota</li>
<li>Guardado num lugar só (projeto “Padrões” e Book da Operação)</li>
<li>Cartaz com a foto do certo no ponto de execução</li>
<li>Checklist do turno em uso, com o critério inteiro e a evidência</li>
<li>Mensagem no grupo e vídeo de 60 segundos fixado</li>
<li>Teste do novato aplicado a quem entrou depois do padrão</li>
<li>Checklist de auditoria 0-1-3 na mesma versão</li>
<li>Rotina que sustenta o padrão, com cargo, dia e prova</li>
<li>Nenhum cartaz ou checklist de versão anterior circulando</li>
</ul>
"""

PROXIMO = """
<span class="kick">Próximo passo</span>
<h1>O Claude distribui o padrão.<br><span>A auditoria garante que ele vive.</span></h1>
<p>Escrever, distribuir, sustentar com rotina e verificar com auditoria: é o
encaixe entre as engrenagens que mantém o padrão vivo. O método inteiro está
no livro <b>No Ritmo da Excelência</b>.</p>
<p style="margin-top:22px">Quem escreve e distribui o padrão no rebanho do Método é a Dolly, uma das 7 ovelhas conduzidas pelo Shepherd: Aurora, Mimosa, Clara, Firmina, Dolly, Lupita e Estrela, uma engrenagem cada.</p>
<p style="margin-top:22px">Comente <b>CARTAZ</b> no post ou mande no direct do
<b>@guypeixoto</b> que eu te envio o modelo do cartaz e do checklist do turno.</p>
<div class="btn">Chamar no direct →</div>
<div class="foot kick">Siga @guypeixoto para mais · Material 07</div>
"""
