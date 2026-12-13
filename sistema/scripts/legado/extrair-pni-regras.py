"""Extrai (somente leitura) as faixas etárias, regras vacinais e incompatibilidades do SIGSS (tb_pni_faixa_etaria, tb_pni_regra_vacinal, tb_pni_incompatibilidade) para JSONL fora do repositório,
com os códigos (RNDS) em vez dos ids internos. Tipos: faixa, regra, incomp. Só as contagens são impressas.
Uso: python extrair-pni-regras.py <saida.jsonl>
"""
import re, sys, os, paramiko, collections
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (
 select json_build_object('t','faixa','id',pfet_id,'desc',trim(pfet_descricao),'ia',pfet_inicio_ano,'im',pfet_inicio_mes,'id2',pfet_inicio_dia,'fa',pfet_fim_ano,'fm',pfet_fim_mes,'fd',pfet_fim_dia) from tb_pni_faixa_etaria where is_excluido='f'
 union all
 select json_build_object('t','regra','imuno',p.ppro_codigo_rnds::text,'dose',trim(d.pdos_dose),'faixa',r.pfet_id,'estrategia',es.pest_codigo_rnds::text,'tipo',r.prva_tipo_regra,'dias',r.prva_dias_aprazamento,'prox',trim(da.pdos_dose),'min',r.prva_qtd_min_dose_anterior)
  from tb_pni_regra_vacinal r join tb_pni_produto p on p.ppro_id=r.ppro_id join tb_pni_dose d on d.pdos_id=r.pdos_id
  left join tb_pni_dose da on da.pdos_id=r.pdos_id_aprazamento left join tb_pni_estrategia es on es.pest_id=r.pest_id
  where r.is_excluido='f' and coalesce(p.ppro_codigo_rnds::text,'')<>'' and coalesce(trim(d.pdos_dose),'')<>''
 union all
 select json_build_object('t','incomp','imuno',p.ppro_codigo_rnds::text,'outro',q.ppro_codigo_rnds::text,'min',i.qtd_min_intervalo)
  from tb_pni_incompatibilidade i join tb_pni_produto p on p.ppro_id=i.ppro_id join tb_pni_produto q on q.ppro_id=i.ppro_incompativel_id
  where coalesce(p.ppro_codigo_rnds::text,'')<>'' and coalesce(q.ppro_codigo_rnds::text,'')<>'' and i.qtd_min_intervalo is not null
) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print(dict(collections.Counter(re.search(r'"t" : "(\w+)"', l).group(1) for l in out.splitlines() if l.startswith("{"))), er[:300])
c.close()
