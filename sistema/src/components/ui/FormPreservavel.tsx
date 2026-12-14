"use client";
import { startTransition, useEffect, useRef, type FormHTMLAttributes, type ReactNode } from "react";

interface FormSeguroProps extends Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> {
  action: (formData: FormData) => void;
  /** Quando definido e mudado para um valor truthy (ex.: estado.ok), limpa o formulário. Em erros, os campos são preservados (fix React 19). */
  resetKey?: string | number | boolean | null;
  resetarAoSalvar?: boolean;
  children: ReactNode;
}

/**
 * Preserva os campos digitados quando uma Server Action retorna `{ erro }` no React 19,
 * só resetando o formulário quando `resetKey` (geralmente `estado.ok`) muda positivamente.
 */
export function FormSeguro({
  action,
  resetKey,
  resetarAoSalvar = true,
  children,
  ...rest
}: FormSeguroProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const ultimoOk = useRef<unknown>(resetKey);
  const contadorOk = useRef(0);

  useEffect(() => {
    if (!resetarAoSalvar) return;
    if (resetKey && resetKey !== ultimoOk.current) {
      contadorOk.current += 1;
      formRef.current?.reset();
    }
    ultimoOk.current = resetKey;
  }, [resetKey, resetarAoSalvar]);

  return (
    <form
      ref={formRef}
      {...rest}
      onSubmit={(ev) => {
        ev.preventDefault();
        const submitter = (ev.nativeEvent as SubmitEvent).submitter;
        const fd = new FormData(ev.currentTarget, submitter);
        startTransition(() => {
          action(fd);
        });
      }}
    >
      {children}
    </form>
  );
}
