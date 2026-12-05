"""Gera os modelos em branco prometidos nos materiais grátis, como .xlsx.

Cada modelo sai da skill fechada da ovelha correspondente, com as mesmas
colunas. Os .xlsx sobem para a pasta "Modelos" do Drive, convertidos em
planilhas Google.

Uso: python3 modelos/gerar_modelos.py <pasta-de-saida>
"""
import sys
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

FONTE = "Arial"
ROXO = "4B2A7B"
ENTRADA = PatternFill("solid", fgColor="FFF7D6")  # célula para preencher
CONTA = PatternFill("solid", fgColor="EDEDED")  # célula com fórmula
CAB = PatternFill("solid", fgColor=ROXO)
FINA = Side(style="thin", color="C8C8C8")
BORDA = Border(left=FINA, right=FINA, top=FINA, bottom=FINA)
DATA = "dd/mm/yyyy"
PCT = "0.0%"

ASSINATURA = "Método da Excelência · No Ritmo da Excelência · @guypeixoto"
LEGENDA = ("Amarelo: você preenche. Cinza: fórmula, não digite por cima. "
           "A linha em itálico é um exemplo da Padaria Trigo Bom (caso "
           "inventado): apague antes de usar.")


def f(bold=False, size=10, color="000000", italic=False):
    return Font(name=FONTE, bold=bold, size=size, color=color, italic=italic)


def topo(ws, titulo, sub, material):
    ws["A1"] = titulo
    ws["A1"].font = f(True, 14, ROXO)
    ws["A2"] = sub
    ws["A2"].font = f(size=10, color="444444")
    ws["A3"] = LEGENDA
    ws["A3"].font = f(size=9, color="666666", italic=True)
    ws["A4"] = f"{material} · {ASSINATURA}"
    ws["A4"].font = f(size=9, color="666666")


def cabecalho(ws, linha, nomes, larguras):
    for i, (nome, larg) in enumerate(zip(nomes, larguras), start=1):
        c = ws.cell(row=linha, column=i, value=nome)
        c.font = f(True, 10, "FFFFFF")
        c.fill = CAB
        c.alignment = Alignment(wrap_text=True, vertical="center")
        c.border = BORDA
        ws.column_dimensions[get_column_letter(i)].width = larg
    ws.row_dimensions[linha].height = 32
    ws.freeze_panes = ws.cell(row=linha + 1, column=1)


def linhas(ws, ini, fim, ncols, formulas=None, formatos=None, exemplo=None):
    """Preenche as linhas ini..fim. formulas: {col: lambda r: "=..."}."""
    formulas = formulas or {}
    formatos = formatos or {}
    for r in range(ini, fim + 1):
        for col in range(1, ncols + 1):
            c = ws.cell(row=r, column=col)
            c.border = BORDA
            c.alignment = Alignment(wrap_text=True, vertical="top")
            if col in formulas:
                c.value = formulas[col](r)
                c.fill = CONTA
                c.font = f()
            else:
                c.fill = ENTRADA
                c.font = f()
            if col in formatos:
                c.number_format = formatos[col]
    if exemplo:
        for col, v in exemplo.items():
            c = ws.cell(row=ini, column=col)
            if col not in formulas:
                c.value = v
        for col in range(1, ncols + 1):
            ws.cell(row=ini, column=col).font = f(italic=True, color="555555")


def lista(ws, opcoes, intervalo):
    dv = DataValidation(type="list", formula1='"' + ",".join(opcoes) + '"',
                        allow_blank=True)
    dv.add(intervalo)
    ws.add_data_validation(dv)


def rotulo(ws, cel, texto, valor=None, fmt=None, formula=False):
    ws[cel] = texto
    ws[cel].font = f(True)
    alvo = ws.cell(row=ws[cel].row, column=ws[cel].column + 1)
    if valor is not None:
        alvo.value = valor
    alvo.fill = CONTA if formula else ENTRADA
    alvo.border = BORDA
    alvo.font = f(bold=formula)
    if fmt:
        alvo.number_format = fmt
    return alvo


# ---------------------------------------------------------------- 08 Mimosa
def mapa_cadeiras(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Cadeiras"
    topo(ws, "Mapa das cadeiras",
         "O mapa é das cadeiras, não das pessoas. Uma cadeira, uma missão, "
         "uma pessoa que responde por ela.", "Material 08 · Mimosa · Equipe")
    L0, FIM = 6, 60
    cabecalho(ws, L0, ["Cadeira", "Missão (uma linha)",
                       "Responsabilidades (3 a 5)", "Quem ocupa",
                       "Quem cobre na folga", "Responde a",
                       "Cadeiras desta pessoa", "Alerta"],
              [24, 44, 44, 16, 16, 18, 12, 30])
    rng = f"$D${L0 + 1}:$D${FIM}"
    linhas(ws, L0 + 1, FIM, 8, formulas={
        7: lambda r: f'=IF(D{r}="","",COUNTIF({rng},D{r}))',
        8: lambda r: (f'=IF(A{r}="","",IF(D{r}="","SEM DONO: luz vermelha",'
                      f'IF(E{r}="","Sem cobertura na folga",'
                      f'IF(G{r}>1,"Mesma pessoa em "&G{r}&" cadeiras",""))))'),
    }, exemplo={1: "Confeiteira",
                2: "Garantir confeitaria na vitrine e encomendas de bolo "
                   "prontas no horário",
                3: "Produção de confeitaria · bolos de encomenda · etiqueta "
                   "de data", 4: "Carla", 5: "", 6: "Gerente de loja"})

    p = wb.create_sheet("Processos críticos")
    topo(p, "Processos críticos e a cadeira dona",
         "Cada processo crítico tem uma cadeira dona. \"O time cuida\" e "
         "\"todo mundo é responsável\" não valem.",
         "Material 08 · Mimosa · Equipe")
    cabecalho(p, L0, ["Processo crítico", "Cadeira dona",
                      "Quem se senta nela hoje", "Alerta"], [40, 28, 24, 34])
    linhas(p, L0 + 1, 40, 4, formulas={
        3: lambda r: (f'=IF(B{r}="","",IFERROR(INDEX(Cadeiras!$D$7:$D$60,'
                      f'MATCH(B{r},Cadeiras!$A$7:$A$60,0)),"cadeira fora do mapa"))'),
        4: lambda r: (f'=IF(A{r}="","",IF(B{r}="","SEM DONO: luz vermelha",'
                      f'IF(C{r}="cadeira fora do mapa","Cadeira fora do mapa",'
                      f'IF(C{r}="","Cadeira sem ninguém sentado",""))))'),
    }, exemplo={1: "Bolos de encomenda", 2: "Confeiteira"})

    d = wb.create_sheet("Doenças")
    topo(d, "As três doenças da dependência",
         "Herói sobrecarregado, área órfã, responsabilidade duplicada. Para "
         "cada achado, a evidência e uma ação com dono, prazo e prova.",
         "Material 08 · Mimosa · Equipe")
    cabecalho(d, L0, ["Doença", "Evidência (o que mostra)", "Ação",
                      "Dono (uma pessoa)", "Prazo", "Prova de conclusão",
                      "Vai para"], [24, 40, 40, 16, 12, 30, 18])
    linhas(d, L0 + 1, 30, 7, formatos={5: DATA}, exemplo={
        1: "Área órfã", 2: "A confeitaria não tem quem cubra a folga da Carla",
        3: "Treinar o Diego na produção da vitrine e nos bolos de encomenda",
        4: "Marina", 6: "Diego produz a vitrine de um sábado sozinho, "
        "conferido pela Marina", 7: "Ações (Firmina)"})
    lista(d, ["Herói sobrecarregado", "Área órfã",
              "Responsabilidade duplicada"], "A7:A30")
    lista(d, ["Ações (Firmina)", "Padrão (Dolly)"], "G7:G30")

    r = wb.create_sheet("Resumo", 0)
    topo(r, "Mapa das cadeiras · resumo",
         "Ausência de dono nunca é neutra: é luz vermelha.",
         "Material 08 · Mimosa · Equipe")
    r.column_dimensions["A"].width = 44
    r.column_dimensions["B"].width = 14
    rotulo(r, "A6", "Empresa")
    rotulo(r, "A7", "Data do mapa", fmt=DATA)
    rotulo(r, "A9", "Cadeiras no mapa", "=COUNTA(Cadeiras!A7:A60)",
           formula=True)
    rotulo(r, "A10", "Cadeiras sem ninguém sentado",
           '=COUNTIF(Cadeiras!H7:H60,"SEM DONO*")', formula=True)
    rotulo(r, "A11", "Cadeiras sem cobertura na folga",
           '=COUNTIF(Cadeiras!H7:H60,"Sem cobertura*")', formula=True)
    rotulo(r, "A12", "Pessoas sentadas em mais de uma cadeira (linhas)",
           '=COUNTIF(Cadeiras!G7:G60,">1")', formula=True)
    rotulo(r, "A13", "Processos críticos listados",
           '=COUNTA(\'Processos críticos\'!A7:A40)', formula=True)
    rotulo(r, "A14", "Processos críticos sem dono",
           '=COUNTIF(\'Processos críticos\'!D7:D40,"SEM DONO*")', formula=True)
    rotulo(r, "A15", "Doenças com ação",
           '=COUNTA(Doenças!C7:C30)', formula=True)
    wb.save(saida / "modelo-08-mapa-das-cadeiras.xlsx")


# ----------------------------------------------------------------- 09 Clara
TEMAS = ["atendimento", "tempo", "qualidade", "preço", "ambiente", "limpeza",
         "encomenda"]


def voz_cliente(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Registro"
    topo(ws, "Registro da voz do cliente",
         "Toda manifestação, venha de onde vier, entra num lugar só. "
         "Nenhuma reclamação que pede ação fica sem dono.",
         "Material 09 · Clara · Cliente")
    L0, FIM = 6, 200
    cols = ["Data", "Canal", "Unidade", "Tipo",
            "O que o cliente disse (nas palavras dele)", "Tema",
            "Contato (se deixou)", "Pede ação?", "Dono", "Prazo",
            "O que foi feito", "Retorno ao cliente (data)",
            "O cliente respondeu?", "Dias até o retorno", "Alerta"]
    cabecalho(ws, L0, cols, [11, 13, 12, 12, 44, 13, 16, 9, 14, 11, 36, 13,
                             13, 10, 24])
    linhas(ws, L0 + 1, FIM, len(cols), formulas={
        14: lambda r: f'=IF(OR(A{r}="",L{r}=""),"",L{r}-A{r})',
        15: lambda r: (f'=IF(A{r}="","",IF(AND(H{r}="Sim",I{r}=""),'
                       f'"Pede ação e está sem dono",IF(AND(D{r}="Reclamação",'
                       f'G{r}<>"",L{r}=""),"Falta o retorno","")))'),
    }, formatos={1: DATA, 10: DATA, 12: DATA}, exemplo={
        1: date(2027, 2, 12), 2: "Tablet do caixa", 3: "Loja",
        4: "Reclamação",
        5: "Fila enorme no caixa às 18h, desisti do pão", 6: "tempo",
        7: "WhatsApp", 8: "Sim", 9: "Marina", 10: date(2027, 2, 13),
        12: date(2027, 2, 13),
        11: "Segundo caixa aberto das 17h30 às 19h; cliente avisado",
        13: "Sim"})
    lista(ws, ["Reclamação", "Elogio", "Sugestão"], f"D7:D{FIM}")
    lista(ws, TEMAS, f"F7:F{FIM}")
    lista(ws, ["Sim", "Não"], f"H7:H{FIM}")
    lista(ws, ["Sim", "Não", "Sem resposta"], f"M7:M{FIM}")

    c = wb.create_sheet("Canais")
    topo(c, "Canais, donos e horário de conferência",
         "Todo canal tem dono e horário de conferência, inclusive no fim de "
         "semana. Canal sem dono é onde o urgente espera dias.",
         "Material 09 · Clara · Cliente")
    cabecalho(c, L0, ["Canal", "Dono (uma pessoa)", "Horário de conferência",
                      "Quem confere no fim de semana"], [26, 20, 26, 26])
    linhas(c, L0 + 1, 20, 4, exemplo={1: "Tablet do caixa", 2: "Marina",
                                       3: "Todo dia, 9h e 19h30",
                                       4: "Paulo"})

    s = wb.create_sheet("Ritual semanal")
    topo(s, "Ritual semanal · 15 minutos",
         "Conte o que se repete, em proporção ao volume. Os dois ou três "
         "temas do topo ganham a falha de sistema e uma ação.",
         "Material 09 · Clara · Cliente")
    s.column_dimensions["A"].width = 30
    for col in "BCDEF":
        s.column_dimensions[col].width = 16
    rotulo(s, "A6", "Início da semana", fmt=DATA)
    rotulo(s, "A7", "Fim da semana", "=IF(B6=\"\",\"\",B6+6)", fmt=DATA,
           formula=True)
    rotulo(s, "A8", "Atendimentos na semana (cupons)")
    cabecalho(s, 10, ["Tema", "Reclamações", "Por 1.000 atendimentos",
                      "Elogios", "Reclamações com contato",
                      "Com retorno"], [30, 14, 16, 12, 16, 14])
    s.freeze_panes = None
    reg = "Registro!"
    per = (f'{reg}$A$7:$A${FIM},">="&$B$6,{reg}$A$7:$A${FIM},"<="&$B$7')
    for i, tema in enumerate(TEMAS):
        r = 11 + i
        s.cell(row=r, column=1, value=tema).fill = ENTRADA
        s.cell(row=r, column=2, value=(
            f'=COUNTIFS({per},{reg}$F$7:$F${FIM},$A{r},'
            f'{reg}$D$7:$D${FIM},"Reclamação")'))
        s.cell(row=r, column=3, value=(
            f'=IF(OR($B$8="",$B$8=0),"",B{r}/$B$8*1000)'))
        s.cell(row=r, column=4, value=(
            f'=COUNTIFS({per},{reg}$F$7:$F${FIM},$A{r},'
            f'{reg}$D$7:$D${FIM},"Elogio")'))
        s.cell(row=r, column=5, value=(
            f'=COUNTIFS({per},{reg}$F$7:$F${FIM},$A{r},'
            f'{reg}$D$7:$D${FIM},"Reclamação",{reg}$G$7:$G${FIM},"<>")'))
        s.cell(row=r, column=6, value=(
            f'=COUNTIFS({per},{reg}$F$7:$F${FIM},$A{r},'
            f'{reg}$D$7:$D${FIM},"Reclamação",{reg}$G$7:$G${FIM},"<>",'
            f'{reg}$L$7:$L${FIM},"<>")'))
        for col in range(1, 7):
            cel = s.cell(row=r, column=col)
            cel.border = BORDA
            cel.font = f()
            if col > 1:
                cel.fill = CONTA
        s.cell(row=r, column=3).number_format = "0.0"
    t = 11 + len(TEMAS)
    s.cell(row=t, column=1, value="Total").font = f(True)
    for col in range(2, 7):
        L = get_column_letter(col)
        cel = s.cell(row=t, column=col, value=f"=SUM({L}11:{L}{t - 1})")
        if col == 3:
            cel.value = f'=IF(OR($B$8="",$B$8=0),"",B{t}/$B$8*1000)'
            cel.number_format = "0.0"
        cel.font = f(True)
        cel.fill = CONTA
        cel.border = BORDA
    rotulo(s, f"A{t + 2}", "% das reclamações com contato que tiveram retorno",
           f'=IF(E{t}=0,"",F{t}/E{t})', fmt=PCT, formula=True)
    rotulo(s, f"A{t + 4}", "Tema número um da semana (vai para a cadência)")
    rotulo(s, f"A{t + 5}", "Falha de sistema por trás dele")
    rotulo(s, f"A{t + 6}", "Ação (nº no registro de ações)")
    for k in range(4, 7):
        s.cell(row=t + k, column=2).alignment = Alignment(wrap_text=True)
    wb.save(saida / "modelo-09-registro-da-voz-do-cliente.xlsx")


# -------------------------------------------------------------- 10 Firmina
def registro_acoes(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Registro"
    topo(ws, "Registro de ações",
         "Toda ação mora num lugar só. Concluída só com evidência; depois, "
         "uma data para conferir se pegou.", "Material 10 · Firmina · Ações")
    L0, FIM = 6, 150
    cols = ["Nº", "Ação (começa com verbo)", "Origem",
            "Porquê (problema e causa)", "Onde", "Dono (uma pessoa)",
            "Prazo", "Como", "Quanto", "Prioridade", "Impacto", "Esforço",
            "Quadrante", "Evidência de conclusão", "Status", "Remarcações",
            "Data para conferir se pegou", "Resultado da conferência",
            "Alerta"]
    cabecalho(ws, L0, cols, [6, 38, 14, 34, 12, 14, 11, 26, 10, 11, 9, 9, 15,
                             30, 13, 11, 13, 14, 26])
    linhas(ws, L0 + 1, FIM, len(cols), formulas={
        13: lambda r: (f'=IF(OR(K{r}="",L{r}=""),"",IF(K{r}="Alto",'
                       f'IF(L{r}="Baixo","Faça primeiro","Projeto"),'
                       f'IF(L{r}="Baixo","Espera ou delega","Armadilha")))'),
        19: lambda r: (f'=IF(B{r}="","",IF(AND(O{r}="Concluída",N{r}=""),'
                       f'"SEM PROVA: volta para aberta",IF(P{r}>=2,"ESCALAR",'
                       f'IF(AND(G{r}<>"",G{r}<TODAY(),O{r}<>"Concluída",'
                       f'O{r}<>"Encerrada sem executar"),"Atrasada",'
                       f'IF(AND(O{r}="Concluída",Q{r}<>"",Q{r}<=TODAY(),'
                       f'R{r}=""),"Conferir se pegou","")))))'),
    }, formatos={7: DATA, 17: DATA}, exemplo={
        1: "01", 2: "Consertar em definitivo a porta da câmara 2 "
        "(dobradiça e borracha)", 3: "Rotina",
        4: "A porta não veda; a câmara passa de 5 °C", 5: "Cozinha",
        6: "Diego", 8: "Chamar o técnico da lista e trocar a borracha",
        9: "PREENCHER", 10: "Crítica", 11: "Alto", 12: "Baixo",
        14: "Nota do técnico e leitura até 5 °C em 3 conferências seguidas",
        15: "Aberta", 16: 2})
    lista(ws, ["Rotina", "Equipe", "Cliente", "Auditoria", "Meta", "Reunião",
               "Dono", "Outra"], f"C7:C{FIM}")
    lista(ws, ["Crítica", "Alta", "Média", "Baixa"], f"J7:J{FIM}")
    lista(ws, ["Alto", "Baixo"], f"K7:L{FIM}")
    lista(ws, ["Aberta", "Em andamento", "Concluída", "Reaberta",
               "Encerrada sem executar"], f"O7:O{FIM}")
    lista(ws, ["Pegou", "Não pegou"], f"R7:R{FIM}")

    r = wb.create_sheet("Pauta", 0)
    topo(r, "Pauta da reunião de gestão",
         "Críticas e atrasadas no topo. A partir da segunda remarcação, "
         "ninguém dá prazo novo antes de responder: por que ela não anda?",
         "Material 10 · Firmina · Ações")
    r.column_dimensions["A"].width = 46
    r.column_dimensions["B"].width = 14
    g = f"Registro!$A$7:$S${FIM}"
    rotulo(r, "A6", "Data da reunião", fmt=DATA)
    rotulo(r, "A7", "Prioridade número um da semana (uma só)")
    rotulo(r, "A8", "Por quê, em uma frase")
    rotulo(r, "A10", "Ações no registro", f"=COUNTA(Registro!B7:B{FIM})",
           formula=True)
    abertas = (f'COUNTIFS(Registro!B7:B{FIM},"<>",Registro!O7:O{FIM},'
               f'"<>Concluída",Registro!O7:O{FIM},"<>Encerrada sem executar")')
    rotulo(r, "A11", "Abertas", "=" + abertas, formula=True)
    rotulo(r, "A12", "Críticas abertas",
           f'=COUNTIFS(Registro!J7:J{FIM},"Crítica",Registro!O7:O{FIM},'
           f'"<>Concluída",Registro!O7:O{FIM},"<>Encerrada sem executar")',
           formula=True)
    rotulo(r, "A13", "Atrasadas",
           f'=COUNTIF(Registro!S7:S{FIM},"Atrasada")', formula=True)
    rotulo(r, "A14", "Para escalar (2 ou mais remarcações)",
           f'=COUNTIF(Registro!S7:S{FIM},"ESCALAR")', formula=True)
    rotulo(r, "A15", "Concluídas sem prova",
           f'=COUNTIF(Registro!S7:S{FIM},"SEM PROVA*")', formula=True)
    rotulo(r, "A16", "Vencem até a próxima reunião (7 dias)",
           f'=IF(B6="","",COUNTIFS(Registro!G7:G{FIM},">="&B6,'
           f'Registro!G7:G{FIM},"<="&(B6+7),Registro!O7:O{FIM},'
           f'"<>Concluída"))', formula=True)
    rotulo(r, "A17", "Concluídas esperando a conferência de que pegou",
           f'=COUNTIF(Registro!S7:S{FIM},"Conferir se pegou")', formula=True)
    rotulo(r, "A18", "Conferidas que pegaram",
           f'=COUNTIF(Registro!R7:R{FIM},"Pegou")', formula=True)
    rotulo(r, "A19", "Conferidas que não pegaram (voltam para a causa)",
           f'=COUNTIF(Registro!R7:R{FIM},"Não pegou")', formula=True)
    _ = g
    wb.save(saida / "modelo-10-registro-de-acoes.xlsx")


# --------------------------------------------------------------- 11 Lupita
def checklist_auditoria(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Ronda"
    topo(ws, "Checklist de auditoria · régua 0-1-3",
         "Não existe o 2. O 3 é a linha de corte. Nota sem prova é opinião: "
         "SEM PROVA conta 0. N/A fica fora da conta.",
         "Material 11 · Lupita · Auditoria")
    rotulo(ws, "A6", "Padrão")
    rotulo(ws, "A7", "Versão do padrão")
    rotulo(ws, "A8", "Unidade ou turno")
    rotulo(ws, "D6", "Data da ronda", fmt=DATA)
    rotulo(ws, "D7", "Quem auditou (não executa o processo)")
    rotulo(ws, "D8", "Data da próxima ronda", fmt=DATA)
    L0, ini, fim = 16, 17, 66
    rng = lambda c: f"${c}${ini}:${c}${fim}"  # noqa: E731
    rotulo(ws, "A10", "Soma dos pontos", f"=SUM({rng('L')})", formula=True)
    rotulo(ws, "A11", "Itens na conta (sem os N/A)", f"=COUNT({rng('L')})",
           formula=True)
    nota = rotulo(ws, "A12", "Nota do padrão = soma ÷ (3 × itens)",
                  '=IF(B11=0,"",B10/(3*B11))', fmt=PCT, formula=True)
    nota.font = f(True, 12, ROXO)
    rotulo(ws, "D10", "Itens N/A", f'=COUNTIF({rng("H")},"N/A")',
           formula=True)
    rotulo(ws, "D11", "Itens em 0 ou 1 (viram ação)",
           f'=COUNTIF({rng("L")},"<3")', formula=True)
    el = rotulo(ws, "D12", "Eliminatórios em 0 ou 1 (ao lado da nota)",
                f'=COUNTIFS({rng("G")},"Sim",{rng("L")},"<3")', formula=True)
    el.font = f(True, 12, "B00020")
    rotulo(ws, "D13", "Itens SEM PROVA", f'=COUNTIF({rng("H")},"SEM PROVA")',
           formula=True)
    cols = ["Nº", "Pergunta verificável (o critério diz onde olhar)",
            "Vale 0", "Vale 1", "Vale 3", "Evidência exigida",
            "Eliminatório?", "Nota", "Prova (foto, registro, medição)",
            "Motivo do N/A", "Ação no registro (nº)", "Pontos", "Alerta"]
    cabecalho(ws, L0, cols, [30, 40, 22, 22, 26, 22, 13, 12, 26, 18, 13, 9,
                             28])
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["D"].width = 30
    linhas(ws, ini, fim, len(cols), formulas={
        12: lambda r: (f'=IF(OR(H{r}="",H{r}="N/A"),"",'
                       f'IF(H{r}="SEM PROVA",0,VALUE(H{r})))'),
        13: lambda r: (f'=IF(L{r}="","",IF(L{r}<3,IF(G{r}="Sim",'
                       f'"ELIMINATÓRIO abaixo de 3: na hora","Vira ação"),'
                       f'""))'),
    }, exemplo={1: "P4", 2: "A massa terminou entre 24 °C e 27 °C?",
                3: "Não mediu", 4: "Mediu, fora da faixa, sem avisar o "
                "padeiro-chefe", 5: "Mediu, dentro da faixa (ou fora e "
                "avisou antes de seguir)", 6: "Temperatura anotada na ficha",
                7: "Sim", 8: "3", 9: "Ficha do dia: 25,5 °C"})
    lista(ws, ["0", "1", "3", "N/A", "SEM PROVA"], f"H{ini}:H{fim}")
    lista(ws, ["Sim", "Não"], f"G{ini}:G{fim}")
    for cel in ("B6", "B7", "B8", "E6", "E7", "E8"):
        ws[cel].alignment = Alignment(wrap_text=True)
    wb.save(saida / "modelo-11-checklist-de-auditoria-0-1-3.xlsx")


# ---------------------------------------------------------- 05 Dolly/padrão
PROIBIDAS = ["capriche", "com atenção", "corretamente", "bem-feito",
             "bem feito", "quando necessário", "se possível", "adequad"]


def modelo_padrao(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Padrão"
    topo(ws, "Modelo de padrão · régua 0-1-3",
         "Um item por passo, verbo no infinitivo, com a pergunta de sim ou "
         "não e a régua escrita antes. O padrão é do processo: cargo, nunca "
         "nome.", "Material 05 · Dolly · Padrão")
    rotulo(ws, "A6", "Processo")
    rotulo(ws, "A7", "Book (Operação ou Corporativo)")
    rotulo(ws, "A8", "Cargo que executa")
    rotulo(ws, "A9", "Dono do padrão (cargo)")
    rotulo(ws, "D6", "Versão")
    rotulo(ws, "D7", "Data da última revisão", fmt=DATA)
    rotulo(ws, "D8", "Data da próxima revisão", fmt=DATA)
    rotulo(ws, "D9", "Frequência")
    rotulo(ws, "A11", "Resultado esperado (o que este padrão protege)")
    rotulo(ws, "A12", "Rotina que sustenta (cargo, dia, horário, prova)")
    rotulo(ws, "D11", "Itens", '=COUNTA(B16:B65)', formula=True)
    rotulo(ws, "D12", "Eliminatórios", '=COUNTIF(H16:H65,"Sim")',
           formula=True)
    rotulo(ws, "D13", "Itens com alerta", '=COUNTIF(L16:L65,"?*")',
           formula=True)
    lista(ws, ["Operação", "Corporativo"], "B7")
    cols = ["Nº", "Item (verbo no infinitivo)", "Pergunta de sim ou não",
            "Vale 0 (não cumpriu)", "Vale 1 (cumpriu em parte)",
            "Vale 3 (cumpriu inteiro)", "Evidência", "Eliminatório?",
            "★ Invisível?", "Foto do certo (arquivo)",
            "Mudou nesta versão?", "Alerta"]
    cabecalho(ws, 15, cols, [34, 34, 34, 22, 26, 28, 22, 13, 11, 22, 12, 28])
    ws.column_dimensions["A"].width = 34
    ws.column_dimensions["D"].width = 26
    proib = "{" + ",".join(f'"{p}"' for p in PROIBIDAS) + "}"
    linhas(ws, 16, 65, len(cols), formulas={
        12: lambda r: (f'=IF(B{r}="","",IF(OR(C{r}="",D{r}="",E{r}="",'
                       f'F{r}=""),"Falta a pergunta ou a régua",'
                       f'IF(SUMPRODUCT(--ISNUMBER(SEARCH({proib},'
                       f'B{r}&" "&C{r}&" "&D{r}&" "&E{r}&" "&F{r})))>0,'
                       f'"Palavra proibida: diga o que se vê",'
                       f'IF(ISNUMBER(SEARCH("PREENCHER",B{r}&C{r}&F{r})),'
                       f'"Tem PREENCHER: medir antes de valer",""))))'),
    }, exemplo={1: "P4", 2: "Medir a temperatura da massa ao fim da "
                "mistura", 3: "A massa terminou entre 24 °C e 27 °C?",
                4: "Não mediu", 5: "Mediu, fora da faixa, sem avisar o "
                "padeiro-chefe", 6: "Mediu, dentro da faixa (ou fora e "
                "avisou antes de seguir)", 7: "Temperatura anotada na ficha",
                8: "Sim", 9: "Sim", 10: "passo-04-certo.jpg", 11: "Não"})
    lista(ws, ["Sim", "Não"], "H16:I65")
    lista(ws, ["Sim", "Não"], "K16:K65")
    for cel in ("B6", "B9", "B11", "B12"):
        ws[cel].alignment = Alignment(wrap_text=True)

    v = wb.create_sheet("Versões")
    topo(v, "Versões do padrão",
         "Nunca sobrescreva uma versão. Mudou um passo, mudam os sete "
         "lugares, e as versões velhas são recolhidas.",
         "Material 05 · Dolly · Padrão")
    cabecalho(v, 6, ["Versão", "Data", "O que mudou (passo antigo × novo)",
                     "Por quê", "Quem aprovou", "Versões velhas recolhidas "
                     "(onde, quem, até quando)"], [9, 12, 40, 32, 16, 40])
    linhas(v, 7, 30, 6, formatos={2: DATA}, exemplo={
        1: "v3", 3: "P9: o ponto é conferido no pão da bandeja do meio, "
        "não no da beira", 4: "O novato bateu no pão da beira, que assa "
        "antes", 5: "Seu Antônio",
        6: "Cartaz do forno e checklist do turno, pela gerente, no mesmo "
        "dia"})
    wb.save(saida / "modelo-05-padrao-regua-0-1-3.xlsx")


# ---------------------------------------------------- 07 checklist do turno
def checklist_turno(saida):
    wb = Workbook()
    ws = wb.active
    ws.title = "Turno"
    topo(ws, "Checklist do turno",
         "Os itens do padrão para marcar sim ou não, com a evidência. Mesma "
         "versão do padrão-mãe, no rodapé de tudo.",
         "Material 07 · Um padrão, todos os lugares")
    rotulo(ws, "A6", "Padrão")
    rotulo(ws, "A7", "Versão")
    rotulo(ws, "A8", "Cargo que executa")
    rotulo(ws, "D6", "Data", fmt=DATA)
    rotulo(ws, "D7", "Turno")
    rotulo(ws, "D8", "Itens com Sim", '=IF(COUNTA(C12:C41)=0,"",'
           'COUNTIF(C12:C41,"Sim")/COUNTA(C12:C41))', fmt=PCT, formula=True)
    cabecalho(ws, 11, ["Nº", "Item (sim ou não)", "Feito?", "Evidência",
                       "Observação"], [20, 46, 18, 30, 30])
    ws.column_dimensions["A"].width = 20
    ws.column_dimensions["D"].width = 30
    linhas(ws, 12, 41, 5, exemplo={1: "P10", 2: "Tirou a assadeira do "
                                    "forno com a luva térmica?",
                                    3: "Sim", 4: "Observado pelo "
                                    "padeiro-chefe"})
    lista(ws, ["Sim", "Não"], "C12:C41")
    rotulo(ws, "A43", "Assinatura de quem executou")
    rotulo(ws, "A44", "Assinatura de quem conferiu")
    rotulo(ws, "D43", "Hora", fmt="hh:mm")
    rotulo(ws, "D44", "Hora", fmt="hh:mm")
    wb.save(saida / "modelo-07-checklist-do-turno.xlsx")


# --------------------------------------------------------------- 12 Estrela
DIAS = '"dom","seg","ter","qua","qui","sex","sáb"'


def _painel(ws, ex):
    topo(ws, "Painel da meta" + (" · exemplo da Padaria Trigo Bom" if ex
                                  else ""),
         "Uma meta, um dono, a alavanca ao lado. O realizado vem dos "
         "registros, todo dia. No ritmo de hoje, a gente bate?",
         "Material 12 · Estrela · Meta")
    ws["A3"] = ("Amarelo: você preenche. Cinza: fórmula, não digite por cima."
                + (" Esta aba é um exemplo (caso inventado): use a aba Painel."
                   if ex else " A aba ao lado mostra um exemplo preenchido."))
    for col, w in zip("ABCDEFGHIJKLMN",
                      [40, 30, 9, 44, 16, 13, 13, 12, 24, 10, 13, 13, 11, 28]):
        ws.column_dimensions[col].width = w
    ent = [("Indicador", None), ("Regra de cálculo", None),
           ("Tipo (Soma ou Proporção)", None),
           ("Direção (Maior é melhor ou Menor é melhor)", None),
           ("Número de partida (dos registros)", None),
           ("Meta final (fim do ciclo)", None),
           ("Meta deste período (total, ou taxa se proporção)", None),
           ("Direção de longo prazo", None), ("Início do período", DATA),
           ("Fim do período", DATA), ("Dono (uma pessoa)", None),
           ("Fonte do realizado", None), ("Data do rito de revisão", DATA)]
    for i, (t, fmt) in enumerate(ent):
        c = rotulo(ws, f"A{6 + i}", t, fmt=fmt)
        c.alignment = Alignment(wrap_text=True)
    lista(ws, ["Soma", "Proporção"], "B8")
    lista(ws, ["Maior é melhor", "Menor é melhor"], "B9")
    C, R0, R1 = "39", 39, 69
    rg = lambda c: f"${c}${R0}:${c}${R1}"  # noqa: E731
    prop = '$B$8="Proporção"'
    res = [
        ("Dias de operação no período", f'=COUNTIF({rg("C")},"Sim")', "0"),
        ("Dias com realizado lançado",
         f'=COUNTIFS({rg("C")},"Sim",{rg("F")},"<>")', "0"),
        ("Meta do período, no número do indicador",
         f'=IF({prop},SUMIF({rg("C")},"Sim",{rg("D")})*$B$12,$B$12)', None),
        ("Esperado até hoje (pela curva)",
         f'=SUMIFS({rg("E")},{rg("F")},"<>")', None),
        ("Realizado até hoje", f'=SUM({rg("F")})', None),
        ("Gap (realizado − esperado)", "=E10-E9", None),
        ("Base realizada até hoje (proporção)", f'=SUM({rg("G")})', None),
        ("Base prevista que resta (proporção)",
         f'=SUMIFS({rg("D")},{rg("C")},"Sim",{rg("F")},"")', None),
        ("Taxa realizada (proporção)",
         f'=IF(OR(NOT({prop}),E12=0),"",E10/E12)', "0.00%"),
        ("Ritmo necessário: taxa no resto do período (proporção)",
         f'=IF(OR(NOT({prop}),E13=0),"",(E8-E10)/E13)', "0.00%"),
        ("Ritmo necessário por dia (soma)",
         f'=IF(OR({prop},E6-E7<=0),"",(E8-E10)/(E6-E7))', None),
        ("Projeção de fechamento no ritmo atual",
         f'=IF(E7=0,"",IF({prop},IF(E14="","",E14*(E12+E13)),'
         f'IF(E9=0,"",E10/E9*E8)))', None),
        ("Bate no ritmo de hoje?",
         '=IF(E17="","",IF($B$9="Menor é melhor",IF(E17<=E8,"Bate",'
         '"Não bate"),IF(E17>=E8,"Bate","Não bate")))', None),
        ("Dias com a alavanca feita",
         f'=IF(COUNTA({rg("H")})=0,"",COUNTIF({rg("H")},"Sim")/'
         f'COUNTA({rg("H")}))', PCT),
        ("Dias com cerca rompida", f'=COUNTIF({rg("J")},"Não")', "0"),
        ("Leitura",
         '=IF(E20>0,"Cerca rompida: a meta não vale enquanto ela estiver '
         'rompida",IF(E7=0,"",IF(E7<5,"Cedo para concluir: "&E7&'
         '" dias de dado","No ritmo de hoje: "&E18)))', None),
    ]
    for i, (t, fml, fmt) in enumerate(res):
        c = rotulo(ws, f"D{6 + i}", t, fml, fmt=fmt, formula=True)
        ws[f"D{6 + i}"].alignment = Alignment(wrap_text=True)
    ws["E21"].font = f(True, 11, ROXO)

    cabecalho(ws, 23, ["Alavanca (rotina, padrão ou ação)", "Quem faz",
                       "Tipo", "Quando e como se sabe que foi feita",
                       "Data para conferir", "Aposta (quanto move)"],
              [40, 30, 9, 44, 16, 13])
    linhas(ws, 24, 26, 6, formatos={5: DATA})
    lista(ws, ["Rotina", "Padrão", "Ação"], "C24:C26")
    rotulo(ws, "A28", "Mudança pedida (partida até a meta final)",
           '=IF(OR(B10="",B11=""),"",ABS(B10-B11))', formula=True)
    rotulo(ws, "A29", "Soma das apostas", "=SUM(F24:F26)", formula=True)
    rotulo(ws, "A30", "Parte sem alavanca (mostre ao dono)",
           '=IF(B28="","",MAX(0,B28-B29))', formula=True)
    cabecalho(ws, 32, ["Cerca (contra a meta que trai o cliente)", "Critério",
                       "Fonte", "Dono"], [40, 30, 9, 44])
    linhas(ws, 33, 36, 4)
    cabecalho(ws, 38, ["Data", "Dia", "Opera?", "Base prevista do dia "
                       "(venda prevista, ou peso do dia)", "Esperado do dia",
                       "Realizado do dia", "Base realizada (proporção)",
                       "Alavanca feita?", "Prova da alavanca", "Cercas ok?",
                       "Esperado acumulado", "Realizado acumulado",
                       "Gap acumulado", "Observação"],
              [40, 30, 9, 44, 16, 13, 13, 12, 24, 10, 13, 13, 11, 28])
    ws.freeze_panes = None
    linhas(ws, R0, R1, 14, formulas={
        1: lambda r: ("=IF($B$14=\"\",\"\",$B$14)" if r == R0 else
                      f'=IF(OR(A{r - 1}="",$B$15=""),"",IF(A{r - 1}+1>$B$15,'
                      f'"",A{r - 1}+1))'),
        2: lambda r: f'=IF(A{r}="","",CHOOSE(WEEKDAY(A{r}),{DIAS}))',
        5: lambda r: (f'=IF(OR(A{r}="",C{r}<>"Sim",D{r}=""),"",IF({prop},'
                      f'D{r}*$B$12,IF(SUMIF({rg("C")},"Sim",{rg("D")})=0,"",'
                      f'$B$12*D{r}/SUMIF({rg("C")},"Sim",{rg("D")}))))'),
        11: lambda r: f'=IF(F{r}="","",SUM($E${R0}:E{r}))',
        12: lambda r: f'=IF(F{r}="","",SUM($F${R0}:F{r}))',
        13: lambda r: f'=IF(F{r}="","",L{r}-K{r})',
    }, formatos={1: DATA})
    lista(ws, ["Sim", "Não"], f"C{R0}:C{R1}")
    lista(ws, ["Sim", "Não"], f"H{R0}:H{R1}")
    lista(ws, ["Sim", "Não"], f"J{R0}:J{R1}")
    _ = C
    if not ex:
        return
    v = {"B6": "Perda ÷ venda, acumulada no mês",
         "B7": "Perda lançada no dia (R04) ÷ venda do dia (caixa)",
         "B8": "Proporção", "B9": "Menor é melhor", "B10": 0.034,
         "B11": 0.024, "B12": 0.03, "B13": "2,0% de perda no ano",
         "B14": date(2027, 4, 1), "B15": date(2027, 4, 30),
         "B16": "Marina (gerente de loja)",
         "B17": "R04 (perda) e relatório do caixa, lançados às 21h15",
         "B18": date(2027, 6, 30)}
    for k, val in v.items():
        ws[k] = val
    for k in ("B10", "B11", "B12", "E8", "E9", "E10", "E11", "E12", "E13",
              "E16", "E17", "B28", "B29", "B30", "F24", "F25"):
        ws[k].number_format = ("0.00%" if k[0] == "B" or k[0] == "F"
                               else '"R$" #,##0')
    alav = [("A1 · Produzir o pão francês pela tabela do dia (quantidade por "
             "fornada)", "Padeiro de cada turno", "Rotina",
             "As 6 fornadas do dia conferidas pelo quadro de produção",
             date(2027, 6, 30), 0.0053),
            ("A2 · Montar a vitrine pela tabela de giro (quantidade por "
             "doce, por dia da semana)", "Confeiteira", "Rotina",
             "Foto da vitrine montada às 7h contra a tabela",
             date(2027, 6, 30), 0.0052)]
    for i, row in enumerate(alav):
        for j, val in enumerate(row, start=1):
            ws.cell(row=24 + i, column=j, value=val)
    cercas = [("Ruptura: pão francês acabou antes das 19h30", "0 dias",
               "Hora anotada", "Líder de balcão"),
              ("Validade", "Nenhum produto fora da tabela (R02)", "R02",
               "Líder de balcão da manhã"),
              ("Fonte auditada", "Sobra pesada contra a lançada, 1 dia por "
               "semana", "Ronda", "Lupita (auditor: líder da tarde)"),
              ("NPS da tarde", "Não cai abaixo de +18", "Tablet",
               "Clara / gerente")]
    for i, row in enumerate(cercas):
        for j, val in enumerate(row, start=1):
            ws.cell(row=33 + i, column=j, value=val)
    d0 = date(2027, 4, 1)
    from datetime import timedelta
    for i in range(30):
        dia = d0 + timedelta(days=i)
        r = R0 + i
        wd = dia.weekday()  # 0 = segunda
        opera = wd != 6 and dia != date(2027, 4, 21)
        ws[f"C{r}"] = "Sim" if opera else "Não"
        if opera:
            ws[f"D{r}"] = 14500 if wd == 5 else 9800
        for col in "DEFGKLM":
            ws[f"{col}{r}"].number_format = '"R$" #,##0'
    reais = [(318, 9640, "Sim", "6 de 6 fornadas pela tabela"),
             (341, 10110, "Sim", "6 de 6 fornadas pela tabela"),
             (453, 13900, "Não", "4 de 6: sábado fora da tabela")]
    for i, (pe, ve, al, pr) in enumerate(reais):
        r = R0 + i
        ws[f"F{r}"], ws[f"G{r}"], ws[f"H{r}"], ws[f"I{r}"] = pe, ve, al, pr
        ws[f"J{r}"] = "Sim"
    ws[f"N{R0 + 2}"] = "A causa vai para a Firmina; a crença responde com o registro"


def painel_meta(saida):
    wb = Workbook()
    _painel(wb.active, False)
    wb.active.title = "Painel"
    ex = wb.create_sheet("Exemplo Trigo Bom")
    _painel(ex, True)
    wb.save(saida / "modelo-12-painel-da-meta.xlsx")


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    for fn in (modelo_padrao, checklist_turno, mapa_cadeiras, voz_cliente,
               registro_acoes, checklist_auditoria, painel_meta):
        fn(out)
    print("ok", sorted(p.name for p in out.glob("*.xlsx")))
