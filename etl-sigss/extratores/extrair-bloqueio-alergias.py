"""Extrai (somente leitura) o bloqueio de cadastro e as alergias dos pacientes do SIGSS (tb_info_saude_entidade_fisica) para JSONL fora do repositório:
{"cpf","cns","bloq":<tibl_id>,"obs","am","aa","ao"}. Só os que têm bloqueio ou alguma alergia. Só a contagem é impressa.
Uso: python extrair-bloqueio-alergias.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'bloq',case when i.isen_is_bloqueado='t' then i.tibl_id end,'obs',nullif(trim(i.isen_bloq_obs),''),
  'am',nullif(trim(i.isen_alerg_medicamentos),''),'aa',nullif(trim(i.isen_alerg_alimentos),''),'ao',nullif(trim(i.isen_alerg_outros),''))
 from tb_info_saude_entidade_fisica i left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 where i.isen_is_bloqueado='t' or coalesce(trim(i.isen_alerg_medicamentos),'')<>'' or coalesce(trim(i.isen_alerg_alimentos),'')<>'' or coalesce(trim(i.isen_alerg_outros),'')<>'') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("pacientes:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
