import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chamadasRecepcao } from "@/server/recepcao";
import { PainelVivo } from "@/components/PainelVivo";
import { vozConfigurada } from "@/server/voz";
import { CorDoLocal } from "@/components/CorDoLocal";
import { corDoLocal, listarLocais } from "@/server/locais";
import { falaPaciente } from "@/lib/domain/fala-painel";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";

/** Painel de chamado da Recepção para TV (SIGSS: Painel de Chamado Fila): atualiza a cada 5 s, só nome e inicial do sobrenome, sem menu. */
export default async function PainelRecepcao() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const chamados = await chamadasRecepcao(db, comoAtor(s), 5);
  const cores = await listarLocais(db, comoAtor(s));
  const [atual, ...anteriores] = chamados;
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 text-center">
      <PainelVivo chamadas={chamados.map((c) => ({ chave: `${c.nome}|${c.local}|${c.em?.getTime()}`, fala: falaPaciente(c.nome, c.local) }))} servidorDeVoz={vozConfigurada()} />
      <div aria-live="polite">
        <p className="text-[22px] text-muted">{atual?.fila ?? "Recepção"} — paciente chamado</p>
        <p className="text-[clamp(40px,9vw,120px)] font-semibold leading-tight">{atual?.nome ?? "Aguarde"}</p>
        {atual && <p className="mt-2 text-[clamp(28px,6vw,64px)]"><CorDoLocal cor={corDoLocal(cores, atual.local)} />{atual.local}</p>}
        {anteriores.length > 0 && <p className="mt-10 text-[22px] text-muted">Anteriores: {anteriores.map((c) => `${c.nome} (${c.local})`).join(" · ")}</p>}
      </div>
    </main>
  );
}
