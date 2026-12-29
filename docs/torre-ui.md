# Guia Visual — Torre PvE e Arena 2D HD

Este guia documenta os padrões visuais aplicados na Torre Roguelike (`src/features/pve/ui/`) e na Arena 2D HD (`src/features/battle/`).

## Princípios de interface

1. **Ícone + valor no HUD:** métricas de estado (andar, próximo marco, formato, moedas) usam chips compactos em `TowerHudChips.tsx`. O rótulo completo fica em `title` / `aria-label`.
2. **Copy curta:** títulos e subtítulos limitados a uma frase direta em PT-BR, sem jargão técnico de backend, banco ou API.
3. **Acessibilidade:** nunca depender apenas de cor; todo símbolo combina ícone + texto curto + tooltip, e animações respeitam `prefers-reduced-motion`.

## Vocabulário único de símbolos (`src/features/pve/ui/towerTokens.ts`)

| Símbolo | Rótulo | Significado fixo |
|---|---|---|
| Espadas | Batalha | Combate padrão do andar |
| Chama | Elite | Inimigo mais forte com bônus de moedas |
| Coroa | Chefe | Marco da Torre (andares 5, 10 e 15) |
| Chave inglesa | Oficina | Sala segura para evoluir e ajustar a equipe |
| Interrogação | Evento | Escolha especial de risco e recompensa |
| Pacote | Itens | Rota com 1 item grátis na loja |
| Varinha | Golpes | Rota com 1 golpe grátis no Dojo |
| Brilho | Habilidade | Rota com 1 troca de habilidade grátis |

A legenda unificada é renderizada por `TowerSymbolLegend` (`src/features/pve/ui/TowerDesignSystem.tsx`).

## Raridades e progressão

- **Tokens de raridade (`TOWER_RARITY_TOKENS`):** `common` (Comum), `rare` (Raro / Prata), `epic` (Épico / Ouro) e `legendary` (Prismático), aplicados via `RarityFrame`.
- **Trilha de marcos (`TowerMilestoneTrack`):** bandeiras nos andares 5, 10 e 15 calculadas em `src/domain/calculators/towerProgress.ts`.
- **Títulos e medalhas (`TowerAchievementsStrip`):** calculados em `src/domain/calculators/towerAchievements.ts` (Novato → Explorador → Desafiante → Veterano da Torre → Campeão da Torre + 6 medalhas com tooltip).

## Arena 2D HD (`src/features/battle/`)

- **Cenário (`BattleScene.tsx`):** suporta Singles (1v1) e Doubles (2v2), temas de arena por andar (`meadow`, `stadium`, `glacier`, `tower`, `volcano`), sprites animados `ani` com fallback `dex`, barras de PS, status, boosts, clima, terreno e condições de lado.
- **Controles (`BattleControls.tsx`):** Team Preview, 4 golpes com PP, Mega Evolução, seletor de alvo em Doubles, troca de equipe e desfazer.
- **Alternância segura:** no modal da Torre (`PvEBattleArenaModal.tsx`), o botão **Arena 2D HD / Clássico** permite alternar de visualização sem perder a partida em andamento.
