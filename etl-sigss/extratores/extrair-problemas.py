"""Extrai a lista de problemas/condições do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_problema (+ CID/CIAP) -> paciente e unidade pelo agendamento de origem; profissional pelo atendimento da consulta.
Uso: python extrair-problemas.py <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',p.prob_id,'descricao',p.prob_descricao,'status',p.status,'cid',cid.tcid_cod,'cidDescr',cid.tcid_descricao,'ciap',ci.ciap_cod,'em',p.ts_cad,
 'cnes',un.unsa_codigo_cnes,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'login',us.usis_login,
 'obs',(select nullif(e.prev_observacao,'') from tb_problema_evolucao e where e.prob_id=p.prob_id order by e.prev_id desc limit 1))
 from tb_problema p
 join tb_info_saude_entidade_fisica i on i.isen_idp=p.isen_idp and i.isen_ids=p.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join tb_cid cid on cid.tcid_id=p.tcid_id
 left join tb_ciap ci on ci.ciap_id=p.ciap_id
 left join tb_agendamento_consulta a on a.agco_idp=p.agco_idp and a.agco_ids=p.agco_ids
 left join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids
 left join tb_atendimento_consultas ac on ac.agco_idp=p.agco_idp and ac.agco_ids=p.agco_ids
 left join def_usuarios_sistema us on us.usis_idp=ac.usis_idp and us.usis_ids=ac.usis_ids
 where p.is_excluido='f') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
