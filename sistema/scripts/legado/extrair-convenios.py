"""Extrai os convênios do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_convenios + nome da entidade.
Uso: python extrair-convenios.py <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('nome',e.enti_nome,'ans',nullif(c.conv_cod_ans,''),'restrito',c.conv_is_restrito,'hospitalar',c.conv_is_uso_hospitalar,'excluido',c.conv_is_excluido)
 from tb_convenios c left join def_entidades e on e.enti_idp=c.enti_idp and e.enti_ids=c.enti_ids) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
