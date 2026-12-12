"""Extrai a estratificação de risco em saúde bucal (edição 3) do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Os campos de critério guardam os pontos da resposta; paciente por CPF/CNS, unidade pelo agendamento, profissional pelo atendimento.
Uso: python extrair-risco-bucal.py <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',r.rsbu_id,'em',r.ts_cad,'pontos',r.rsbu_pontos_total,'risco',r.rsbu_risco,'edicao',r.rsbu_edicao,
 'cnes',un.unsa_codigo_cnes,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'login',us.usis_login,
 'c',json_build_object('condicao_cronica',nullif(r.rsbu_cb_condicao_cronica,''),'deficien_intelectual',nullif(r.rsbu_cb_deficien_intelectual,''),'acamado',nullif(r.rsbu_cb_acamado,''),'deleterios',nullif(r.rsbu_ca_deleterios,''),'exposicao_solar',nullif(r.rsbu_ca_exposicao_solar,''),'higie_dent_fluoretado',nullif(r.rsbu_ca_higie_dent_fluoretado,''),'higiene_supervisionada',nullif(r.rsbu_ca_higiene_supervisionada,''),'ingerir_cariogenicos',nullif(r.rsbu_ca_ingerir_cariogenicos,''),'usa_droga_alcool',nullif(r.rsbu_ca_usa_droga_alcool,''),'usa_fio_dental',nullif(r.rsbu_ca_usa_fio_dental,''),'utl_chupeta_adocada',nullif(r.rsbu_ca_utl_chupeta_adocada,''),'utl_servico_odonto',nullif(r.rsbu_ca_utl_servico_odonto,''),'biofilme_visivel',nullif(r.rsbu_co_biofilme_visivel,''),'dente_mobilidade',nullif(r.rsbu_co_dente_mobilidade,''),'denticao_funcional',nullif(r.rsbu_co_denticao_funcional,''),'fator_biofilme',nullif(r.rsbu_co_fator_biofilme,''),'gengivite',nullif(r.rsbu_co_gengivite,''),'lesao_bucal',nullif(r.rsbu_co_lesao_bucal,''),'lesao_carie_ativa',nullif(r.rsbu_co_lesao_carie_ativa,''),'ma_formacao_dental',nullif(r.rsbu_co_ma_formacao_dental,''),'escolaridade_responsavel',nullif(r.rsbu_cs_escolaridade_responsav,''),'escova_dental',nullif(r.rsbu_cs_escova_dental,''),'origem_agua',nullif(r.rsbu_cs_origem_agua,''),'renda_familiar',nullif(r.rsbu_cs_renda_familiar,'')))
 from tb_risco_saude_bucal r
 join tb_info_saude_entidade_fisica i on i.isen_idp=r.isen_idp and i.isen_ids=r.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join tb_agendamento_consulta a on a.agco_idp=r.agco_idp and a.agco_ids=r.agco_ids
 left join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids
 left join tb_atendimento_consultas ac on ac.agco_idp=r.agco_idp and ac.agco_ids=r.agco_ids
 left join def_usuarios_sistema us on us.usis_idp=ac.usis_idp and us.usis_ids=ac.usis_ids
 where r.is_excluido='f' and r.rsbu_edicao='3') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
