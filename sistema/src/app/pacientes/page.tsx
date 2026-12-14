import Link from "next/link";
import { Acao, Card, Shell } from "@/components/Shell";
import { Paginacao } from "@/components/ui/Paginacao";
import { Badge, btnPrimary, EmptyState } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaosPaginado } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import { FormCidadao } from "./Formularios";

export default async function Pacientes({ searchParams }: { searchParams: Promise<{ q?: string; pagina?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const pagina = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);
  const { itens: lista, total, porPagina } = await buscarCidadaosPaginado(db, comoAtor(s), q, { pagina, porPagina: 25 });

  return (
    <Shell
      titulo="Pacientes"
      subtitulo="Cadastro municipal unificado, busca fonética por nome, CPF, CNS ou prontuário."
    >
      <Card className="mb-6">
        <form role="search" className="mb-4 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="q">
            Buscar paciente
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Nome (busca fonética), CNS, CPF ou nº do prontuário…"
            className="min-w-60 flex-1 rounded-lg border border-hairline bg-surface-soft/50 px-3.5 py-2 text-[14px] text-ink placeholder:text-muted focus:border-accent focus:bg-card focus:outline-none"
          />
          <button className={btnPrimary}>Buscar</button>
        </form>

        {lista.length === 0 ? (
          <EmptyState
            titulo="Nenhum paciente encontrado"
            descricao={q ? "Tente buscar pelo primeiro nome, nome da mãe, CPF ou CNS." : "Nenhum cidadão cadastrado nesta base ainda."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                  <th className="px-3 py-2.5">Paciente</th>
                  <th className="px-3 py-2.5">Nascimento</th>
                  <th className="px-3 py-2.5">Mãe</th>
                  <th className="px-3 py-2.5">CPF / CNS</th>
                  <th className="px-3 py-2.5 text-right">Prontuário</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {lista.map((p) => (
                  <tr key={p.id} className="transition hover:bg-surface-soft/60">
                    <td className="px-3 py-2.5">
                      <Link href={`/pacientes/${p.id}`} className="font-medium text-ink hover:text-accent">
                        {p.nome}
                      </Link>
                      {p.nomeSocial && <span className="ml-2 text-[12px] text-muted">({p.nomeSocial})</span>}
                      {!p.ativo && (
                        <Badge variant="bad" className="ml-2">
                          Inativo
                        </Badge>
                      )}
                      {p.bloqueioTipo && (
                        <Badge variant="warn" className="ml-2">
                          Bloqueado
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-muted">
                      {p.nascimento.split("-").reverse().join("/")}
                    </td>
                    <td className="px-3 py-2.5 text-muted">{p.nomeMae ?? "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                      <div>{p.cpf ? `CPF ${p.cpf}` : "—"}</div>
                      {p.cns && <div>CNS {p.cns}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={`/pacientes/${p.id}`}
                        className="text-[13px] font-medium text-accent hover:underline"
                      >
                        Abrir →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Paginacao
          pagina={pagina}
          porPagina={porPagina}
          total={total}
          basePath="/pacientes"
          searchParams={{ q: q || undefined }}
        />
      </Card>

      {pode(s.perfil, "cidadao:escrever") && (
        <Acao titulo="Cadastrar novo paciente">
          <FormCidadao />
        </Acao>
      )}
    </Shell>
  );
}
