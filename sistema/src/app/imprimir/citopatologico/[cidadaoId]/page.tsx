import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { requisicaoCitopatologico } from "@/server/citopatologico";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const RACA: Record<number, string> = { 1: "Branca", 2: "Preta", 3: "Parda", 4: "Amarela", 5: "Indígena" };
const Caixa = ({ t }: { t: string }) => <span className="mr-4 inline-block whitespace-nowrap"><span className="mr-1 inline-block h-3 w-3 border border-black align-middle" />{t}</span>;
const Linha = ({ t, opcoes = ["Sim", "Não", "Não sabe"] }: { t: string; opcoes?: string[] }) => <p className="mt-1.5"><span className="inline-block w-[58%]">{t}</span>{opcoes.map((o) => <Caixa key={o} t={o} />)}</p>;

/** Requisição de Exame Citopatológico do Colo do Útero, no padrão do Ministério (SISCAN): dados preenchidos, anamnese e inspeção do colo para marcar à mão. */
export default async function ImprimirCitopatologico({ params }: { params: Promise<{ cidadaoId: string }> }) {
  const s = await exigirSessao();
  const x = await requisicaoCitopatologico(db, comoAtor(s), (await params).cidadaoId);
  return (
    <Folha titulo="Requisição de exame citopatológico do colo do útero" unidade={x.unidade} cnes={x.cnes}>
      <section className="text-[13px]">
        <h2 className="mb-1 mt-2 border-b border-black font-semibold uppercase">Identificação da usuária</h2>
        <p><b>Nome:</b> {x.nome}</p>
        <p><b>Nome da mãe:</b> {x.nomeMae ?? "________________________________"}</p>
        <p><b>Nascimento:</b> {br(x.nascimento)} · <b>Idade:</b> {x.idade} anos · <b>Raça/cor:</b> {x.racaCor ? RACA[x.racaCor] : "__________"}</p>
        <p><b>CNS:</b> {x.cns ?? "_______________"}{x.cpf ? ` · CPF ${x.cpf}` : ""}{x.telefone ? ` · Tel. ${x.telefone}` : ""}</p>
        <p><b>Endereço:</b> {[x.logradouro && `${x.logradouro}${x.numero ? `, ${x.numero}` : ""}`, x.bairro].filter(Boolean).join(" · ") || "________________________________"}</p>

        <h2 className="mb-1 mt-4 border-b border-black font-semibold uppercase">Anamnese</h2>
        <p className="mt-1.5">Motivo do exame: <Caixa t="Rotina" /><Caixa t="Repetição (alteração citológica prévia)" /><Caixa t="Seguimento" /></p>
        <Linha t="Fez o exame preventivo (Papanicolau) alguma vez?" />
        <p className="mt-1.5">Ano da última coleta: __________</p>
        <Linha t="Usa DIU?" /><Linha t="Está grávida?" /><Linha t="Usa pílula anticoncepcional?" /><Linha t="Usa hormônio/reposição hormonal?" />
        <Linha t="Já fez tratamento por radioterapia?" /><Linha t="Tem sangramento após relações sexuais?" /><Linha t="Tem sangramento após a menopausa?" />
        <p className="mt-1.5">Data da última menstruação / menopausa: ___/___/______ <Caixa t="Não lembra" /><Caixa t="Menopausa" /></p>

        <h2 className="mb-1 mt-4 border-b border-black font-semibold uppercase">Inspeção do colo</h2>
        <p className="mt-1.5"><Caixa t="Normal" /><Caixa t="Ausência do colo (anomalia)" /><Caixa t="Colo alterado" /><Caixa t="Colo não visualizado" /></p>
        <p className="mt-1.5">Sinais sugestivos de DST: <Caixa t="Sim" /><Caixa t="Não" /> · Sinais sugestivos de câncer: <Caixa t="Sim" /><Caixa t="Não" /></p>
        <p className="mt-1.5">Observações: ______________________________________________________________</p>

        <h2 className="mb-1 mt-4 border-b border-black font-semibold uppercase">Responsável pela coleta</h2>
        <p>Data da coleta: ___/___/______ · <b>Profissional:</b> {x.profissional.nome}{x.profissional.cns ? ` · CNS ${x.profissional.cns}` : ""}</p>
      </section>
      <Assinatura nome={x.profissional.nome} cns={x.profissional.cns} cbo={x.profissional.cbo} data={br(x.hoje)} />
    </Folha>
  );
}
