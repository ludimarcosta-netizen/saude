# Sistema de Gestão de Saúde Pública Municipal

Plataforma web unificada para operação assistencial, administrativa e regulatória de redes municipais de saúde, projetada no modelo de instância isolada por município (`1 stack = 1 prefeitura`).

---

## Principais Módulos

- **Recepção, Filas e Painéis de Chamada**
  - Controle de chegada, emissão de senhas, painéis em tempo real para recepção, triagem e atendimento clínico (`/painel`, `/painel-recepcao`, `/painel-triagem`) com suporte a síntese de voz (`/api/voz`).
  - Gestão de presença ativa por CNES e consultório/sala (`/login/escolher`, `/integrada`), exibindo na triagem os profissionais em atendimento no momento.
- **Triagem e Fila Integrada (`/triagem`, `/integrada`)**
  - Sinais vitais, antropometria, protocolos de classificação de risco por cores, reclassificação auditada e direcionamento ao profissional de destino.
- **Prontuário Eletrônico do Paciente (`/pacientes/[id]`)**
  - Cadastro unificado (CPF, CNS, bloqueios, alertas de alergia, número de prontuário por unidade e foto/anexos).
  - Atendimento SOAP, problemas/condições com evolução longitudinal, receituário comum e de controle especial, atestados e declarações, folha de orientações pós-consulta, laudos de APAC e solicitação/avaliação de exames e encaminhamentos.
- **Sala de Medicação e Observação P.A. (`/pronto-atendimento`)**
  - Fila dedicada de medicações prescritas e pacientes em observação, registro de administração/suspensão de doses, chamada no painel e alta da observação.
- **Odontologia**
  - Anamnese odontológica estruturada, odontograma (numeração FDI), planos de tratamento por dente/face/sextante e estratificação de risco em saúde bucal.
- **Agenda e Regulação (`/agenda`, `/agenda/vagas`, `/agenda/cotas`, `/regulacao`)**
  - Agendamento por unidade e entre unidades, cotas por origem/destino, bloqueio de horários, filtro para agenda clínica/odontológica, grade semanal recorrente e fila de regulação por prioridade clínica com guias impressas.
- **Diagnóstico Laboratorial e Imagem (`/laboratorio`)**
  - Pedidos vinculados à tabela SIGTAP (grupo `02.02` laboratorial com modelos de laudo estruturado e faixas de referência por sexo/idade, e grupo `02.*` para imagem/SADT com laudo completo) e impressão de requisições e laudos.
- **Farmácia e Estoque (`/estoque`)**
  - Controle de lotes com dispensação FEFO (primeiro que vence, primeiro que sai), controle opcional de valores/custo médio ponderado, integração com prescrições do paciente (cálculo de duração e alerta de retirada antecipada) e distribuição entre unidades.
- **Internação, Centro Cirúrgico e UTI (`/internacao`, `/fila-internacao`, `/cirurgia`, `/uti`)**
  - Gestão de leitos, transferências de responsabilidade clínica, fila cirúrgica e registro de escores em UTI.
- **Atenção Básica, Território e Transporte (`/territorio`, `/acs`, `/prenatal`, `/transporte`)**
  - Cadastro domiciliar e familiar, visitas de ACS, marcadores de consumo alimentar, acompanhamento pré-natal/citopatológico e transporte sanitário (TFD).
- **Vigilância Epidemiológica e Sanitária (`/vigilancia`, `/vigilancia/sanitaria`)**
  - Notificações compulsórias e acompanhamento de inspeções em estabelecimentos, com procedimentos SIGTAP (`01.02`), produção de agentes e anexo fotográfico (JPG/PNG).
- **Faturamento SUS e Integrações (`/faturamento`, `/integracoes`)**
  - Geração e conferência de BPA, AIH, lotes e-SUS APS (atendimento, cadastro individual, atividades coletivas e consumo alimentar), RNDS (certificado A1) e BNAFAR.

---

## Stack Tecnológica

- **Frontend / Fullstack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Banco de Dados e ORM:** PostgreSQL 17, Drizzle ORM e Drizzle Kit
- **Validação e Testes:** Zod 4, Vitest 5 (testes integrados contra PostgreSQL real)
- **Infraestrutura:** Docker (multi-stage em `Dockerfile`) e Docker Compose (`docker-compose.yml` / `docker-compose.dokploy.yml`)

---

## Segurança e Conformidade

- Autenticação por sessão assinada (`SESSION_SECRET`) com controle de acesso baseado em perfil e CNES (RBAC).
- Validação integral no servidor de todos os formulários, ações e APIs.
- Registro de auditoria (`audit_log`) para operações clínicas, leituras sensíveis e alterações administrativas.
- Anexos binários armazenados fora do repositório, com verificação de assinatura de arquivo (PDF, JPG, PNG) e proteção contra *path traversal*.

---

## Estrutura do Repositório

```text
.
├── sistema/                    # Aplicação Next.js, schema Drizzle, migrations e testes
│   ├── src/app/                # Rotas App Router, Server Actions, APIs e impressões
│   ├── src/server/             # Regras de negócio, RBAC e integrações
│   ├── src/db/                 # Schema e cliente PostgreSQL
│   ├── migrations/             # Migrations SQL gerenciadas pelo Drizzle
│   ├── scripts/                # Scripts de migração e seed inicial
│   ├── tests/                  # Suíte Vitest (banco isolado saude_test)
│   └── .env.example            # Modelo de variáveis de ambiente
├── Dockerfile                  # Build multi-stage (alvos: migrate e app)
├── docker-compose.yml          # Stack padrão local/produção
├── docker-compose.dokploy.yml  # Stack preparada para deploy no Dokploy + Traefik
└── DEPLOY.md                   # Guia operacional de deploy, healthcheck e backup
```

---

## Executando Localmente

### 1. Pré-requisitos

- Node.js 24+ e `pnpm` (`corepack enable`)
- PostgreSQL 17 (ou subida via Docker Compose)

### 2. Configuração e Banco

```bash
cd sistema
cp .env.example .env
# Preencha DATABASE_URL, DB_PASSWORD e SESSION_SECRET (mín. 32 caracteres)

pnpm install --frozen-lockfile
pnpm db:migrate
npx tsx scripts/seed.ts
pnpm dev
```

A aplicação ficará disponível em `http://localhost:3000`.

### 3. Verificações e Testes

```bash
cd sistema
pnpm typecheck
pnpm lint
pnpm test    # Executa automaticamente contra o banco isolado saude_test
pnpm build
```

---

## Deploy com Docker e Backup

Para deploy em produção (Dokploy + Traefik ou Docker Compose padrão), consulte [DEPLOY.md](./DEPLOY.md).

- Healthcheck HTTP disponível em `GET /api/health` (retorna `200` quando a aplicação e o PostgreSQL estão saudáveis).
- Faça backups lógicos regulares com `pg_dump` e preserve o volume `/dados/anexos`.
