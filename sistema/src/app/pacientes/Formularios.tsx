"use client";
import { useActionState, useState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorProduto, SeletorSigtap } from "@/components/ui/Seletores";
import {
  btnPrimary,
  btnSecondary,
  btnSm,
  FormFeedback,
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
} from "@/components/ui/primitives";
import { BLOCOS_BUCAL } from "@/lib/domain/risco-bucal-blocos";
import { rotuloCbo } from "@/lib/domain/cbo-rotulos";
import { TIPOS_BLOQUEIO } from "@/lib/domain/tipos-bloqueio";
import { TIPOS_RECEITA } from "@/lib/domain/tipos-receita";
import { PERGUNTAS, REFEICOES, RESPOSTA, type Faixa } from "@/lib/integracoes/esus/consumo-alimentar";
import {
  alergias,
  anexar,
  atender,
  atestar,
  bloqueioCadastro,
  cadastrar,
  dadosPessoais,
  encaminharPaciente,
  evoluirProblemaPaciente,
  foto,
  laudarApac,
  marcarDente,
  medicar,
  numeroProntuario,
  observar,
  orientarPaciente,
  pedirExamePaciente,
  planejar,
  planejarOdonto,
  problemar,
  receitar,
  registrarAnamneseOdontoPaciente,
  registrarConsumo,
  registrarEnf,
  registrarProcedimento,
  riscoBucal,
  salvarContato,
  triar,
  vacinar,
  visitar,
  type Estado,
} from "./actions";

const campo = inputCls;
const rotulo = labelCls;
const botao = btnPrimary;

function Msg({ e }: { e: Estado }) {
  return <FormFeedback estado={e} />;
}

type Contato = {
  telefone: string | null;
  email: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  municipioIbge: string | null;
  uf: string | null;
  racaCor: number | null;
  etnia?: string | null;
  nacionalidade: number | null;
  nomePai: string | null;
  municipioNascimentoIbge: string | null;
  situacaoRua: boolean | null;
};

export function FormCidadao() {
  const c = undefined as Contato | undefined;
  const [e, acao, p] = useActionState<Estado, FormData>(cadastrar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-2" aria-label="Novo paciente">
      <label className={`${rotulo} sm:col-span-2`}>Nome completo *<input name="nome" required className={campo} /></label>
      <label className={rotulo}>Nome social<input name="nomeSocial" className={campo} /></label>
      <label className={rotulo}>Nome da mãe<input name="nomeMae" className={campo} /></label>
      <label className={rotulo}>Nascimento *<input name="nascimento" type="date" required className={campo} /></label>
      <label className={rotulo}>Sexo
        <select name="sexo" className={selectCls}><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado</option></select>
      </label>
      <label className={rotulo}>CNS<input name="cns" inputMode="numeric" className={`${campo} font-mono`} /></label>
      <label className={rotulo}>CPF<input name="cpf" inputMode="numeric" className={`${campo} font-mono`} /></label>
      <label className={rotulo}>Telefone (com DDD)<input name="telefone" inputMode="tel" defaultValue={c?.telefone ?? ""} className={campo} /></label>
      <label className={rotulo}>E-mail<input name="email" type="email" defaultValue={c?.email ?? ""} className={campo} /></label>
      <label className={rotulo}>CEP<input name="cep" inputMode="numeric" defaultValue={c?.cep ?? ""} className={campo} /></label>
      <label className={rotulo}>Logradouro<input name="logradouro" defaultValue={c?.logradouro ?? ""} className={campo} /></label>
      <label className={rotulo}>Número<input name="numero" defaultValue={c?.numero ?? ""} className={campo} /></label>
      <label className={rotulo}>Complemento<input name="complemento" defaultValue={c?.complemento ?? ""} className={campo} /></label>
      <label className={rotulo}>Bairro<input name="bairro" defaultValue={c?.bairro ?? ""} className={campo} /></label>
      <label className={rotulo}>Município (código IBGE)<input name="municipioIbge" inputMode="numeric" defaultValue={c?.municipioIbge ?? ""} className={`${campo} font-mono`} /></label>
      <label className={rotulo}>UF<input name="uf" maxLength={2} defaultValue={c?.uf ?? ""} className={`${campo} uppercase`} /></label>
      <label className={rotulo}>Raça/cor<select name="racaCor" defaultValue={c?.racaCor ?? ""} className={selectCls}><option value="">Não informada</option><option value="1">Branca</option><option value="2">Preta</option><option value="3">Parda</option><option value="4">Amarela</option><option value="5">Indígena</option></select></label>
      <label className={rotulo}>Nacionalidade<select name="nacionalidade" defaultValue={c?.nacionalidade ?? ""} className={selectCls}><option value="">Não informada</option><option value="1">Brasileira</option><option value="2">Naturalizada</option><option value="3">Estrangeira</option></select></label>
      <label className={rotulo}>Nome do pai<input name="nomePai" defaultValue={c?.nomePai ?? ""} className={campo} /></label>
      <label className={rotulo}>Município de nascimento (IBGE, 7 dígitos)<input name="municipioNascimentoIbge" inputMode="numeric" maxLength={7} defaultValue={c?.municipioNascimentoIbge ?? ""} className={`${campo} font-mono`} /></label>
      <label className={rotulo}>Em situação de rua<select name="situacaoRua" defaultValue={c?.situacaoRua === null || c?.situacaoRua === undefined ? "" : String(c.situacaoRua)} className={selectCls}><option value="">Não informado</option><option value="false">Não</option><option value="true">Sim</option></select></label>
      <div className="sm:col-span-2 space-y-3"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Salvando…" : "Cadastrar"}</button></div>
    </FormSeguro>
  );
}

type ItemCat = { codigo: string; nome?: string; descricao?: string };
export type CatalogosVacina = {
  imunobiologicos: ItemCat[];
  doses: ItemCat[];
  estrategias: ItemCat[];
  grupos: ItemCat[];
  locais: ItemCat[];
  vias: ItemCat[];
  fabricantes: ItemCat[];
  lotes: { imunobiologico: string; lote: string; validade: string | null; fabricante: string | null }[];
};

export function FormVacina({ cidadaoId, cat }: { cidadaoId: string; cat: CatalogosVacina }) {
  const [imuno, setImuno] = useState("");
  const [lote, setLote] = useState("");
  const [validade, setValidade] = useState("");
  const [fab, setFab] = useState("");
  const [e, acao, p] = useActionState<Estado, FormData>(async (prev, fd) => {
    const res = await vacinar(prev, fd);
    if (res.ok) {
      setImuno("");
      setLote("");
      setValidade("");
      setFab("");
    }
    return res;
  }, {});

  const rot = (c: ItemCat) => c.nome ?? c.descricao ?? c.codigo;
  const escolha = (nome: string, lista: ItemCat[], obrigatorio = false, valor?: string, aoMudar?: (v: string) => void) =>
    lista.length ? (
      <select
        name={nome}
        required={obrigatorio}
        {...(valor !== undefined
          ? { value: valor, onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => aoMudar?.(ev.target.value) }
          : { defaultValue: "" })}
        className={selectCls}
      >
        <option value="">—</option>
        {lista.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {rot(c)}
          </option>
        ))}
      </select>
    ) : (
      <input
        name={nome}
        required={obrigatorio}
        {...(valor !== undefined
          ? { value: valor, onChange: (ev: React.ChangeEvent<HTMLInputElement>) => aoMudar?.(ev.target.value) }
          : {})}
        className={campo}
      />
    );

  const lotesDoImuno = cat.lotes.filter((l) => l.imunobiologico === imuno);
  function mudarLote(v: string) {
    setLote(v);
    const m = lotesDoImuno.find((l) => l.lote === v);
    if (m) {
      if (m.validade) setValidade(m.validade);
      if (m.fabricante) setFab(m.fabricante);
    }
  }

  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-2" aria-label="Registrar vacina">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Imunobiológico *{escolha("imunobiologico", cat.imunobiologicos, true, imuno, setImuno)}</label>
      <label className={rotulo}>Dose *{escolha("dose", cat.doses, true)}</label>
      <label className={rotulo}>
        Lote *
        <input name="lote" required value={lote} onChange={(ev) => mudarLote(ev.target.value)} list="lotes-vacina" autoComplete="off" className={campo} />
        <datalist id="lotes-vacina">
          {lotesDoImuno.map((l) => (
            <option key={`${l.lote}${l.validade}`} value={l.lote}>
              {l.validade ? `val. ${l.validade.split("-").reverse().join("/")}` : ""}
            </option>
          ))}
        </datalist>
      </label>
      <label className={rotulo}>Data de aplicação *<input name="aplicadaEm" type="date" required className={campo} /></label>
      <label className={rotulo}>Próxima dose (aprazamento)<input name="proximaDose" type="date" className={campo} /></label>
      <label className={rotulo}>
        Turno
        <select name="turno" defaultValue="" className={selectCls}>
          <option value="">—</option>
          <option value="1">Manhã</option>
          <option value="2">Tarde</option>
          <option value="3">Noite</option>
        </select>
      </label>
      <label className={rotulo}>CID-10 de indicação (opcional)<input name="cid10Indicacao" className={campo} placeholder="Ex.: B18" /></label>
      <label className="flex items-center gap-2 pt-6 text-[13px] text-ink"><input type="checkbox" name="doseRepetida" />Dose repetida</label>
      <details className="sm:col-span-2 rounded-xl border border-hairline bg-surface-soft/50 p-3.5 text-[13px]">
        <summary className="cursor-pointer font-medium text-ink-secondary">Dados para envio à RNDS (obrigatórios fora do modo de teste)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={rotulo}>Fabricante{escolha("fabricante", cat.fabricantes, false, fab, setFab)}</label>
          <label className={rotulo}>Validade do lote<input name="validadeLote" type="date" value={validade} onChange={(ev) => setValidade(ev.target.value)} className={campo} /></label>
          <label className={rotulo}>Estratégia de vacinação{escolha("estrategia", cat.estrategias)}</label>
          <label className={rotulo}>Grupo de atendimento{escolha("grupoAtendimento", cat.grupos)}</label>
          <label className={rotulo}>Local de aplicação{escolha("localAplicacao", cat.locais)}</label>
          <label className={rotulo}>Via de administração{escolha("viaAdministracao", cat.vias)}</label>
          <label className={rotulo}>Condição maternal (código)<input name="condicaoMaternal" className={campo} /></label>
        </div>
      </details>
      <div className="sm:col-span-2 space-y-3"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Registrando…" : "Registrar dose"}</button></div>
    </FormSeguro>
  );
}

const VIGILANCIA_BUCAL: [number, string][] = [
  [1, "Abscesso dentoalveolar"],
  [2, "Alteração de tecidos moles"],
  [3, "Dor de dente"],
  [4, "Fendas/fissuras lábio-palatinas"],
  [5, "Fluorose dentária moderada ou severa"],
  [6, "Traumatismo dentoalveolar"],
];

export function FormAtendimento({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(atender, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Novo atendimento">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rotulo}>S — Subjetivo (queixa, história)<textarea name="subjetivo" className={textareaCls} /></label>
        <label className={rotulo}>O — Objetivo (exame físico, sinais vitais)<textarea name="objetivo" className={textareaCls} /></label>
        <label className={rotulo}>A — Avaliação<textarea name="avaliacao" className={textareaCls} /></label>
        <label className={rotulo}>P — Plano (conduta)<textarea name="plano" className={textareaCls} /></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={rotulo}>CID-10 (opcional)<input name="cid10" className={campo} placeholder="Ex.: R51" /></label>
        <label className={rotulo}>Outros CIDs (opcional)<input name="cidsAdicionais" className={campo} placeholder="Ex.: I10, E11" /></label>
        <label className={rotulo}>CIAP-2 (opcional)<input name="ciaps" className={campo} placeholder="Ex.: A04, K86" /></label>
        <div className={rotulo}>
          <span>Procedimento SIGTAP (faturamento)</span>
          <SeletorSigtap name="procedimento" placeholder="Em branco: padrão da unidade" />
        </div>
        <label className={rotulo}>
          Conduta (e-SUS)
          <select name="condutaEsus" defaultValue="" className={selectCls}>
            <option value="">Selecione…</option>
            <option value="5">Alta do episódio</option>
            <option value="1">Retorno para consulta agendada</option>
            <option value="2">Retorno para cuidado continuado</option>
            <option value="3">Agendamento para grupos</option>
            <option value="4">Agendamento para NASF</option>
          </select>
        </label>
        <label className={rotulo}>Outros procedimentos (opcional)<input name="procedimentosAdicionais" className={campo} placeholder="Ex.: 0214010015, 0301100039" /></label>
      </div>
      <details className="rounded-xl border border-hairline bg-surface-soft/50 p-3.5">
        <summary className="cursor-pointer text-[13px] font-medium text-ink-secondary">Odontologia (só para atendimento de dentista)</summary>
        <fieldset className="mt-3 grid gap-1.5 sm:grid-cols-2">
          <legend className="mb-1 text-[12px] font-medium text-muted">Vigilância em saúde bucal</legend>
          {VIGILANCIA_BUCAL.map(([c, n]) => (
            <label key={c} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" name="vigilanciaBucal" value={c} />
              {n}
            </label>
          ))}
        </fieldset>
        <div className="mt-3 flex flex-wrap gap-5 text-[13px]">
          <label className="flex items-center gap-2"><input type="checkbox" name="gestante" />Paciente gestante</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="necessidadesEspeciais" />Necessidades especiais</label>
        </div>
        <label className={`${rotulo} mt-3 sm:w-56`}>Encaminhamento odontológico (1–10)<input name="encaminhamentosOdonto" inputMode="numeric" className={campo} placeholder="Ex.: 2" /></label>
      </details>
      <Msg e={e} />
      <div className="flex flex-wrap gap-2">
        <button name="intent" value="finalizar" disabled={p} className={botao}>Finalizar atendimento</button>
        <button name="intent" value="rascunho" disabled={p} className={btnSecondary}>Salvar rascunho</button>
      </div>
    </FormSeguro>
  );
}

export function FormReceita({ cidadaoId, produtos = [] }: { cidadaoId: string; produtos?: string[] }) {
  const [itens, setItens] = useState<number[]>([0]);
  const [e, acao, p] = useActionState<Estado, FormData>(async (prev, fd) => {
    const res = await receitar(prev, fd);
    if (res.ok) setItens((old) => [old[0] + 1]);
    return res;
  }, {});

  const add = () => setItens((prev) => [...prev, (prev[prev.length - 1] ?? 0) + 1]);
  const rem = (id: number) => setItens((prev) => (prev.length > 1 ? prev.filter((x) => x !== id) : prev));

  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Nova receita">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <datalist id="produtos-estoque">{produtos.map((n) => <option key={n} value={n} />)}</datalist>
      {itens.map((k, idx) => (
        <div key={k} className="grid gap-2.5 rounded-xl border border-hairline bg-surface-soft/50 p-3.5 sm:grid-cols-[2fr_1fr_2fr_6rem]">
          <div className={rotulo}>
            <span>Medicamento{idx === 0 ? " *" : ""}</span>
            <SeletorProduto name="medicamento" modo="nome" required={idx === 0} placeholder="Ex.: Dipirona ou busque no estoque" />
          </div>
          <label className={rotulo}>Concentração<input name="concentracao" className={campo} placeholder="500 mg" /></label>
          <label className={rotulo}>Posologia<input name="posologia" className={campo} placeholder="1 cp a cada 6 h" /></label>
          <label className={rotulo}>Qtd.<input name="quantidade" inputMode="numeric" className={campo} /></label>
          <label className={`${rotulo} sm:col-span-2`}>Via de administração<input name="viaAdministracao" list="vias-adm" className={campo} placeholder="Oral" /></label>
          <div className="flex items-end gap-2 sm:col-span-2">
            <label className={`${rotulo} flex-1`}>Frequência / duração<input name="frequenciaDuracao" className={campo} placeholder="8/8 h por 7 dias" /></label>
            {itens.length > 1 && (
              <button type="button" onClick={() => rem(k)} className={`${btnSm} mb-0.5 text-bad`}>
                Remover
              </button>
            )}
          </div>
        </div>
      ))}
      <div>
        <button type="button" onClick={add} className={btnSm}>
          + Adicionar medicamento
        </button>
      </div>
      <datalist id="vias-adm">{["Oral", "Intravenosa", "Intramuscular", "Subcutânea", "Tópica", "Inalatória", "Sublingual", "Retal", "Oftálmica", "Nasal"].map((v) => <option key={v} value={v} />)}</datalist>
      <div className="flex flex-wrap items-end gap-4 pt-1">
        <label className={rotulo}>Validade (dias)<input name="validadeDias" inputMode="numeric" defaultValue={30} className={`${campo} sm:w-28`} /></label>
        <label className="flex items-center gap-2 pb-2 text-[13px]"><input type="checkbox" name="usoContinuo" />Uso contínuo</label>
        <label className={rotulo}>
          Tipo de receita
          <select name="tipo" defaultValue="" className={`${selectCls} sm:w-64`}>
            <option value="">Automático (controle especial se houver controlado)</option>
            {Object.entries(TIPOS_RECEITA).map(([k, t]) => (
              <option key={k} value={k}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>{p ? "Emitindo…" : "Emitir receita"}</button></div>
    </FormSeguro>
  );
}

const MEDIDAS: [string, string, string][] = [
  ["pesoKg", "Peso (kg)", "70,5"], ["alturaCm", "Altura (cm)", "170"], ["temperaturaC", "Temp. (°C)", "36,5"], ["paSistolica", "PA sistólica", "120"], ["paDiastolica", "PA diastólica", "80"],
  ["frequenciaCardiaca", "FC (bpm)", "72"], ["frequenciaRespiratoria", "FR (irpm)", "16"], ["saturacaoO2", "SpO₂ (%)", "98"], ["glicemia", "Glicemia (mg/dL)", "100"], ["perimetroCefalicoCm", "Perím. cefálico (cm)", ""], ["cinturaCm", "Cintura (cm)", ""], ["quadrilCm", "Quadril (cm)", ""], ["reguaDor", "Régua de dor (0-10)", "0"],
];
export type ProtocoloUI = { codigo: string; nome: string; cores: Record<string, string[]> };
export type ProfissionalDestinoUI = {
  id: string;
  nome: string;
  cbo: string | null;
  grupo: "MEDICO" | "EQUIPE";
  emAtendimento?: boolean;
  localAtendimento?: string | null;
};
const ORDEM_COR = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;
const NOME_COR: Record<string, string> = { EMERGENCIA: "Emergência", MUITO_URGENTE: "Muito urgente", URGENTE: "Urgente", POUCO_URGENTE: "Pouco urgente", NORMAL: "Normal" };
const COR_CSS: Record<string, string> = { EMERGENCIA: "#dc2626", MUITO_URGENTE: "#d97706", URGENTE: "#ca8a04", POUCO_URGENTE: "#15803d", NORMAL: "#0284c7" };

export function FormTriagem({
  cidadaoId,
  protocolos = [],
  profissionaisDestino = [],
}: {
  cidadaoId: string;
  protocolos?: ProtocoloUI[];
  profissionaisDestino?: ProfissionalDestinoUI[];
}) {
  const [cod, setCod] = useState("");
  const [marcados, setMarcados] = useState<Record<string, boolean>>({});
  const [risco, setRisco] = useState("");
  const [destino, setDestino] = useState("");
  const [filtroProf, setFiltroProf] = useState("");
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [e, acao, p] = useActionState<Estado, FormData>(async (prev, fd) => {
    const res = await triar(prev, fd);
    if (res.ok) {
      setCod("");
      setMarcados({});
      setRisco("");
      setDestino("");
      setFiltroProf("");
    }
    return res;
  }, {});

  const temAtivos = profissionaisDestino.some((x) => x.emAtendimento);
  const baseProfs = temAtivos && !mostrarTodos
    ? profissionaisDestino.filter((x) => x.emAtendimento || x.id === destino)
    : profissionaisDestino;
  const termoProf = filtroProf.trim().toLowerCase();
  const profsFiltrados = termoProf
    ? baseProfs.filter((x) => {
        if (x.id === destino) return true;
        return `${x.nome} ${x.localAtendimento ?? ""} ${x.cbo ?? ""} ${rotuloCbo(x.cbo)}`.toLowerCase().includes(termoProf);
      })
    : baseProfs;
  const medicos = profsFiltrados.filter((x) => x.grupo === "MEDICO");
  const equipe = profsFiltrados.filter((x) => x.grupo === "EQUIPE");
  const rotuloProf = (x: ProfissionalDestinoUI) =>
    `${x.nome}${x.localAtendimento ? ` (${x.localAtendimento})` : ""}${x.cbo ? ` — ${rotuloCbo(x.cbo)}` : ""}`;

  const proto = protocolos.find((x) => x.codigo === cod);
  const marcar = (cor: string, texto: string, on: boolean) => {
    const novo = { ...marcados, [texto]: on };
    setMarcados(novo);
    const graves = ORDEM_COR.filter((c) => (proto?.cores[c] ?? []).some((t) => novo[t]));
    if (graves.length && (!risco || ORDEM_COR.indexOf(risco as never) > ORDEM_COR.indexOf(graves[0]))) setRisco(graves[0]);
    void cor;
  };

  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Sinais vitais e antropometria">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {MEDIDAS.map(([n, r, ph]) => <label key={n} className={rotulo}>{r}<input name={n} inputMode="decimal" className={campo} placeholder={ph} /></label>)}
      </div>
      <label className={`${rotulo} sm:w-64`}>
        Tipo da glicemia
        <select name="glicemiaTipo" defaultValue="" className={selectCls}>
          <option value="">Não informado</option>
          <option value="0">Jejum</option>
          <option value="1">Pós-prandial</option>
          <option value="2">Pré-prandial</option>
          <option value="3">Não especificado</option>
        </select>
      </label>
      {protocolos.length > 0 && (
        <div className="grid gap-2 rounded-xl border border-hairline bg-surface-soft/50 p-3.5">
          <label className={rotulo}>
            Protocolo de classificação (queixa)
            <select name="protocoloCodigo" value={cod} onChange={(ev) => { setCod(ev.target.value); setMarcados({}); }} className={selectCls}>
              <option value="">Sem protocolo</option>
              {protocolos.map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}
            </select>
          </label>
          {proto && ORDEM_COR.map((c) => (proto.cores[c] ?? []).length > 0 && (
            <fieldset key={c}>
              <legend className="text-[12px] font-semibold" style={{ color: COR_CSS[c] }}>{NOME_COR[c]}</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {(proto.cores[c] ?? []).map((t) => (
                  <label key={t} className="flex items-center gap-1.5">
                    <input type="checkbox" name="discriminador" value={t} checked={!!marcados[t]} onChange={(ev) => marcar(c, t, ev.target.checked)} />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rotulo}>
          Classificação de risco
          <select name="risco" value={risco} onChange={(ev) => setRisco(ev.target.value)} className={selectCls}>
            <option value="">Não classificar</option>
            {ORDEM_COR.map((c) => <option key={c} value={c}>{NOME_COR[c]}</option>)}
          </select>
        </label>
        <div className={rotulo}>
          <span>Encaminhar para profissional (destino)</span>
          {baseProfs.length > 15 && (
            <input
              type="search"
              value={filtroProf}
              onChange={(ev) => setFiltroProf(ev.target.value)}
              placeholder="Filtrar profissional por nome ou CBO…"
              aria-label="Filtrar profissional por nome ou CBO"
              className={`${campo} !mb-1.5`}
            />
          )}
          <select
            name="profissionalDestinoId"
            value={destino}
            onChange={(ev) => setDestino(ev.target.value)}
            aria-label="Encaminhar para profissional (destino)"
            className={selectCls}
          >
            <option value="">Não encaminhar (apenas registrar medidas)</option>
            {medicos.length > 0 && (
              <optgroup label="Médicos">
                {medicos.map((x) => (
                  <option key={x.id} value={x.id}>
                    {rotuloProf(x)}
                  </option>
                ))}
              </optgroup>
            )}
            {equipe.length > 0 && (
              <optgroup label="Enfermagem e demais profissionais">
                {equipe.map((x) => (
                  <option key={x.id} value={x.id}>
                    {rotuloProf(x)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {temAtivos ? (
            <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-normal text-ink-secondary">
              <input type="checkbox" checked={mostrarTodos} onChange={(ev) => setMostrarTodos(ev.target.checked)} />
              Mostrar todos da unidade ({profissionaisDestino.length})
            </label>
          ) : (
            profissionaisDestino.length > 0 && (
              <span className="mt-1 block text-[11px] font-normal text-muted">
                Nenhum profissional com sessão ativa neste CNES agora — exibindo todos da unidade.
              </span>
            )
          )}
          {destino && (
            <span className="mt-1 block text-[11px] font-normal text-accent-hover">
              O paciente entrará automaticamente na fila deste profissional (Consulta Integrada e Agenda).
            </span>
          )}
        </div>
        <label className={`${rotulo} sm:col-span-2`}>Observação<input name="observacao" className={campo} /></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>{p ? "Salvando…" : destino ? "Registrar triagem e encaminhar" : "Registrar medidas"}</button></div>
    </FormSeguro>
  );
}

export function FormPlanoOdonto({ cidadaoId }: { cidadaoId: string }) {
  const [linhas, setLinhas] = useState<number[]>([0]);
  const [e, acao, p] = useActionState<Estado, FormData>(async (prev, fd) => {
    const res = await planejarOdonto(prev, fd);
    if (res.ok) setLinhas((old) => [old[0] + 1]);
    return res;
  }, {});

  const add = () => setLinhas((prev) => [...prev, (prev[prev.length - 1] ?? 0) + 1]);
  const rem = (id: number) => setLinhas((prev) => (prev.length > 1 ? prev.filter((x) => x !== id) : prev));

  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Plano de tratamento odontológico">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {linhas.map((k, i) => (
        <div key={k} className="grid gap-2.5 rounded-xl border border-hairline bg-surface-soft/50 p-3.5 sm:grid-cols-[2fr_1fr_1fr_1fr_2fr]">
          <div className={rotulo}>
            <span>Procedimento SIGTAP{i === 0 ? " *" : ""}</span>
            <SeletorSigtap name="procedimento" required={i === 0} placeholder="0307010023" />
          </div>
          <label className={rotulo}>Dente (FDI)<input name="dente" inputMode="numeric" className={campo} placeholder="16" /></label>
          <label className={rotulo}>Face<input name="face" maxLength={1} className={campo} placeholder="O" /></label>
          <label className={rotulo}>Sextante<select name="sextante" defaultValue="" className={selectCls}><option value="">—</option>{["S1", "S2", "S3", "S4", "S5", "S6"].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <div className="flex items-end gap-2">
            <label className={`${rotulo} flex-1`}>Data prevista<input name="dataPrevista" type="date" className={campo} /></label>
            {linhas.length > 1 && <button type="button" onClick={() => rem(k)} className={`${btnSm} mb-0.5 text-bad`}>Remover</button>}
          </div>
        </div>
      ))}
      <div><button type="button" onClick={add} className={btnSm}>+ Adicionar procedimento</button></div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Criar plano</button></div>
    </FormSeguro>
  );
}

export function FormDente({ cidadaoId, planos }: { cidadaoId: string; planos: { id: string; rotulo: string }[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(marcarDente, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Odontograma">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>Plano<select name="planoId" className={selectCls}>{planos.map((x) => <option key={x.id} value={x.id}>{x.rotulo}</option>)}</select></label>
        <label className={rotulo}>Dente (FDI) *<input name="dente" inputMode="numeric" required className={campo} placeholder="16" /></label>
      </div>
      <fieldset className="grid gap-1.5 sm:grid-cols-2">
        <legend className="mb-1 text-[12px] font-medium text-muted">Achados (sem nenhum marcado, o dente volta a presente e sem achado)</legend>
        {([["ausente", "Ausente"], ["extraido", "Extraído"], ["extracaoPrevista", "Extração prevista"], ["raioX", "Com raio-X"], ["sulcoPigmentado", "Sulco pigmentado"]] as const).map(([k, r]) => (
          <label key={k} className="flex items-center gap-2 text-[13px]"><input type="checkbox" name={k} />{r}</label>
        ))}
      </fieldset>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Salvar dente</button></div>
    </FormSeguro>
  );
}

export function FormVisita({ cidadaoId, motivos }: { cidadaoId: string; motivos: [string, string][] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(visitar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Visita domiciliar">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>Data<input name="dataVisita" type="date" className={campo} /></label>
        <label className={rotulo}>Turno<select name="turno" className={selectCls}><option value="">—</option><option value="1">Manhã</option><option value="2">Tarde</option><option value="3">Noite</option></select></label>
        <label className={rotulo}>Desfecho<select name="desfecho" className={selectCls} defaultValue="1"><option value="1">Visita realizada</option><option value="2">Visita recusada</option><option value="3">Ausente</option></select></label>
      </div>
      <fieldset className="grid gap-1.5 sm:grid-cols-2">
        <legend className="mb-1 text-[12px] font-medium text-muted">Motivos</legend>
        {motivos.map(([c, n]) => <label key={c} className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="motivos" value={c} />{n}</label>)}
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <label className={rotulo}>Hora inicial<input name="horaInicio" type="time" className={campo} /></label>
        <label className={rotulo}>Hora final<input name="horaFim" type="time" className={campo} /></label>
        <label className={rotulo}>Higiene do imóvel<select name="higiene" className={selectCls}><option value="">—</option><option value="BOA">Boa</option><option value="REGULAR">Regular</option><option value="RUIM">Ruim</option></select></label>
        <label className={rotulo}>Conservação<select name="conservacao" className={selectCls}><option value="">—</option><option value="BOA">Boa</option><option value="REGULAR">Regular</option><option value="RUIM">Ruim</option></select></label>
      </div>
      <div className="flex flex-wrap gap-5 text-[13px]">
        <label className="flex items-center gap-2"><input type="checkbox" name="riscoDengue" />Risco de dengue</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="novaConstrucao" />Nova construção</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="compartilhada" />Visita compartilhada com outro profissional</label>
      </div>
      <label className={rotulo}>Observação<input name="observacao" className={campo} /></label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Registrar visita</button></div>
    </FormSeguro>
  );
}

export function FormRegistroEnfermagem({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarEnf, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Registro de enfermagem">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Evolução / observações de enfermagem<textarea name="texto" className={textareaCls} /></label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Salvar registro</button></div>
    </FormSeguro>
  );
}

export function FormMedicacao({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(medicar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Prescrever medicação">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr]">
        <div className={rotulo}>
          <span>Medicamento *</span>
          <SeletorProduto name="medicamento" modo="nome" required placeholder="Ex.: Dipirona 500 mg/mL" />
        </div>
        <label className={rotulo}>Posologia<input name="posologia" className={campo} placeholder="1 amp. a cada 6 h" /></label>
        <label className={rotulo}>Via<input name="via" className={campo} placeholder="IV" /></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Prescrever</button></div>
    </FormSeguro>
  );
}

export function FormObservarPa({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(observar, {});
  return (
    <form action={acao} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <button disabled={p} className={btnSecondary}>
        {p ? "Registrando…" : "Colocar paciente em observação P.A."}
      </button>
      <Msg e={e} />
    </form>
  );
}

function CampoEtnia({ etnias, valor }: { etnias?: { codigo: string; nome: string }[]; valor?: string | null }) {
  if (!etnias?.length) return null;
  return (
    <label className={rotulo}>
      Etnia (somente raça/cor indígena)
      <select name="etnia" defaultValue={valor ?? ""} className={selectCls}>
        <option value="">—</option>
        {etnias.map((e) => <option key={e.codigo} value={e.codigo}>{e.nome}</option>)}
      </select>
    </label>
  );
}

export function FormContato({ id, c, etnias }: { id: string; c: Contato; etnias?: { codigo: string; nome: string }[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(salvarContato, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="grid gap-3 sm:grid-cols-2" aria-label="Contato e endereço">
      <input type="hidden" name="id" value={id} />
      <label className={rotulo}>Telefone (com DDD)<input name="telefone" inputMode="tel" defaultValue={c?.telefone ?? ""} className={campo} /></label>
      <label className={rotulo}>E-mail<input name="email" type="email" defaultValue={c?.email ?? ""} className={campo} /></label>
      <label className={rotulo}>CEP<input name="cep" inputMode="numeric" defaultValue={c?.cep ?? ""} className={campo} /></label>
      <label className={rotulo}>Logradouro<input name="logradouro" defaultValue={c?.logradouro ?? ""} className={campo} /></label>
      <label className={rotulo}>Número<input name="numero" defaultValue={c?.numero ?? ""} className={campo} /></label>
      <label className={rotulo}>Complemento<input name="complemento" defaultValue={c?.complemento ?? ""} className={campo} /></label>
      <label className={rotulo}>Bairro<input name="bairro" defaultValue={c?.bairro ?? ""} className={campo} /></label>
      <label className={rotulo}>Município (código IBGE)<input name="municipioIbge" inputMode="numeric" defaultValue={c?.municipioIbge ?? ""} className={`${campo} font-mono`} /></label>
      <label className={rotulo}>UF<input name="uf" maxLength={2} defaultValue={c?.uf ?? ""} className={`${campo} uppercase`} /></label>
      <label className={rotulo}>Raça/cor<select name="racaCor" defaultValue={c?.racaCor ?? ""} className={selectCls}><option value="">Não informada</option><option value="1">Branca</option><option value="2">Preta</option><option value="3">Parda</option><option value="4">Amarela</option><option value="5">Indígena</option></select></label>
      <CampoEtnia etnias={etnias} valor={c?.etnia} />
      <label className={rotulo}>Nacionalidade<select name="nacionalidade" defaultValue={c?.nacionalidade ?? ""} className={selectCls}><option value="">Não informada</option><option value="1">Brasileira</option><option value="2">Naturalizada</option><option value="3">Estrangeira</option></select></label>
      <label className={rotulo}>Nome do pai<input name="nomePai" defaultValue={c?.nomePai ?? ""} className={campo} /></label>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Salvar contato</button></div>
    </FormSeguro>
  );
}

export function FormAnexo({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(anexar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Anexar documento">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Arquivo (PDF, JPG ou PNG, até 10 MB)<input type="file" name="arquivo" required accept=".pdf,.jpg,.jpeg,.png" className={campo} /></label>
      <label className={rotulo}>Descrição<input name="descricao" maxLength={300} className={campo} /></label>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="restrito" />Restrito (só quem escreve no prontuário vê)</label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Anexar</button></div>
    </FormSeguro>
  );
}

export function FormProcedimento({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarProcedimento, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Procedimento realizado">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div className={rotulo}>
          <span>Procedimento SIGTAP *</span>
          <SeletorSigtap name="procedimento" required placeholder="Ex.: 0214010015 (glicemia capilar)" />
        </div>
        <label className={rotulo}>Quantidade<input name="quantidade" inputMode="numeric" defaultValue="1" className={campo} /></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Registrar procedimento</button></div>
    </FormSeguro>
  );
}

export function FormAtestado({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(atestar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Emitir atestado">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>
        Tipo
        <select name="tipo" defaultValue="AFASTAMENTO" className={selectCls}>
          <optgroup label="Tipos de atestados"><option value="AFASTAMENTO">Afastamento</option><option value="LICENCA_MATERNIDADE">Licença-maternidade</option><option value="SANIDADE">Sanidade física e mental</option><option value="ISOLAMENTO">Isolamento</option></optgroup>
          <optgroup label="Tipos de declarações"><option value="COMPARECIMENTO">Comparecimento</option></optgroup>
        </select>
      </label>
      <label className={rotulo}>Dias (afastamento/isolamento/maternidade)<input name="dias" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Data inicial<input name="dataInicial" type="date" className={campo} /></label>
      <label className={rotulo}>Hora inicial (comparecimento)<input name="horaInicial" type="time" className={campo} /></label>
      <label className={rotulo}>Hora final<input name="horaFinal" type="time" className={campo} /></label>
      <label className={rotulo}>Acompanhante (comparecimento)<input name="acompanhante" className={campo} /></label>
      <label className={rotulo}>Sanidade<select name="apto" defaultValue="" className={selectCls}><option value="">—</option><option value="true">Apto</option><option value="false">Inapto</option></select></label>
      <label className={rotulo}>CID (opcional)<input name="cid" className={campo} placeholder="J11" /></label>
      <label className="flex items-center gap-2 pt-6 text-[13px]"><input type="checkbox" name="mostrarCid" />Mostrar o CID no documento</label>
      <label className={`${rotulo} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Emitir atestado</button></div>
    </FormSeguro>
  );
}

export function FormProblema({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(problemar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Registrar problema ou condição">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={`${rotulo} sm:col-span-3`}>Problema / condição *<input name="descricao" required className={campo} placeholder="Ex.: Hipertensão arterial" /></label>
      <label className={rotulo}>CID-10<input name="cid10" className={campo} /></label>
      <label className={rotulo}>CIAP-2<input name="ciap" className={campo} placeholder="K86" /></label>
      <label className={rotulo}>Situação<select name="situacao" defaultValue="ATIVO" className={selectCls}><option value="ATIVO">Ativo</option><option value="LATENTE">Latente</option><option value="RESOLVIDO">Resolvido</option></select></label>
      <label className={rotulo}>Início<input name="inicioEm" type="date" className={campo} /></label>
      <label className={`${rotulo} sm:col-span-2`}>Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar problema</button></div>
    </FormSeguro>
  );
}

export function FormRiscoBucal({ cidadaoId, criterios }: { cidadaoId: string; criterios: readonly (readonly [string, string])[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(riscoBucal, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Estratificação de risco em saúde bucal">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {BLOCOS_BUCAL.map((b) => (
        <fieldset key={b.titulo} className="contents">
          <legend className="sm:col-span-3 mt-1 text-[13px] font-semibold text-ink">{b.titulo}</legend>
          {criterios.filter(([k]) => b.chaves.includes(k)).map(([k, nome]) => (
            <label key={k} className={rotulo}>
              {nome}
              <select name={k} defaultValue="0" className={selectCls}>
                {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n} ponto{n === 1 ? "" : "s"}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="sm:col-span-3 space-y-2">
        <p className="text-[12px] text-muted">Informe os pontos de cada critério (0 a 3); o total e o risco (baixo, médio, alto) são calculados automaticamente ao salvar.</p>
        <Msg e={e} />
        <button disabled={p} className={botao}>Registrar estratificação</button>
      </div>
    </FormSeguro>
  );
}

export function FormConsumoAlimentar({ cidadaoId, faixa, hoje }: { cidadaoId: string; faixa: Faixa; hoje: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarConsumo, {});
  const [sim, setSim] = useState<Record<number, boolean>>({});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="space-y-3" aria-label="Marcadores de consumo alimentar">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Data<input name="data" type="date" max={hoje} defaultValue={hoje} className={`${campo} sm:w-48`} /></label>
      {PERGUNTAS[faixa].filter((q) => q.seSim === undefined || sim[q.seSim]).map((q) => (
        <fieldset key={q.codigo} className="rounded-xl border border-hairline bg-surface-soft/50 p-3.5">
          <legend className="px-1 text-[13px] font-medium text-ink">{q.texto}</legend>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
            {q.multipla
              ? q.respostas.map((r) => <label key={r} className="flex items-center gap-1.5"><input type="checkbox" name={`m_${q.codigo}`} value={r} />{REFEICOES[r]}</label>)
              : q.respostas.map((r) => <label key={r} className="flex items-center gap-1.5"><input type="radio" required name={`p_${q.codigo}`} value={r} onChange={() => setSim((s) => ({ ...s, [q.codigo]: r === 0 }))} />{RESPOSTA[r]}</label>)}
          </div>
        </fieldset>
      ))}
      <div className="space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar</button></div>
    </FormSeguro>
  );
}

export function FormLaudoApac({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(laudarApac, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Laudo de APAC">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className={`${rotulo} sm:col-span-2`}>
        <span>Procedimento principal (SIGTAP) *</span>
        <SeletorSigtap name="principal" required placeholder="Código SIGTAP de 10 dígitos" />
      </div>
      <label className={rotulo}>Quantidade<input name="qtdPrincipal" type="number" min={1} max={9999} defaultValue={1} className={campo} /></label>
      <span />
      <fieldset className="sm:col-span-4">
        <legend className="text-[12px] font-medium text-muted">Procedimentos secundários (até 5)</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="flex gap-1">
              <input name={`sec${i}`} inputMode="numeric" maxLength={10} aria-label={`Secundário ${i}`} placeholder="SIGTAP" className={`${campo} font-mono`} />
              <input name={`qtd${i}`} type="number" min={1} max={9999} aria-label={`Quantidade do secundário ${i}`} placeholder="Qtd" className={`${campo} w-16`} />
            </span>
          ))}
        </div>
      </fieldset>
      <label className={rotulo}>CID principal<input name="cidPrincipal" maxLength={6} className={campo} /></label>
      <label className={rotulo}>CID secundário<input name="cidSecundario" maxLength={6} className={campo} /></label>
      <label className={rotulo}>CID causa associada<input name="cidCausa" maxLength={6} className={campo} /></label>
      <label className={`${rotulo} sm:col-span-4`}>Observação / justificativa<textarea name="observacao" maxLength={2000} rows={3} className={textareaCls} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Emitir laudo</button></div>
    </FormSeguro>
  );
}

export function FormPlanoCuidados({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(planejar, {});
  const t = (n: string, r: string) => <label className={rotulo}>{r}<input name={n} className={campo} /></label>;
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Plano de cuidados">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {t("tipo", "Tipo")}{t("letramentoFuncional", "Letramento funcional")}{t("adesaoTerapeutica", "Adesão terapêutica")}
      {t("capacidadeAutocuidado", "Capacidade de autocuidado")}{t("estagioMotivacional", "Estágio motivacional")}{t("suporteFamiliar", "Suporte familiar")}
      {t("suporteSocial", "Suporte social")}{t("problemasEquipe", "Problemas (equipe)")}{t("problemasPaciente", "Problemas (paciente)")}
      <label className={`${rotulo} sm:col-span-3`}>Considerações<input name="consideracoes" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar plano de cuidados</button></div>
    </FormSeguro>
  );
}

export function FormProntuario({ cidadaoId, atual }: { cidadaoId: string; atual: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(numeroProntuario, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="flex flex-wrap items-end gap-2" aria-label="Número do prontuário">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Nº do prontuário nesta unidade<input name="numero" defaultValue={atual ?? ""} required maxLength={15} inputMode="numeric" pattern="\d[\d\-]*" title="Só dígitos e hífen" className={`${campo} font-mono sm:w-48`} /></label>
      <button disabled={p} className={botao}>{atual ? "Alterar" : "Definir"}</button>
      <div className="w-full"><Msg e={e} /></div>
    </FormSeguro>
  );
}

export function FormBloqueioCadastro({ cidadaoId, tipoAtual, obsAtual }: { cidadaoId: string; tipoAtual: string | null; obsAtual: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(bloqueioCadastro, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="flex flex-wrap items-end gap-2" aria-label="Bloqueio do cadastro">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Bloqueio do cadastro<select name="tipo" defaultValue={tipoAtual ?? "CADASTRO_INCOMPLETO"} className={`${selectCls} sm:w-52`}>{Object.entries(TIPOS_BLOQUEIO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label className={rotulo}>Observação<input name="observacao" defaultValue={obsAtual ?? ""} maxLength={300} className={`${campo} sm:w-72`} /></label>
      <button name="acao" value="bloquear" disabled={p} className={botao}>{tipoAtual ? "Alterar bloqueio" : "Bloquear"}</button>
      {tipoAtual && <button name="acao" value="liberar" disabled={p} className={btnSecondary}>Liberar</button>}
      <div className="w-full"><Msg e={e} /></div>
    </FormSeguro>
  );
}

export function FormAlergias({ cidadaoId, medicamentos, alimentos, outros }: { cidadaoId: string; medicamentos: string | null; alimentos: string | null; outros: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(alergias, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="grid gap-3 sm:grid-cols-3" aria-label="Alergias">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Alergia a medicamentos<input name="medicamentos" defaultValue={medicamentos ?? ""} maxLength={300} className={campo} /></label>
      <label className={rotulo}>Alergia a alimentos<input name="alimentos" defaultValue={alimentos ?? ""} maxLength={300} className={campo} /></label>
      <label className={rotulo}>Outras alergias<input name="outros" defaultValue={outros ?? ""} maxLength={300} className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><button disabled={p} className={botao}>Salvar alergias</button><Msg e={e} /></div>
    </FormSeguro>
  );
}

type Dom = { codigo: string; nome: string }[];
export type DadosPessoais = {
  rg: string | null;
  rgOrgaoEmissor: string | null;
  rgUf: string | null;
  rgEmissaoEm: string | null;
  pis: string | null;
  dnv: string | null;
  estadoCivil: string | null;
  situacaoFamiliar: string | null;
  grauInstrucao: string | null;
  religiao: string | null;
  ocupacaoCbo: string | null;
};
const Seletor = ({ nome, rot, lista, valor }: { nome: string; rot: string; lista: Dom; valor: string | null }) =>
  lista.length ? (
    <label className={rotulo}>{rot}<select name={nome} defaultValue={valor ?? ""} className={selectCls}><option value="">Não informado</option>{lista.map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}</select></label>
  ) : (
    <label className={rotulo}>{rot}<input name={nome} defaultValue={valor ?? ""} maxLength={10} className={campo} /></label>
  );

export function FormDadosPessoais({
  id,
  d,
  doms,
}: {
  id: string;
  d: DadosPessoais;
  doms: { estadoCivil: Dom; grauInstrucao: Dom; orgaoEmissor: Dom; religiao: Dom; situacaoFamiliar: Dom };
}) {
  const [e, acao, p] = useActionState<Estado, FormData>(dadosPessoais, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="grid gap-3 sm:grid-cols-4" aria-label="Documentos e dados sociais">
      <input type="hidden" name="id" value={id} />
      <label className={rotulo}>RG<input name="rg" maxLength={20} defaultValue={d.rg ?? ""} className={campo} /></label>
      <Seletor nome="rgOrgaoEmissor" rot="Órgão emissor" lista={doms.orgaoEmissor} valor={d.rgOrgaoEmissor} />
      <label className={rotulo}>UF do RG<input name="rgUf" maxLength={2} defaultValue={d.rgUf ?? ""} className={campo} /></label>
      <label className={rotulo}>Emissão do RG<input name="rgEmissaoEm" type="date" defaultValue={d.rgEmissaoEm ?? ""} className={campo} /></label>
      <label className={rotulo}>PIS/PASEP<input name="pis" inputMode="numeric" defaultValue={d.pis ?? ""} className={campo} /></label>
      <label className={rotulo}>Nº declaração de nascido vivo<input name="dnv" inputMode="numeric" defaultValue={d.dnv ?? ""} className={campo} /></label>
      <Seletor nome="estadoCivil" rot="Estado civil" lista={doms.estadoCivil} valor={d.estadoCivil} />
      <Seletor nome="situacaoFamiliar" rot="Situação familiar" lista={doms.situacaoFamiliar} valor={d.situacaoFamiliar} />
      <Seletor nome="grauInstrucao" rot="Grau de instrução" lista={doms.grauInstrucao} valor={d.grauInstrucao} />
      <Seletor nome="religiao" rot="Religião" lista={doms.religiao} valor={d.religiao} />
      <label className={rotulo}>Ocupação (CBO, 6 dígitos)<input name="ocupacaoCbo" inputMode="numeric" maxLength={6} defaultValue={d.ocupacaoCbo ?? ""} className={`${campo} font-mono`} /></label>
      <div className="sm:col-span-4 space-y-2"><button disabled={p} className={botao}>Salvar documentos e dados sociais</button><Msg e={e} /></div>
    </FormSeguro>
  );
}

export function FormFoto({ cidadaoId, tem }: { cidadaoId: string; tem: boolean }) {
  const [e, acao, p] = useActionState<Estado, FormData>(foto, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="flex flex-wrap items-end gap-2" aria-label="Foto do cadastro">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Foto (JPG ou PNG, até 2 MB)<input type="file" name="arquivo" accept=".jpg,.jpeg,.png" className={campo} /></label>
      <button name="acao" value="salvar" disabled={p} className={botao}>{tem ? "Trocar foto" : "Salvar foto"}</button>
      {tem && <button name="acao" value="remover" disabled={p} className={btnSecondary}>Remover</button>}
      <div className="w-full"><Msg e={e} /></div>
    </FormSeguro>
  );
}

export function FormPedidoExamePaciente({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(pedirExamePaciente, {});
  const [tipo, setTipo] = useState<"LABORATORIAL" | "IMAGEM">("LABORATORIAL");
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Solicitar exame no prontuário">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>
        Tipo
        <select name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value as "LABORATORIAL" | "IMAGEM")} className={selectCls}>
          <option value="LABORATORIAL">Laboratorial (02.02)</option>
          <option value="IMAGEM">Imagem / SADT (02.*)</option>
        </select>
      </label>
      <div className={`${rotulo} sm:col-span-2`}>
        <span>{tipo === "IMAGEM" ? "Procedimento SIGTAP (grupo 02.*, exceto 02.02) *" : "Procedimento SIGTAP (grupo 02.02) *"}</span>
        <SeletorSigtap name="procedimento" required placeholder={tipo === "IMAGEM" ? "0204030170" : "0202010015"} />
      </div>
      <label className={rotulo}>
        Criticidade
        <select name="criticidade" defaultValue="NORMAL" className={selectCls}>
          <option value="NORMAL">Normal</option>
          <option value="GESTANTE">Gestante</option>
          <option value="URGENCIA">Urgência</option>
        </select>
      </label>
      <label className={`${rotulo} sm:col-span-2`}>
        Prestador / clínica destino (opcional)
        <input name="prestadorDestino" maxLength={150} placeholder="Laboratório / Clínica / Hospital" className={campo} />
      </label>
      <label className={rotulo}>
        Data prevista
        <input name="dataPrevista" type="date" className={campo} />
      </label>
      <label className={rotulo}>
        Hora prevista
        <input name="horaPrevista" type="time" className={campo} />
      </label>
      <div className="sm:col-span-4 space-y-2">
        <Msg e={e} />
        <button disabled={p} className={botao}>{p ? "Solicitando…" : "Solicitar exame"}</button>
      </div>
    </FormSeguro>
  );
}

export function FormEncaminhamentoPaciente({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(encaminharPaciente, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Encaminhar para especialidade">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>
        Especialidade *
        <input name="especialidade" required minLength={3} maxLength={80} placeholder="Ex.: Cardiologia" className={campo} />
      </label>
      <label className={rotulo}>
        CID-10 *
        <input name="cid10" required maxLength={6} placeholder="I10" className={`${campo} uppercase font-mono`} />
      </label>
      <label className={rotulo}>
        Prioridade (risco)
        <select name="risco" defaultValue="VERDE" className={selectCls}>
          <option value="VERMELHO">Vermelho (emergência)</option>
          <option value="AMARELO">Amarelo (urgência)</option>
          <option value="VERDE">Verde (pouco urgente)</option>
          <option value="AZUL">Azul (eletivo)</option>
        </select>
      </label>
      <div className={`${rotulo} sm:col-span-3`}>
        <span>Procedimento SIGTAP (opcional)</span>
        <SeletorSigtap name="procedimento" placeholder="Opcional: código de 10 dígitos" />
      </div>
      <label className={`${rotulo} sm:col-span-3`}>
        Justificativa clínica *
        <textarea name="justificativa" required minLength={10} maxLength={3000} rows={3} placeholder="Quadro clínico, exames prévios e motivo do encaminhamento…" className={textareaCls} />
      </label>
      <div className="sm:col-span-3 space-y-2">
        <Msg e={e} />
        <button disabled={p} className={botao}>{p ? "Encaminhando…" : "Solicitar encaminhamento"}</button>
      </div>
    </FormSeguro>
  );
}

export function FormOrientacao({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(orientarPaciente, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Orientações ao paciente">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>
        Recomendações, cuidados em domicílio e sinais de alarme *
        <textarea name="texto" required minLength={5} maxLength={4000} rows={4} placeholder="Orientações pós-consulta para impressão e entrega ao paciente…" className={textareaCls} />
      </label>
      <div className="space-y-2">
        <Msg e={e} />
        <button disabled={p} className={botao}>{p ? "Salvando…" : "Registrar orientações"}</button>
      </div>
    </FormSeguro>
  );
}

export function FormEvoluirProblema({ problemaId, cidadaoId }: { problemaId: string; cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(evoluirProblemaPaciente, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="mt-2 flex flex-wrap items-start gap-2" aria-label="Evoluir problema">
      <input type="hidden" name="problemaId" value={problemaId} />
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <input name="texto" required minLength={3} maxLength={2000} placeholder="Nova evolução clínica do problema…" className={`${campo} !mt-0 min-w-60 flex-1 !py-1 !text-[12px]`} />
      <button disabled={p} className={btnSm}>{p ? "Salvando…" : "Adicionar evolução"}</button>
      <div className="w-full"><Msg e={e} /></div>
    </FormSeguro>
  );
}

export function FormAnamneseOdonto({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarAnamneseOdontoPaciente, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-2" aria-label="Anamnese odontológica">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Queixa principal<input name="queixaPrincipal" maxLength={500} placeholder="Dor, fratura, revisão…" className={campo} /></label>
      <label className={rotulo}>Hábitos (tabagismo, bruxismo, dieta)<input name="habitos" maxLength={500} className={campo} /></label>
      <label className={rotulo}>Alergias referidas<input name="alergias" maxLength={500} className={campo} /></label>
      <label className={rotulo}>Medicamentos em uso<input name="usoMedicamentos" maxLength={500} className={campo} /></label>
      <label className={`${rotulo} sm:col-span-2`}>História da doença odontológica atual<textarea name="historiaDoenca" maxLength={1500} rows={2} className={textareaCls} /></label>
      <div className="flex flex-wrap gap-5 text-[13px] sm:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="sangramentoGengival" />Sangramento gengival</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="sensibilidade" />Sensibilidade dentária</label>
      </div>
      <label className={`${rotulo} sm:col-span-2`}>Observação clínica<input name="observacao" maxLength={1500} className={campo} /></label>
      <div className="sm:col-span-2 space-y-2">
        <Msg e={e} />
        <button disabled={p} className={botao}>{p ? "Salvando…" : "Salvar anamnese odontológica"}</button>
      </div>
    </FormSeguro>
  );
}
