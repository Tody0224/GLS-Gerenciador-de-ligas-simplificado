import { describe, expect, it } from 'vitest';
import showdownPkg from 'pokemon-showdown';
import {
  getDailyChallengeForDate,
  isNeutralMonoTypeMatchup,
  resolveDailyTheme,
  resolvePokemonRegionId,
} from './pveCatalog.js';
import {
  auditPvESetCoherence,
  DOUBLES_ONLY_ABILITIES,
  isItemCompatibleWithSet,
  SINGLES_HAZARD_MOVES,
} from './pveSetRules.js';
import {
  BALANCED_POKEMON_POOL,
  getMegaBuildOverrideForForm,
  getMovesetVariantsForPoolEntry,
  isLegendarySpecies,
  MEGA_BUILD_OVERRIDES,
} from './balancedRandomTeamBuilder.js';
import {
  buildMemberPreview,
  getBuildForMember,
  getCuratedShopMovesForMember,
  getEvolutionLine,
  getLearnsetMoveIdsForSpecies,
  getLegalAbilitiesForMember,
  isRareLegendaryLine,
  ROGUELIKE_EVOLUTION_LINES,
  rollSelectiveRandomChoices,
  rollTowerShopItems,
  TOWER_ENEMY_EXTRA_LINES,
  TOWER_EV_KITS,
  TOWER_EVENT_CATALOG,
  TOWER_SIGNATURE_ITEMS,
} from './roguelikeTowerEngine.js';
import {
  applyAugmentImmediateEffects,
  computeAugmentModifiers,
  PLAYER_AUGMENT_CATALOG,
} from './towerAugments.js';
import { PvEManager, SPECIAL_SHOP_ITEM_DISCOUNT } from './pveManager.js';
import { createShowdownLocalServer } from '../showdownLocalServer.js';

const { Dex, Teams, TeamValidator } = showdownPkg;

describe('Loja especial (-20%), Eviolite, texto do evento, auditoria Singles/Doubles, temas do Diário e Augments', () => {
  it('texto do evento Academia Tática (Campo de Evolução) é claro e conciso em PT-BR', () => {
    const academy = TOWER_EVENT_CATALOG.find((e) => e.id === 'tactical_academy');
    expect(academy).toBeDefined();
    const evoOpt = academy.options.find((o) => o.id === 'evo_bootcamp');
    expect(evoOpt.buffLabel).not.toMatch(/Evolução \+1/);
    expect(evoOpt.buffLabel).toContain('vitória rumo à evolução');
    expect(evoOpt.buffLabel).toContain('Dojo');
  });

  it('Loja Especial aplica 20% de desconto nos itens comuns (70 -> 56) e combina com outros modificadores', () => {
    const manager = new PvEManager({ showdownLocalServer: createShowdownLocalServer({}), storage: {} });
    const run = {
      runId: 'special-shop-discount-run',
      towerMode: 'classic',
      format: 'singles',
      currentFloor: 4,
      floorsCleared: 3,
      coins: 300,
      party: [{ lineId: 'charmander', stageIndex: 1, setIndex: 0, battlesWon: 3 }],
      inventoryItems: [],
      megaEventStock: null,
    };

    const baseMods = computeAugmentModifiers({ towerMode: 'classic', currentFloor: 4, activeAugments: [] });
    const megaEvent = manager.getMegaEventForRun(run, 'singles', 4, baseMods);
    expect(megaEvent.active).toBe(true);
    expect(megaEvent.itemCost).toBe(Math.round(baseMods.shopCosts.itemSwap * SPECIAL_SHOP_ITEM_DISCOUNT));
    expect(megaEvent.itemCost).toBe(56);
    expect(megaEvent.baseItemCost).toBe(70);

    const regularItem = megaEvent.items.find((it) => it.isRegularShopItem);
    expect(regularItem).toBeDefined();
    expect(regularItem.cost).toBe(56);
    expect(regularItem.baseCost).toBe(70);

    // Mega Pedra e Assinatura preservam seus próprios preços
    const megaStone = megaEvent.items.find((it) => it.isMegaStone);
    if (megaStone) expect(megaStone.cost).toBe(baseMods.shopCosts.megaStone);
    const sigItem = megaEvent.items.find((it) => it.isSignatureItem);
    if (sigItem) expect(sigItem.cost).toBe(baseMods.shopCosts.signatureItem);
  });

  it('Eviolite aparece na loja de itens da Torre (priorizado para pré-evoluções sem Eviolite e disponível no pool)', () => {
    // Com pré-evolução na equipe segurando outro item -> Eviolite aparece imediatamente
    const partyWithPreEvo = [
      { lineId: 'charmander', stageIndex: 0, setIndex: 0, customItem: 'Focus Sash', battlesWon: 0 },
    ];
    for (const fmt of ['singles', 'doubles']) {
      const stock = rollTowerShopItems({
        seedKey: `eviolite-check-${fmt}`,
        format: fmt,
        party: partyWithPreEvo,
        inventoryItems: [],
      });
      expect(stock.some((it) => it.name === 'Eviolite'), `Eviolite em ${fmt}`).toBe(true);
    }

    // Sem pré-evolução na equipe -> ainda pode aparecer no pool para guardar na Mochila
    let appearedWithoutPreEvo = false;
    for (let i = 0; i < 60; i++) {
      const stock = rollTowerShopItems({
        seedKey: `eviolite-bag-${i}`,
        format: i % 2 === 0 ? 'singles' : 'doubles',
        party: [],
        inventoryItems: [],
      });
      if (stock.some((it) => it.name === 'Eviolite')) {
        appearedWithoutPreEvo = true;
        break;
      }
    }
    expect(appearedWithoutPreEvo).toBe(true);
  });

  it('Auditoria completa: Maushold sem Population Bomb não usa Wide Lens, Sturdy não usa Focus Sash e Singles/Doubles ficam separados', () => {
    expect(
      isItemCompatibleWithSet('Wide Lens', {
        species: 'Maushold',
        ability: 'Friend Guard',
        moves: ['Follow Me', 'Super Fang', 'Helping Hand', 'Protect'],
      })
    ).toBe(false);
    expect(
      isItemCompatibleWithSet('Wide Lens', {
        species: 'Maushold',
        ability: 'Technician',
        moves: ['Population Bomb', 'Tidy Up', 'Bite', 'Encore'],
      })
    ).toBe(true);
    expect(
      isItemCompatibleWithSet('Focus Sash', {
        species: 'Magnemite',
        ability: 'Sturdy',
        moves: ['Thunderbolt', 'Flash Cannon', 'Electroweb', 'Protect'],
      })
    ).toBe(false);

    // 100% do Desafio Diário (Singles e Doubles, todas variantes) sem incoerências
    for (const entry of BALANCED_POKEMON_POOL) {
      for (const fmt of ['singles', 'doubles']) {
        for (const v of getMovesetVariantsForPoolEntry(entry, fmt)) {
          const issues = auditPvESetCoherence({
            species: entry.species,
            format: fmt,
            item: v.item,
            ability: v.ability,
            nature: v.nature,
            moves: v.moves,
          });
          expect(issues, `Daily ${entry.species} (${fmt})`).toEqual([]);
        }
      }
    }

    // 100% das 531 linhas da Torre + inimigos (Singles e Doubles) sem incoerências
    for (const line of [...ROGUELIKE_EVOLUTION_LINES, ...TOWER_ENEMY_EXTRA_LINES]) {
      for (const st of line.stages || []) {
        const variants = st.isBranched ? Object.values(st.branches) : [st];
        for (const v of variants) {
          for (const fmt of ['singles', 'doubles']) {
            for (const s of fmt === 'doubles' ? v.doublesSets : v.singlesSets) {
              const issues = auditPvESetCoherence({
                species: v.species,
                format: fmt,
                item: s.item,
                ability: s.ability,
                nature: s.nature,
                moves: s.moves,
              });
              expect(issues, `Tower ${v.species} (${fmt})`).toEqual([]);
            }
          }
        }
      }
    }

    // Loja de Habilidades em Singles oculta Friend Guard em Maushold; Dojo em Doubles oculta Stealth Rock
    const mausholdSinglesAbs = getLegalAbilitiesForMember(
      { lineId: 'tandemaus', stageIndex: 1, setIndex: 0 },
      'singles'
    );
    expect(mausholdSinglesAbs.some((a) => DOUBLES_ONLY_ABILITIES.has(a.name))).toBe(false);

    const garchompDoublesDojo = getCuratedShopMovesForMember(
      { lineId: 'gible', stageIndex: 2, setIndex: 0 },
      'doubles',
      40
    );
    expect(garchompDoublesDojo.some((m) => SINGLES_HAZARD_MOVES.has(Dex.toID(m.name)))).toBe(false);
  });

  it('Desafio Diário gera temas determinísticos (Little Cup, Regional, Mono Type neutro) com times 100% coerentes', () => {
    // Regras de neutralidade de Mono Type
    expect(isNeutralMonoTypeMatchup('Fire', 'Fire')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Grass', 'Fire')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Fire', 'Grass')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Water', 'Fire')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Normal', 'Ghost')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Fire', 'Fairy')).toBe(false);
    expect(isNeutralMonoTypeMatchup('Grass', 'Psychic')).toBe(true);
    expect(isNeutralMonoTypeMatchup('Fire', 'Electric')).toBe(true);

    const seenCategories = new Set();
    for (let d = 0; d < 42; d++) {
      const dateKey = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
      for (const fmt of ['singles', 'doubles']) {
        const theme = resolveDailyTheme(dateKey, fmt);
        const ch = getDailyChallengeForDate(dateKey, fmt, 'u1');
        expect(ch.themeId ?? null).toBe(theme ? theme.id : null);
        if (!theme) continue;
        seenCategories.add(theme.id.split('-')[0]);
        if (theme.id.startsWith('mono-')) {
          expect(theme.playerType).toBeTruthy();
          expect(theme.opponentType).toBeTruthy();
          expect(theme.playerType).not.toBe(theme.opponentType);
          expect(
            isNeutralMonoTypeMatchup(theme.playerType, theme.opponentType),
            `${dateKey} ${fmt}: ${theme.playerType} vs ${theme.opponentType}`
          ).toBe(true);
        }
        if (theme.id.startsWith('regional-')) {
          expect(theme.playerRegion).toBeTruthy();
          expect(theme.opponentRegion).toBeTruthy();
          expect(theme.playerRegion).not.toBe(theme.opponentRegion);
        }
        const pastes = [
          {
            paste: ch.opponentTeamPaste,
            expectedMonoType: theme.opponentType || null,
            expectedRegion: theme.opponentRegion || null,
          },
          ...ch.rentalOptions.map((o) => ({
            paste: o.pokePasteText,
            expectedMonoType: theme.playerType || null,
            expectedRegion: theme.playerRegion || null,
          })),
        ];
        for (const { paste, expectedMonoType, expectedRegion } of pastes) {
          const team = Teams.import(paste) || [];
          expect(team.length).toBeGreaterThan(0);
          for (const mon of team) {
            const sp = Dex.species.get(mon.species);
            if (theme.id === 'little-cup') {
              expect(sp.prevo, `${mon.species} em Little Cup`).toBeFalsy();
              expect(sp.evos?.length, `${mon.species} em Little Cup`).toBeGreaterThan(0);
            }
            if (expectedMonoType) {
              expect(sp.types, `${mon.species} deve ser ${expectedMonoType}`).toContain(expectedMonoType);
            }
            if (expectedRegion) {
              expect(
                resolvePokemonRegionId(mon.species),
                `${mon.species} deve pertencer à região ${expectedRegion}`
              ).toBe(expectedRegion);
            }
            const issues = auditPvESetCoherence({
              species: mon.species,
              format: fmt,
              item: mon.item,
              ability: mon.ability,
              nature: mon.nature,
              moves: mon.moves,
            });
            expect(issues, `${dateKey} ${fmt} ${mon.species}`).toEqual([]);
          }
        }
      }
    }
    expect(seenCategories.has('little')).toBe(true);
    expect(seenCategories.has('regional')).toBe(true);
    expect(seenCategories.has('mono')).toBe(true);

    // Formas regionais pertencem à região da forma (não à região do Dex base)
    expect(resolvePokemonRegionId('Tauros')).toBe('kanto');
    expect(resolvePokemonRegionId('Tauros-Paldea-Combat')).toBe('paldea');
    expect(resolvePokemonRegionId('Tauros-Paldea-Blaze')).toBe('paldea');
    expect(resolvePokemonRegionId('Tauros-Paldea-Aqua')).toBe('paldea');
    expect(resolvePokemonRegionId('Wooper')).toBe('johto');
    expect(resolvePokemonRegionId('Wooper-Paldea')).toBe('paldea');
    expect(resolvePokemonRegionId('Ninetales')).toBe('kanto');
    expect(resolvePokemonRegionId('Ninetales-Alola')).toBe('alola');
    expect(resolvePokemonRegionId('Raichu-Alola')).toBe('alola');
    expect(resolvePokemonRegionId('Muk-Alola')).toBe('alola');
    expect(resolvePokemonRegionId('Exeggutor-Alola')).toBe('alola');
    expect(resolvePokemonRegionId('Marowak-Alola')).toBe('alola');
    expect(resolvePokemonRegionId('Weezing')).toBe('kanto');
    expect(resolvePokemonRegionId('Weezing-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Slowking-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Slowbro-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Articuno-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Zapdos-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Moltres-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Darmanitan-Galar')).toBe('galar');
    expect(resolvePokemonRegionId('Arcanine')).toBe('kanto');
    expect(resolvePokemonRegionId('Arcanine-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Electrode-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Typhlosion-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Samurott-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Goodra-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Decidueye-Hisui')).toBe('hisui');
    expect(resolvePokemonRegionId('Ursaluna')).toBe('hisui');
    expect(resolvePokemonRegionId('Ursaluna-Bloodmoon')).toBe('paldea');
    expect(resolvePokemonRegionId('Kleavor')).toBe('hisui');
  });

  it('Augments expandidos (33 cartas) mantêm equilíbrio e aplicam progresso evolutivo imediato', () => {
    expect(PLAYER_AUGMENT_CATALOG.length).toBe(33);
    const byTier = { silver: 0, gold: 0, prismatic: 0 };
    for (const aug of PLAYER_AUGMENT_CATALOG) byTier[aug.tier] += 1;
    expect(byTier.silver).toBeGreaterThanOrEqual(10);
    expect(byTier.gold).toBeGreaterThanOrEqual(10);
    expect(byTier.prismatic).toBeGreaterThanOrEqual(10);

    const treinadorAgil = PLAYER_AUGMENT_CATALOG.find((a) => a.id === 'treinador-agil');
    expect(treinadorAgil).toBeDefined();
    const applied = applyAugmentImmediateEffects({
      run: {
        runId: 'aug-evo-test',
        currentFloor: 1,
        coins: 50,
        party: [{ lineId: 'charmander', stageIndex: 0, battlesWon: 1 }],
      },
      augment: treinadorAgil,
      format: 'singles',
    });
    expect(applied.nextParty[0].battlesWon).toBe(2);
  });

  it('garante HP final sempre PAR em todos os presets de EV (Singles Lv.100 e Doubles Lv.50)', () => {
    const sampleLines = ['gible', 'charmander', 'chimchar', 'gastly', 'snorlax', 'chansey'].filter((id) =>
      ROGUELIKE_EVOLUTION_LINES.some((l) => l.lineId === id)
    );
    expect(sampleLines.length).toBeGreaterThanOrEqual(4);
    for (const lineId of sampleLines) {
      for (const kitId of Object.keys(TOWER_EV_KITS)) {
        for (const fmt of ['singles', 'doubles']) {
          const preview = buildMemberPreview(
            { lineId, stageIndex: 0, customEvKit: kitId, battlesWon: 0 },
            fmt
          );
          expect(preview, `${lineId} ${kitId} ${fmt}`).toBeTruthy();
          if (preview.stats.hp > 1) {
            expect(preview.stats.hp % 2, `${preview.species} (${fmt}/${kitId}) HP=${preview.stats.hp}`).toBe(0);
          }
        }
      }
    }
  });

  it('expande pool de itens assinatura da Loja Especial (24 itens válidos na Dex) sem Flame/Toxic Orb', () => {
    expect(TOWER_SIGNATURE_ITEMS.length).toBeGreaterThanOrEqual(24);
    const names = TOWER_SIGNATURE_ITEMS.map((i) => i.name);
    expect(names).toContain('Wellspring Mask');
    expect(names).toContain('Hearthflame Mask');
    expect(names).toContain('Cornerstone Mask');
    expect(names).toContain('Booster Energy');
    expect(names).toContain('Loaded Dice');
    expect(names).toContain('Punching Glove');
    expect(names).not.toContain('Flame Orb');
    expect(names).not.toContain('Toxic Orb');
    for (const item of TOWER_SIGNATURE_ITEMS) {
      expect(Dex.items.get(item.name).exists, item.name).toBe(true);
    }
  });

  it('cobre 100% dos Pokémon competitivos na Torre (558+ linhas) e no Desafio Diário (450+ espécies) com preview rico', () => {
    expect(ROGUELIKE_EVOLUTION_LINES.length).toBeGreaterThanOrEqual(558);
    expect(BALANCED_POKEMON_POOL.length).toBeGreaterThanOrEqual(450);

    const daily = getDailyChallengeForDate('2026-12-29', 'doubles', 'u-preview');
    expect(daily.rentalPreview.length).toBe(6);
    for (const mon of daily.rentalPreview) {
      expect(mon.stats).toBeDefined();
      expect(mon.nature).toBeTruthy();
      expect(mon.evs).toBeTruthy();
      expect(mon.movesMeta?.length).toBeGreaterThan(0);
      expect(mon.bst).toBeGreaterThan(0);
    }
  });

  it('remove Pokémon lendários do pool do jogador tanto na Torre (andares 1-15) quanto no Desafio Diário', () => {
    for (let floor = 1; floor <= 15; floor++) {
      for (const fmt of ['singles', 'doubles']) {
        const choices = rollSelectiveRandomChoices({
          party: floor === 1 ? [] : [{ lineId: 'charmander', stageIndex: 1, battlesWon: 3 }],
          floorNumber: floor,
          format: fmt,
          seedKey: `no-leg-tower-${floor}-${fmt}`,
          count: floor === 1 ? 6 : 3,
        });
        for (const ch of choices) {
          const line = getEvolutionLine(ch.lineId);
          expect(isRareLegendaryLine(line), `Torre andar ${floor} (${ch.species})`).toBe(false);
          expect(isLegendarySpecies(ch.species), `Torre andar ${floor} (${ch.species})`).toBe(false);
        }
      }
    }

    for (let d = 0; d < 14; d++) {
      const dateKey = new Date(Date.UTC(2026, 2, 1 + d)).toISOString().slice(0, 10);
      for (const fmt of ['singles', 'doubles']) {
        const daily = getDailyChallengeForDate(dateKey, fmt, `u-noleg-${d}`);
        for (const opt of daily.rentalOptions) {
          for (const mon of opt.preview) {
            expect(isLegendarySpecies(mon.species), `Diário ${dateKey} ${fmt} (${mon.species})`).toBe(false);
          }
        }
      }
    }
  });

  it('aplica builds dedicados para formas Mega na Torre e no Desafio Diário (Meganium-Mega, Starmie-Mega, Golisopod-Mega e todas as 96 Megas)', () => {
    // 1. Meganium normal vs Meganium @ Meganiumite na Torre (Singles e Doubles)
    const meganiumNormal = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, setIndex: 0, battlesWon: 5 },
      'doubles'
    );
    expect(meganiumNormal.moves).not.toContain('Solar Beam');

    const meganiumMegaSingles = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, setIndex: 0, customItem: 'Meganiumite', battlesWon: 5 },
      'singles'
    );
    expect(meganiumMegaSingles.nature).toBe('Modest');
    expect(meganiumMegaSingles.moves).toEqual(['Solar Beam', 'Weather Ball', 'Dazzling Gleam', 'Synthesis']);
    expect(
      auditPvESetCoherence({
        species: 'Meganium',
        format: 'singles',
        item: 'Meganiumite',
        ability: meganiumMegaSingles.ability,
        nature: meganiumMegaSingles.nature,
        moves: meganiumMegaSingles.moves,
      })
    ).toEqual([]);

    const meganiumMegaDoubles = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, setIndex: 0, customItem: 'Meganiumite', battlesWon: 5 },
      'doubles'
    );
    expect(meganiumMegaDoubles.nature).toBe('Modest');
    expect(meganiumMegaDoubles.moves).toEqual(['Solar Beam', 'Weather Ball', 'Dazzling Gleam', 'Protect']);
    expect(
      auditPvESetCoherence({
        species: 'Meganium',
        format: 'doubles',
        item: 'Meganiumite',
        ability: meganiumMegaDoubles.ability,
        nature: meganiumMegaDoubles.nature,
        moves: meganiumMegaDoubles.moves,
      })
    ).toEqual([]);

    // Inimigo/IA (forbidProtect: true) não recebe Protect em Doubles
    const meganiumMegaBossDoubles = getBuildForMember(
      { lineId: 'chikorita', stageIndex: 2, setIndex: 0, customItem: 'Meganiumite', forbidProtect: true },
      'doubles'
    );
    expect(meganiumMegaBossDoubles.moves).toEqual(['Solar Beam', 'Weather Ball', 'Dazzling Gleam', 'Earth Power']);

    // Valida no Showdown TeamValidator (gen9customgame / gen9doublescustomgame)
    const valSingles = new TeamValidator('gen9customgame').validateTeam([
      {
        name: 'Meganium',
        species: 'Meganium',
        item: 'Meganiumite',
        ability: meganiumMegaSingles.ability,
        moves: meganiumMegaSingles.moves,
        nature: meganiumMegaSingles.nature,
        evs: { hp: 252, atk: 0, def: 0, spa: 252, spd: 4, spe: 0 },
        level: 100,
      },
    ]);
    expect(valSingles).toBeNull();
    const valDoubles = new TeamValidator('gen9doublescustomgame').validateTeam([
      {
        name: 'Meganium',
        species: 'Meganium',
        item: 'Meganiumite',
        ability: meganiumMegaDoubles.ability,
        moves: meganiumMegaDoubles.moves,
        nature: meganiumMegaDoubles.nature,
        evs: { hp: 252, atk: 0, def: 0, spa: 252, spd: 4, spe: 0 },
        level: 50,
      },
      {
        name: 'Starmie',
        species: 'Starmie',
        item: 'Starminite',
        ability: 'Natural Cure',
        moves: ['Waterfall', 'Psycho Cut', 'Flip Turn', 'Protect'],
        nature: 'Jolly',
        evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252 },
        level: 50,
      },
    ]);
    expect(valDoubles).toBeNull();

    // 2. Starmie normal (Special) vs Starmie @ Starminite (Física com Huge Power em Singles e Doubles)
    const starmieNormal = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, setIndex: 0, battlesWon: 4 },
      'doubles'
    );
    expect(starmieNormal.nature).toBe('Timid');

    const starmieMegaSingles = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, setIndex: 0, customItem: 'Starminite', battlesWon: 4 },
      'singles'
    );
    expect(starmieMegaSingles.nature).toBe('Jolly');
    expect(starmieMegaSingles.evs).toContain('252 Atk');
    expect(starmieMegaSingles.moves).toEqual(['Liquidation', 'Zen Headbutt', 'Flip Turn', 'Bulk Up']);

    const starmieMegaDoubles = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, setIndex: 0, customItem: 'Starminite', battlesWon: 4 },
      'doubles'
    );
    expect(starmieMegaDoubles.nature).toBe('Jolly');
    expect(starmieMegaDoubles.evs).toContain('252 Atk');
    expect(starmieMegaDoubles.moves).toEqual(['Liquidation', 'Zen Headbutt', 'Protect', 'Aqua Jet']);

    // Retirar a Mega Pedra restaura o build da forma normal; customMoves/customNature explícitos são preservados
    const starmieRestored = getBuildForMember(
      { lineId: 'staryu', stageIndex: 1, setIndex: 0, customItem: 'Leftovers', battlesWon: 4 },
      'doubles'
    );
    expect(starmieRestored.nature).toBe('Timid');

    const starmieCustomOverride = getBuildForMember(
      {
        lineId: 'staryu',
        stageIndex: 1,
        setIndex: 0,
        customItem: 'Starminite',
        customNature: 'Adamant',
        customMoves: ['Waterfall', 'Psycho Cut', 'Avalanche', 'Recover'],
      },
      'singles'
    );
    expect(starmieCustomOverride.nature).toBe('Adamant');
    expect(starmieCustomOverride.moves).toEqual(['Waterfall', 'Psycho Cut', 'Avalanche', 'Recover']);

    // 3. Golisopod-Mega tem STAB Steel (Iron Head)
    const golisopodMega = getMegaBuildOverrideForForm('Golisopod-Mega', 'singles');
    expect(golisopodMega.moves).toContain('Iron Head');

    // 4. Todas as 96 formas Mega em MEGA_BUILD_OVERRIDES têm golpes legais e 0 incoerências em Singles e Doubles
    expect(Object.keys(MEGA_BUILD_OVERRIDES).length).toBeGreaterThanOrEqual(96);
    for (const [megaName, ov] of Object.entries(MEGA_BUILD_OVERRIDES)) {
      const megaSp = Dex.species.get(megaName);
      const baseSp = Dex.species.get(megaSp.changesFrom || megaSp.baseSpecies);
      const legal = getLearnsetMoveIdsForSpecies(baseSp.name);
      const baseAbilities = Object.values(baseSp.abilities || {}).filter(Boolean);
      const singlesAbility =
        baseAbilities.find((ab) => !DOUBLES_ONLY_ABILITIES.has(ab)) || baseAbilities[0] || '';
      const doublesAbility = baseAbilities[0] || '';

      for (const fmt of ['singles', 'doubles']) {
        const b = ov[fmt];
        for (const mv of b.moves) {
          expect(legal.has(Dex.toID(mv)), `${megaName} (${fmt}) golpe ilegal ${mv}`).toBe(true);
        }
        const issues = auditPvESetCoherence({
          species: baseSp.name,
          format: fmt,
          item: megaSp.requiredItem || '',
          ability: fmt === 'singles' ? singlesAbility : doublesAbility,
          nature: b.nature,
          evs: b.evs,
          moves: b.moves,
        });
        expect(issues, `${megaName} (${fmt}): ${b.moves.join(', ')}`).toEqual([]);
      }
    }
  });
});
