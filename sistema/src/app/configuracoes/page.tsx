import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { exigirSessao } from "@/server/auth";
import { obterConfigMunicipio } from "@/server/municipio";
import { exigir } from "@/server/rbac";
import { FormMunicipio } from "./FormMunicipio";

export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage() {
  const s = await exigirSessao();
  exigir(s.perfil, "usuario:gerir");
  const cfg = await obterConfigMunicipio(db);
  return (
    <Shell
      titulo="Configurações do município"
      subtitulo="Dados institucionais, identificação SUS (IBGE/CNPJ) e fuso horário usados em impressos, faturamento e agendas."
    >
      <Card>
        <FormMunicipio cfg={cfg} />
      </Card>
    </Shell>
  );
}
