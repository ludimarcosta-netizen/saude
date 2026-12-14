"""Extrai a PRODUÇÃO AMBULATORIAL do sistema antigo (somente leitura) para JSONL, fora do repositório (dados pessoais).
Fontes (as mesmas de vw_relat_faturamento_ambulat do sistema antigo): consulta/agenda, procedimentos realizados,
procedimentos odontológicos e exames (no CNES do prestador). Filtra pela competência de apresentação.
Uso: python extrair-producao.py <AAAAMM inicial> <saida.jsonl>   (credenciais lidas de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
ini, saida = sys.argv[1], sys.argv[2]
if not re.fullmatch(r"\d{6}", ini): sys.exit("competência inicial AAAAMM")
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
pac = """left join tb_info_saude_entidade_fisica i on i.isen_idp=X.isen_idp and i.isen_ids=X.isen_ids
 left join def_entidades_fisicas f on f.entf_idp=i.entf_idp and f.entf_ids=i.entf_ids"""
prof = """left join tb_profissionais_saude ps on ps.prsa_idp=X.prsa_idp and ps.prsa_ids=X.prsa_ids
 left join tb_atividades_prof_cnes ap on ap.apcn_id=X.apcn_id"""
cia = "join tb_procdimentos_cia c on c.prci_idp=X.prci_idp and c.prci_ids=X.prci_ids"
def fonte(nome, tab, alias, idp, ids, data, ca, un_join, filtro, extra_joins="", pacalias=None):
    pa = (pacalias or alias)
    return f"""select json_build_object('fonte','{nome}','chave',{alias}.{idp}||'-'||{alias}.{ids},'cnes',un.unsa_codigo_cnes,'data',{alias}.{data},'ca',{alias}.{ca},
 'cpf',nullif(f.entf_cpf,''),'cns',nullif(i.isen_num_cad_sus::text,''),'cnsProf',nullif(ps.prsa_cns::text,''),'cbo',nullif(ap.apcn_cod::text,''),'proc',c.prci_codigo)
 from {tab} {alias} {extra_joins} {un_join}
 {pac.replace('X',pa)} {prof.replace('X',alias)} {cia.replace('X',alias)}
 where {filtro} and {alias}.{ca}>='{ini}'"""
q = [
 fonte("AGENDA","tb_agendamento_consulta","a","agco_idp","agco_ids","agco_data","agco_competencia_apresentacao",
  "join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids",
  "a.agco_is_excluido='f' and a.agco_is_faltante='f' and a.agco_is_desmarcado='f' and a.agco_is_cancelado='f'"),
 fonte("PROCEDIMENTO","tb_procedimentos_realizados","a","prre_idp","prre_ids","prre_data","prre_competencia_apresentacao",
  "join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids","a.prre_is_excluido='f'"),
 fonte("ODONTO","tb_procedimentos_odontologicos","a","podo_idp","podo_ids","podo_data","podo_competencia_apresentacao",
  "join tb_unidades_saude_cnes un on un.unsa_idp=a.unsa_idp and un.unsa_ids=a.unsa_ids","a.podo_is_excluido='f'"),
 fonte("EXAME","tb_itens_exames","a","itex_idp","itex_ids","itex_data_prevista","itex_competencia_apresentacao",
  "join def_ligacao_modular l on l.limo_idp=e.limo_destino_idp and l.limo_ids=e.limo_destino_ids join tb_unidades_saude_cnes un on un.unsa_idp=l.unsa_prestador_idp and un.unsa_ids=l.unsa_prestador_ids",
  "e.exam_is_excluido='f' and a.itex_is_excluido='f' and a.itex_is_faltante='f'",
  extra_joins="join tb_exames_agendamento e on e.exam_idp=a.exam_idp and e.exam_ids=a.exam_ids", pacalias="e"),
]
sql = "set client_encoding=utf8; set default_transaction_read_only=on;\ncopy (\n" + "\nunion all\n".join(q) + "\n) to stdout;"
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=900)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
print("linhas:", len([l for l in out.splitlines() if l.startswith("{")]), er[:300])
c.close()
