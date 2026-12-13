"""Extrai a VIGILÂNCIA SANITÁRIA do SIGSS (somente leitura): estabelecimentos fiscalizados (tb_visa_contribuinte) e visitas dos agentes (tb_visa_visita_agente, itens e agentes),
para JSONL fora do repositório. Nome e documento vêm de def_entidades/def_entidades_juridicas/def_entidades_fisicas; procedimento, de tb_procdimentos_cia.
Uso: python extrair-visa.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; nada é impresso além das contagens)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('tipo','estab','chave',c.vsco_idp||'-'||c.vsco_ids,'tipoPessoa',case when c.vsco_pessoa='F' then 'F' else 'J' end,
  'nome',coalesce(nullif(j.entj_razao,''),e.enti_nome),'documento',nullif(regexp_replace(coalesce(j.entj_cnpj,f.entf_cpf,''),'\\D','','g'),''),
  'nomeFantasia',nullif(c.vsco_nome_fantasia,''),'proprietario',nullif(c.vsco_nome_proprietario,''),'contador',nullif(c.vsco_nome_contador,''),'inscricaoMunicipal',nullif(c.vsco_inscricao_municipal,''),
  'alvara',nullif(c.vsco_num_alvara,''),'areaM2',c.vsco_area,'inicioAtividade',c.vsco_data_inicio_atividade,'contato',nullif(c.vsco_contato,''),'email',nullif(c.vsco_email,''),
  'telefone1',nullif(trim(coalesce(c.vsco_prefixo1,'')||' '||coalesce(c.vsco_fone1,'')),''),'cep',nullif(regexp_replace(coalesce(c.vsco_cep,''),'\\D','','g'),''),'numero',nullif(c.vsco_numero,''),
  'complemento',nullif(c.vsco_complemento,''),'ativo',c.vsco_is_ativo='t',
  'cnaes',(select coalesce(json_agg(distinct regexp_replace(k.vscn_classe,'\\D','','g')),'[]'::json) from tb_visa_contribuinte_cnae cc join tb_visa_cnae k on k.vscn_idp=cc.vscn_idp and k.vscn_ids=cc.vscn_ids where cc.vsco_idp=c.vsco_idp and cc.vsco_ids=c.vsco_ids and cc.vscc_is_excluido='f'))
 from tb_visa_contribuinte c join def_entidades e on e.enti_idp=c.enti_idp and e.enti_ids=c.enti_ids
 left join def_entidades_juridicas j on j.enti_idp=e.enti_idp and j.enti_ids=e.enti_ids
 left join def_entidades_fisicas f on f.enti_idp=e.enti_idp and f.enti_ids=e.enti_ids
 where c.vsco_is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("estabelecimentos:", len([l for l in out.splitlines() if l.startswith("{")]), er[:400])
c.close()
