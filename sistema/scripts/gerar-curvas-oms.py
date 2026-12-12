"""Gera src/data/oms-curvas.json a partir das tabelas oficiais de z-score da OMS (xlsx baixados de who.int).
Fontes: OMS, Padrão de Crescimento Infantil (0 a 5 anos, tabelas expandidas por dia) e Referência de Crescimento 2007 (5 a 19 anos, por mês).
Até 60 meses usa o padrão (dia = round(mês × 30,4375)); de 61 meses em diante, a referência de 5 a 19 anos. Peso por idade: referência só vai até 120 meses.
Uso: python gerar-curvas-oms.py <pasta-com-os-xlsx> <saida.json>
Cada ponto: [mês, L, M, S, -3DP, -2DP, -1DP, mediana, +1DP, +2DP, +3DP].
"""
import json, sys, openpyxl
pasta, saida = sys.argv[1].rstrip("/") + "/", sys.argv[2]
SD = ["SD3neg", "SD2neg", "SD1neg", "SD0", "SD1", "SD2", "SD3"]
def tabela(arq):
    ws = openpyxl.load_workbook(pasta + arq, read_only=True, data_only=True).active
    linhas = ws.iter_rows(values_only=True); cab = list(next(linhas))
    return {int(r[0]): dict(zip(cab, r)) for r in linhas if r[0] is not None}
def ponto(mes, r): return [mes] + [round(float(r[k]), 4) for k in ("L", "M", "S")] + [round(float(r[k]), 3) for k in SD]
def serie(ate5, de5):
    dia, mes = tabela(ate5), tabela(de5) if de5 else {}
    out = [ponto(m, dia[round(m * 30.4375)]) for m in range(0, 61) if round(m * 30.4375) in dia]
    out += [ponto(m, mes[m]) for m in sorted(mes) if m > 60]
    return out
dados = {
    "fonte": "OMS (who.int): Child Growth Standards 0-5 anos e Growth Reference 2007 5-19 anos, tabelas de z-score",
    "peso": {"M": serie("wfa-boys-zscore-expanded-tables.xlsx", "wfa-boys-5-10.xlsx"), "F": serie("wfa-girls-zscore-expanded-tables.xlsx", "wfa-girls-5-10.xlsx")},
    "estatura": {"M": serie("lhfa-boys-0-5.xlsx", "hfa-boys-5-19.xlsx"), "F": serie("lhfa-girls-0-5.xlsx", "hfa-girls-5-19.xlsx")},
    "imc": {"M": serie("bmi-boys-0-5.xlsx", "bmi-boys-5-19.xlsx"), "F": serie("bmi-girls-0-5.xlsx", "bmi-girls-5-19.xlsx")},
}
json.dump(dados, open(saida, "w", encoding="utf8"), separators=(",", ":"))
print({k: {s: len(v) for s, v in d.items()} for k, d in dados.items() if k != "fonte"})
