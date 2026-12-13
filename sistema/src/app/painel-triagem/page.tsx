import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chamadasRecentes } from "@/server/fila-integrada";
import { PainelVivo } from "@/components/PainelVivo";
import { vozConfigurada } from "@/server/voz";
import { CorDoLocal } from "@/components/CorDoLocal";
import { corDoLocal, listarLocais } from "@/server/locais";
import { falaPaciente } from "@/lib/domain/fala-painel";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";

/** Painel de chamado da triagem para TV (SIGSS: Painel de Chamado Triagem): atualiza a cada 5 s, só nome e sobrenome abreviado, sem menu. */
export default async function PainelTriagem() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const chamados = await chamadasRecentes(db, comoAtor(s), 5, "TRIAGEM");
  const cores = await listarLocais(db, comoAtor(s));
  const [atual, ...anteriores] = chamados;
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 text-center">
      <PainelVivo chamadas={chamados.map((c) => ({ chave: `${c.nome}|${c.local}|${c.em.getTime()}`, fala: falaPaciente(c.nome, c.local, "TRIAGEM") }))} servidorDeVoz={vozConfigurada()} />
      <div aria-live="polite">
        <p className="text-[22px] text-muted">Triagem — paciente chamado</p>
        <p className="text-[clamp(40px,9vw,120px)] font-semibold leading-tight">{atual?.nome ?? "Aguarde"}</p>
        {atual && <p className="mt-2 text-[clamp(28px,6vw,64px)]"><CorDoLocal cor={corDoLocal(cores, atual.local)} />{atual.local}</p>}
        {anteriores.length > 0 && <p className="mt-10 text-[22px] text-muted">Anteriores: {anteriores.map((c) => `${c.nome} (${c.local})`).join(" · ")}</p>}
      </div>
    </main>
  );
}
