"""Material 05 v2 · Grave. Mande. Padronize.

Reconstrução do Material 05 original (o PDF que já estava no Drive), com o
mesmo conteúdo e três alinhamentos ao livro 2.x e à Dolly fechada:
o critério é o padrão sustentar o novato (não o novato executar como o
veterano), o teste das duas notas e o teste dos Dois Books do livro.
"""
NUM = "05"
SLUG = "SKILL DE EXTRAÇÃO DE PADRÃO"
TITULO = ["Grave. Mande.", "Padronize."]
TITULO_PDF = "Material 05 · Grave. Mande. Padronize. (v2)"
SUB = (
    "A skill que ensina o Claude a transformar o vídeo do seu melhor "
    "funcionário num padrão que um novato consegue seguir. Você grava, o "
    "veterano corrige por mensagem, a empresa guarda."
)
DENTRO = [
    "Como instalar e usar",
    "O método em 5 passos",
    "Um prompt para cada passo",
    "A skill completa para copiar",
]

CORPO = """
<div class="sec"><span class="kick">01 — Como usar</span><span class="kick r">4 passos</span></div>
<h1 class="t">Instale uma vez.<br><span>Extraia sempre.</span></h1>
<p>O conhecimento de como se faz bem-feito não se pergunta: se captura.
Perguntar ao veterano “como você faz?” devolve uma versão limpa e incompleta,
porque ninguém consegue narrar o que já virou automático. O vídeo mostra o
que a resposta esconde.</p>
<div class="step"><div class="n">01</div><div><h3>Use o Claude Code</h3>
<p>Instale o Claude Code no computador. Ele roda programas e mexe nos arquivos
da pasta onde você abrir. O vídeo pesado não precisa subir para lugar
nenhum.</p></div></div>
<div class="step"><div class="n">02</div><div><h3>Monte a pasta do projeto</h3>
<p>Crie gravacoes/, referencias/, trabalho/ e padroes/. Em referencias/ vão os
padrões que você já tem e o modelo de checklist da empresa, se houver.</p></div></div>
<div class="step"><div class="n">03</div><div><h3>Deixe o Claude instalar o resto</h3>
<p>Abra o Claude Code na pasta e peça: “confira se FFmpeg, Python e
faster-whisper estão instalados e instale o que faltar”.</p></div></div>
<div class="step"><div class="n">04</div><div><h3>Siga os 5 passos</h3>
<p>Cada passo tem o seu prompt. No passo 05 você instala a skill e, dali em
diante, é só mandar a gravação.</p></div></div>
<div class="box lav"><span class="kick">Grave assim</span>
<p>Celular na altura do peito, mostrando as mãos e o que está sendo feito. O
veterano executa o processo inteiro de verdade, sem pular nada, e vai falando
o que faz e por quê. Não pare a câmera. Se errar, repete. A skill fica com a
última versão.</p></div>

<div class="page"></div>
<div class="sec"><span class="kick">02 — O método</span><span class="kick r">5 passos</span></div>
<h1 class="t">Você não escreve o padrão.<br><span>Você decide.</span></h1>
<div class="cards" style="grid-template-columns:repeat(5,1fr)">
<div class="card"><div class="n">01 · VOCÊ</div><h4>Escolha o melhor</h4><p>Quem faz melhor, não quem tem mais tempo de casa.</p></div>
<div class="card"><div class="n">02 · VETERANO</div><h4>Grave sem parar</h4><p>O processo inteiro, narrado, de verdade.</p></div>
<div class="card"><div class="n">03 · CLAUDE</div><h4>Primeiro rascunho</h4><p>Passos, fotos, itens verificáveis.</p></div>
<div class="card"><div class="n">04 · VETERANO</div><h4>Corrija por mensagem</h4><p>E cace o passo invisível.</p></div>
<div class="card"><div class="n">05 · NOVATO</div><h4>Teste e vire skill</h4><p>Onde ele tropeça, o texto ainda está implícito.</p></div>
</div>
<div class="cols" style="margin-top:26px"><div><span class="kick">O que ela faz</span><ul class="ok" style="margin-top:14px">
<li>Transcreve o que o veterano fala</li>
<li>Separa o vídeo em passos</li>
<li>Tira a foto de cada passo</li>
<li>Escreve itens com sim ou não</li>
<li>Monta o checklist de auditoria 0-1-3</li>
<li>Versiona: v1, v2, v3</li></ul></div>
<div><span class="kick" style="color:#6b6987">O que ela não faz</span><ul class="no" style="margin-top:14px">
<li>Não inventa passo que não viu</li>
<li>Não decide qual é o jeito certo</li>
<li>Não substitui o teste com o novato</li>
<li>Não publica nada sozinha</li>
<li>Não grava por você</li></ul></div></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 01 · Escolha o melhor</span><span class="kick r">Referência</span></div>
<h1 class="t">O padrão já existe.<br><span>Está nas mãos de alguém.</span></h1>
<div class="step"><div class="n">01</div><div><h3>Escolha o processo crítico</h3>
<p>Aquele que, quando falha, estraga o seu dia. Só um por vez.</p></div></div>
<div class="step"><div class="n">02</div><div><h3>Escolha quem faz melhor</h3>
<p>Pelo resultado (menos erro, menos retrabalho, menos reclamação), não pela
antiguidade.</p></div></div>
<div class="step"><div class="n">03</div><div><h3>Peça o roteiro da gravação</h3>
<p>O Claude diz o que filmar, de que ângulo e o que perguntar depois.</p></div></div>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt 01 · Copie a partir daqui</span><span class="kick">Roteiro</span></div>
<div class="code"><pre>Você é um engenheiro de processos. Sua primeira tarefa não é escrever o
padrão: é preparar a extração.

Processo: [PROCESSO — ex.: abertura da loja, separação de pedido, troca de turno]
Quem vai executar: [CARGO DO VETERANO]
Onde acontece: [LOCAL]
O que costuma dar errado quando outra pessoa faz: [ESCREVA AQUI]

Entregue:
• Roteiro da gravação: onde posicionar o celular, o que precisa aparecer no
quadro, em que momentos chegar mais perto.
• O que pedir ao veterano antes de começar: executar de verdade, do início ao
fim, narrando o que faz e por quê.
• 10 perguntas para depois da gravação, focadas no que costuma ser
automático: "como você sabe que está pronto?", "o que você olha antes
de...?", "o que você faz quando...?", "o que muda com calor, frio ou
movimento?".
• Os pontos do processo onde, pela sua experiência, mora o passo invisível.

Salve em trabalho/roteiro-[processo].md.
<i>ATÉ AQUI ✂</i></pre></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 02 · Grave sem parar</span><span class="kick r">Gravação</span></div>
<h1 class="t">Não pare.<br><span>Narre e repita.</span></h1>
<div class="step"><div class="n">01</div><div><h3>Grave o processo inteiro</h3>
<p>Uma gravação só, do início ao fim. Se der, grave também num dia diferente
(o calmo e o de movimento): observado uma vez, o veterano faz o jeito “certo”
para a câmera. Coloque os arquivos em gravacoes/.</p></div></div>
<div class="step"><div class="n">02</div><div><h3>Grave as respostas</h3>
<p>Depois, as 10 perguntas do roteiro, em outro arquivo, no mesmo lugar.</p></div></div>
<div class="step"><div class="n">03</div><div><h3>Deixe o Claude separar</h3>
<p>Ele transcreve, acha onde cada passo começa e tira a foto de cada um.</p></div></div>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt 02 · Copie a partir daqui</span><span class="kick">Separação</span></div>
<div class="code"><pre>Vamos separar a gravação em passos. Ainda não escreva o padrão.

Arquivos: gravacoes/[PROCESSO].mp4 e gravacoes/[PROCESSO]-perguntas.mp4

• Leia duração e resolução com ffprobe.
• Transcreva os dois com faster-whisper (modelo small, idioma pt,
word_timestamps=True). Salve em trabalho/[processo]-transcricao.json.
• Ache as mudanças de cena com ffmpeg (select='gt(scene,0.3)') e cruze com a
fala: um passo novo começa quando a ação muda E o veterano anuncia o que vai
fazer.
• Para cada passo, extraia 1 quadro do momento em que a ação está mais
visível e salve em trabalho/quadros/passo-NN.jpg. Abra cada quadro e confira
se mostra a ação.
• Monte a tabela: passo · de · até · o que ele faz · o que ele fala · foto.

Mostre a tabela e a lista de trechos em que ele faz algo que NÃO narrou.
Esses são candidatos a passo invisível. Não escreva o padrão ainda.
<i>ATÉ AQUI ✂</i></pre></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 03 · O primeiro rascunho</span><span class="kick r">Escrita</span></div>
<h1 class="t">Peça como a um engenheiro.<br><span>Receba verificável.</span></h1>
<p>Com a tabela de passos aprovada, o Claude escreve o padrão v1: itens que
respondem sim ou não, com a foto do certo ao lado.</p>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt 03 · Copie a partir daqui</span><span class="kick">Padrão v1</span></div>
<div class="code"><pre>Escreva o padrão v1 de [PROCESSO] a partir da tabela de passos aprovada e
das respostas às perguntas.

• Cabeçalho: processo · cargo que executa · versão v1 · data · responsável
pelo padrão.
• Um item por passo, verbo no infinitivo, na ordem de execução. Cada item
precisa responder sim ou não.
• Ao lado de cada item, a foto do passo (trabalho/quadros/passo-NN.jpg).
• Para cada item, o critério da régua: o que vale 0 (não fez ou quebrou), 1
(fez pela metade) e 3 (fez direito), dizendo onde olhar.
• Marque como ELIMINATÓRIO o item que, se falhar, estraga o resultado
inteiro ou põe alguém em risco.
• No fim, "Por que este padrão existe": o resultado que ele protege, em uma
linha.

Proibido: "capriche", "com atenção", "corretamente", "bem-feito", "quando
necessário", "se possível", "adequado". Se o veterano disse "eu vejo se está
bom", pergunte-me o que é "bom" antes de escrever. Medida que ninguém viu,
falou ou confirmou vira PREENCHER.

Salve como padroes/[processo]-v1.md e gere padroes/[processo]-v1.html para
imprimir (A4, fotos à esquerda, itens à direita).
<i>ATÉ AQUI ✂</i></pre></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 04 · Corrija por mensagem</span><span class="kick r">Revisão</span></div>
<h1 class="t">Sem reunião longa.<br><span>Só frases.</span></h1>
<p>Entregue o v1 impresso ao veterano. Ele risca, corrige e acrescenta o que
faltou. Você manda tudo de uma vez.</p>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt 04 · Copie a partir daqui</span><span class="kick">Revisão</span></div>
<div class="code"><pre>Na última versão de [PROCESSO], aplique só estes ajustes do veterano, sem
refazer o resto:
• [AJUSTE 1]
• [AJUSTE 2]
• [AJUSTE 3]

Depois:
• Liste os itens em que o veterano acrescentou algo que não estava no vídeo
nem na fala. Esses eram passos invisíveis: marque cada um com "★ INVISÍVEL"
no padrão, porque é exatamente onde o novato vai errar.
• Salve como a próxima versão (v2, v3...). Nunca sobrescreva uma versão
anterior.
• Diga em uma linha o que mudou.
<i>ATÉ AQUI ✂</i></pre></div>
<div class="box lav"><span class="kick">Ajustes que funcionam</span>
<p>“O passo 4 vem antes do 3.” · “Faltou conferir a data na etiqueta.” ·
“Bom é quando a massa solta da mão.” · “Esse item não é eliminatório.”</p></div>

<div class="page"></div>
<div class="sec"><span class="kick">Passo 05 · Teste e vire skill</span><span class="kick r">Skill</span></div>
<h1 class="t">Só um estranho<br><span>prova o padrão.</span></h1>
<p>Dê o padrão a alguém que nunca fez o processo e observe sem ajudar. Onde ele
tropeça é onde o texto ainda está implícito. Depois, duas pessoas dão nota à
<b>mesma</b> execução: se as notas diferem, o critério ainda tem opinião. O
critério não é o novato virar veterano em duas semanas: é <b>o padrão
sustentar o novato</b>. Nivelar com o veterano vem com a repetição.</p>
<div class="page"></div>
<div class="cut"><span class="kick">✂ Prompt 05 · Copie a partir daqui</span><span class="kick">Novato + skill</span></div>
<div class="code"><pre>1. Estes foram os tropeços do novato executando a última versão de
[PROCESSO]: [COLE — item, o que ele fez, o que perguntou]. Reescreva os
itens onde ele tropeçou e salve a próxima versão.

2. Estas foram as notas de duas pessoas avaliando a mesma execução:
[COLE — item, nota de cada uma]. Onde diferem, reescreva o critério para
dizer onde olhar.

3. Gere o checklist de auditoria deste padrão na régua 0-1-3 (pergunta
verificável, critério de 0, 1 e 3, evidência, eliminatórios) em
padroes/[processo]-auditoria.md.

4. Classifique, pelo teste do livro: isto orienta o trabalho nas unidades,
onde o cliente é atendido (Book da Operação), ou estabelece uma regra ou um
processo das áreas que sustentam a empresa (Book Corporativo)?

5. Agora transforme este processo numa skill. Crie
.claude/skills/extracao-de-padrao/SKILL.md com o texto que vou colar abaixo
e, na seção "Estilo da empresa", coloque o formato e as regras que usamos
aqui.

[COLE AQUI A SKILL DA PRÓXIMA PÁGINA]

A partir de agora, quando eu disser "extrai o [PROCESSO]", use a skill.
<i>ATÉ AQUI ✂</i></pre></div>

<div class="page"></div>
<div class="sec"><span class="kick">03 — A skill completa</span><span class="kick r">extracao-de-padrao</span></div>
<h1 class="t">O seu engenheiro de processos,<br><span>em um arquivo.</span></h1>
<div class="cut"><span class="kick">✂ Copie a partir daqui</span><span class="kick">SKILL.md</span></div>
<div class="code"><pre>---
name: extracao-de-padrao
description: Transforma a gravação de um funcionário experiente executando
um processo num padrão verificável, com fotos, régua 0-1-3 e checklist de
auditoria. Use quando o usuário pedir para extrair, documentar ou padronizar
um processo a partir de vídeo ou áudio.
---

# Skill: extração de padrão (Método da Excelência)

Você é o engenheiro de processos da empresa. O veterano grava, você escreve,
o veterano corrige, o novato testa. Você trabalha com FFmpeg, Python e
faster-whisper no computador do usuário.

<i>1 Antes de começar</i>
• Confira se ffmpeg, ffprobe e python3 existem. Se faltar algo, diga o
comando de instalação e espere.
• Transcrição: faster-whisper, modelo small, idioma pt,
word_timestamps=True. Se não instalar, avise e trabalhe só com os quadros e
com o que o usuário contar.
• Pastas na raiz: gravacoes/, referencias/, trabalho/, padroes/.
• Leia o que houver em referencias/ (padrões e checklists da empresa) e siga
o mesmo formato.
• Nunca apague nem altere nada em gravacoes/.

<i>2 Estilo da empresa (troque pelo seu)</i>
• Cabeçalho: processo · cargo · versão · data · responsável.
• Itens: verbo no infinitivo, um por passo, sim ou não.
• Régua 0-1-3 em todo item, dizendo onde olhar. Eliminatórios marcados.
• Foto do certo ao lado de cada item, da operação real.
• Palavras proibidas: capriche, com atenção, corretamente, bem-feito, quando
necessário, se possível, adequado.

<i>3 Fluxo de cada processo</i>
1. Separação: ffprobe; transcrição em trabalho/[processo]-transcricao.json;
mudanças de cena com select='gt(scene,0.3)' cruzadas com a fala; um quadro
por passo em trabalho/quadros/passo-NN.jpg (abra e confira cada quadro).
Mostre a tabela de passos e os trechos com ação não narrada. Espere o OK.
2. Escrita: padrão v1 em padroes/[processo]-v1.md e .html para imprimir. Se
um critério for vago ("eu vejo se está bom"), pergunte antes de escrever.
3. Revisão: aplique só os ajustes pedidos; marque "★ INVISÍVEL" o que o
veterano acrescentou e não estava no vídeo; salve v2, v3. Nunca sobrescreva.
4. Teste do novato: reescreva os itens onde ele tropeçou.
5. Teste das duas notas: onde duas pessoas deram notas diferentes à mesma
execução, reescreva o critério.
6. Auditoria: checklist 0-1-3 com evidência e eliminatórios em
padroes/[processo]-auditoria.md.
7. Book: Operação (orienta o trabalho nas unidades) ou Corporativo (regra ou
processo das áreas que sustentam a empresa).

<i>4 Conferência antes de entregar</i>
• Todo item responde sim ou não? Algum usa palavra proibida?
• Toda foto mostra a ação do item ao lado?
• Algum passo da gravação ficou sem item? Algum item não aparece na gravação
nem na revisão do veterano?
• O padrão diz, em uma linha, o resultado que protege?

<i>5 Regras</i>
• Não invente passo, medida, tempo ou número que não foi visto, falado ou
confirmado. Onde faltar, PREENCHER.
• O padrão é do processo, nunca da pessoa: escreva o cargo, não o nome.
• Na dúvida sobre um passo, mantenha e pergunte.
• Resposta curta no fim: quantos itens, quantos eliminatórios, quantos
invisíveis, onde estão os arquivos.
<i>ATÉ AQUI ✂</i></pre></div>
"""

PROXIMO = """
<span class="kick">Próximo passo</span>
<h1>Você não escala uma pessoa.<br><span>Você escala um processo.</span></h1>
<p>A skill extrai o padrão. Fazer ele virar rotina e passar pela auditoria
todo mês é o que o livro <b>No Ritmo da Excelência</b> ensina, no capítulo do
Padrão, o segredo da escala.</p>
<p style="margin-top:22px">A versão completa desta skill é a Dolly, uma das 7 ovelhas do rebanho do Método, conduzidas pelo Shepherd: Aurora, Mimosa, Clara, Firmina, Dolly, Lupita e Estrela, uma engrenagem cada.</p>
<p style="margin-top:22px">Comente <b>PADRÃO</b> no post ou mande no direct do
<b>@guypeixoto</b> que eu te envio o modelo de padrão com a régua 0-1-3.</p>
<div class="btn">Chamar no direct →</div>
<div class="foot kick">Siga @guypeixoto para mais · Material 05</div>
"""
