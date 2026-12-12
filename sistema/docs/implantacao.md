# Implantação e backup

Stack Docker Compose isolada: `db` (PostgreSQL 17, dados em `./database`), `app` (Next.js, anexos em `./data/anexos`) e `migrate` (tarefas pontuais).

## Primeira instalação
1. Crie `.env` na raiz com `DB_PASSWORD`, `SESSION_SECRET` (32+ caracteres aleatórios), `SEED_ADMIN_PASSWORD` e, se for o caso, `INTEGRACOES_MODO` (`mock` por padrão: nada é enviado ao governo).
2. `docker compose up -d db`
3. `docker compose run --rm migrate` (aplica as migrations) e `docker compose run --rm migrate npx tsx scripts/seed.ts` (cria o administrador).
4. `docker compose up -d --build app`. O app escuta em `127.0.0.1:3000`; publique atrás de um proxy reverso com HTTPS (o cookie de sessão é seguro).

## Atualização
`git pull && docker compose up -d --build app && docker compose run --rm migrate`

## Backup (diário recomendado)
- Banco, backup lógico (nunca copie `./database` com o banco rodando):
  `docker compose exec -T db pg_dump -U saude -Fc saude > backup/saude-$(date +%F).dump`
- Anexos: copie `./data/anexos` (arquivos, não vão no dump). Guarde as duas cópias fora do servidor.

## Restauração
`docker compose exec -T db pg_restore -U saude -d saude --clean --if-exists < backup/saude-AAAA-MM-DD.dump` e restaure `./data/anexos`.

## Integrações com o Ministério
Em `INTEGRACOES_MODO=mock` nada sai do servidor. Os envios reais são feitos por scripts em `sistema/scripts/` (BNAFAR, RNDS, lotes e-SUS) e só sob decisão expressa de quem opera.

## Produção e exportação ao Ministério (auditoria de 11/12/2026)
Ver `docs/fluxos-producao.md`: livro-razão `producao_ambulatorial`, roteamento BPA-C/BPA-I/e-SUS pela SIGTAP, regra de corte da migração (`scripts/migrar-producao.ts <jsonl> <corte>`), conferência com o SIA publicado e decisões pendentes do usuário (virada, exames de imagem do 4486110, AIH). Depois de aplicar migrações novas, recarregue a SIGTAP: `npx tsx scripts/importar-sigtap.ts <pasta da Tabela Unificada>`.
