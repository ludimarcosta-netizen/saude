import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { painel } from "@/server/fila";
import { chamadasRecentes } from "@/server/fila-integrada";
import { falaPaciente, falaSenha } from "@/lib/domain/fala-painel";
import { PainelVivo } from "@/components/PainelVivo";
import { vozConfigurada } from "@/server/voz";
import { CorDoLocal } from "@/components/CorDoLocal";
import { corDoLocal, listarLocais } from "@/server/locais";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";

/** Painel para TV: atualiza a cada 5 s, sem nome de paciente, sem menu. */
export default async function Painel() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const p = await painel(db, comoAtor(s));
  const pacientes = await chamadasRecentes(db, comoAtor(s));
  const cores = await listarLocais(db, comoAtor(s));
  const [atual, ...anteriores] = p.chamadas;
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 text-center">
      <PainelVivo chamadas={[...p.chamadas.map((c) => ({ chave: `senha|${c.id}|${c.guiche}`, fala: falaSenha(c.senha, String(c.guiche)) })), ...pacientes.map((c) => ({ chave: `pac|${c.nome}|${c.local}|${c.em.getTime()}`, fala: falaPaciente(c.nome, c.local) }))]} servidorDeVoz={vozConfigurada()} />
      <div aria-live="polite">
        <p className="text-[22px] text-muted">Senha chamada</p>
        <p className="text-[clamp(80px,22vw,260px)] font-semibold leading-none tracking-tight">{atual?.senha ?? "—"}</p>
        <p className="mt-2 text-[clamp(28px,6vw,64px)]">{atual ? `Guichê ${atual.guiche}` : "Aguarde"}</p>
        {anteriores.length > 0 && <p className="mt-10 text-[22px] text-muted">Anteriores: {anteriores.map((c) => `${c.senha} (${c.guiche})`).join(" · ")}</p>}
        <p className="mt-4 text-[18px] text-muted">{p.aguardando} aguardando</p>
        {pacientes.length > 0 && <div className="mt-10 border-t border-hairline pt-6"><p className="text-[22px] text-muted">Paciente chamado</p><p className="text-[clamp(36px,8vw,96px)] font-semibold leading-tight">{pacientes[0].nome}</p><p className="text-[clamp(24px,5vw,56px)]"><CorDoLocal cor={corDoLocal(cores, pacientes[0].local)} />{pacientes[0].local}</p>
          {pacientes.length > 1 && <p className="mt-4 text-[20px] text-muted">Anteriores: {pacientes.slice(1).map((c) => `${c.nome} (${c.local})`).join(" · ")}</p>}</div>}
      </div>
    </main>
  );
}
