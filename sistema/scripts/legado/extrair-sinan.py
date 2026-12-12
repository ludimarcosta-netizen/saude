"""Extrai as notificações de agravos (tb_sinan) do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Paciente por CPF/CNS e unidade por CNES.
Uso: python extrair-sinan.py <desde AAAA-MM-DD> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[2]; desde = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',s.sina_idp::text||'-'||s.sina_ids::text,'numero',s.sina_numero,'notif',s.sina_dt_notificacao,'sintomas',s.sina_dt_primeiros_sintomas,'cid',c.tcid_cod,
 'conclusao',s.sina_classificacao_conclusao,'encerrado',s.sina_dt_encerramento,'cnes',un.unsa_codigo_cnes,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''))
 from tb_sinan s
 join tb_info_saude_entidade_fisica i on i.isen_idp=s.isen_idp and i.isen_ids=s.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join tb_cid c on c.tcid_id=s.tcid_id
 left join tb_unidades_saude_cnes un on un.unsa_idp=s.unsa_idp and un.unsa_ids=s.unsa_ids
 where s.sina_dt_notificacao>=%s) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql % ("'"+re.sub(r'[^0-9-]','',desde)+"'")); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
