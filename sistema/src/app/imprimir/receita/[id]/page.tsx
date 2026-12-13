import { db } from "@/db/client";
import { TIPOS_RECEITA, type TipoReceita } from "@/lib/domain/tipos-receita";
import { comoAtor, exigirSessao } from "@/server/auth";
import { receitaParaImpressao } from "@/server/receita";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
type Rec = Awaited<ReturnType<typeof receitaParaImpressao>>;

function Via({ x, via, de, comprador }: { x: Rec; via: number; de: number; comprador: boolean }) {
  const t = TIPOS_RECEITA[x.r.tipo as TipoReceita] ?? TIPOS_RECEITA.COMUM;
  return (
    <Folha titulo={`Receituário${x.r.tipo === "COMUM" ? "" : ` — ${t.nome}`}${de > 1 ? ` (${via}ª via — ${via === 1 ? "retenção da farmácia" : "paciente"})` : ""}`} unidade={x.unidade} cnes={x.cnes}>
      <p className="mb-4">Paciente: <b>{x.paciente}</b>{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
      <ol className="space-y-4">
        {x.itens.map((i, n) => (
          <li key={i.id}><b>{n + 1}. {i.medicamento}{i.concentracao ? ` ${i.concentracao}` : ""}</b> — qtd. {i.quantidade}<br /><span className="pl-5">{i.posologia}{i.viaAdministracao ? ` · via ${i.viaAdministracao.toLowerCase()}` : ""}{i.frequenciaDuracao ? ` · ${i.frequenciaDuracao}` : ""}</span></li>))}
      </ol>
      <p className="mt-6 text-[13px]">{x.r.usoContinuo ? "Uso contínuo. " : ""}Válida por {x.r.validadeDias} dias a partir de {br(x.r.emitidaEm)}.</p>
      <Assinatura nome={x.profissional} cns={x.cnsProf} cbo={x.cbo} data={br(x.r.emitidaEm)} />
      {comprador && (
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-black/40 pt-3 text-[12px]">
          <div><b>Identificação do comprador</b><p className="mt-2">Nome: ______________________________</p><p className="mt-2">RG: ______________ Órgão emissor: ________</p><p className="mt-2">Endereço: ___________________________</p><p className="mt-2">Telefone: ___________________________</p></div>
          <div><b>Identificação do fornecedor</b><p className="mt-2">Farmacêutico: ______________________</p><p className="mt-2">CRF: ________ Data: ___/___/______</p><p className="mt-2">Assinatura: ________________________</p></div>
        </div>)}
    </Folha>
  );
}

export default async function ImprimirReceita({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  const x = await receitaParaImpressao(db, comoAtor(s), id);
  const t = TIPOS_RECEITA[x.r.tipo as TipoReceita] ?? TIPOS_RECEITA.COMUM;
  return (
    <>
      {Array.from({ length: t.vias }, (_, n) => <div key={n} style={n > 0 ? { breakBefore: "page" } : undefined}><Via x={x} via={n + 1} de={t.vias} comprador={t.identificaComprador} /></div>)}
    </>
  );
}
