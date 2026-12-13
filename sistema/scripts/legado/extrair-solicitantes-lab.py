"""Extrai (somente leitura) os profissionais que aparecem como solicitantes de exames de laboratório no SIGSS, no formato "cns|nome|ativo" (entrada de migrar-profissionais-sem-login.ts),
para um arquivo fora do repositório. Só a contagem é impressa.
Uso: python extrair-solicitantes-lab.py <saida.txt>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
select distinct p.prsa_cns::text, e.enti_nome, p.prsa_is_ativo
 from tb_exames_agendamento x
 join tb_profissionais_saude p on p.prsa_idp=x.prsa_idp and p.prsa_ids=x.prsa_ids
 join def_entidades_fisicas f on f.entf_idp=p.entf_idp and f.entf_ids=p.entf_ids
 join def_entidades e on e.enti_idp=f.enti_idp and e.enti_ids=f.enti_ids
 where x.exam_is_excluido='f' and x.exam_is_laboratorial='t' and coalesce(p.prsa_cns::text,'')<>'';"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("profissionais:", len([l for l in out.splitlines() if re.match(r"^\d{15}\|", l)]), er[:300])
c.close()
