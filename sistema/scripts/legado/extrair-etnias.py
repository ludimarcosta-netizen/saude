"""Extrai o catálogo de ETNIAS indígenas do SIGSS (somente leitura; tb_etnia) para JSONL fora do repositório: {"codigo","nome"}.
Uso: python extrair-etnias.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; nada é impresso além da contagem)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('codigo',e.etni_cod,'nome',e.etni_descricao) from tb_etnia e where e.is_excluido='f' and coalesce(e.etni_cod,'')<>'' and coalesce(e.etni_descricao,'')<>'') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("etnias:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
