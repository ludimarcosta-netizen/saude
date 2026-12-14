# ETL Legado — SIGSS Chapadão do Céu

Estes scripts foram separados do repositório de runtime (`sistema/`) por serem específicos da extração e carga inicial do banco legado SIGSS (`sigsaudej`).

- `extratores/`: scripts Python (somente leitura via SSH/psql) para extrair dados do SIGSS antigo.
- `migradores/`: scripts TypeScript (`migrar-*.ts`) para importar os arquivos `.jsonl` extraídos para o PostgreSQL novo.

**Importante:** o script de migrations da aplicação (`migrar-banco.mjs`) permanece em `sistema/scripts/migrar-banco.mjs`.
