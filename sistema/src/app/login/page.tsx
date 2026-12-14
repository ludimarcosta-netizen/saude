import { Card } from "@/components/Shell";
import { db } from "@/db/client";
import { obterConfigMunicipio } from "@/server/municipio";
import { FormLogin } from "./FormLogin";

export const dynamic = "force-dynamic";

export default async function Login() {
  const cfg = await obterConfigMunicipio(db);
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-[20px] font-bold text-white shadow-xs">
            +
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">
            {cfg.nome === "Município" ? "Saúde Municipal" : `Saúde · ${cfg.nome}`}
          </h1>
          <p className="mt-1 text-[13px] text-muted">{cfg.orgaoSaude}</p>
        </div>
        <Card>
          <h2 className="mb-4 text-[16px] font-semibold text-ink">Entrar no sistema</h2>
          <FormLogin />
        </Card>
      </div>
    </main>
  );
}
