const FUSO_PADRAO = "America/Sao_Paulo";

export function fusoPadrao(): string {
  return process.env.MUNICIPIO_FUSO || FUSO_PADRAO;
}

export function fusoValido(fuso: string): boolean {
  try {
    Intl.DateTimeFormat("en-CA", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

/** Formata Date como AAAA-MM-DD no fuso IANA configurado. */
export function formatarDataNoFuso(d: Date = new Date(), fuso = fusoPadrao()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function hojeNoFuso(fuso = fusoPadrao()): string {
  return formatarDataNoFuso(new Date(), fuso);
}

export function horaNoFuso(d: Date = new Date(), fuso = fusoPadrao()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuso,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  return Number(parts.find((p) => p.type === "hour")?.value ?? 0);
}

/** Converte data AAAA-MM-DD + hora HH:MM(:SS) no fuso IANA para Date UTC. */
export function instanteNoFuso(dia: string, hora = "00:00:00", fuso = fusoPadrao()): Date {
  const hhmmss = hora.length === 5 ? `${hora}:00` : hora;
  const approxUtc = new Date(`${dia}T${hhmmss}Z`);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(approxUtc).map((x) => [x.type, x.value]));
  const comoUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  const offsetMs = comoUtc - approxUtc.getTime();
  return new Date(approxUtc.getTime() - offsetMs);
}

export function inicioDoDiaNoFuso(dia = hojeNoFuso(), fuso = fusoPadrao()): Date {
  return instanteNoFuso(dia, "00:00:00", fuso);
}

export function formatarHoraNoFuso(d: Date, fuso = fusoPadrao()): string {
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: fuso });
}

export function formatarDataBr(d: Date, fuso = fusoPadrao()): string {
  return d.toLocaleDateString("pt-BR", { timeZone: fuso });
}

export function formatarDataHoraBr(d: Date, fuso = fusoPadrao()): string {
  return d.toLocaleString("pt-BR", { timeZone: fuso, dateStyle: "short", timeStyle: "short" });
}
