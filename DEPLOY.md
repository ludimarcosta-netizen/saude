# Guia de Deploy Multi-Município (Dokploy + Docker Compose)

Este sistema segue o modelo **1 stack isolada = 1 município**: cada prefeitura possui seu próprio container `app`, seu próprio banco PostgreSQL 17 (`saude_db`) e seu próprio volume de anexos (`saude_anexos`).

## 1. Preparação da Stack no Dokploy

1. Crie um projeto **Compose** no Dokploy apontando para `docker-compose.dokploy.yml`.
2. Configure o domínio no Traefik do Dokploy apontando para o serviço `app` na porta interna `3000`.
3. Defina as variáveis de ambiente da prefeitura:
   - `DB_PASSWORD` e `SESSION_SECRET` (gerar strings aleatórias fortes, >= 32 caracteres).
   - `POSTGRES_DB=saude` (ou nome específico da instância).
   - `INTEGRACOES_MODO=mock` (mude para `homologacao` ou `producao` somente após credenciamento oficial e certificado ICP-Brasil A1 configurado).
   - `MUNICIPIO_NOME`, `MUNICIPIO_UF`, `MUNICIPIO_ORGAO`, `MUNICIPIO_SIGLA`, `MUNICIPIO_FUSO`.
   - `BPA_CGC_CPF`, `ESUS_IBGE`, `ESUS_CNPJ`, `ESUS_RAZAO_SOCIAL`.
   - Se usar certificado `.pfx` antigo com Node 24: `NODE_OPTIONS=--openssl-legacy-provider`.

## 2. Primeira Inicialização (Migrações e Usuário Inicial)

Após subir `db`, execute as migrações e o seed inicial pelo container `migrate`:

```bash
docker compose -f docker-compose.dokploy.yml run --rm migrate node scripts/migrar-banco.mjs
docker compose -f docker-compose.dokploy.yml run --rm migrate npx tsx scripts/seed.ts
```

Em seguida, acesse `/login`, entre com o usuário administrador criado, escolha a unidade e abra **Sistema → Configurações do Município** (`/configuracoes`) para conferir nome, IBGE, CNPJ e fuso horário persistidos em `municipio_config`.

## 3. Verificação de Saúde (`/api/health`)

O container `app` possui `HEALTHCHECK` automático em `GET /api/health` (verifica conectividade real com PostgreSQL via `SELECT 1`, retornando HTTP `200` com `{"status":"ok","db":"ok"}` ou `503`).

## 4. Backup Lógico e Restauração

Nunca copie arquivos brutos de `/var/lib/postgresql/data` com o PostgreSQL em execução. Use `pg_dump`:

```bash
# Backup lógico comprimido (banco + schema)
docker compose -f docker-compose.dokploy.yml exec -T db pg_dump -U saude -Fc saude > backup_municipio_$(date +%F).dump

# Restauração em banco limpo
cat backup_municipio_YYYY-MM-DD.dump | docker compose -f docker-compose.dokploy.yml exec -T db pg_restore -U saude -d saude --clean --if-exists
```

Para os anexos binários e fotos de cidadãos, faça backup periódico do volume `saude_anexos` (`/dados/anexos`).

## 5. Rollback de Versão

A versão anterior à modernização está preservada na tag Git `backup/pre-modernizacao-2026-12-14`. Em caso de emergência operacional:

```bash
git checkout backup/pre-modernizacao-2026-12-14
```
