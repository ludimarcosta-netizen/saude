import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pode } from "@/server/rbac";
import { listarVeiculos, listarViagens } from "@/server/transporte";
import { alternar } from "./actions";
import { FormVeiculo, FormViagem } from "./Formularios";

const br = (d: string) => d.split("-").reverse().join("/");
export default async function Transporte() {
  const s = await exigirSessao();
  const ator = comoAtor(s);
  const [veiculos, viagens] = await Promise.all([listarVeiculos(db, ator), listarViagens(db, ator)]);
  const escreve = pode(s.perfil, "regulacao:regular");
  return (
    <Shell titulo="Transporte · Veículos e viagens">
      {escreve && veiculos.some((v) => v.ativo) && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Nova viagem</h2><FormViagem veiculos={veiculos.filter((v) => v.ativo).map((v) => ({ id: v.id, rotulo: `${v.placa} · ${v.modelo}${v.lugares ? ` (${v.lugares} lugares)` : ""}` }))} /></Card>}
      <Card className="mb-6">
        <h2 className="mb-3 text-[17px] font-semibold">Viagens</h2>
        {viagens.length === 0 ? <p className="text-muted">Nenhuma viagem registrada.</p> : (
          <ul className="divide-y divide-hairline text-[14px]">{viagens.map(({ v, placa, modelo, motorista, passageiros }) => (
            <li key={v.id} className="py-3"><b>{br(v.dataSaida)}{v.horaSaida ? ` ${v.horaSaida}` : ""}</b> · {v.localSaida} → {v.destino} · {placa} {modelo}{motorista ? ` · ${motorista}` : ""}{v.kmSaida != null ? ` · km ${v.kmSaida}${v.kmRetorno != null ? `–${v.kmRetorno}` : ""}` : ""}
              {passageiros.length > 0 && <p className="text-muted">{passageiros.map((p) => `${p.nome}${p.acompanhante ? " (acompanhante)" : ""}`).join(", ")}</p>}</li>))}</ul>)}
      </Card>
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Veículos</h2>
        {escreve && <div className="mb-4"><FormVeiculo /></div>}
        <ul className="divide-y divide-hairline text-[14px]">{veiculos.map((v) => (
          <li key={v.id} className="flex items-center justify-between py-2"><span><b>{v.placa}</b> · {v.modelo}{v.ano ? ` ${v.ano}` : ""}{v.lugares ? ` · ${v.lugares} lugares` : ""}{v.terceirizado ? " · terceirizado" : ""}{!v.ativo ? <span className="text-muted"> · inativo</span> : null}</span>
            {escreve && <form action={alternar}><input type="hidden" name="id" value={v.id} /><button className="text-[13px] text-accent">{v.ativo ? "Inativar" : "Ativar"}</button></form>}</li>))}</ul>
      </Card>
    </Shell>
  );
}
