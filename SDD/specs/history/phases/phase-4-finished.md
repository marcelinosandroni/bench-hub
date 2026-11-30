# Fase 4 — Qualidade e vitrine (concluída)

- **Data de Conclusão:** 2026-11-29
- **Tag:** `v1.0.0` — nasce com o `release-please` na promoção da fase
  (`develop → staging → main`)
- **Objetivo:** provar o sistema no CI/CD — contratos, E2E no navegador,
  performance, segurança, entrega contínua e a vitrine do repositório.

---

## 1. Entregas

| Módulo | Entrega | Estado |
|---|---|---|
| Contrato | Spectral sem erro; `oasdiff` contra `main`; Schemathesis contra a stack em execução (94 casos); snapshot do springdoc comparado ao contrato versionado | ✅ |
| Navegador | Playwright contra o build de produção e o compose: caminho feliz, rejeição e idempotência, com relatório HTML, traces e vídeos | ✅ |
| Performance | k6 smoke (5 VUs) no PR e load (50 VUs) no nightly e na release; thresholds do ADR-0006 (`http_req_failed < 1%`, `p95 < 800 ms`); resumo HTML | ✅ |
| Segurança | Gitleaks no diff do PR, `npm audit`, Trivy, OWASP Dependency-Check e Dependabot semanal (Maven, npm, Actions) | ✅ |
| Entrega | `release-please` → tag → imagens por digest no GHCR → staging → produção com aprovação manual; changelog com seções em pt-BR | ✅ |
| Vitrine | README com execução, variáveis, trade-offs e próximos passos; roteiro de demo de 5 minutos **provado contra a stack real** | ✅ |

## 2. Tasks

| ID | Entrega | Branch | PR | Estado |
|---|---|---|---|---|
| 4.1 | Gates de contrato | `feat/041-quality-contract-gates` | [#70](https://github.com/marcelinosandroni/consigport-platform/pull/70) | `[x]` |
| 4.2 | Testes de propriedade com Schemathesis | `feat/042-quality-schemathesis` | [#72](https://github.com/marcelinosandroni/consigport-platform/pull/72) | `[x]` |
| 4.3 | E2E com Playwright no CI | `feat/043-quality-playwright-e2e` | [#73](https://github.com/marcelinosandroni/consigport-platform/pull/73) | `[x]` |
| 4.4 | Performance com k6 | `feat/044-quality-k6-performance` | [#74](https://github.com/marcelinosandroni/consigport-platform/pull/74) | `[x]` |
| 4.5 | Segurança e dependências | `feat/045-quality-security-dependencies` | [#75](https://github.com/marcelinosandroni/consigport-platform/pull/75) | `[x]` |
| 4.6 | Entrega contínua e release | `feat/046-quality-cd-release` | [#76](https://github.com/marcelinosandroni/consigport-platform/pull/76) | `[x]` |
| 4.7 | README e vitrine | `feat/047-quality-readme-showcase` | [#77](https://github.com/marcelinosandroni/consigport-platform/pull/77) | `[x]` |

## 3. Critérios de Saída

- [x] Todas as tasks `[x]` com evidência colada
- [x] Stack completa provada localmente: quatro serviços `healthy`, jornada do
      consentimento à trilha (sete eventos), replay idempotente e teardown limpo
- [x] Frontend: `lint`, `typecheck` e 159 testes unitários verdes
- [x] README e roteiro de demo lidos por alguém que nunca viu o projeto
- [x] `SDD/docs/EVIDENCE.md` atualizado
- [x] Tag `v1.0.0` (nasce com a promoção da fase)

## 4. Dívidas Conhecidas

- **O contrato público não declara todas as respostas que a API dá:** o
  `400 VALIDATION_ERROR` dos identificadores malformados, o `403
  AUTHORIZATION_REQUIRED` no `POST /portability-operations` e o `503
  CENTRAL_UNAVAILABLE` na agenda. Cada correção exige autorização para alterar
  o contrato. Enquanto isso, as fases de fuzzing do Schemathesis ficam desligadas.
- **O contrato é mais frouxo que a API em dois limites:** `page` sem `maximum`
  e `installmentIds` sem `maxLength`.
- **`Content-Type` malformado devolve `500`:** o certo é `400` ou `415`. É defeito
  do backend, não do contrato, e não depende de autorização.
- **OWASP Dependency-Check sem credencial:** sem `NVD_API_KEY` ou
  `OSSINDEX_TOKEN` o passo não roda; o portão de CVE do Java fica no Trivy.
- **O deploy de produção roda no runner efêmero do GitHub:** a aprovação, o
  digest e o compose já são os de produção; falta o host persistente.
- **O texto de cada entrada do changelog nasce em inglês:** as seções são
  pt-BR, mas a reescrita de cada linha é passo manual do PR de release.
- **A Central simulada ainda está na stack de produção:** apontar
  `CENTRAL_BASE_URL` para a Central real é o que a remove — depende do
  credenciamento.
- **O worker de polling não escala horizontalmente:** 20 operações a cada 2 s
  contra ~16 criações por segundo no teste de carga; falta o lock distribuído.
- **A URL da API está presa no build do frontend:** `VITE_API_BASE_URL` é
  embutida no bundle; staging e produção dependem de injeção no build.
- **Dependências defasadas no frontend:** React 19.3, i18next 27,
  `openapi-fetch` 0.17 e TypeScript 7 — o Dependabot abre os PRs contra
  `develop`.
- **Portão de formatação sem implementação:** o portão 3.2 do
  `docs/quality/GATES.md` exige `./mvnw -q spotless:check`, mas nenhum `pom.xml`
  declara o plugin.

## 5. Próxima Fase

O roadmap termina aqui: 54 tasks entregues em cinco fases. O que segue é a
promoção da release `v1.0.0` e as dívidas acima — a lista viva, com o porquê de
cada item, está em [`../../BACKLOG.md`](../../BACKLOG.md).