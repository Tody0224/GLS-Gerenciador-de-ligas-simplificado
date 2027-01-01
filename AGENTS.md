# Guia para Agentes de Código — GLS

Leia este guia antes de explorar o repositório para localizar símbolos com o mínimo de leitura e manter qualidade alta com baixo consumo de tokens.

## Resumo do projeto

GLS é uma SPA full-stack em React 18, TypeScript (`strict`), Tailwind CSS, Zustand, TanStack Query, Vite e Express, com PostgreSQL opcional (+ cache TTL e circuit breaker em `server/dbCache.js`), fallback JSON local, integração Pokémon Showdown e motor PvE próprio.

## Mapa compacto

- `src/app/`: rotas (`router.tsx`) e shell (`Layout.tsx`, polling adaptativo 15s/25s).
- `src/features/`: `landing`, `auth`, `pokedex`, `regulations`, `team-builder`, `pve`, `tournaments`, `social`.
- `src/components/`: componentes compartilhados (`gls/`, `pokemon/`, `feedback/`).
- `src/features/pve/ui/`: sistema visual da Torre (`towerTokens.ts`, `TowerDesignSystem.tsx`, `TowerHudChips.tsx`, `TowerAchievementsStrip.tsx`); veja `docs/torre-ui.md` e `docs/performance.md`.
- `src/domain/`: modelos, `calculators/towerProgress.ts` (marcos 5/10/15), `calculators/towerAchievements.ts` (títulos/medalhas), constantes, validadores, serializadores, `authAccess.ts`, `pveRules.ts`, `friendlyBattleRules.ts` e calculadoras puras.
- `src/store/`: stores Zustand (`useAuthStore`, `useTeamsStore`, `useRegulationsStore`, `useTournamentsStore`, `useSocialStore`, `usePvEStore`, `useFriendlyBattlesStore`, `useToastStore`).
- `src/services/`: `pokeapi/` (cache IndexedDB + herança de golpes), `storage/` (`accountSync.ts`), `auth/`.
- `server/index.js`: Express (com compressão gzip), rotas HTTP, storage PostgreSQL/JSON e `/showdown-client`.
- `server/dbCache.js`: `TtlCache` e `DbCircuitBreaker`.
- `server/httpCache.js`: ETag/304 (`sendJsonWithEtag`, `Cache-Control: private, no-cache`) nas rotas de polling (`/api/users`, `/api/tournaments`, `/api/friendly-battles`, `/api/pve/overview`).
- `server/showdownBridge.js` & `server/showdownLocalServer.js`: arbitragem WebSocket e simulador local.
- `server/pve/`: `pveManager.js`, `roguelikeTowerEngine.js`, `roguelikeExtraLinesBatch*.js` (531 linhas no total), `towerAugments.js`, `towerEnemyRoster.js`, `pveEngine.test.js`.

Fluxo padrão: `features/` → `store/` ou `services/` → lógica pura em `domain/` (ou `server/pve/`).

## Economia de tokens (obrigatório)

1. **Nunca leia arquivos grandes por inteiro** sem antes localizar as linhas com `grep -n`/`rg`:
   - `server/index.js`, `server/pve/roguelikeTowerEngine.js`, `server/pve/pveEngine.test.js`, `src/features/pve/components/BossTowerView.tsx`, `src/features/pve/components/TowerRewardHub.tsx`, `src/features/tournaments/TournamentDetailPage.tsx`.
2. **Nunca abra** `node_modules/`, `dist/`, `server/data/db.json`, `package-lock.json` ou `bun.lock`.
3. **Testes direcionados primeiro:** durante iterações, rode `npx vitest run <arquivo>`. Execute a suíte completa (`npm test`) e `npm run build` apenas uma vez ao final.
4. **Verificação visual sob demanda:** pule screenshots em tarefas de backend, texto, testes ou documentação. Em mudanças visuais de UI, faça no máximo 1 rodada de inspeção focada (snapshot + 1–2 screenshots essenciais).
5. **Edições cirúrgicas:** prefira alterações pontuais em vez de reescrever arquivos existentes sem necessidade.

## Invariantes do projeto

- **Idioma, copy essencial e símbolos:** interface 100% em português (PT-BR). **Proibido** escrever textos de backend, melhorias internas, avisos técnicos, jargões de banco/API/cache/IA/telemetria ou textos de preenchimento na UI — exiba **apenas** informações indispensáveis para o jogador usar a funcionalidade. Prefira **símbolos padronizados** pelo site em vez de palavras/frases: cada ícone deve ter um único significado imediato ao olhar (explicações breves ficam somente em cards/tooltips ao passar o mouse).
- **TypeScript `strict`:** reutilize tipos/validadores de `domain/`; evite `any` e casts que mascarem erros.
- **Persistência:** não altere chaves `localStorage` dos stores Zustand sem migração compatível; preserve formatos da API entre PostgreSQL e `db.json`.
- **Modo Convidado e Banco:** respeite `src/domain/authAccess.ts` — abas locais (`Regulações`, `Pokédex`, `Equipes`, `PvE`) funcionam sem login; recursos dependentes do banco pedem login se o banco estiver online ou exibem `DatabaseFeatureGate` se offline.
- **Torre Roguelike:** 531 linhas evolutivas; linhas raras (`isRareLegendary: true`) exigem `minFloor >= 11`; os 24 Lendários Restritos + `Arceus` e gimmicks (`Ditto`, `Smeargle`, `Unown`, `Wynaut`) permanecem fora do pool do jogador.
- **Comandos de verificação:** `npm test` (Vitest) e `npm run build` (`tsc && vite build`).
