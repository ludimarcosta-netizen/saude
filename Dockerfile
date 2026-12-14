# Imagem do sistema (Next.js standalone). Build a partir da raiz do projeto: docker build -t saude-app .
FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY sistema/package.json sistema/pnpm-lock.yaml sistema/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY sistema/ ./
RUN pnpm build

# Alvo "migrate": roda as migrations e termina (serviço de uso único do compose).
FROM deps AS migrate
# Também serve para tarefas de manutenção (seed, migração de dados): docker compose run --rm migrate npx tsx scripts/seed.ts
COPY sistema/ ./
CMD ["node", "scripts/migrar-banco.mjs"]

FROM node:24-alpine AS app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 ANEXOS_DIR=/dados/anexos TZ=America/Sao_Paulo
WORKDIR /app
RUN addgroup -S saude && adduser -S saude -G saude && mkdir -p /dados/anexos && chown -R saude:saude /dados
COPY --from=build --chown=saude:saude /app/.next/standalone ./
COPY --from=build --chown=saude:saude /app/.next/static ./.next/static
COPY --from=build --chown=saude:saude /app/public ./public
USER saude
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
