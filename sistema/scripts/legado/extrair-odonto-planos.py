"""Extrai os PLANOS DE TRATAMENTO ODONTOLÓGICO do sistema antigo (somente leitura) para JSONL fora do repositório (dados pessoais).
Gera dois arquivos: <prefixo>-planos.jsonl (uma linha por procedimento do plano) e <prefixo>-dentes.jsonl (odontograma: só dentes com achado).
Fontes: tb_odonto_planos_tratamento, tb_odonto_procedimentos_plano, tb_odonto_denticao_plano.
Uso: python extrair-odonto-planos.py <AAAA-MM-DD início desde> <prefixo-de-saida>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
desde, pref = sys.argv[1], sys.argv[2]
if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", desde): sys.exit("data AAAA-MM-DD")
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
base = """from tb_odonto_planos_tratamento p
 join tb_info_saude_entidade_fisica i on i.isen_idp=p.isen_idp and i.isen_ids=p.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids
 left join tb_unidades_saude_cnes un on un.unsa_idp=p.unsa_idp and un.unsa_ids=p.unsa_ids
 left join tb_profissionais_saude ps on ps.prsa_idp=p.prsa_idp and ps.prsa_ids=p.prsa_ids
 left join tb_atendimento_consultas ac on ac.atco_idp=p.atco_idp and ac.atco_ids=p.atco_ids
 left join def_usuarios_sistema us on us.usis_idp=ac.usis_idp and us.usis_ids=ac.usis_ids"""
quem = "'cnes',un.unsa_codigo_cnes,'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'login',us.usis_login,'cnsProf',nullif(ps.prsa_cns::text,'')"
planos = f"""select json_build_object('plano',p.oplt_idp||'-'||p.oplt_ids,'ini',p.oplt_dt_inicio,'fim',coalesce(p.oplt_dt_finalizado::date,p.oplt_dt_fim),'psit',p.osit_id,{quem},
 'proc',c.prci_codigo,'dente',t.oppt_dente_num,'face',nullif(trim(t.oppt_face),''),'prev',t.oppt_dt_prevista,'isit',t.osit_id,'obs',nullif(t.oppt_obs,''))
 {base} join tb_odonto_procedimentos_plano t on t.oplt_idp=p.oplt_idp and t.oplt_ids=p.oplt_ids and t.oppt_is_excluido='f'
 join tb_procdimentos_cia c on c.prci_idp=t.prci_idp and c.prci_ids=t.prci_ids
 where p.oplt_is_excluido='f' and p.oplt_dt_inicio>='{desde}';"""
dentes = f"""select json_build_object('ini',p.oplt_dt_inicio,{quem},'dente',d.oddp_numero_dente::int,'tem',d.oddp_is_tem_dente='t','extraido',d.oddp_is_dente_extraido='t','extracao',d.oddp_is_extracao='t','rx',d.oddp_is_raio_x='t','sulco',d.oddp_is_sulco_pigmentado='t')
 {base} join tb_odonto_denticao_plano d on d.oplt_idp=p.oplt_idp and d.oplt_ids=p.oplt_ids and d.is_excluido='f' and d.oddp_numero_dente ~ '^[0-9]{{2}}$'
 where p.oplt_is_excluido='f' and p.oplt_dt_inicio>='{desde}' and (d.oddp_is_tem_dente<>'t' or d.oddp_is_dente_extraido='t' or d.oddp_is_extracao='t' or d.oddp_is_raio_x='t' or d.oddp_is_sulco_pigmentado='t');"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
for nome, sql in (("planos", planos), ("dentes", dentes)):
    i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=1200)
    i.write("set client_encoding=utf8; set default_transaction_read_only=on;\n" + sql); i.channel.shutdown_write()
    out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
    open(f"{pref}-{nome}.jsonl", "w", encoding="utf8").write(out)
    print(nome, "linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
