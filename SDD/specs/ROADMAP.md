# ConsigPort — Roadmap

> Visão macro. **Não trabalhe a partir deste arquivo**; a task ativa está em
> [`PLAN.md`](./PLAN.md) e o detalhe atômico em [`BACKLOG.md`](./BACKLOG.md).
> Regra: nenhuma task entra no PLAN sem existir aqui.

---

## 1. Estado atual

| Item | Estado |
|---|---|
| Bootstrap do repositório | ✅ `main` com commit inicial |
| Fase 0 — Fundação | ✅ concluída e arquivada, tag `v0.1.0` |
| Fase 1 — Central mock | ✅ concluída e arquivada, tag `v0.2.0` |
| Fase 2 — Backend core | ✅ concluída e arquivada, tag `v0.3.0` |
| Stack pública (Vercel + Render) | ✅ frontend na Vercel, backend e mock no Render — verificado ponta a ponta |
| Fase em andamento | Fase 5 — Experiência de Produto (planejada, aguardando aprovação do responsável) |
| Próxima task | 5.1 — keep-warm dentro do orçamento free |
| Versão | `v1.0.0` (Fase 4 fechada; a Fase 5 entregará `v1.1.0`) |

A Fase 0 entregou specs, ADRs, harness, gates, contratos, scaffolds, CI/CD e a
release `v0.1.0`. A Fase 1 entregou a Central de Convênios simulada, com HMAC,
idempotência, caos determinístico e contrato publicado. A Fase 2 entregou o core do
backend — domínio puro, persistência Flyway, ACL, polling resiliente, trilha imutável,
i18n e contrato publicado — na release `v0.3.0`. A Fase 3 entregou a interface web:
cliente OpenAPI tipado, catálogos pt-BR/en/es, primitivas de UI sobre o tema Matrix e o
fluxo completo do titular, na release `v0.4.0`. A Fase 4 prova o sistema no CI/CD.

---

## 2. Fases

| Fase | Objetivo | Tasks | Branch | Tag |
|---|---|---|---|---|
| 0 — Fundação | Specs, contratos, CI/CD, Docker base, scaffolds | 12 | `docs/000-sdd-foundation`, `feat/00x-*` | `v0.1.0` ✅ |
| 1 — Central mock | Simular a Central com HMAC, idempotência, caos e admin | 7 | `feat/01x-central-mock` | `v0.2.0` ✅ |
| 2 — Backend core | DDD + hexagonal + ACL + Flyway + i18n + polling + Swagger | 18 | `feat/02x-backend-*` | `v0.3.0` ✅ |
| 3 — Frontend RSC | React 19 RSC, design Matrix, i18n, fluxo completo | 10 | `feat/03x-frontend-*` | `v0.4.0` ✅ |
| 4 — Qualidade | Contratos, E2E, k6, Docker full, CD, release, README | 7 | `feat/04x-quality-*` | `v1.0.0` ✅ |
| 5 — Experiência de Produto | Design Stitch, UX de despertar, E2E completo, staging sob demanda | 13 | `feat/05x-*` | `v1.1.0` |

Total: **67 tasks**, cada uma com 2–4 arquivos e um commit.

---

## 3. Fase 0 — Fundação (concluída)

**Objetivo:** deixar o projeto executável em Docker, com contratos antes do código,
CI/CD real e governança de branch.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 0.1 | Specs, ADRs, harness, gates, CI de docs e correção do `AGENTS.md` | `[x]` |
| 0.2 | Gitflow, PR template, CODEOWNERS e proteção de branch documentada | `[x]` |
| 0.3 | `.gitignore`, `.env.example`, `compose.yaml` com PostgreSQL 16 | `[x]` |
| 0.4 | Maven Wrapper + reactor raiz com `backend` e `central-convenios-mock` | `[x]` |
| 0.5 | `contracts/consigport-api.yaml`, `contracts/central-api.yaml`, vetor HMAC | `[x]` |
| 0.6 | Scaffold do backend (pom, aplicação, `application.yml`) | `[x]` |
| 0.7 | Scaffold do mock (pom, aplicação, `application.yml`) | `[x]` |
| 0.8 | Configuração do frontend RSC (package, Vite, TS, Tailwind) | `[x]` |
| 0.9 | Shell RSC + tema Matrix + fontes locais | `[x]` |
| 0.10 | `ci.yml` completo (docs, backend, frontend, contratos, E2E, k6 smoke, segurança) | `[x]` |
| 0.11 | `release-please`, `release.yml`, `cd-staging.yml`, imagens GHCR | `[x]` |
| 0.12 | Promoção da `v0.1.0` e arquivamento da fase | `[x]` |

**Saída**
- `docker compose config -q` verde.
- `./mvnw -N validate` e scaffolds compilando.
- `npm ci --prefix frontend && npm run --prefix frontend build` verde.
- Contratos válidos no Spectral.
- CI de documentação verde no PR.
- Tag `v0.1.0`.

**Riscos**
- RSC em Vite ainda é uma fronteira móvel; o shell estático é o primeiro entregável.
- Branch protection depende de permissão no GitHub; a task 0.2 documenta e aplica via `gh`.

---

## 4. Fase 1 — Central mock (concluída)

**Objetivo:** Central determinística na porta `8081`, com contrato PT e Swagger.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 1.1 | Store em memória, fixtures e administração | `[x]` |
| 1.2 | Consulta de agenda | `[x]` |
| 1.3 | Opt-in de autorização | `[x]` |
| 1.4 | Submissão de portabilidade | `[x]` |
| 1.5 | Consulta de status com `Retry-After` | `[x]` |
| 1.6 | HMAC e idempotência | `[x]` |
| 1.7 | Caos determinístico e contrato publicado | `[x]` |

**Saída**
- Opt-in, agenda, portabilidade `202`, status `204/200`, HMAC, idempotência, caos e admin.
- Testes de contrato e MockMvc verdes (39 testes no mock).
- Tag `v0.2.0` com as três imagens no GHCR e staging validado.

**Riscos**
- Assinatura canônica divergente entre mock e backend; o vetor compartilhado é a defesa.
- Contadores de caos mal definidos; a especificação exige sequência determinística.

---

## 5. Fase 2 — Backend core (concluída)

**Objetivo:** core DDD/hexagonal na porta `8080`, com PostgreSQL, Flyway, ACL, i18n,
polling resiliente e Swagger.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 2.1 | Esqueleto hexagonal e regras ArchUnit | `[x]` |
| 2.2 | Value objects compartilhados | `[x]` |
| 2.3 | Agregado de autorização | `[x]` |
| 2.4 | Agregado de portabilidade e máquina de estados | `[x]` |
| 2.5 | Evento de auditoria append-only | `[x]` |
| 2.6 | Registro e consulta de autorização | `[x]` |
| 2.7 | Consulta de agenda com ACL | `[x]` |
| 2.8 | Persistência e migração V1 | `[x]` |
| 2.9 | Início da operação com idempotência | `[x]` |
| 2.10 | Assinatura HMAC e envio à Central | `[x]` |
| 2.11 | Polling resiliente | `[x]` |
| 2.12 | Auto-transição de integração e respostas tipadas da Central | `[x]` |
| 2.13 | Confirmação e atualização de conta | `[x]` |
| 2.14 | Consulta de operações e trilha | `[x]` |
| 2.15 | Recursos REST e tratamento de erros | `[x]` |
| 2.16 | i18n, Swagger e snapshot OpenAPI | `[x]` |
| 2.17 | Gate de cobertura do núcleo | `[x]` |
| 2.18 | Fluxo completo com o banco real | `[x]` |

**Saída**
- Domínio puro + ArchUnit + JaCoCo verdes (99,71% de branches e 98,12% de linhas no
  núcleo).
- Migração V1 aplicada em Testcontainers.
- `POST /portability-operations` idempotente; polling até terminal; conta atualizada.
- Erros localizados em pt-BR/en/es; OpenAPI sem drift.
- Tag `v0.3.0` com as três imagens no GHCR e staging validado.

**Riscos**
- Drift entre `contracts/consigport-api.yaml` e springdoc; o CI compara os dois.
- Concorrência do worker; `@Version` + transação curta.
- Duplicação de submissão; a mesma `Idempotency-Key` em todos os retries.

---

## 6. Fase 3 — Frontend RSC (concluída)

**Objetivo:** UI React 19 RSC na porta `5173`, design Matrix, i18n e fluxo completo.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 3.1 | Cliente OpenAPI tipado | `[x]` |
| 3.2 | Catálogos i18n | `[x]` |
| 3.3 | Primitivas de UI | `[x]` |
| 3.4 | Fluxo de autorização | `[x]` |
| 3.5 | Agenda e seleção de parcelas | `[x]` |
| 3.6 | Conta de recebimento e envio | `[x]` |
| 3.7 | Painel de status com polling | `[x]` |
| 3.8 | Timeline de auditoria | `[x]` |
| 3.9 | Responsividade, acessibilidade e testes finais | `[x]` |
| 3.10 | Promoção da `v0.4.0` e arquivamento da fase | `[x]` |

**Saída**
- Shell estático + streaming SSR + ilhas interativas.
- Opt-in, agenda, seleção, conta, status e timeline.
- Catálogos pt-BR/en/es e troca de idioma.
- Sem Next.js, sem Redux, sem Axios.
- 29 arquivos de teste e 159 testes do frontend verdes.
- Tag `v0.4.0`.

**Riscos**
- Complexidade do RSC manual; congelar o template oficial na task 0.8.
- Cache/streaming mal configurado; E2E contra o build de produção.
- Base da API presa no build: a URL da API é resolvida no bundle, então o frontend
  implantado ainda não alcança o backend — dívida registrada no `BACKLOG.md`, resolvida
  na Fase 4 com o E2E no compose e a entrega contínua.

---

## 7. Fase 4 — Qualidade e vitrine

**Objetivo:** provar o sistema no CI/CD, com contratos, E2E, performance e release.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 4.1 | Gates de contrato | `[x]` |
| 4.2 | Testes de propriedade com Schemathesis | `[x]` |
| 4.3 | E2E com Playwright no CI | `[x]` |
| 4.4 | Performance com k6 | `[x]` |
| 4.5 | Segurança e dependências | `[x]` |
| 4.6 | Entrega contínua e release | `[x]` |
| 4.7 | README e vitrine | `[-]` |

**Saída**
- Spectral, oasdiff e Schemathesis no CI.
- Playwright E2E no compose; k6 smoke no PR e load no nightly/release.
- Imagens GHCR, staging e produção; release-please com tag e changelog.
- README em pt-BR com execução, decisões, bibliotecas, trade-offs e próximos passos.
- Tag `v1.0.0`.

**Riscos**
- Tempo de CI; jobs pesados ficam em nightly/release.
- Relatórios de performance; k6 gera HTML e thresholds.

---

## 8. Regras de avanço

1. Uma task por vez no `PLAN.md`, sempre `[-]`.
2. Nenhum commit direto em `main`, `staging` ou `develop`.
3. PR obrigatório com CI verde; merge via squash.
4. Task só fecha com evidência colada e commit.
5. Fase só fecha com todas as tasks `[x]`, tag e histórico em `specs/history/phases/`.

---

## 9. Fase 5 — Experiência de Produto (planejada, aguardando aprovação)

**Objetivo:** transformar o case em produto: design novo gerado no Google Stitch
(imagens aprovadas pelo responsável antes de codar), UX que qualquer pessoa
opera sem treino, wake do backend adormecido com indicador e previsão de tempo,
E2E completo e um staging de homologação sob demanda.

**Por que esta fase existe:** a stack pública rodou ponta a ponta
(Vercel + Render, verificado com operação real concluída), mas o front atual é
scaffold fiel ao design system — bom para especialista, duro para qualquer
usuário. Além disso o plano free do Render impõe duas verdades de produto:
750 horas de instância por workspace/mês (um serviço sempre ligado consome a
cota inteira) e o spin-down de 15 minutos — a experiência precisa tratar o
despertar como estado de primeira classe, não como acidente.

**Tasks**

| ID | Entrega | Estado |
|---|---|---|
| 5.1 | Keep-warm dentro do orçamento free (janela, não 24/7) | `[ ]` |
| 5.2 | UX de despertar: detecção, banner e indicador de espera | `[ ]` |
| 5.3 | Previsão de tempo de wake a partir do histórico guardado | `[ ]` |
| 5.4 | Stitch: projeto e design system a partir do DESIGN.md | `[ ]` |
| 5.5 | Stitch: 6 telas + estado adormecido (imagens para aprovação) | `[ ]` |
| 5.6 | Home como porta de entrada única, com estado dos serviços | `[ ]` |
| 5.7 | Fluxo guiado (stepper) com regras em linguagem simples | `[ ]` |
| 5.8 | Agenda sem fricção (seleção, total, só ELEGÍVEL) | `[ ]` |
| 5.9 | Portabilidade confiável (idempotência, 409/422, retry) | `[ ]` |
| 5.10 | Operações: painel com skeleton e ciclo explicado | `[ ]` |
| 5.11 | Auditoria: trilha agrupada e legível | `[ ]` |
| 5.12 | E2E completo (happy path, erros, wake, i18n, teclado, mobile) | `[ ]` |
| 5.13 | Staging sob demanda + roteiro de homologação | `[ ]` |

**Saída**
- Frontend redesignado (ou ajustado onde o design novo não provar ganho),
  com imagens de cada tela aprovadas antes do código.
- Despertar do Render tratado na UX: aviso, indicador, ETA aprendido.
- Suíte E2E cobrindo os fluxos e os erros de negócio.
- Ambiente de homologação (staging) criável e destruível sob comando.
- `docs/process/DEPLOY.md` e o roteiro de demo atualizados.

**Riscos**
- Cota de 750 h/mês do free: qualquer serviço 24/7 a esgota — o keep-warm
  vira janela de 12 h/dia e o staging nasce e morre por comando.
- Design gerado por IA precisa de tradução fiel aos tokens do DESIGN.md; a
  resposta é aprovação humana tela a tela, não confiança cega.
