"""Extrai (somente leitura) o número do prontuário do paciente por unidade do SIGSS (tb_isen_info_prontuario) para JSONL fora do repositório: {"cpf","cns","cnes","numero"}. Só a contagem é impressa.
Uso: python extrair-prontuarios.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnes',un.unsa_codigo_cnes,'numero',trim(p.isip_prontuario))
 from tb_isen_info_prontuario p
 join tb_info_saude_entidade_fisica i on i.isen_idp=p.isen_idp and i.isen_ids=p.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 join tb_unidades_saude_cnes un on un.limo_idp=p.limo_idp and un.limo_ids=p.limo_ids
 where p.isip_is_excluido='f' and coalesce(trim(p.isip_prontuario),'')<>'' order by p.isip_ts_cad) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("prontuarios:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
