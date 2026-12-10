import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir, pode } from "@/server/rbac";
import { painelUti } from "@/server/uti";
import { FormEscore } from "./Formulario";

export default async function Uti() {
  const s = await exigirSessao();
  exigir(s.perfil, "internacao:ler");
  const pacientes = await painelUti(db, comoAtor(s));
  const registra = pode(s.perfil, "uti:escore");
  return (
    <Shell titulo="UTI · Pacientes críticos">
      <Card>
        {pacientes.length === 0 && <p className="text-muted">Nenhum paciente em leito de UTI. Cadastre leitos do tipo UTI em Internação.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {pacientes.map((p) => (
            <li key={p.internacaoId} className="space-y-2 py-3">
              <div><span className="font-medium">{p.leito}</span> · {p.paciente}</div>
              <div className="text-muted">{Object.keys(p.ultimo).length === 0 ? "Sem escore registrado" : Object.entries(p.ultimo).map(([k, v]) => `${k}: ${v}`).join(" · ")}</div>
              {registra && <FormEscore internacaoId={p.internacaoId} />}
            </li>))}
        </ul>
      </Card>
    </Shell>
  );
}
