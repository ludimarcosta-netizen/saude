"""Extrai (somente leitura) as doses aplicadas do SIGSS (tb_pni_lancamento_individual) por período da data de imunização, para JSONL fora do repositório (entrada de migrar-vacinas.ts):
{"data","cpf","cns","cnes","imuno","dose","lote","val","estrat"}. Só a contagem é impressa.
Uso: python extrair-vacinas.py <saida.jsonl> <desde AAAA-MM-DD> <ate AAAA-MM-DD>
"""
import re, sys, os, paramiko
saida, desde, ate = sys.argv[1], sys.argv[2], sys.argv[3]
assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", ate)
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('data',l.plin_dt_imunizacao,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnes',un.unsa_codigo_cnes,'imuno',p.ppro_codigo_rnds,
  'dose',nullif(d.pdos_dose,''),'lote',nullif(l.plin_lote,''),'val',lp.plpr_validade,'estrat',es.pest_codigo_rnds,'turno',l.plin_turno,'repetida',l.plin_dose_repetida,'cid',cid.tcid_cod)
 from tb_pni_lancamento_individual l
 join tb_pni_produto p on p.ppro_id=l.ppro_id
 left join tb_pni_dose d on d.pdos_id=l.pdos_id
 left join tb_pni_lote_produto lp on lp.plpr_idp=l.plpr_idp and lp.plpr_ids=l.plpr_ids
 left join tb_pni_estrategia es on es.pest_id=l.pest_id
 left join tb_cid cid on cid.tcid_id=l.tcid_id
 join tb_info_saude_entidade_fisica i on i.isen_idp=l.isen_idp and i.isen_ids=l.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 join tb_unidades_saude_cnes un on un.unsa_idp=l.unsa_idp and un.unsa_ids=l.unsa_ids
 where l.plin_is_excluido='f' and l.plin_dt_imunizacao>='{desde}' and l.plin_dt_imunizacao<'{ate}') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=1800)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("doses:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
