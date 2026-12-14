# DESIGN.md — Clinical Modern Light (Sistema Municipal de Saúde)

Sistema visual oficial do sistema de gestão em saúde municipal (`sistema/`), inspirado em interfaces SaaS de alta clareza e densidade clínica (Cal.com / Vercel light), otimizado para operação contínua em UBS, recepção, laboratório, farmácia e hospital.

## 1. Paleta de Cores (WCAG AA — Alto Contraste)

| Token CSS | Hex | Uso principal |
|---|---|---|
| `--color-canvas` | `#f8fafc` | Fundo geral da aplicação (slate-50) |
| `--color-card` | `#ffffff` | Superfícies elevadas (cards, modais, tabelas, topbar, sidebar) |
| `--color-surface-soft` | `#f1f5f9` | Cabeçalhos de tabela, áreas secundárias, banners neutros |
| `--color-ink` | `#0f172a` | Texto principal e cabeçalhos |
| `--color-ink-secondary` | `#334155` | Rótulos de formulários, subtítulos |
| `--color-muted` | `#64748b` | Metadados, legendas, placeholders |
| `--color-hairline` | `#e2e8f0` | Bordas sutis de cards, inputs e divisórias |
| `--color-accent` | `#0284c7` | Ação primária, foco e links ativos (azul clínico sky-600) |
| `--color-accent-hover` | `#0369a1` | Hover em botões primários (sky-700) |
| `--color-accent-soft` | `#e0f2fe` | Fundo de item ativo do menu e destaque informativo |
| `--color-ok` | `#15803d` | Sucesso, ativo, estoque regular |
| `--color-warn` | `#b45309` | Alerta, controlado, atenção clínica |
| `--color-bad` | `#dc2626` | Erro, urgência crítica, alergia, ação destrutiva |

## 2. Tipografia

- **UI / Texto (`--font-sans`):** `Geist`, fallback `ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Códigos e números (`--font-mono`):** `Geist Mono`, fallback `ui-monospace, monospace` + `tabular-nums` obrigatório para CPF, CNS, SIGTAP, datas, horários e contadores.
- **Base:** `14px` (`0.875rem`), `line-height: 1.5`.

## 3. Escala de Raios, Bordas e Elevação

- **Inputs, selects, botões padrão:** `rounded-lg` (`8px`).
- **Cards, painéis, modais:** `rounded-xl` (`12px`), `border border-hairline`, `shadow-xs`.
- **Badges e pills:** `rounded-full`.
- **Impressos (`/imprimir/*`):** Preservar folhas oficiais em preto/branco com tipografia limpa e regras `@media print`.

## 4. Comportamento e Acessibilidade

- Todo foco visível usa `outline: 2px solid var(--color-accent)` com `outline-offset: 2px`.
- Respeitar `@media (prefers-reduced-motion: reduce)`.
- Formulários com validação no servidor **nunca** devem apagar campos digitados quando retornam `{ erro }`: utilizar `FormSeguro`.
- Tabelas extensas devem oferecer busca/filtro, paginação e ações focadas em modal ou confirmação explícita (`ConfirmModal`), evitando empilhamento de formulários em células.
