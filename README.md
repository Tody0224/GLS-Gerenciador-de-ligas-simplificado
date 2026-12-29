# GLS — Gerenciador de Ligas Simplificado

SPA full-stack para organizar ligas competitivas de Pokémon, construir equipes, consultar a Pokédex e jogar modos PvE e batalhas integradas ao Pokémon Showdown.

## Funcionalidades

- **Regulações:** formatos customizáveis por geração, limite de equipe, whitelist/banlist, controle de mecânicas (Mega Evoluções e Gigantamax) e importação/exportação em JSON.
- **Pokédex competitiva:** catálogo integrado à PokéAPI com cache local (IndexedDB) e filtros por tipos, habilidades, golpes, geração e atributos base.
- **Equipes (Team Builder):** EVs, IVs, nature, habilidade, item, golpes, validação por regulação, PokePaste, Open Team Sheet, speed tiers, cobertura/sinergia e calculadora de dano bidirecional.
- **Arena PvE (`/pve`):**
  - **Desafio Diário:** batalha diária em Singles 6v6 ou Doubles VGC com 3 equipes de aluguel rotativas e ranking de streak entre amigos.
  - **Torre Roguelike:** 15 andares com modos **Clássica** e **Augments**, até 3 saves simultâneos e catálogo de **531 linhas evolutivas** (incluindo 93 linhas raras de Sub-Lendários, Míticos, Ultra Beasts e Paradox exclusivas a partir do Andar 11; os 24 Lendários Restritos e Arceus ficam restritos aos chefes).
- **Campeonatos:** formatos **Tradicional**, **Draft Snake simultâneo** e **Leilão de Pokémon** (10 no elenco, 6 levados e 4 ativos por partida), com votação de bans/unbans, fase Suíça, Top Cut e arena Showdown integrada.
- **Social e amistosos:** pedidos de amizade, chat entre treinadores, compartilhamento de regulações/equipes e batalhas amistosas diretas.
- **Modo Convidado e acesso resiliente:** o login é sob demanda. `Regulações`, `Pokédex`, `Equipes` e `Arena PvE` funcionam sem conta; recursos que dependem do servidor (`Campeonatos`, `Amigos` e sincronização na nuvem) solicitam login quando o banco está ativo ou exibem aviso de indisponibilidade caso o banco esteja fora do ar, mantendo o modo convidado operacional.

## Como rodar localmente

```bash
npm install
npm run dev
```

A aplicação sobe em `http://localhost:3000` (frontend compilado + API Express + arena Showdown + motor PvE).

## Scripts

| Comando | Função |
| --- | --- |
| `npm run dev` | Compila o frontend (`dist/`) e inicia o servidor Express na porta `3000`. |
| `npm run dev:client` | Inicia apenas o Vite com hot reload. |
| `npm run build` | Executa `tsc` e gera o build de produção em `dist/`. |
| `npm start` | Inicia o Express servindo a API e `dist/`. |
| `npm test` | Executa toda a suíte Vitest (`vitest run`). |
| `npx vitest run <arquivo>` | Executa apenas um arquivo de teste específico. |

## Armazenamento e variáveis de ambiente

Sem `DATABASE_URL`, a API usa armazenamento JSON local em `server/data/db.json`. Com `DATABASE_URL` (ex.: PostgreSQL no Neon), as tabelas são criadas automaticamente na inicialização e as leituras contam com cache TTL em memória e *circuit breaker* automático (`server/dbCache.js`). Veja `.env.example`.

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `3000` | Porta HTTP do Express. |
| `DATABASE_URL` | vazio | Conexão PostgreSQL (usa JSON local se omitida). |
| `DATA_DIR` | `server/data` | Diretório do `db.json` no modo local. |
| `SHOWDOWN_CLIENT_URL` | `/showdown-client` | Base da arena embutida do Showdown. |
| `SHOWDOWN_WS_URL` | `wss://sim3.psim.us/showdown/websocket` | WebSocket do servidor Showdown para arbitragem. |
| `SHOWDOWN_BRIDGE_SECRET` | interno | Segredo HMAC para tokens temporários da arena. |

`GET /api/health` informa o modo de armazenamento ativo (`postgres`, `local` ou `degraded`).

## Arquitetura resumida

- `src/app/`: rotas, layout e sincronização adaptativa (15s em Social/Campeonatos, 25s nas demais abas, pausada em segundo plano).
- `src/features/`: módulos de tela (`landing`, `auth`, `pokedex`, `regulations`, `team-builder`, `pve`, `tournaments`, `social`).
- `src/domain/`: modelos, validadores, serializadores, regras de acesso (`authAccess.ts`) e calculadoras puras.
- `src/store/`: estado Zustand com persistência local e sincronização com a API.
- `src/services/`: PokéAPI + cache IndexedDB, utilitários de imagem e sincronização de conta.
- `server/index.js`: API Express, storage PostgreSQL/JSON, proxy Showdown e rotas PvE.
- `server/dbCache.js`: cache TTL com deduplicação em voo e *circuit breaker* de banco.
- `server/pve/`: motor PvE (Desafio Diário, Torre Roguelike, Augments, inimigos e batalhas simuladas).
- `server/showdownBridge.js` e `server/showdownLocalServer.js`: ponte WebSocket e simulador Showdown local para PvE/amistosos.

## Deploy (Render + Neon)

Configurado em `render.yaml`:
- **Build:** `npm install && npm run build`
- **Start:** `npm start`

Defina `DATABASE_URL` (Neon) e opcionalmente `SHOWDOWN_BRIDGE_SECRET` nas variáveis de ambiente do Render e valide `GET /api/health`.

Para convenções de desenvolvimento e guia de economia de contexto para agentes, consulte [AGENTS.md](./AGENTS.md) e [GEMINI.md](./GEMINI.md).

## Documentação adicional

- [Guia Visual da Torre PvE e Arena 2D HD](docs/torre-ui.md)
- [Otimizações de Performance (API, Banco e Bundle)](docs/performance.md)
