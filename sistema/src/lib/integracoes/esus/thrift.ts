/**
 * Codificador/decodificador Thrift TBinaryProtocol (somente structs), suficiente para o LEDI APS.
 * Tipos e números de campo vêm do IDL oficial (laboratoriobridge/esusaps-integracao/thrift).
 */
export type Esquema = Record<string, Campo>;
export type Campo =
  | { id: number; t: "bool" | "i32" | "i64" | "double" | "string" | "binary" }
  | { id: number; t: "struct"; s: Esquema }
  | { id: number; t: "list"; e: "i64" | "i32" | "string" | { s: Esquema } };

const T = { BOOL: 2, DOUBLE: 4, I32: 8, I64: 10, STRING: 11, STRUCT: 12, LIST: 15 } as const;

class Escritor {
  private partes: Uint8Array[] = [];
  byte(v: number) { this.partes.push(Uint8Array.of(v & 0xff)); }
  i16(v: number) { const b = new DataView(new ArrayBuffer(2)); b.setInt16(0, v); this.partes.push(new Uint8Array(b.buffer)); }
  i32(v: number) { const b = new DataView(new ArrayBuffer(4)); b.setInt32(0, v); this.partes.push(new Uint8Array(b.buffer)); }
  double(v: number) { const b = new DataView(new ArrayBuffer(8)); b.setFloat64(0, v); this.partes.push(new Uint8Array(b.buffer)); }
  i64(v: number | bigint) { const b = new DataView(new ArrayBuffer(8)); b.setBigInt64(0, BigInt(v)); this.partes.push(new Uint8Array(b.buffer)); }
  bytes(v: Uint8Array) { this.i32(v.length); this.partes.push(v); }
  fim(): Uint8Array {
    const total = this.partes.reduce((a, p) => a + p.length, 0);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of this.partes) { out.set(p, o); o += p.length; }
    return out;
  }
}

const tipoThrift = (c: Campo): number =>
  c.t === "bool" ? T.BOOL : c.t === "double" ? T.DOUBLE : c.t === "i32" ? T.I32 : c.t === "i64" ? T.I64 : c.t === "struct" ? T.STRUCT : c.t === "list" ? T.LIST : T.STRING;

function escreverValor(w: Escritor, c: Campo, v: unknown) {
  switch (c.t) {
    case "bool": w.byte(v ? 1 : 0); break;
    case "i32": w.i32(v as number); break;
    case "i64": w.i64(v as number | bigint); break;
    case "double": w.double(v as number); break;
    case "string": w.bytes(new TextEncoder().encode(v as string)); break;
    case "binary": w.bytes(v as Uint8Array); break;
    case "struct": escreverStruct(w, c.s, v as Record<string, unknown>); break;
    case "list": {
      const itens = v as unknown[];
      const e = c.e;
      w.byte(typeof e === "object" ? T.STRUCT : e === "i64" ? T.I64 : e === "i32" ? T.I32 : T.STRING);
      w.i32(itens.length);
      for (const it of itens) {
        if (typeof e === "object") escreverStruct(w, e.s, it as Record<string, unknown>);
        else escreverValor(w, { id: 0, t: e }, it);
      }
    }
  }
}

function escreverStruct(w: Escritor, s: Esquema, obj: Record<string, unknown>) {
  const campos = Object.entries(s).sort((a, b) => a[1].id - b[1].id);
  for (const [nome, c] of campos) {
    const v = obj[nome];
    if (v === undefined || v === null) continue; // campos opcionais ausentes não são escritos
    w.byte(tipoThrift(c));
    w.i16(c.id);
    escreverValor(w, c, v);
  }
  w.byte(0); // STOP
}

export function serializar(s: Esquema, obj: Record<string, unknown>): Uint8Array {
  const w = new Escritor();
  escreverStruct(w, s, obj);
  return w.fim();
}

// ---- decodificador (usado nos testes e para conferir round-trip) ----
class Leitor {
  private o = 0;
  private dv: DataView;
  constructor(private b: Uint8Array) { this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  byte() { return this.dv.getUint8(this.o++); }
  i16() { const v = this.dv.getInt16(this.o); this.o += 2; return v; }
  i32() { const v = this.dv.getInt32(this.o); this.o += 4; return v; }
  i64() { const v = this.dv.getBigInt64(this.o); this.o += 8; return Number(v); }
  double() { const v = this.dv.getFloat64(this.o); this.o += 8; return v; }
  bytes() { const n = this.i32(); const v = this.b.slice(this.o, this.o + n); this.o += n; return v; }
  fim() { return this.o === this.b.length; }
}

function lerValor(r: Leitor, c: Campo): unknown {
  switch (c.t) {
    case "bool": return r.byte() === 1;
    case "i32": return r.i32();
    case "i64": return r.i64();
    case "double": return r.double();
    case "string": return new TextDecoder().decode(r.bytes());
    case "binary": return r.bytes();
    case "struct": return lerStruct(r, c.s);
    case "list": {
      const tipo = r.byte(); const n = r.i32(); const out: unknown[] = [];
      for (let i = 0; i < n; i++) {
        if (typeof c.e === "object") out.push(lerStruct(r, c.e.s));
        else out.push(lerValor(r, { id: 0, t: c.e }));
      }
      void tipo;
      return out;
    }
  }
}

function lerStruct(r: Leitor, s: Esquema): Record<string, unknown> {
  const porId = new Map(Object.entries(s).map(([n, c]) => [c.id, [n, c] as const]));
  const out: Record<string, unknown> = {};
  for (;;) {
    const t = r.byte();
    if (t === 0) return out;
    const id = r.i16();
    const alvo = porId.get(id);
    if (!alvo) throw new Error(`campo desconhecido id=${id} tipo=${t}`);
    out[alvo[0]] = lerValor(r, alvo[1]);
  }
}

export function desserializar(s: Esquema, b: Uint8Array): Record<string, unknown> {
  const r = new Leitor(b);
  const o = lerStruct(r, s);
  if (!r.fim()) throw new Error("bytes sobrando após o struct");
  return o;
}
