import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { faasParaImpressao } from "@/server/agenda";
import { Assinatura, Folha } from "../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const quadro = "min-h-16 border border-black p-1";
const medidas = ["PA", "FC", "FR", "Temp.", "SatO2", "Peso", "Altura", "Glicemia"];

/** Ficha de Atendimento Ambulatorial (FAA): cabeçalho com paciente e profissional, campos em branco para o atendimento. Uma folha por paciente, como o Imp. FAAs do SIGSS. */
export default async function ImprimirFaa({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const s = await exigirSessao();
  const ids = ((await searchParams).ids ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const fichas = await faasParaImpressao(db, comoAtor(s), ids);
  return (
    <>
      {fichas.map((f, i) => {
        const dia = f.inicio.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
        const hora = f.inicio.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
        const endereco = [f.logradouro && `${f.logradouro}${f.numeroEnd ? `, ${f.numeroEnd}` : ""}`, f.bairro].filter(Boolean).join(" - ");
        return (
          <div key={f.id} style={i ? { breakBefore: "page" } : undefined}>
            <Folha titulo="Ficha de Atendimento Ambulatorial" unidade={f.unidade} cnes={f.cnes}>
              <div className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1 text-[14px]">
                <p className="col-span-2">Paciente: <b>{f.paciente}</b></p>
                <p>Nascimento: {br(f.nascimento)}</p><p>Sexo: {f.sexo}</p>
                <p>{f.cns ? `CNS ${f.cns}` : ""}</p><p>{f.cpf ? `CPF ${f.cpf}` : ""}</p>
                {endereco && <p className="col-span-2">Endereço: {endereco}</p>}
                <p>Data: {dia}</p><p>Horário: {hora}</p>
                <p className="col-span-2">Profissional: {f.profissional}</p>
              </div>
              <div className="mb-3 grid grid-cols-4 gap-2 text-[12px]">{medidas.map((m) => <div key={m} className="border border-black p-1">{m}:<br />&nbsp;</div>)}</div>
              <div className="space-y-3 text-[13px]">
                <div><p className="font-semibold">Queixa principal / anamnese</p><div className={`${quadro} min-h-28`} /></div>
                <div><p className="font-semibold">Exame físico</p><div className={`${quadro} min-h-24`} /></div>
                <div><p className="font-semibold">Hipótese diagnóstica (CID)</p><div className={quadro} /></div>
                <div><p className="font-semibold">Conduta / prescrição</p><div className={`${quadro} min-h-28`} /></div>
              </div>
              <Assinatura nome={f.profissional} cns={f.cnsProf} cbo={f.cbo} data={dia} />
            </Folha>
          </div>);
      })}
    </>
  );
}
