# GEMINI.md — Contexto Enxuto e Economia de Tokens (GLS)

Este arquivo otimiza o trabalho de agentes Gemini no GLS, mantendo qualidade máxima com o menor gasto possível de tokens.

## 1. Mapa rápido (consulte antes de buscar)

- **Frontend:** React 18 + TS `strict` + Tailwind + Zustand + TanStack Query (`src/`).
- **Rotas & Shell:** `src/app/router.tsx`, `src/app/Layout.tsx` (polling 15s em Social/Campeonatos, 25s nas demais abas).
- **UI da Torre:** `src/features/pve/ui/` (tokens, legenda de símbolos, chips, medalhas), guias em `docs/torre-ui.md` e `docs/performance.md`.
- **Módulos:** `src/features/{landing,auth,pokedex,regulations,team-builder,pve,tournaments,social}`.
- **Regras puras:** `src/domain/` (`authAccess.ts`, `pveRules.ts`, `friendlyBattleRules.ts`, `calculators/`, `validators/`, `serializers/`).
- **Backend:** `server/index.js` (Express + PG/JSON fallback), `server/dbCache.js` (TTL cache + circuit breaker), `server/showdownBridge.js`, `server/showdownLocalServer.js`.
- **Motor PvE:** `server/pve/` (`roguelikeTowerEngine.js` + `roguelikeExtraLinesBatch*.js` = **531 linhas**, `towerAugments.js`, `towerEnemyRoster.js`, `pveManager.js`).

## 2. Regras rígidas de economia de tokens

- **Busque antes de ler:** use `grep -n` restrito à pasta do módulo (`src/features/pve/`, `server/pve/`, etc.) e leia apenas janelas de linhas relevantes.
- **Arquivos grandes (NUNCA ler inteiros):** `server/index.js`, `server/pve/roguelikeTowerEngine.js`, `server/pve/pveEngine.test.js`, `BossTowerView.tsx`, `TowerRewardHub.tsx`, `TournamentDetailPage.tsx`.
- **Pastas/arquivos proibidos de ler:** `node_modules/`, `dist/`, `server/data/db.json`, `package-lock.json`, `bun.lock`.
- **Lote de edições antes de compilar:** faça todas as edições planejadas antes de rodar build/testes.
- **Testes econômicos:**
  - Durante o desenvolvimento: rode apenas `npx vitest run <arquivo-afetado>`.
  - Ao finalizar: rode 1 única vez `npm test` + `npm run build` (sem repetir rodadas redundantes).
- **Browser / screenshots econômicos:**
  - Mudanças de backend, lógica pura, testes, texto ou docs: **não abra navegador**.
  - Mudanças visuais/layout: faça **1 passada** focada (DOM/snapshot + no máximo 2 screenshots das telas alteradas).
- **Respostas curtas:** comunique o resultado em PT-BR objetivo (2–3 frases), sem colar logs ou listas longas de arquivos.

## 3. Contratos e invariantes que não podem quebrar

- **UI essencial e símbolos padronizados (PT-BR):** **proibido** exibir detalhes de backend, banco, API, cache, SHA, IA, telemetria, melhorias internas ou frases de preenchimento na interface — mostre apenas o que o jogador realmente precisa para usar cada funcionalidade. Substitua palavras/textos longos por **símbolos padronizados** com significado único e imediato ao olhar (explicações breves só em cards/tooltips no hover).
- **Modo Convidado + Banco opcional:** `Regulações`, `Pokédex`, `Equipes` e `PvE` funcionam sem conta; quando o banco está offline, login fica oculto e abas dependentes do banco exibem aviso limpo (`DatabaseFeatureGate`).
- **Persistência:** mantenha compatibilidade das chaves Zustand (`localStorage`) e do schema entre PostgreSQL e `server/data/db.json`.
- **Torre Roguelike:** 531 linhas únicas; raros (`isRareLegendary: true`) só a partir do Andar 11 (`minFloor: 11`); os 24 Lendários Restritos, `Arceus` e gimmicks (`Ditto`, `Smeargle`, `Unown`, `Wynaut`) ficam fora do pool do jogador.
- **Testes:** escreva novos testes usando `vitest` (`import { describe, expect, it, test } from 'vitest'`), nunca `node:test`.
