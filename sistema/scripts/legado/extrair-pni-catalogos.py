"""Extrai (somente leitura) os catálogos da vacinação do SIGSS (tb_pni_*) para JSONL fora do repositório: uma linha por item, {"t": tipo, ...}.
Tipos: imuno, dose, estrategia, grupo, local, via, produtor, lote. Só as contagens são impressas.
Uso: python extrair-pni-catalogos.py <saida.jsonl>
"""
import re, sys, os, paramiko
saida = sys.argv[1]
txt = open(os.path.expanduser("~/.Bancodedadossaude"), encoding="utf8").read()
g = lambda k: re.search(k + r"\s*[=:]\s*(.+)", txt).group(1).strip()
sql = """set client_encoding=utf8; set default_transaction_read_only=on;
copy (
 select json_build_object('t','imuno','codigo',ppro_codigo_rnds::text,'nome',trim(ppro_nome),'sigla',nullif(trim(ppro_sigla),''),'gestante',coalesce(ppro_is_aplicavel_gestante,'f')='t') from tb_pni_produto where is_excluido='f' and coalesce(ppro_codigo_rnds::text,'')<>''
 union all select json_build_object('t','dose','codigo',trim(pdos_dose),'nome',trim(pdos_descricao)) from tb_pni_dose where is_excluido='f' and coalesce(trim(pdos_dose),'')<>''
 union all select json_build_object('t','estrategia','codigo',pest_codigo_rnds::text,'nome',trim(pest_descri)) from tb_pni_estrategia where coalesce(pest_codigo_rnds::text,'')<>''
 union all select json_build_object('t','grupo','codigo',pgat_cod_rnds::text,'nome',trim(pgat_descricao)) from tb_pni_grupo_atendimento where is_excluido='f' and coalesce(pgat_cod_rnds::text,'')<>''
 union all select json_build_object('t','local','codigo',loap_codigo::text,'nome',trim(loap_descricao)) from tb_pni_local_aplicacao where is_excluido='f' and coalesce(loap_codigo::text,'')<>''
 union all select json_build_object('t','via','codigo',viad_codigo::text,'nome',trim(viad_descricao)) from tb_pni_via_administracao where is_excluido='f' and coalesce(viad_codigo::text,'')<>''
 union all select json_build_object('t','produtor','codigo',pprd_cod_ministerio::text,'nome',trim(pprd_nome)) from tb_pni_produtor where is_excluido='f' and coalesce(pprd_cod_ministerio::text,'')<>''
 union all select json_build_object('t','lote','imuno',p.ppro_codigo_rnds::text,'lote',trim(l.plpr_lote),'validade',l.plpr_validade,'produtor',nullif(pr.pprd_cod_ministerio::text,''),'ativo',coalesce(l.plpr_is_inativo,'f')='f' and coalesce(l.plpr_is_bloqueado,'f')='f')
   from tb_pni_lote_produto l join tb_pni_produto p on p.ppro_id=l.ppro_id left join tb_pni_produtor pr on pr.pprd_idp=l.pprd_idp and pr.pprd_ids=l.pprd_ids
   where l.plpr_is_excluido='f' and coalesce(trim(l.plpr_lote),'')<>'' and coalesce(p.ppro_codigo_rnds::text,'')<>''
) to stdout;"""
c = paramiko.SSHClient(); c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(g("IP"), username=g("User"), password=g("Password"), timeout=15, look_for_keys=False, allow_agent=False)
i, o, e = c.exec_command("sudo -n -u postgres psql -d sigsaudej -At -f -", timeout=300)
i.write(sql); i.channel.shutdown_write()
out = o.read().decode("utf8", "replace"); er = e.read().decode("utf8", "replace")
open(saida, "w", encoding="utf8").write(out)
import collections
print(dict(collections.Counter(re.search(r'"t" : "(\w+)"', l).group(1) for l in out.splitlines() if l.startswith("{"))), er[:300])
c.close()
