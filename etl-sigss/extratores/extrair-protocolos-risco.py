"""Extrai os PROTOCOLOS de classificação de risco do SIGSS (tb_protcol_manchester, somente leitura) para JSONL fora do repositório.
Cada cor traz os discriminadores separados por '#'. Uso: python extrair-protocolos-risco.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('codigo',pman_cod,'nome',trim(pman_ind_apresentacao),'vermelho',coalesce(pman_vermelho,''),'laranja',coalesce(pman_laranja,''),'amarelo',coalesce(pman_amarelo,''),
 'verde',coalesce(pman_verde,''),'azul',coalesce(pman_azul,''),'sinaisAlerta',nullif(trim(coalesce(pman_sinais_alerta,'')),'')) from tb_protcol_manchester where pman_is_excluido='f' and coalesce(pman_cod,'')<>'' order by pman_cod) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("protocolos:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
