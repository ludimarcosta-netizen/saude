"""Extrai (somente leitura) a etnia indígena registrada no cadastro de pessoas do SIGSS: {"cpf","cns","etnia"}; fora do repositório. Só a contagem é impressa.
Uso: python extrair-etnia-cidadao.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('cpf',nullif(f.entf_cpf,''),'cns',(select nullif(i.isen_num_cad_sus::text,'') from tb_info_saude_entidade_fisica i where i.entf_idp=f.entf_idp and i.entf_ids=f.entf_ids order by i.isen_idp desc limit 1),'etnia',e.etni_cod)
 from def_entidades_fisicas f join tb_etnia e on e.etni_id=f.etni_id where f.etni_id is not null) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("pessoas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
