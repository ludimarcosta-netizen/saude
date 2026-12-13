import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { cartaoParaImpressao } from "@/server/cidadao";
import { CartaoImprimir } from "./CartaoImprimir";

const br = (d: string) => d.split("-").reverse().join("/");

/** Cartão de identificação do usuário do serviço (tamanho de cartão): nome, CNS, CPF, nascimento e mãe. */
export default async function ImprimirCartao({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await cartaoParaImpressao(db, comoAtor(s), (await params).id);
  return (
    <CartaoImprimir>
      <p className="text-[9px] uppercase tracking-wide">Fundo Municipal de Saúde de Chapadão do Céu</p>
      <p className="text-[10px] font-semibold">{x.unidade} · CNES {x.cnes}</p>
      <p className="mt-2 text-[14px] font-bold leading-tight">{x.nomeSocial || x.nome}</p>
      {x.nomeSocial && <p className="text-[9px]">Nome civil: {x.nome}</p>}
      <p className="mt-1 text-[11px]">Cartão Nacional de Saúde: <b className="tabular-nums">{x.cns ?? "não informado"}</b></p>
      <p className="text-[11px]">CPF: {x.cpf ?? "—"} · Nasc.: {br(x.nascimento)}</p>
      {x.nomeMae && <p className="text-[10px]">Mãe: {x.nomeMae}</p>}
    </CartaoImprimir>
  );
}
