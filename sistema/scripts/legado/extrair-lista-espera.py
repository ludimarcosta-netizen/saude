"""Extrai a Lista de Espera do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_lista_espera + paciente + especialidade (def_cbo via tb_apcn_conf) + solicitante (unidade pelo CNES do profissional não é garantida: a importação usa a última unidade do paciente).
Uso: python extrair-lista-espera.py <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',l.lies_idp,'tipo',l.lies_tipo,'situacao',l.lies_situacao,'gravidade',l.lies_gravidade,'entrada',l.lies_ts_cad,'data',l.lies_data,'provavel',l.lies_dt_provavel,
 'obs',nullif(l.lies_obs,''),'justificativa',nullif(l.lies_obs_justificativa,''),'atendimentoEm',l.lies_data_atendimento,'obsAtendimento',nullif(l.lies_obs_atendimento,''),
 'cbo',(select c.apcn_cod from tb_apcn_conf c where c.apcn_id=l.apcn_id limit 1),'cboNome',(select d.dcbo_nome from tb_apcn_conf c join def_cbo d on d.dcbo_cod=c.apcn_cod where c.apcn_id=l.apcn_id limit 1),
 'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''))
 from tb_lista_espera l
 join tb_info_saude_entidade_fisica i on i.isen_idp=l.isen_idp and i.isen_ids=l.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 where l.lies_is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
