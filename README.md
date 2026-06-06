# Integrative Health Platform MVP

Monorepo para um MVP de saúde integrativa com IA, multitenancy, ingestão segura de protocolos, telemetria estruturada e consultoria diária com trilha de auditoria.

## Estrutura

- `packages/contracts`: schemas e tipos compartilhados entre backend, mobile e admin
- `services/api`: API Fastify, motor de pipeline, serviços de IA e segurança
- `supabase`: schema SQL, RLS, seeds e persistência opcional em produção
- `apps/mobile`: app Flutter mobile-first com Riverpod
- `apps/admin`: console operacional leve para revisão e operação diária

## Setup rápido

```bash
npm install
npm run dev:api
npm run build
npm test
```

Crie `services/api/.env` com:

```bash
PORT=4000
AI_PROVIDER=heuristic
REPOSITORY_PROVIDER=memory
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5-mini
OPENAI_VISION_MODEL=gpt-5-mini
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
STORAGE_PROVIDER=local
SUPABASE_STORAGE_BUCKET=raw-assets
```

## Escopo já implementado

- Contratos versionados para protocolos, snapshots, scripts diários, recommendation runs, protocol review e vision review
- API local com repositório em memória para desenvolvimento rápido
- Adapter opcional para `OpenAI Responses API` com structured outputs
- Adapter opcional para `Supabase` como banco transacional e `Supabase Storage` para uploads assinados
- SQL inicial com RLS, catálogos, histórico clínico, seleção de camadas, filas de revisão e auditoria
- Seeds de fitoterápicos, interações, protocolos base e tenant/profile demo
- App Flutter com perfis familiares, logs, agenda semanal, jejum/hidratação, uploads e relatórios
- Console admin leve para revisar perfis, protocolos, visão, alertas, recommendation runs e eventos de auditoria

## Endpoints principais

- `GET /v1/health`
- `POST /v1/uploads/presign`
- `GET /v1/tenants/:tenantId/overview`
- `GET /v1/tenants/:tenantId/profiles`
- `GET /v1/tenants/:tenantId/protocol-review-queue`
- `GET /v1/tenants/:tenantId/vision-review-queue`
- `POST /v1/profiles`
- `PUT /v1/profiles/:profileId/medications`
- `GET /v1/profiles/:profileId/preferences`
- `PUT /v1/profiles/:profileId/preferences`
- `GET /v1/profiles/:profileId/training-schedule`
- `PUT /v1/profiles/:profileId/training-schedule`
- `GET /v1/profiles/:profileId/protocol-selections`
- `PUT /v1/profiles/:profileId/protocol-selections/:layer`
- `POST /v1/protocols/documents`
- `POST /v1/protocols/documents/:documentId/review`
- `GET /v1/protocols/documents`
- `GET /v1/protocols/rulesets`
- `POST /v1/vision/extract`
- `POST /v1/vision/review-items/:reviewItemId/review`
- `POST /v1/vision/meal-review`
- `POST /v1/logs/body-composition`
- `POST /v1/logs/sleep`
- `POST /v1/logs/symptoms`
- `POST /v1/logs/adherence`
- `POST /v1/labs`
- `POST /v1/consultations/daily-script`
- `POST /v1/consultations/shopping-list`
- `GET /v1/daily-scripts`
- `GET /v1/recommendation-runs`
- `GET /v1/alerts`
- `GET /v1/audit-events`
- `GET /v1/reports/evolution`

## Fluxos do MVP

- Upload seguro de protocolo com validação, sanitização e extração estruturada para `protocol_ruleset`
- Fila operacional para revisão humana de uploads ambíguos antes da aprovação final
- Fila operacional para OCR/vision de baixa confiança antes de persistir bioimpedância, sono ou análise de refeição
- Seleção por perfil das 3 camadas do pipeline: `core_method`, `detox_layer` e `biohack_layer`
- Geração de script diário com fallbacks, bloqueio de interações e persistência de `recommendation_runs`
- Auditoria por entidade para criação de perfil, preferências, agenda semanal, protocolos, visão e consultoria
- Relatório evolutivo de biomarcadores com comparação histórica
- Operação multi-perfil familiar desde o primeiro release

## Observações práticas

- A API roda localmente com tenant e profile demo sem depender de Supabase.
- Se `AI_PROVIDER=openai` e `OPENAI_API_KEY` estiverem configurados, validação de protocolo, extração estruturada, visão e resumo diário usam OpenAI.
- Se `REPOSITORY_PROVIDER=supabase` e as credenciais estiverem configuradas, a API usa persistência real em `Postgres/Supabase`.
- Se `STORAGE_PROVIDER=supabase` e as credenciais estiverem configuradas, o endpoint de presign usa `createSignedUploadUrl`.
- O diretório `apps/admin` pode ser aberto direto no navegador para operação local básica.
- O app em `apps/mobile` requer instalação local de Flutter/Dart para execução.
