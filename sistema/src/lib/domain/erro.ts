import { ZodError } from "zod";

export class ErroAplicacao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroAplicacao";
  }
}

const PADRAO_INTERNO_SQL = /(failed query|syntax error|violates |invalid input syntax|relation "|column "|drizzle|postgres|econnrefused|timeout expired|connect etimedout)/i;

function temCodigoPg(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const obj = e as { code?: unknown; cause?: unknown };
  if (typeof obj.code === "string" && /^[0-9A-Z]{5}$/.test(obj.code)) return true;
  if (obj.cause && typeof obj.cause === "object") {
    const c = obj.cause as { code?: unknown };
    if (typeof c.code === "string" && /^[0-9A-Z]{5}$/.test(c.code)) return true;
  }
  return false;
}

/**
 * Converte erros capturados em Server Actions / Route Handlers para mensagens seguras ao cliente,
 * impedindo vazamento de queries SQL, nomes de colunas/tabelas ou stack traces.
 */
export function mensagemErroPublica(e: unknown, padrao = "Não foi possível concluir a operação."): string {
  if (e instanceof ZodError) {
    return e.issues.map((i) => i.message).join("; ") || "Dados inválidos.";
  }
  if (e instanceof ErroAplicacao || (e instanceof Error && e.name === "AcessoNegado")) {
    return e.message;
  }
  if (e instanceof Error) {
    if (temCodigoPg(e) || PADRAO_INTERNO_SQL.test(e.message) || e.message.length > 260) {
      console.error("[erro-interno]", e.message);
      return padrao;
    }
    return e.message || padrao;
  }
  return padrao;
}
