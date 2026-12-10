/** Contrato comum dos adaptadores de integração com sistemas do Ministério da Saúde. */
export type ModoIntegracao = "mock" | "homologacao" | "producao";

export type StatusVerificacao =
  | "nao-implementado"
  | "validado-contra-esquema" // gera/lê formato conforme especificação oficial conferida
  | "validado-ao-vivo"; // troca real confirmada com o ambiente do MS

export interface ResultadoEnvio {
  ok: boolean;
  modo: ModoIntegracao;
  protocolo?: string;
  erros: string[];
}

export interface Adaptador<Entrada> {
  readonly nome: string;
  readonly direcao: "envio" | "recebimento" | "ambos";
  readonly status: StatusVerificacao;
  enviar?(entrada: Entrada): Promise<ResultadoEnvio>;
}

export class CredenciaisAusentes extends Error {
  constructor(sistema: string) {
    super(
      `Credenciais de ${sistema} não configuradas. Transmissão real exige credenciamento do município (certificado ICP-Brasil e habilitação no ambiente do MS).`,
    );
    this.name = "CredenciaisAusentes";
  }
}

/** Resolve o modo a partir do ambiente; nunca assume produção por omissão. */
export function modoAtual(env: Record<string, string | undefined> = process.env): ModoIntegracao {
  const v = env.INTEGRACOES_MODO;
  return v === "homologacao" || v === "producao" ? v : "mock";
}
