"""Extrai (somente leitura) os membros de equipe do SIGSS (tb_equipes_membros) para JSONL fora do repositório: {"ine","cns","entrada","minima","microarea"}. Só a contagem é impressa.
Uso: python extrair-equipe-membros.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('ine',nullif(e.equi_ine,''),'cns',nullif(p.prsa_cns::text,''),'entrada',m.eqme_dt_entrada,'minima',coalesce(m.eqme_eq_minima,'f')='t','microarea',nullif(a.miar_cod::text,''))
 from tb_equipes_membros m
 join tb_equipe e on e.equi_idp=m.equi_idp and e.equi_ids=m.equi_ids
 join tb_profissionais_saude p on p.prsa_idp=m.prsa_idp and p.prsa_ids=m.prsa_ids
 left join tb_micro_area_psf a on a.miar_idp=m.miar_idp and a.miar_ids=m.miar_ids
 where m.eqme_is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("membros:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
