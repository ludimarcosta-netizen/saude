"""Extrai (somente leitura) as fichas de marcadores de consumo alimentar do SIGSS (tb_ficha_consumo_alimentar) para JSONL fora do repositório: a linha inteira (campos fica_*) mais
CPF/CNS do paciente, CNES da unidade e CNS do profissional. Só a contagem é impressa.
Uso: python extrair-consumo-alimentar.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('f',(select json_object_agg(k,v) from jsonb_each(to_jsonb(c)) as t(k,v) where k like 'fica\\_%'),
  'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnes',un.unsa_codigo_cnes,'cnsProf',nullif(ps.prsa_cns::text,''))
 from tb_ficha_consumo_alimentar c
 join tb_info_saude_entidade_fisica i on i.isen_idp=c.isen_idp and i.isen_ids=c.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 join tb_unidades_saude_cnes un on un.unsa_idp=c.unsa_idp and un.unsa_ids=c.unsa_ids
 left join tb_profissionais_saude ps on ps.prsa_idp=c.prsa_idp and ps.prsa_ids=c.prsa_ids
 where c.fica_is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=900)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("fichas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
