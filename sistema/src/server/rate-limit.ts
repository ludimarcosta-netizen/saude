interface Entrada {
  count: number;
  resetAt: number;
}

const g = globalThis as unknown as { __rateLimit?: Map<string, Entrada> };
const store = (g.__rateLimit ??= new Map<string, Entrada>());

export interface ResultadoLimite {
  permitido: boolean;
  restantes: number;
  tentarEmSegundos: number;
}

/**
 * Rate limiter em memória por chave e janela fixa, com limpeza periódica para evitar crescimento ilimitado.
 */
export function verificarRateLimit(chave: string, limite: number, janelaMs: number, agora = Date.now()): ResultadoLimite {
  if (store.size > 2000) {
    for (const [k, v] of store) {
      if (v.resetAt <= agora) store.delete(k);
    }
  }
  const atual = store.get(chave);
  if (!atual || atual.resetAt <= agora) {
    store.set(chave, { count: 1, resetAt: agora + janelaMs });
    return { permitido: true, restantes: Math.max(0, limite - 1), tentarEmSegundos: Math.ceil(janelaMs / 1000) };
  }
  if (atual.count >= limite) {
    return {
      permitido: false,
      restantes: 0,
      tentarEmSegundos: Math.max(1, Math.ceil((atual.resetAt - agora) / 1000)),
    };
  }
  atual.count += 1;
  return {
    permitido: true,
    restantes: Math.max(0, limite - atual.count),
    tentarEmSegundos: Math.max(1, Math.ceil((atual.resetAt - agora) / 1000)),
  };
}

export function limparRateLimit(chave?: string): void {
  if (chave) store.delete(chave);
  else store.clear();
}
