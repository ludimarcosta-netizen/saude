"""Extrai as chegadas para triagem (acolhimento) do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_agendamento_triagem_enfe + paciente + unidade (CNES). Janela: últimos N dias (padrão 365).
Uso: python extrair-chegadas.py <saida.jsonl> [dias]   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]; dias = int(sys.argv[2]) if len(sys.argv) > 2 else 365
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chegada',coalesce(a.agtr_ts_chegada, (a.agtr_data + coalesce(a.agtr_hora,'00:00'::time))::timestamp),'faltante',a.agtr_is_faltante,'saida',a.agtr_hora_saida,'dia',a.agtr_data,
 'acompanhante',nullif(a.agtr_acompanhante_nome,''),'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnes',u.unsa_codigo_cnes)
 from tb_agendamento_triagem_enfe a
 join tb_info_saude_entidade_fisica i on i.isen_idp=a.isen_idp and i.isen_ids=a.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join tb_unidades_saude_cnes u on u.unsa_idp=a.unsa_idp and u.unsa_ids=a.unsa_ids
 where a.agtr_is_excluido='f' and a.agtr_data>=current_date-{dias}) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
