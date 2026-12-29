# Otimizações de Performance — API, Banco e Bundle

Resumo das otimizações aplicadas no GLS mantendo compatibilidade total entre PostgreSQL, fallback JSON (`server/data/db.json`) e contratos de API.

## 1. API HTTP e Polling

- **Compressão gzip (`server/index.js`):** middleware `compression({ threshold: 1024 })` para reduzir o tráfego de respostas JSON maiores que 1 KB.
- **ETag / 304 condicional (`server/httpCache.js`):** `sendJsonWithEtag` gera ETag fraco (SHA-1 do corpo serializado) com `Cache-Control: private, no-cache` nas rotas de polling:
  - `GET /api/users`
  - `GET /api/tournaments`
  - `GET /api/friendly-battles`
  - `GET /api/pve/overview`
- **Polling adaptativo:** pausado automaticamente quando `document.visibilityState !== 'visible'`.

## 2. PostgreSQL

- Índices idempotentes (`CREATE INDEX IF NOT EXISTS`) adicionados no bootstrap de `server/index.js` para consultas recorrentes de amizades (`requester`/`addressee` + `status`) e mensagens (`sender`), sem alterar o formato dos dados.
- Cache TTL e circuit breaker continuam centralizados em `server/dbCache.js`.

## 3. Bundle Frontend (`vite.config.ts`)

- Todas as páginas principais usam `React.lazy` em `src/app/router.tsx`.
- Separação de bibliotecas base via `build.rollupOptions.output.manualChunks` (`vendor-react`, `vendor-state`, `vendor-icons`):
  - **Chunk principal `index.js`:** reduzido de `429.73 kB` (`126.78 kB` gzip) para `200.77 kB` (`54.21 kB` gzip) — **−57% em gzip**, com bibliotecas de terceiros cacheadas em chunks independentes.
- Dependências não utilizadas removidas (`clsx`, `tailwind-merge`).
