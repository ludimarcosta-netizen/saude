"""Extrai (somente leitura) as visitas da vigilância sanitária do SIGSS (tb_visa_visita_agente, itens e agentes) para JSONL fora do repositório. Só as contagens são impressas.
Uso: python extrair-visa-visitas.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',v.vsva_idp||'-'||v.vsva_ids,'cnes',un.unsa_codigo_cnes,'tipoPessoa',case when c.vsco_pessoa='F' then 'F' else 'J' end,
  'nome',coalesce(nullif(j.entj_razao,''),e.enti_nome),'documento',nullif(regexp_replace(coalesce(j.entj_cnpj,f.entf_cpf,''),'\\D','','g'),''),
  'data',v.vsva_data_visita,'hora',nullif(v.vsva_hora_visita::text,''),'situacao',v.vsva_situacao,'processo',nullif(v.vsva_processo,''),'obs',nullif(v.vsva_obs,''),
  'agentes',(select coalesce(json_agg(nullif(ps.prsa_cns::text,'')),'[]'::json) from tb_visa_visita_agente_prsa a join tb_profissionais_saude ps on ps.prsa_idp=a.prsa_idp and ps.prsa_ids=a.prsa_ids where a.vsva_idp=v.vsva_idp and a.vsva_ids=v.vsva_ids and a.vvap_is_excluido='f'),
  'itens',(select coalesce(json_agg(json_build_object('proc',pc.prci_codigo,'cns',nullif(ps2.prsa_cns::text,''),'obs',nullif(i.vait_observacao,''))),'[]'::json) from tb_visa_visita_agente_item i join tb_procdimentos_cia pc on pc.prci_idp=i.prci_idp and pc.prci_ids=i.prci_ids left join tb_profissionais_saude ps2 on ps2.prsa_idp=i.prsa_idp and ps2.prsa_ids=i.prsa_ids where i.vsva_idp=v.vsva_idp and i.vsva_ids=v.vsva_ids and i.vait_is_excluido='f'))
 from tb_visa_visita_agente v
 join tb_visa_contribuinte c on c.vsco_idp=v.vsco_idp and c.vsco_ids=v.vsco_ids
 join def_entidades e on e.enti_idp=c.enti_idp and e.enti_ids=c.enti_ids
 left join def_entidades_juridicas j on j.enti_idp=e.enti_idp and j.enti_ids=e.enti_ids
 left join def_entidades_fisicas f on f.enti_idp=e.enti_idp and f.enti_ids=e.enti_ids
 join tb_unidades_saude_cnes un on un.unsa_idp=v.unsa_idp and un.unsa_ids=v.unsa_ids
 where v.vsva_is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("visitas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:400])
c.close()
