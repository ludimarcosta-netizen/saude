"""Extrai o HISTÓRICO DE UNIFICAÇÃO de cadastros do SIGSS (somente leitura) como pares origem→destino, um por unificação, para JSONL fora do repositório.
Fonte: tb_historico_unificacao (cada linha é um registro de tabela afetado; aqui agrupado por par). Pares desfeitos (tipo D ou desunificada) ficam de fora.
Uso: python extrair-unificacoes.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('quando',max(h.hiun_ts_unificacao),'linhas',count(*),
 'cpfNovo',max(nullif(regexp_replace(coalesce(h.isen_entf_cpf_new,''),'\\D','','g'),'')),'cpfAntigo',max(nullif(regexp_replace(coalesce(h.isen_entf_cpf_old,''),'\\D','','g'),'')),
 'cnsNovo',max(nullif(regexp_replace(coalesce(h.isen_num_cad_sus_new,''),'\\D','','g'),'')),'cnsAntigo',max(nullif(regexp_replace(coalesce(h.isen_num_cad_sus_old,''),'\\D','','g'),'')),
 'nomeNovo',max(h.isen_nome_new),'nomeAntigo',max(h.isen_nome_old),
 'nascNovo',max(fn.entf_dt_nasc),'nascAntigo',max(fo.entf_dt_nasc),'maeNovo',max(nullif(fn.entf_nome_mae,'')),'maeAntigo',max(nullif(fo.entf_nome_mae,'')))
 from tb_historico_unificacao h
 left join tb_info_saude_entidade_fisica ion on ion.isen_idp=h.isen_idp_new and ion.isen_ids=h.isen_ids_new
 left join def_entidades_fisicas fn on fn.entf_idp=ion.entf_idp and fn.entf_ids=ion.entf_ids
 left join tb_info_saude_entidade_fisica ioo on ioo.isen_idp=h.isen_idp_old and ioo.isen_ids=h.isen_ids_old
 left join def_entidades_fisicas fo on fo.entf_idp=ioo.entf_idp and fo.entf_ids=ioo.entf_ids
 where h.is_excluido='f'
 group by h.isen_idp_old,h.isen_ids_old,h.isen_idp_new,h.isen_ids_new
 having count(*) filter (where h.hiun_tipo='D' or h.hiun_idp_desunificada is not null)=0) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("pares:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
