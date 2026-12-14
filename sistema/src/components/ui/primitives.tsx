import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-hairline bg-card p-5 shadow-xs ${className}`}>
      {children}
    </section>
  );
}

export const inputCls =
  "mt-1 block w-full rounded-lg border border-hairline bg-card px-3 py-2 text-[14px] text-ink placeholder:text-muted/80 transition focus:border-accent focus:outline-none disabled:bg-surface-soft disabled:text-muted";
export const selectCls = inputCls;
export const textareaCls = `${inputCls} min-h-20 resize-y`;
export const labelCls = "block text-[13px] font-medium text-ink-secondary";

export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[14px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55";
export const btnSecondary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-card px-4 py-2 text-[14px] font-medium text-ink shadow-xs transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-55";
export const btnDanger =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-bad px-4 py-2 text-[14px] font-medium text-white shadow-xs transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-55";
export const btnGhost =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-ink-secondary transition hover:bg-surface-soft disabled:opacity-55";
export const btnSm =
  "inline-flex items-center justify-center gap-1 rounded-md border border-hairline bg-card px-2.5 py-1 text-[12px] font-medium text-ink shadow-xs transition hover:bg-surface-soft disabled:opacity-55";
export const btnSmPrimary =
  "inline-flex items-center justify-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[12px] font-medium text-white transition hover:bg-accent-hover disabled:opacity-55";

export type BadgeVariant = "neutral" | "accent" | "ok" | "warn" | "bad";
const BADGE_CLS: Record<BadgeVariant, string> = {
  neutral: "bg-surface-soft text-ink-secondary border-hairline",
  accent: "bg-accent-soft text-accent-hover border-sky-200",
  ok: "bg-emerald-50 text-ok border-emerald-200",
  warn: "bg-amber-50 text-warn border-amber-200",
  bad: "bg-red-50 text-bad border-red-200",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${BADGE_CLS[variant]} ${className}`}>
      {children}
    </span>
  );
}

const ALERT_CLS: Record<"erro" | "aviso" | "sucesso" | "info", string> = {
  erro: "border-red-200 bg-red-50 text-bad",
  aviso: "border-amber-200 bg-amber-50 text-warn",
  sucesso: "border-emerald-200 bg-emerald-50 text-ok",
  info: "border-sky-200 bg-accent-soft text-accent-hover",
};

export function AlertBanner({
  tipo = "info",
  titulo,
  children,
  className = "",
  role,
}: {
  tipo?: "erro" | "aviso" | "sucesso" | "info";
  titulo?: string;
  children: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  return (
    <div role={role} className={`rounded-xl border px-4 py-3 text-[13px] ${ALERT_CLS[tipo]} ${className}`}>
      {titulo && <div className="mb-1 font-semibold">{titulo}</div>}
      <div>{children}</div>
    </div>
  );
}

export function FormFeedback({ estado }: { estado: { erro?: string; ok?: string } }) {
  if (!estado.erro && !estado.ok) return null;
  return (
    <div className="space-y-2">
      {estado.erro && (
        <AlertBanner tipo="erro" role="alert">
          {estado.erro}
        </AlertBanner>
      )}
      {estado.ok && (
        <AlertBanner tipo="sucesso" role="status">
          {estado.ok}
        </AlertBanner>
      )}
    </div>
  );
}

export function EmptyState({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-hairline bg-surface-soft/50 px-6 py-10 text-center">
      <p className="text-[14px] font-medium text-ink">{titulo}</p>
      {descricao && <p className="mt-1 text-[13px] text-muted">{descricao}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
