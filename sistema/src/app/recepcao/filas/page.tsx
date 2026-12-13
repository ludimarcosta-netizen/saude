import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { TIPOS_FILA, listarFilas } from "@/server/recepcao";
import { exigir } from "@/server/rbac";
import { apagarFila } from "../actions";
import { FormFila } from "../Formularios";

export const dynamic = "force-dynamic";
/** Cadastro de Fila (SIGSS): filas de serviço da unidade (tipo, cor, procedimentos atendidos). Só quem gere usuários. */
export default async function Filas({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "usuario:gerir");
  const { erro } = await searchParams;
  const filas = await listarFilas(db, comoAtor(s));
  return (
    <Shell titulo="Cadastro de Fila">
      <div className="janela">
        <div className="janela-titulo">Filas da unidade</div>
        {erro && <p role="alert" className="px-3 pt-2 text-[12px] text-bad">{erro}</p>}
        {filas.length === 0 && <p className="p-3 text-[12px] text-muted">Nenhuma fila cadastrada.</p>}
        {filas.map((f) => (
          <details key={f.id} className="border-b border-[#dfe8f1]">
            <summary className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[12px]"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: f.cor ?? "#8aa3bb" }} /><b>{f.nome}</b><span className="text-muted">{TIPOS_FILA[f.tipo as keyof typeof TIPOS_FILA]}{f.ativo ? "" : " · inativa"}{f.procedimentos.length ? ` · ${f.procedimentos.length} procedimento(s)` : ""}</span></summary>
            <FormFila fila={f} />
            <form action={apagarFila} className="px-3 pb-2"><input type="hidden" name="id" value={f.id} /><button className="text-[12px] text-bad underline">Excluir fila</button></form>
          </details>))}
      </div>
      <details className="janela mt-3"><summary className="janela-titulo cursor-pointer">Novo — cadastrar fila</summary><FormFila /></details>
      <p className="mt-2 text-[12px]"><Link href="/recepcao" className="text-accent underline">Voltar à Recepção</Link></p>
    </Shell>
  );
}
