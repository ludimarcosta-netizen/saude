"""Extrai (somente leitura) as doses com aprazamento (tb_pni_lancamento_individual.plin_dt_aprazamento) do SIGSS, desde 01/12/2025, para JSONL fora do repositório. Só a contagem é impressa.
Uso: python extrair-aprazamentos.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('data',l.plin_dt_imunizacao,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnes',un.unsa_codigo_cnes,'imuno',p.ppro_codigo_rnds,'lote',nullif(l.plin_lote,''),'aprazamento',l.plin_dt_aprazamento)
 from tb_pni_lancamento_individual l
 join tb_pni_produto p on p.ppro_id=l.ppro_id
 join tb_info_saude_entidade_fisica i on i.isen_idp=l.isen_idp and i.isen_ids=l.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 join tb_unidades_saude_cnes un on un.unsa_idp=l.unsa_idp and un.unsa_ids=l.unsa_ids
 where l.plin_is_excluido='f' and l.plin_dt_aprazamento is not null and l.plin_dt_imunizacao>='2025-12-01') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("aprazamentos:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
