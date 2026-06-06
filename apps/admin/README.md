# Admin Console

Console operacional leve do MVP.

## O que já entrega

- conexão com a API local via `GET /v1/health`
- visão geral do tenant e dos perfis familiares
- criação rápida de novo perfil
- fila de revisão de protocolos ambíguos com aprovar/rejeitar
- fila de revisão de visão para OCR, prints e refeições com aprovar/rejeitar
- revisão de documentos, rulesets e seleções ativas por camada
- geração manual de script diário e lista de compras
- leitura de alertas, recommendation runs e audit events

## Como usar

1. Rode a API com `npm run dev:api`
2. Abra `apps/admin/index.html` no navegador
3. Confirme o `API Base URL`
4. Clique em `Conectar demo`

## Próxima evolução natural

- autenticação web real
- revisão humana com imagem real via storage assinado
- CRUD completo de catálogos e interações
- filtros avançados por tenant/profile/data
