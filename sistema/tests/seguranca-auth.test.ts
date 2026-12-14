import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.loadEnvFile(".env");
const suf = `${String(Date.now()).slice(-6)}${randomInt(100, 999)}`;

describe("segurança, sessão, RBAC clínico, IDOR, rate limit e município", () => {
  let db: typeof import("@/db/client")["db"];
  let s: typeof import("@/db/schema");
  let auth: typeof import("@/server/auth");
  let sessao: typeof import("@/server/sessao");
  let prof: typeof import("@/server/profissional");
  let rec: typeof import("@/server/receita");
  let pa: typeof import("@/server/pronto-atendimento");
  let atest: typeof import("@/server/atestado");
  let ag: typeof import("@/server/agenda");
  let od: typeof import("@/server/odonto");
  let reg: typeof import("@/server/regulacao");
  let cid: typeof import("@/server/cidadao");
  let mun: typeof import("@/server/municipio");
  let rl: typeof import("@/server/rate-limit");
  let erroLib: typeof import("@/lib/domain/erro");

  let estA = "";
  let estB = "";
  let adminId = "";
  let pacId = "";
  let procOdonto = "";

  beforeAll(async () => {
    db = (await import("@/db/client")).db;
    s = await import("@/db/schema");
    auth = await import("@/server/auth");
    sessao = await import("@/server/sessao");
    prof = await import("@/server/profissional");
    rec = await import("@/server/receita");
    pa = await import("@/server/pronto-atendimento");
    atest = await import("@/server/atestado");
    ag = await import("@/server/agenda");
    od = await import("@/server/odonto");
    reg = await import("@/server/regulacao");
    cid = await import("@/server/cidadao");
    mun = await import("@/server/municipio");
    rl = await import("@/server/rate-limit");
    erroLib = await import("@/lib/domain/erro");

    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    adminId = u.id;
    estA = a.estabelecimentoId;
    const [b] = await db.insert(s.estabelecimento).values({ cnes: String(randomInt(7000000, 7999999)), nome: `Unidade B ${suf}`, tipo: "UBS" }).returning();
    estB = b.id;
    pacId = (await cid.criarCidadao(db, { usuarioId: adminId, estabelecimentoId: estA, perfil: "ADMIN" }, { nome: `Seg Pac ${suf}`, nascimento: "1990-01-01", sexo: "F" })).id;
    const [sg] = await db.select({ c: s.sigtapProcedimento.codigo }).from(s.sigtapProcedimento).limit(1);
    procOdonto = sg.c;
  });

  afterAll(async () => {
    rl.limparRateLimit();
    (await import("@/db/client")).pool.end();
  });

  it("discrimina JWT typ entre pre_sessao e sessao (rejeita troca de cookie)", async () => {
    const preToken = await sessao.assinarTokenPreSessao({ usuarioId: adminId, nome: "Admin", tokenVersao: 1 });
    const sesToken = await sessao.assinarTokenSessao({ usuarioId: adminId, nome: "Admin", estabelecimentoId: estA, perfil: "ADMIN", tokenVersao: 1 });
    expect(await sessao.verificarTokenPreSessao(preToken)).not.toBeNull();
    expect(await sessao.verificarTokenSessao(preToken)).toBeNull();
    expect(await sessao.verificarTokenSessao(sesToken)).not.toBeNull();
    expect(await sessao.verificarTokenPreSessao(sesToken)).toBeNull();
  });

  it("revoga imediatamente sessões ao desativar usuário (token_versao + acessosDoUsuario)", async () => {
    const [u] = await db.insert(s.usuario).values({ login: `revog-${suf}`, nome: "Usuario Revogado", senhaHash: "x" }).returning();
    await db.insert(s.acesso).values({ usuarioId: u.id, estabelecimentoId: estA, perfil: "RECEPCAO" });
    expect(await auth.acessosDoUsuario(u.id, db)).toHaveLength(1);
    expect(await auth.sessaoValidaNoBanco(db, { usuarioId: u.id, tokenVersao: 1 })).toBe(true);

    const atorAdmin = { usuarioId: adminId, estabelecimentoId: estA, perfil: "ADMIN" as const };
    const r = await prof.alterarStatusUsuario(db, atorAdmin, u.id, false);
    expect(r.ativo).toBe(false);
    expect(r.tokenVersao).toBe(2);
    expect(await auth.acessosDoUsuario(u.id, db)).toHaveLength(0);
    expect(await auth.sessaoValidaNoBanco(db, { usuarioId: u.id, tokenVersao: 1 })).toBe(false);
  });

  it("bloqueia escalação clínica do ENFERMEIRO, mas permite comparecimento e administração de dose", async () => {
    const med = { usuarioId: adminId, estabelecimentoId: estA, perfil: "MEDICO" as const };
    const enf = { usuarioId: adminId, estabelecimentoId: estA, perfil: "ENFERMEIRO" as const };

    await expect(rec.emitirReceita(db, enf, { cidadaoId: pacId, itens: [{ medicamento: "Dipirona", posologia: "6/6h", quantidade: 10 }] })).rejects.toThrow(/Acesso negado/);
    await expect(pa.prescreverMedicacao(db, enf, { cidadaoId: pacId, medicamento: "Dipirona", posologia: "6/6h" })).rejects.toThrow(/Acesso negado/);
    await expect(atest.emitirAtestado(db, enf, { cidadaoId: pacId, tipo: "AFASTAMENTO", dias: 2, mostrarCid: false })).rejects.toThrow(/Acesso negado/);

    const m = await pa.prescreverMedicacao(db, med, { cidadaoId: pacId, medicamento: "Dipirona", posologia: "6/6h" });
    await expect(pa.suspenderMedicacao(db, enf, m.id)).rejects.toThrow(/Acesso negado/);
    await expect(pa.administrarDose(db, enf, m.id)).resolves.toBeTruthy();
    await expect(atest.emitirAtestado(db, enf, { cidadaoId: pacId, tipo: "COMPARECIMENTO", mostrarCid: false })).resolves.toBeTruthy();
  });

  it("bloqueia IDOR entre unidades em agenda, cotas, odontologia e oráculo em regulação", async () => {
    const [profB] = await db.insert(s.usuario).values({ login: `profb-${suf}`, nome: "Prof B", senhaHash: "x" }).returning();
    const adminB = { usuarioId: profB.id, estabelecimentoId: estB, perfil: "ADMIN" as const };
    const recepA = { usuarioId: adminId, estabelecimentoId: estA, perfil: "RECEPCAO" as const };
    const dia = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
    await ag.gerarHorarios(db, adminB, { profissionalId: profB.id, dia, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 30 });
    const hsB = await ag.listarDia(db, adminB, dia, profB.id);
    const agB = await ag.agendar(db, adminB, { horarioId: hsB[0].h.id, cidadaoId: pacId });

    await expect(ag.cancelarAgendamento(db, recepA, agB.id, "tentativa indevida")).rejects.toThrow(/outra unidade/);
    await expect(ag.transferirAgendamento(db, recepA, agB.id, hsB[1].h.id)).rejects.toThrow(/outra unidade|Horário inexistente/);
    await expect(ag.criarCota(db, recepA, { destinoId: estB, inicio: dia, fim: dia, quantidade: 5 })).rejects.toThrow(/outra unidade/);

    const cotaB = await ag.criarCota(db, adminB, { destinoId: estB, inicio: dia, fim: dia, quantidade: 5 });
    await expect(ag.alterarCota(db, recepA, cotaB.id, { bloqueia: true })).rejects.toThrow(/outra unidade/);

    const planoB = await od.criarPlanoOdonto(db, { usuarioId: profB.id, estabelecimentoId: estB, perfil: "MEDICO" }, { cidadaoId: pacId, itens: [{ procedimento: procOdonto }] });
    const [itemB] = await db.select().from(s.planoOdontoProcedimento).where(eq(s.planoOdontoProcedimento.planoId, planoB.id));
    await expect(od.finalizarProcedimentoOdonto(db, { usuarioId: adminId, estabelecimentoId: estA, perfil: "MEDICO" }, itemB.id)).rejects.toThrow(/outro estabelecimento/);

    await expect(reg.cancelar(db, { usuarioId: adminId, estabelecimentoId: estA, perfil: "FARMACEUTICO" }, "00000000-0000-4000-8000-000000000000", "motivo valido")).rejects.toThrow(/Acesso negado/);
  });

  it("aplica rate limit após 10 tentativas e oculta erros SQL em mensagemErroPublica", () => {
    const chave = `login:127.0.0.1:teste-${suf}`;
    rl.limparRateLimit(chave);
    for (let i = 0; i < 10; i++) {
      expect(rl.verificarRateLimit(chave, 10, 60_000).permitido).toBe(true);
    }
    expect(rl.verificarRateLimit(chave, 10, 60_000).permitido).toBe(false);

    expect(erroLib.mensagemErroPublica(new Error('Failed query: select * from "usuario"'))).toBe("Não foi possível concluir a operação.");
    expect(erroLib.mensagemErroPublica(new erroLib.ErroAplicacao("Regra de negócio clara"))).toBe("Regra de negócio clara");
  });

  it("salva e lê municipio_config com validação de UF/IBGE/fuso e auditoria", async () => {
    const atorAdmin = { usuarioId: adminId, estabelecimentoId: estA, perfil: "ADMIN" as const };
    await expect(mun.salvarConfigMunicipio(db, { ...atorAdmin, perfil: "MEDICO" }, { nome: "X", uf: "GO", orgaoSaude: "SMS", siglaOrgao: "SMS", fusoHorario: "America/Sao_Paulo" })).rejects.toThrow(/Acesso negado/);
    await expect(mun.salvarConfigMunicipio(db, atorAdmin, { nome: "Teste", uf: "GO", orgaoSaude: "SMS", siglaOrgao: "SMS", fusoHorario: "Fuso/Invalido" })).rejects.toThrow(/Fuso horário/);

    const salvo = await mun.salvarConfigMunicipio(db, atorAdmin, {
      nome: "Município Piloto",
      uf: "mt",
      ibge: "5103403",
      orgaoSaude: "Secretaria de Saúde Piloto",
      siglaOrgao: "SMS",
      fusoHorario: "America/Cuiaba",
    });
    expect(salvo.uf).toBe("MT");
    expect(salvo.fusoHorario).toBe("America/Cuiaba");
    expect((await mun.obterConfigMunicipio(db)).nome).toBe("Município Piloto");
    await db.delete(s.municipioConfig);
    mun.limparCacheMunicipio();
  });
});
