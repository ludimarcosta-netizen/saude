"""Extrai os catálogos CID-10 (tb_cid) e CIAP-2 (tb_ciap) do SIGSS (somente leitura) para JSONL fora do repositório.
Linhas: {"tipo":"cid","codigo","descricao"} e {"tipo":"ciap","codigo","titulo","componente","cid"}.
Uso: python extrair-cid-ciap.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; nada é impresso além das contagens)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('tipo','cid','codigo',upper(trim(tcid_cod)),'descricao',trim(tcid_descricao)) from tb_cid where tcid_is_excluido='f' and coalesce(trim(tcid_cod),'')<>'' and coalesce(trim(tcid_descricao),'')<>''
 union all
 select json_build_object('tipo','ciap','codigo',upper(trim(ciap_cod)),'titulo',trim(ciap_titulo),'componente',nullif(ciap_componente::text,''),'cid',nullif(trim(ciap_cid),'')) from tb_ciap where ciap_is_excluido='f' and coalesce(trim(ciap_cod),'')<>'') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
L = [l for l in out.splitlines() if l.startswith("{")]
print("cid:", sum('"cid"' in l.split(",")[0] for l in L), "ciap:", sum('"ciap"' in l.split(",")[0] for l in L), er[:300])
c.close()
