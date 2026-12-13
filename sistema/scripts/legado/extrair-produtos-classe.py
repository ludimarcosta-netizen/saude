"""Extrai (somente leitura) nome, concentração, grupo e flags dos produtos ativos do SIGSS para JSONL fora do repositório.
Uso: python extrair-produtos-classe.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; só a contagem é impressa)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('nome',trim(coalesce(nullif(trim(p.prod_nome_comun),''),p.prod_descricao)),'concentracao',nullif(trim(p.prod_concentracao),''),'classe',g.gpro_cod)
 from tb_produtos p join tb_grupos_produtos g on g.gpro_idp=p.gpro_idp and g.gpro_ids=p.gpro_ids
 where p.prod_is_excluido='f' and coalesce(nullif(trim(p.prod_nome_comun),''),p.prod_descricao) is not null) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("produtos:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
