"""Extrai os atestados e declarações do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_atestados -> tb_atendimento_consultas -> tb_agendamento_consulta (paciente e unidade) + usuário que atendeu.
Uso: python extrair-atestados.py <AAAA-MM-DD a partir de> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
desde, saida = sys.argv[1], sys.argv[2]
if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde): sys.exit("data AAAA-MM-DD")
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',t.ates_idp||'-'||t.ates_ids,'tipo',t.ates_tipo,'dias',t.ates_qtd_dias,'ini',t.ates_dt_inicial,'fim',t.ates_dt_final,
 'hi',t.ates_hora_inicial,'hf',t.ates_hora_final,'apto',t.ates_is_apto,'acomp',nullif(t.ates_acompanhante,''),'obs',nullif(t.ates_obs,''),'mostrouCid',t.ates_mostrou_cid,
 'emitido',t.ates_ts_cad,'cnes',un.unsa_codigo_cnes,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'login',us.usis_login)
 from tb_atestados t
 join tb_atendimento_consultas ac on ac.atco_idp=t.atco_idp and ac.atco_ids=t.atco_ids
 join tb_agendamento_consulta a on a.agco_idp=ac.agco_idp and a.agco_ids=ac.agco_ids
 join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids
 join tb_info_saude_entidade_fisica i on i.isen_idp=a.isen_idp and i.isen_ids=a.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join def_usuarios_sistema us on us.usis_idp=ac.usis_idp and us.usis_ids=ac.usis_ids
 where t.ates_ts_cad>='{desde}') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
