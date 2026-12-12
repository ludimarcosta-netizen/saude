"""Extrai os PROCEDIMENTOS COLETIVOS do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fontes: tb_procedimentos_coletivos (+ apoio em tb_proc_coletivos_prsa, participantes em tb_proc_coletivos_isen, PSE em tb_proc_coletivos_pse).
Uso: python extrair-atividades-coletivas.py <AAAA-MM-DD data inicial> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
desde, saida = sys.argv[1], sys.argv[2]
if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde): sys.exit("data AAAA-MM-DD")
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
agr = ",".join(f"case when p.prco_is_{k}='t' then '{v}' end" for k, v in [("dst_aids", "DST_AIDS"), ("diabetes", "DIABETES"), ("hipertensao", "HIPERTENSAO"), ("hanseniase", "HANSENIASE"), ("tuberculose", "TUBERCULOSE")])
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
select json_build_object('chave',p.prco_idp||'-'||p.prco_ids,'data',p.prco_data,'qtde',p.prco_quantidade,'idade',nullif(p.prco_idade,''),'obs',nullif(p.prco_obs,''),
 'agravos',concat_ws(',',{agr}),'cnes',un.unsa_codigo_cnes,'proc',c.prci_codigo,'cnsProf',nullif(ps.prsa_cns::text,''),'cbo',nullif(ap.apcn_cod::text,''),
 'apoio',(select coalesce(json_agg(nullif(ps2.prsa_cns::text,'')),'[]'::json) from tb_proc_coletivos_prsa x join tb_profissionais_saude ps2 on ps2.prsa_idp=x.prsa_idp and ps2.prsa_ids=x.prsa_ids where x.prco_idp=p.prco_idp and x.prco_ids=p.prco_ids and x.pcpp_is_excluido='f'),
 'part',(select coalesce(json_agg(json_build_object('cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'peso',x.pcpi_peso::text,'altura',x.pcpi_altura::text,'alt',x.pcpi_is_aval_alterada,'fumo',x.pcpi_is_cessou_fumo,'aband',x.pcpi_is_abdona_grupo_tab,'sessao',x.pcpi_sessao_pnct::text)),'[]'::json)
   from tb_proc_coletivos_isen x join tb_info_saude_entidade_fisica i on i.isen_idp=x.isen_idp and i.isen_ids=x.isen_ids join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
   where x.prco_idp=p.prco_idp and x.prco_ids=p.prco_ids and x.pcpi_is_excluido='f'),
 'pse',(select to_jsonb(s) from tb_proc_coletivos_pse s where s.prco_idp=p.prco_idp and s.prco_ids=p.prco_ids and s.ppse_is_excluido='f' limit 1))
from tb_procedimentos_coletivos p
join tb_procdimentos_cia c on c.prci_idp=p.prci_idp and c.prci_ids=p.prci_ids
join tb_unidades_saude_cnes un on un.unsa_idp=p.unsa_idp and un.unsa_ids=p.unsa_ids
left join tb_profissionais_saude ps on ps.prsa_idp=p.prsa_idp and ps.prsa_ids=p.prsa_ids
left join tb_atividades_prof_cnes ap on ap.apcn_id=p.apcn_id
where p.prco_is_excluido='f' and p.prco_data>='{desde}' order by p.prco_data;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=900)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
