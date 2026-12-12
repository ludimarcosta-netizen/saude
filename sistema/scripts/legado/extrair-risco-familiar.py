"""Extrai o histórico de risco familiar do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Família identificada por até 4 membros (CPF/CNS), que o importador usa para achar a família nova.
Uso: python extrair-risco-familiar.py <desde AAAA-MM-DD> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[2]; desde = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',r.rifa_id,'data',r.rifa_data,'acamado',r.rifa_qtd_acamado,'defFis',r.rifa_qtd_deficiente_fisico,'defMen',r.rifa_qtd_deficiente_mental,
 'saneamento',r.rifa_is_baixa_cond_sanea,'desnutricao',r.rifa_qtd_desnutricao,'quimico',r.rifa_qtd_dependente_quimico,'desempregado',r.rifa_qtd_desempregado,'analfabeto',r.rifa_qtd_analfabeto,
 'menor6m',r.rifa_qtd_menor_seis_meses,'maior70',r.rifa_qtd_maior_setenta_anos,'has',r.rifa_qtd_hipertenso,'dm',r.rifa_qtd_diabetes,'comodo',r.rifa_morador_comodo,'escore',r.rifa_escore_total,'risco',r.rifa_risco_familiar,
 'membros',(select json_agg(json_build_object('cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''))) from (select d.isen_idp, d.isen_ids from tb_domicilios_enti_fisicas d where d.fami_idp=r.fami_idp and d.fami_ids=r.fami_ids and d.doen_is_removido='f' limit 4) d
   join tb_info_saude_entidade_fisica i on i.isen_idp=d.isen_idp and i.isen_ids=d.isen_ids left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids))
 from tb_risco_familiar r where r.is_excluido='f' and r.rifa_data is not null and r.rifa_data>=%s) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql % ("'"+re.sub(r'[^0-9-]','',desde)+"'")); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
