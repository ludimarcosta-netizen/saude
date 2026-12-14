"""Extrai (somente leitura) exames de laboratório do SIGSS com as linhas estruturadas do laudo, por período da data prevista, para JSONL fora do repositório.
Cada linha do arquivo: um exame {id, data, hora, cnes, cpf, cns, cnsProf, proc, real, rhora, obs, linhas:[{ordem,campo,identacao,negrito,valor,unidade,ref}]}. Só a contagem é impressa.
Uso: python extrair-exames-lab.py <saida.jsonl> <desde AAAA-MM-DD> <ate AAAA-MM-DD> [so-realizados]
"""
import re, sys, os, paramiko
saida, desde, ate = sys.argv[1], sys.argv[2], sys.argv[3]
so_real = len(sys.argv) > 4 and sys.argv[4] == "so-realizados"
assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", ate)
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
filtro_real = "and r.lbrs_idp is not null" if so_real else ""
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('id',i.itex_idp||'-'||i.itex_ids,'data',i.itex_data_prevista,'hora',i.itex_hora_prevista::text,'cad',e.exam_ts_cad::text,'crit',e.crit_id,'cnes',un.unsa_codigo_cnes,
 'cpf',nullif(f.entf_cpf,''),'cns',nullif(ii.isen_num_cad_sus::text,''),'cnsProf',nullif(ps.prsa_cns::text,''),'proc',pc.prci_codigo,
 'metodo',nullif(trim(r.lbrs_metodo),''),'real',r.lbrs_data_realizado,'rhora',r.lbrs_hora_realizado::text,'obs',nullif(r.lbrs_obs,''),
 'linhas',(select coalesce(json_agg(json_build_object('ordem',l.lblr_ordem,'campo',l.lblr_campo,'identacao',coalesce(l.lblr_identacao,0),'negrito',coalesce(l.lblr_chk_is_negrito,'f')='t',
   'valor',nullif(trim(l.lblr_valor_padrao),''),'unidade',nullif(trim(l.lblr_unidade_medida),''),'ref',nullif(trim(l.lblr_texto_valor_referencia),'')) order by l.lblr_ordem),'[]'::json)
   from tb_lab_exames_realizados_linha l where l.lbrs_idp=r.lbrs_idp and l.lbrs_ids=r.lbrs_ids and l.lblr_is_excluido='f'))
 from tb_itens_exames i
 join tb_exames_agendamento e on e.exam_idp=i.exam_idp and e.exam_ids=i.exam_ids
 join tb_procdimentos_cia pc on pc.prci_idp=i.prci_idp and pc.prci_ids=i.prci_ids
 join tb_info_saude_entidade_fisica ii on ii.isen_idp=e.isen_idp and ii.isen_ids=e.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=ii.entf_idp and f.entf_ids=ii.entf_ids
 join tb_unidades_saude_cnes un on un.limo_idp=e.limo_origem_idp and un.limo_ids=e.limo_origem_ids
 left join tb_profissionais_saude ps on ps.prsa_idp=e.prsa_idp and ps.prsa_ids=e.prsa_ids
 left join tb_lab_exames_realizados r on r.itex_idp=i.itex_idp and r.itex_ids=i.itex_ids and r.lbrs_is_excluido='f'
 where i.itex_is_excluido='f' and e.exam_is_excluido='f' and e.exam_is_laboratorial='t' and i.itex_data_prevista>='{desde}' and i.itex_data_prevista<'{ate}' and (r.lbrs_idp is not null or (coalesce(i.itex_is_cancelado,'f')='f' and coalesce(i.itex_is_desmarcado,'f')='f' and coalesce(i.itex_is_faltante,'f')='f')) {filtro_real}) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=3000)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("exames:", len([l for l in out.splitlines() if l.startswith("{")]), er[:400])
c.close()
