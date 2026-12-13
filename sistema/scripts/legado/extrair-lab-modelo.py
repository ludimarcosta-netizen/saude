"""Extrai o MODELO DE LAUDO do laboratório do SIGSS (somente leitura): linhas (parâmetros) por procedimento SIGTAP e valores de referência por idade (dias) e sexo,
para JSONL fora do repositório. Fonte: tb_lab_laudo_linhas_padrao, tb_lab_laudo_linha_vlr_ref_pad, tb_lab_exames, tb_procdimentos_cia.
Uso: python extrair-lab-modelo.py <saida.jsonl>   (credenciais de ~/.Bancodedadossaude; nada é impresso)
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (select json_build_object('tipo','linha','procedimento',c.prci_codigo,'ordem',p.lblp_ordem,'campo',p.lblp_campo,'identacao',coalesce(p.lblp_identacao,0),
  'digitavel',p.lblp_is_digitacao='t','unidade',nullif(p.lblp_unidade_medida,''),'valorPadrao',nullif(p.lblp_valor_padrao,''),'negrito',p.lblp_chk_is_negrito='t')
 from tb_lab_laudo_linhas_padrao p
 join tb_lab_exames e on e.lbpc_idp=p.lbpc_idp and e.lbpc_ids=p.lbpc_ids and e.lbpc_is_excluido='f'
 join tb_procdimentos_cia c on c.prci_idp=e.prci_idp and c.prci_ids=e.prci_ids
 where p.lblp_is_excluido='f' and c.prci_codigo ~ '^[0-9]{10}$'
 union all
 select json_build_object('tipo','ref','procedimento',c.prci_codigo,'ordem',p.lblp_ordem,'idadeMin',r.lbvr_idade_minima,'idadeMax',r.lbvr_idade_maxima,
  'sexo',lower(coalesce(r.lbvr_sexo,'a')),'texto',r.lbvr_valor_referencia,'script',nullif(r.lbvr_script_referencia,''))
 from tb_lab_laudo_linha_vlr_ref_pad r
 join tb_lab_laudo_linhas_padrao p on p.lblp_idp=r.lblp_idp and p.lblp_ids=r.lblp_ids and p.lblp_is_excluido='f'
 join tb_lab_exames e on e.lbpc_idp=p.lbpc_idp and e.lbpc_ids=p.lbpc_ids and e.lbpc_is_excluido='f'
 join tb_procdimentos_cia c on c.prci_idp=e.prci_idp and c.prci_ids=e.prci_ids
 where r.lbvr_is_excluido='f' and c.prci_codigo ~ '^[0-9]{10}$' and coalesce(r.lbvr_valor_referencia,'')<>'') to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=600)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
L = [l for l in out.splitlines() if l.startswith("{")]
print("linhas:", sum('"tipo" : "linha"' in l or '"tipo":"linha"' in l for l in L), "referências:", sum('"tipo" : "ref"' in l or '"tipo":"ref"' in l for l in L), er[:300])
c.close()
