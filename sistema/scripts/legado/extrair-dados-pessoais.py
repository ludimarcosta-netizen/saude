"""Extrai (somente leitura) os domínios do cadastro pessoal e os documentos e dados sociais dos pacientes do SIGSS (def_entidades_fisicas) para JSONL fora do repositório.
Linhas: {"t":"dominio","tipo","codigo","nome"} e {"t":"pessoa","cpf","cns","rg","oerg","rguf","rgdt","pis","dnv","estc","grin","reli","cbo"}. A foto (bytea) NÃO é extraída. Só as contagens são impressas.
Uso: python extrair-dados-pessoais.py <saida.jsonl>
"""
import re, sys, os, paramiko, collections
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (
 select json_build_object('t','dominio','tipo','ESTADO_CIVIL','codigo',estc_id::text,'nome',trim(estc_nome)) from def_estado_civil where estc_is_excluido='f'
 union all select json_build_object('t','dominio','tipo','GRAU_INSTRUCAO','codigo',grin_id::text,'nome',trim(grin_nome)) from def_grau_instrucao where is_excluido='f'
 union all select json_build_object('t','dominio','tipo','ORGAO_EMISSOR','codigo',oerg_id::text,'nome',trim(coalesce(nullif(oerg_sigla,''),oerg_nome))) from def_orgaos_emissores_rg where oerg_is_excluido='f'
 union all select json_build_object('t','dominio','tipo','SITUACAO_FAMILIAR','codigo',sifa_id::text,'nome',trim(sifa_nome)) from def_situacao_familiar where sifa_is_excluido='f'
 union all select json_build_object('t','dominio','tipo','RELIGIAO','codigo',reli_id::text,'nome',trim(reli_nome)) from tb_religiao where is_excluido='f'
 union all select json_build_object('t','pessoa','cpf',nullif(f.entf_cpf,''),'cns',(select nullif(i.isen_num_cad_sus::text,'') from tb_info_saude_entidade_fisica i where i.entf_idp=f.entf_idp and i.entf_ids=f.entf_ids order by i.isen_idp desc limit 1),
   'rg',nullif(trim(f.entf_rg),''),'oerg',f.oerg_id,'rguf',nullif(trim(f.entf_rg_uf),''),'rgdt',f.entf_rg_dt_emi,'pis',nullif(regexp_replace(coalesce(f.entf_pis,''),'\\D','','g'),''),
   'dnv',nullif(regexp_replace(coalesce(f.entf_num_nascido_vivo::text,''),'\\D','','g'),''),'estc',f.estc_id,'sifa',f.sifa_id,'grin',f.grin_id,'reli',f.reli_id,'cbo',(select nullif(d.dcbo_cod::text,'') from def_cbo d where d.dcbo_id=f.dcbo_id limit 1))
  from def_entidades_fisicas f where f.entf_is_excluido='f' and (f.entf_rg is not null or f.entf_pis is not null or f.entf_num_nascido_vivo is not null or f.estc_id is not null or f.sifa_id is not null or f.grin_id is not null or f.reli_id is not null or f.dcbo_id is not null)
) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=900)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print(dict(collections.Counter(re.search(r'"t" : "(\w+)"', l).group(1) for l in out.splitlines() if l.startswith("{"))), er[:300])
c.close()
