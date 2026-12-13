import { describe, expect, it } from "vitest";
import { BLOCOS_BUCAL } from "@/lib/domain/risco-bucal-blocos";
import { CRITERIOS_BUCAL } from "@/server/risco-bucal";

describe("blocos do formulário de risco bucal", () => {
  it("cada critério da edição 3 aparece em exatamente um bloco, e nenhum bloco tem critério desconhecido", () => {
    const todos = BLOCOS_BUCAL.flatMap((b) => b.chaves).sort();
    expect(todos).toEqual(CRITERIOS_BUCAL.map((c) => c[0]).sort());
    expect(new Set(todos).size).toBe(todos.length);
    expect(CRITERIOS_BUCAL).toHaveLength(24);
  });
});
