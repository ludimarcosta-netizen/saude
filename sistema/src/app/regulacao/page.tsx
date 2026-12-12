import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { acompanhar, filaDeRegulacao } from "@/server/regulacao";
import { exigir, pode } from "@/server/rbac";
import { FormAgendar, FormCancelar, FormConcluir, FormEncaminhamento } from "./Formularios";

const COR: Record<string, string> = { VERMELHO: "bg-red-500", AMARELO: "bg-yellow-400", VERDE: "bg-green-500", AZUL: "bg-blue-500" };
const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");

export default async function Regulacao() {
  const s = await exigirSessao();
  exigir(s.perfil, "regulacao:ler");
  const a = comoAtor(s);
  const [fila, agendados] = await Promise.all([filaDeRegulacao(db, a), acompanhar(db, a)]);
  const regula = pode(s.perfil, "regulacao:regular");
  return (
    <Shell titulo="Regulação · Encaminhamentos">
      {pode(s.perfil, "regulacao:solicitar") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Novo encaminhamento</h2><FormEncaminhamento /></Card>}
      <Card className="mb-6">
        <h2 className="mb-3 text-[17px] font-semibold">Fila de espera ({fila.length})</h2>
        {fila.length === 0 && <p className="text-muted">Nenhum encaminhamento pendente.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {fila.map(({ e, paciente, posicao }) => (
            <li key={e.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center gap-2"><span className="text-muted">#{posicao}</span><span aria-label={`Risco ${e.risco}`} className={`inline-block size-3 rounded-full ${COR[e.risco]}`} />
                <span className="font-medium">{e.especialidade}</span> · {paciente} · <span className="text-muted">{e.cid10}</span></div>
              <p className="text-muted">{e.justificativa}</p>
              <div className="flex flex-wrap items-center gap-4">{regula && <FormAgendar id={e.id} />}<FormCancelar id={e.id} /><a href={`/imprimir/encaminhamento/${e.id}`} target="_blank" className="text-accent">Imprimir guia</a></div>
            </li>))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Agendados ({agendados.length})</h2>
        {agendados.length === 0 && <p className="text-muted">Nenhum encaminhamento agendado.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {agendados.map(({ e, paciente }) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span><span className="font-medium">{e.especialidade}</span> · {paciente} · {e.destino} · <span className="text-muted">{br(e.dataAgendada)}</span></span>
              <span className="flex items-center gap-3"><a href={`/imprimir/encaminhamento/${e.id}`} target="_blank" className="text-accent">Imprimir guia</a>{regula && <FormConcluir id={e.id} />}</span>
            </li>))}
        </ul>
      </Card>
      <p className="mt-6 text-[13px] text-muted">Regulação municipal local. Integração com SISREG/central estadual ainda não implementada.</p>
    </Shell>
  );
}
