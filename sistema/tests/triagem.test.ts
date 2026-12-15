import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);

describe("triagem / sinais vitais (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; t: typeof import("@/server/triagem"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, t: await import("@/server/triagem"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Triagem Teste ${suf}`, nascimento: "1980-04-04", sexo: "F", cns: cns("89805" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra medidas, lista e calcula IMC", async () => {
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", alturaCm: "170", paSistolica: "120", paDiastolica: "80" } as never);
    const l = await m.t.triagensDoCidadao(m.db, ator, pac);
    expect(l).toHaveLength(1);
    expect(m.t.imc(l[0].pesoKg, l[0].alturaCm)).toBe(24.2);
    expect(m.t.imc(null, "170")).toBeNull();
  });
  it("aceita vírgula decimal e campos vazios, como chegam do formulário", async () => {
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70,5", alturaCm: "170", temperaturaC: "36,5", paSistolica: "", paDiastolica: "", glicemia: "", observacao: "" } as never);
    const l = await m.t.triagensDoCidadao(m.db, ator, pac);
    expect(l.some((x) => Number(x.pesoKg) === 70.5 && Number(x.temperaturaC) === 36.5)).toBe(true);
  });
  it("guarda cintura, quadril, régua de dor e classificação de risco; rejeita dor fora de 0-10", async () => {
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, cinturaCm: "88,5", quadrilCm: "100", reguaDor: "7", risco: "URGENTE" } as never);
    const l = await m.t.triagensDoCidadao(m.db, ator, pac);
    expect(l.some((x) => Number(x.cinturaCm) === 88.5 && Number(x.quadrilCm) === 100 && x.reguaDor === 7 && x.risco === "URGENTE")).toBe(true);
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, reguaDor: "11" } as never)).rejects.toThrow(/0 e 10/);
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, risco: "ROXO" } as never)).rejects.toThrow();
  });
  it("rejeita valores absurdos, PA incompleta/invertida, vazio e perfil sem permissão", async () => {
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "800" } as never)).rejects.toThrow();
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, paSistolica: "120" } as never)).rejects.toThrow();
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, paSistolica: "80", paDiastolica: "120" } as never)).rejects.toThrow();
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac } as never)).rejects.toThrow();
    await expect(m.t.registrarTriagem(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, pesoKg: "70" } as never)).rejects.toThrow(/Acesso negado/);
  });
  it("protocolo de classificação: guarda o protocolo e os discriminadores; recusa protocolo inexistente, discriminador de outro protocolo e discriminador sem protocolo", async () => {
    const sc = await import("@/db/schema");
    const cod = "9" + suf.slice(0, 1);
    await m.db.insert(sc.protocoloRisco).values([
      { codigo: cod, nome: `Dor de teste ${suf}`, vermelho: ["Obstrução das vias aéreas"], laranja: ["Dor severa"], amarelo: ["Dor moderada"], verde: ["Dor leve"], azul: [] },
      { codigo: "8" + suf.slice(0, 1), nome: `Outro protocolo ${suf}`, vermelho: ["Choque"], laranja: [], amarelo: [], verde: [], azul: [] },
    ]).onConflictDoNothing();
    const medidas = { cidadaoId: pac, temperaturaC: "36,8" };
    await expect(m.t.registrarTriagem(m.db, ator, { ...medidas, protocoloCodigo: "77" } as never)).rejects.toThrow(/Protocolo de classificação não encontrado/);
    await expect(m.t.registrarTriagem(m.db, ator, { ...medidas, discriminadores: ["Dor severa"] } as never)).rejects.toThrow(/Escolha o protocolo/);
    await expect(m.t.registrarTriagem(m.db, ator, { ...medidas, protocoloCodigo: cod, discriminadores: ["Choque"] } as never)).rejects.toThrow(/não pertence ao protocolo/);
    await expect(m.t.registrarTriagem(m.db, ator, { ...medidas, protocoloCodigo: "1" } as never)).rejects.toThrow(/Protocolo inválido/);
    const t = await m.t.registrarTriagem(m.db, ator, { ...medidas, risco: "MUITO_URGENTE", protocoloCodigo: cod, discriminadores: ["Dor severa", "Dor moderada", "Dor severa"] } as never);
    expect(t).toMatchObject({ protocoloCodigo: cod, sintomas: "Dor severa # Dor moderada", risco: "MUITO_URGENTE" }); // repetido não duplica
    const so = await m.t.registrarTriagem(m.db, ator, { ...medidas, protocoloCodigo: cod } as never);
    expect(so).toMatchObject({ protocoloCodigo: cod, sintomas: null });
    const antigo = await m.t.registrarTriagem(m.db, ator, medidas as never);
    expect(antigo).toMatchObject({ protocoloCodigo: null, sintomas: null }); // sem protocolo continua valendo
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, protocoloCodigo: cod, discriminadores: ["Dor severa"] } as never)).rejects.toThrow(/ao menos uma medida/);
    expect((await m.t.protocolosDeRisco(m.db, ator)).some((x) => x.codigo === cod)).toBe(true);
    await expect(m.t.protocolosDeRisco(m.db, { ...ator, perfil: "FATURAMENTO" as const })).rejects.toThrow(/negado/);
  });
  it("tipo da glicemia: 0 a 3 (jejum, pós-prandial, pré-prandial, não especificado); exige a glicemia; registro sem tipo continua valendo", async () => {
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", glicemiaTipo: "4" } as never)).rejects.toThrow(/Tipo de glicemia inválido/);
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", glicemiaTipo: "0" } as never)).rejects.toThrow(/Informe a glicemia/);
    for (const [tipo, esperado] of [["0", 0], ["1", 1], ["2", 2], ["3", 3]] as const) {
      const t = await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, glicemia: "110", glicemiaTipo: tipo } as never);
      expect(t).toMatchObject({ glicemia: 110, glicemiaTipo: esperado });
    }
    expect(await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, glicemia: "95" } as never)).toMatchObject({ glicemia: 95, glicemiaTipo: null });
    expect(await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", glicemiaTipo: "" } as never)).toMatchObject({ glicemia: null, glicemiaTipo: null });
  });

  it("encaminha para profissional de destino na triagem: gera/reaproveita agendamento, lista na agenda e valida acesso", async () => {
    const sc = await import("@/db/schema");
    const ag = await import("@/server/agenda");
    const { hojeNoFuso, inicioDoDiaNoFuso } = await import("@/lib/domain/data-hora");

    const [med] = await m.db.insert(sc.usuario).values({ login: `tri-med-${suf}`, nome: `Dra Ana Triagem ${suf}`, senhaHash: "x", cbo: "225125" }).returning();
    await m.db.insert(sc.acesso).values({ usuarioId: med.id, estabelecimentoId: ator.estabelecimentoId, perfil: "RECEPCAO" }); // simula perfil migrado com CBO médico

    const [admSemCbo] = await m.db.insert(sc.usuario).values({ login: `tri-rec-${suf}`, nome: `Recepcao Sem CBO ${suf}`, senhaHash: "x" }).returning();
    await m.db.insert(sc.acesso).values({ usuarioId: admSemCbo.id, estabelecimentoId: ator.estabelecimentoId, perfil: "RECEPCAO" });

    const [inativo] = await m.db.insert(sc.usuario).values({ login: `tri-inat-${suf}`, nome: `Dr Inativo ${suf}`, senhaHash: "x", cbo: "225125", ativo: false }).returning();
    await m.db.insert(sc.acesso).values({ usuarioId: inativo.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" });

    const [outroEst] = await m.db.insert(sc.estabelecimento).values({ cnes: `99${suf.slice(-5)}`, nome: `UBS Outra ${suf}`, tipo: "UBS" }).returning();
    const [externo] = await m.db.insert(sc.usuario).values({ login: `tri-ext-${suf}`, nome: `Dr Externo ${suf}`, senhaHash: "x", cbo: "225125" }).returning();
    await m.db.insert(sc.acesso).values({ usuarioId: externo.id, estabelecimentoId: outroEst.id, perfil: "MEDICO" });

    const listaProfs = await m.t.profissionaisDestinoDaUnidade(m.db, ator);
    expect(listaProfs.some((x) => x.id === med.id && x.grupo === "MEDICO")).toBe(true);
    expect(listaProfs.some((x) => x.id === admSemCbo.id)).toBe(false);
    expect(listaProfs.some((x) => x.id === inativo.id)).toBe(false);
    expect(listaProfs.some((x) => x.id === externo.id)).toBe(false);

    // Exige ao menos uma medida mesmo escolhendo profissional destino e rejeita inativo/externo
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, profissionalDestinoId: med.id } as never)).rejects.toThrow(/ao menos uma medida/);
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", profissionalDestinoId: inativo.id } as never)).rejects.toThrow(/inativo ou sem acesso/);
    await expect(m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, pesoKg: "70", profissionalDestinoId: externo.id } as never)).rejects.toThrow(/inativo ou sem acesso/);

    const pacEnc = (await m.cid.criarCidadao(m.db, ator, { nome: `Encaminhado Tri ${suf}`, nascimento: "1988-08-08", sexo: "M", cns: cns("89851" + "55" + suf) })).id;
    const t = await m.t.registrarTriagem(m.db, ator, { cidadaoId: pacEnc, pesoKg: "75", risco: "MUITO_URGENTE", profissionalDestinoId: med.id } as never);
    expect(t.profissionalDestinoId).toBe(med.id);
    expect(t.agendamentoId).toBeTruthy();

    const hoje = hojeNoFuso();
    const diaAgenda = await ag.listarDia(m.db, ator, hoje, med.id);
    const linhaAg = diaAgenda.find((x) => x.agendamento?.a.id === t.agendamentoId);
    expect(linhaAg?.agendamento?.a).toMatchObject({ cidadaoId: pacEnc, status: "CHEGOU", urgencia: true, risco: "MUITO_URGENTE" });
    expect(linhaAg?.agendamento?.preparado).toBe(true);

    const hist = await m.t.triagensDoCidadao(m.db, ator, pacEnc);
    expect(hist[0].profissionalDestinoNome).toBe(med.nome);

    // Reaproveita agendamento existente do mesmo dia e profissional sem duplicar
    const pacAg = (await m.cid.criarCidadao(m.db, ator, { nome: `Agendado Tri ${suf}`, nascimento: "1984-04-04", sexo: "F", cns: cns("89852" + "55" + suf) })).id;
    const ini = inicioDoDiaNoFuso(hoje);
    const [hExist] = await m.db.insert(sc.agendaHorario).values({
      estabelecimentoId: ator.estabelecimentoId,
      profissionalId: med.id,
      inicio: new Date(ini.getTime() + 10 * 3600000 + (Number(suf) % 3600) * 1000),
      duracaoMin: 20,
    }).returning();
    const [agExist] = await m.db.insert(sc.agendamento).values({ horarioId: hExist.id, cidadaoId: pacAg, status: "AGENDADO" }).returning();
    const t2 = await m.t.registrarTriagem(m.db, ator, { cidadaoId: pacAg, pesoKg: "64", risco: "URGENTE", profissionalDestinoId: med.id } as never);
    expect(t2.agendamentoId).toBe(agExist.id);
    const [agAtualizado] = await m.db.select().from(sc.agendamento).where(eq(sc.agendamento.id, agExist.id));
    expect(agAtualizado).toMatchObject({ status: "CHEGOU", risco: "URGENTE" });
  });
});
