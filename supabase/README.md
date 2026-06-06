# Supabase

Arquivos para bootstrap do backend transacional em `Supabase/PostgreSQL`.

## Conteúdo

- `migrations/20260605210000_init.sql`: schema inicial, índices e políticas RLS
- `seed.sql`: catálogo base de suplementos, fitoterápicos, interações, protocolos e dados demo

## Ordem sugerida

1. Criar o projeto Supabase
2. Executar a migration inicial
3. Executar o seed
4. Configurar `tenant_id` no `app_metadata` do JWT
5. Criar o bucket `raw-assets` para PDFs, prints e fotos

## Tabelas centrais já previstas

- `profiles`, `profile_medications`, `profile_preferences`
- `training_schedule_entries`
- `lab_results`, `body_composition_logs`, `sleep_logs`, `symptom_logs`, `habit_adherence_logs`
- `protocol_documents`, `protocol_rulesets`, `profile_protocol_selections`
- `daily_scripts`, `recommendation_runs`, `alerts`, `vision_review_items`, `audit_events`

## Observações

- O schema já suporta multitenancy por `tenant_id` e isolamento por `profile_id`.
- As seleções ativas das 3 camadas do pipeline ficam em `profile_protocol_selections`.
- `protocol_documents` já guarda status, motivo, reviewer, timestamp e `derived_ruleset_id` para a trilha humana de curadoria.
- `vision_review_items` segura extrações de baixa confiança até a aprovação ou rejeição humana.
- `audit_events` e `recommendation_runs` permitem rastreabilidade operacional sem depender de parsing de logs.
