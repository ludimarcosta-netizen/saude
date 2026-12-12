"""Extrai as gestações do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Fonte: tb_gestante + último acompanhamento em tb_sisprenatal (risco, antecedentes, fatores). Traz as ATIVAS e as encerradas desde a data informada.
Uso: python extrair-gestacoes.py <AAAA-MM-DD desfecho desde> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
desde, saida = sys.argv[1], sys.argv[2]
if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde): sys.exit("data AAAA-MM-DD")
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
AC = ["cardiopatia", "diabetes", "doemental", "eclampsia", "hipertensao", "preeclam", "trombo"]
GA = ["alcool", "cigarros", "drogas", "viodomes", "cardiopatia", "diages", "eclampsia", "hipertensao", "preeclampsia", "hiv", "ciur", "isoimuno", "olipoli", "incontinencia", "infecurina", "posdatismo", "rotura", "partoprematuro", "usoinsulina"]
flags = ",".join([f"'ac_{a}',p.prna_ac_{a}::text" for a in AC] + [f"'ga_{a}',p.prna_ga_{a}::text" for a in GA])
sql = f"""set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('chave',g.gest_id,'ativa',(g.status='ATIVO' and g.gest_dt_desfecho is null),'dum',g.gest_dum,'dpp',g.gest_dpp,'desfechoEm',g.gest_dt_desfecho,
 'previas',g.gest_previa,'vaginais',g.gest_partos_vaginais,'cesareas',g.gest_cesareas,'abortos',g.gest_abortos,
 'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'risco',p.prna_risco,'tipoParto',p.prna_tipo_parto,'localParto',p.prna_local_parto,{flags})
 from tb_gestante g
 join tb_info_saude_entidade_fisica i on i.isen_idp=g.isen_idp and i.isen_ids=g.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join lateral (select * from tb_sisprenatal s where s.gest_id=g.gest_id and s.prna_is_excluido='f' order by s.prna_dt_consulta desc nulls last limit 1) p on true
 where g.is_excluido='f' and (g.gest_dt_desfecho is null or g.gest_dt_desfecho>='{desde}')) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
