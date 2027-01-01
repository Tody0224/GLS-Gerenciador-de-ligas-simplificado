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
  buildRoguelikeBossForFloor,
  buildTowerRouteGraph,
  ensureEvenHpSpread,
  getBuildForMember,
  getCuratedShopMovesForMember,
  getEvolutionLine,
  getLearnsetMoveIdsForSpecies,
  getLegalAbilitiesForMember,
  getPlayerLineMinFloor,
  getTowerShopRerollCost,
  getTowerWorkshopRewardPreview,
  isDeferredUntilFloor3,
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

  it('Rolls da Loja de Itens e Loja Especial escalam o custo em moedas por andar, resetam no próximo e funcionam de forma independente', async () => {
    expect(getTowerShopRerollCost('items', 0)).toBe(20);
    expect(getTowerShopRerollCost('items', 1)).toBe(35);
    expect(getTowerShopRerollCost('items', 2)).toBe(50);
    expect(getTowerShopRerollCost('special', 0)).toBe(30);
    expect(getTowerShopRerollCost('special', 1)).toBe(50);
    expect(getTowerShopRerollCost('special', 2)).toBe(70);

    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, structuredClone(profile));
      },
    };
    const manager = new PvEManager({
      showdownLocalServer: createShowdownLocalServer({}),
      storage,
    });

    const userId = 'u-reroll-test';
    const baseRun = {
      runId: 'reroll-cost-run',
      dateKey: '2026-12-30',
      towerMode: 'classic',
      format: 'singles',
      phase: 'reward_draft',
      currentFloor: 4,
      floorsCleared: 3,
      coins: 150,
      party: [{ lineId: 'charmander', stageIndex: 1, setIndex: 0, battlesWon: 3 }],
      itemInventory: [],
      chosenShopDivision: 'items',
      routeFreeRewardClaimed: false,
      bonusShopDivision: 'moves',
      forceMegaEvent: false,
      megaEventStock: null,
      activeAugments: [],
      augmentRuntime: {},
      eventDebuffs: [],
      bonusShopRerolls: 0,
    };
    profiles.set(userId, { userId, towerRun: structuredClone(baseRun), savedTowerRuns: [] });

    // 1. Primeiro roll da Loja de Itens custa 20m -> próximo passa a 35m; Loja Especial segue em 30m
    const r1 = await manager.rerollTowerShopStock({ userId, target: 'items' });
    expect(r1.towerRun.coins).toBe(130);
    expect(r1.towerRun.shop.itemShopRerollsUsed).toBe(1);
    expect(r1.towerRun.shop.itemShopRerollCost).toBe(35);
    expect(r1.towerRun.shop.specialShopRerollsUsed).toBe(0);
    expect(r1.towerRun.shop.specialShopRerollCost).toBe(30);
    expect(r1.towerRun.shop.megaEvent?.active).toBe(true);

    // 2. Segundo roll da Loja de Itens custa 35m -> próximo passa a 50m
    const r2 = await manager.rerollTowerShopStock({ userId, target: 'items' });
    expect(r2.towerRun.coins).toBe(95);
    expect(r2.towerRun.shop.itemShopRerollCost).toBe(50);

    // 3. Primeiro roll da Loja Especial custa 30m -> próximo passa a 50m e Loja Especial continua aberta
    const s1 = await manager.rerollTowerShopStock({ userId, target: 'special' });
    expect(s1.towerRun.coins).toBe(65);
    expect(s1.towerRun.shop.specialShopRerollsUsed).toBe(1);
    expect(s1.towerRun.shop.specialShopRerollCost).toBe(50);
    expect(s1.towerRun.shop.itemShopRerollCost).toBe(50);
    expect(s1.towerRun.shop.megaEvent?.active).toBe(true);
    expect(s1.towerRun.shop.megaEvent?.items.length).toBeGreaterThan(0);

    // 4. Segundo roll da Loja Especial custa 50m -> sobram 15m e próximo custa 70m
    const s2 = await manager.rerollTowerShopStock({ userId, target: 'special' });
    expect(s2.towerRun.coins).toBe(15);
    expect(s2.towerRun.shop.specialShopRerollCost).toBe(70);
    expect(s2.towerRun.shop.megaEvent?.active).toBe(true);

    // 5. Moedas insuficientes para rolar novamente
    await expect(manager.rerollTowerShopStock({ userId, target: 'items' })).rejects.toThrow(
      /Moedas insuficientes/
    );
    await expect(manager.rerollTowerShopStock({ userId, target: 'special' })).rejects.toThrow(
      /Moedas insuficientes/
    );

    // 6. Avançar para o próximo andar reseta os custos para 20m (Itens) e 30m (Especial)
    const stored = profiles.get(userId);
    stored.towerRun.currentFloor = 5;
    stored.towerRun.floorsCleared = 4;
    stored.towerRun.coins = 100;
    stored.towerRun.forceMegaEvent = true;
    stored.towerRun.megaEventStock = null;
    profiles.set(userId, stored);

    const nextFloorSerialized = manager.serializeTowerRun(stored.towerRun, '2026-12-30');
    expect(nextFloorSerialized.shop.itemShopRerollCost).toBe(20);
    expect(nextFloorSerialized.shop.specialShopRerollCost).toBe(30);

    const nextRoll = await manager.rerollTowerShopStock({ userId, target: 'items' });
    expect(nextRoll.towerRun.coins).toBe(80);
    expect(nextRoll.towerRun.shop.itemShopRerollCost).toBe(35);

    // 7. Penalidade de evento no_rerolls bloqueia rolls nas duas lojas
    const blockedProfile = profiles.get(userId);
    blockedProfile.towerRun.eventDebuffs = [
      { type: 'no_rerolls', label: 'Sem reroll', targetFloor: 5, scope: 'shop_stop' },
    ];
    profiles.set(userId, blockedProfile);
    await expect(manager.rerollTowerShopStock({ userId, target: 'items' })).rejects.toThrow(
      /bloqueados/i
    );
    await expect(manager.rerollTowerShopStock({ userId, target: 'special' })).rejects.toThrow(
      /bloqueados/i
    );
  });

  it('roll da Loja de Itens funciona de forma independente mesmo com Loja Especial fechada e sem divisão de itens', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, structuredClone(profile));
      },
    };
    const manager = new PvEManager({
      showdownLocalServer: createShowdownLocalServer({}),
      storage,
    });

    const userId = 'u-items-independent';
    profiles.set(userId, {
      userId,
      towerRun: {
        runId: 'items-independent-run',
        dateKey: '2026-12-30',
        towerMode: 'classic',
        format: 'singles',
        phase: 'reward_draft',
        currentFloor: 2,
        floorsCleared: 1,
        coins: 100,
        party: [{ lineId: 'charmander', stageIndex: 0, setIndex: 0, battlesWon: 1 }],
        itemInventory: [],
        chosenShopDivision: 'moves',
        routeFreeRewardClaimed: true,
        bonusShopDivision: 'abilities',
        forceMegaEvent: false,
        megaEventStock: null,
        itemShopStock: null,
        activeAugments: [],
        augmentRuntime: {},
        eventDebuffs: [],
        bonusShopRerolls: 0,
      },
      savedTowerRuns: [],
    });

    const before = manager.serializeTowerRun(profiles.get(userId).towerRun, '2026-12-30');
    expect(before.shop.megaEvent?.active).toBe(false);
    const beforeItems = before.shop.items.map((i) => i.name).join(',');

    // Roll da Loja de Itens funciona mesmo com Loja Especial fechada e divisão em 'moves'/'abilities'
    const afterItemsRoll = await manager.rerollTowerShopStock({ userId, target: 'items' });
    expect(afterItemsRoll.ok).toBe(true);
    expect(afterItemsRoll.towerRun.coins).toBe(80);
    expect(afterItemsRoll.towerRun.shop.itemShopRerollsUsed).toBe(1);
    expect(afterItemsRoll.towerRun.shop.itemShopRerollCost).toBe(35);
    expect(afterItemsRoll.towerRun.shop.megaEvent?.active).toBe(false);
    expect(afterItemsRoll.towerRun.shop.specialShopRerollsUsed).toBe(0);
    expect(afterItemsRoll.towerRun.shop.items.map((i) => i.name).join(',')).not.toBe(beforeItems);

    // Roll da Loja Especial continua bloqueado quando fechada
    await expect(manager.rerollTowerShopStock({ userId, target: 'special' })).rejects.toThrow(
      /Loja Especial não está aberta/i
    );
  });

  it('Andares sem batalha (Oficina de Campo e Evento Misterioso) concedem rolls grátis acumuláveis sem inflar custo pago', async () => {
    const workshopPreview = getTowerWorkshopRewardPreview(3, 'items');
    expect(workshopPreview.bonusShopRerolls).toBe(1);
    expect(workshopPreview.perks.some((p) => /roll grátis/i.test(p))).toBe(true);

    // Todos os 4 eventos possuem pelo menos uma carta com grantShopRerolls > 0
    for (const evt of TOWER_EVENT_CATALOG) {
      expect(
        evt.options.some((opt) => (opt.grantShopRerolls || 0) > 0),
        `Evento ${evt.id} deve oferecer rolls de loja`
      ).toBe(true);
    }

    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, structuredClone(profile));
      },
    };
    const manager = new PvEManager({
      showdownLocalServer: createShowdownLocalServer({}),
      storage,
    });

    const userId = 'u-nonbattle-rolls';
    const cycleKey = '2026-12-30';
    const graph = buildTowerRouteGraph({ seedKey: `daily-tower-${cycleKey}`, totalFloors: 15 });

    // Localiza um nó de Oficina (workshop) no grafo real
    let workshopFloor = null;
    let workshopLane = null;
    for (const floorGraph of graph) {
      const node = (floorGraph.lanes || []).find((n) => n.nodeKind === 'workshop');
      if (node) {
        workshopFloor = floorGraph.floor;
        workshopLane = node.laneIndex;
        break;
      }
    }
    expect(workshopFloor).not.toBeNull();

    profiles.set(userId, {
      userId,
      towerRun: {
        runId: 'nonbattle-rolls-run',
        dateKey: cycleKey,
        towerMode: 'classic',
        format: 'singles',
        phase: 'ready',
        currentFloor: workshopFloor,
        floorsCleared: Math.max(0, workshopFloor - 1),
        coins: 50,
        party: [{ lineId: 'charmander', stageIndex: 1, setIndex: 0, battlesWon: 2 }],
        itemInventory: [],
        selectedLaneIndex: workshopLane,
        bonusShopRerolls: 0,
        activeAugments: [],
        augmentRuntime: {},
        eventDebuffs: [],
        routeHistory: [],
      },
      savedTowerRuns: [],
    });

    const afterWorkshop = await manager.resolveTowerSpecialNode({
      userId,
      laneIndex: workshopLane,
    });
    expect(afterWorkshop.towerRun.shop.bonusShopRerolls).toBe(1);
    expect(afterWorkshop.towerRun.shop.freeShopRerollsRemaining).toBe(1);
    expect(afterWorkshop.towerRun.shop.itemShopRerollCost).toBe(0);
    expect(afterWorkshop.towerRun.shop.specialShopRerollCost).toBe(0);
    expect(afterWorkshop.notice).toMatch(/roll grátis de loja/i);

    // Agora resolve um Evento Misterioso com carta que concede +2 rolls (Santuário -> mega_cache)
    const shrine = TOWER_EVENT_CATALOG.find((e) => e.id === 'ancient_shrine');
    const savedAfterWorkshop = profiles.get(userId);
    savedAfterWorkshop.towerRun.phase = 'event_choice';
    savedAfterWorkshop.towerRun.pendingEvent = {
      floor: savedAfterWorkshop.towerRun.currentFloor,
      laneIndex: 0,
      division: 'items',
      tier: 'normal',
      eventData: structuredClone(shrine),
    };
    profiles.set(userId, savedAfterWorkshop);

    const afterEvent = await manager.resolveTowerSpecialNode({
      userId,
      laneIndex: 0,
      eventOptionId: 'mega_cache',
    });
    // 1 da Oficina + 2 do Evento = 3 rolls grátis acumulados
    expect(afterEvent.towerRun.shop.bonusShopRerolls).toBe(3);
    expect(afterEvent.towerRun.shop.freeShopRerollsRemaining).toBe(3);
    expect(afterEvent.towerRun.shop.megaEvent?.active).toBe(true);

    // Usar 1 roll grátis na Loja Especial custa 0 moedas e mantém o custo pago base em 30m
    const coinsBefore = afterEvent.towerRun.coins;
    const afterFreeSpecial = await manager.rerollTowerShopStock({ userId, target: 'special' });
    expect(afterFreeSpecial.towerRun.coins).toBe(coinsBefore);
    expect(afterFreeSpecial.towerRun.shop.bonusShopRerolls).toBe(2);
    expect(afterFreeSpecial.towerRun.shop.specialShopNextPaidCost).toBe(30);

    // Usar 2 rolls grátis na Loja de Itens custa 0 moedas e mantém o custo pago base em 20m
    const afterFreeItems1 = await manager.rerollTowerShopStock({ userId, target: 'items' });
    const afterFreeItems2 = await manager.rerollTowerShopStock({ userId, target: 'items' });
    expect(afterFreeItems1.towerRun.coins).toBe(coinsBefore);
    expect(afterFreeItems2.towerRun.coins).toBe(coinsBefore);
    expect(afterFreeItems2.towerRun.shop.bonusShopRerolls).toBe(0);
    expect(afterFreeItems2.towerRun.shop.freeShopRerollsRemaining).toBe(0);
    // Próximo roll pago começa no custo base (20m para Itens, 30m para Especial)!
    expect(afterFreeItems2.towerRun.shop.itemShopRerollCost).toBe(20);
    expect(afterFreeItems2.towerRun.shop.specialShopRerollCost).toBe(30);
  });

  it('Comprar na Loja Especial não atualiza a Loja de Itens, e comprar em qualquer loja mantém os demais itens intactos', async () => {
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, structuredClone(profile));
      },
    };
    const manager = new PvEManager({
      showdownLocalServer: createShowdownLocalServer({}),
      storage,
    });

    const userId = 'u-shop-lock-purchase';
    profiles.set(userId, {
      userId,
      towerRun: {
        runId: 'shop-lock-run',
        dateKey: '2026-12-30',
        towerMode: 'classic',
        format: 'doubles',
        phase: 'reward_draft',
        currentFloor: 4,
        floorsCleared: 3,
        coins: 500,
        chosenShopDivision: 'items',
        bonusShopDivision: 'moves',
        routeFreeRewardClaimed: false,
        forceMegaEvent: true,
        itemPurchasedThisFloor: 0,
        movePurchasedThisFloor: 0,
        abilityPurchasedThisFloor: 0,
        party: [
          { lineId: 'charmander', stageIndex: 2, setIndex: 0, battlesWon: 3 },
          { lineId: 'gible', stageIndex: 2, setIndex: 0, battlesWon: 3 },
        ],
        itemInventory: [],
        pendingChoices: [],
        // Permite comprar 2 itens neste andar para testar compra na Loja Especial + compra na Loja de Itens
        activeAugments: [{ id: 'double_shop', effects: { maxShopPurchasesPerCategory: 2 } }],
        augmentRuntime: {},
        eventDebuffs: [],
      },
      savedTowerRuns: [],
    });

    const initialSerialized = manager.serializeTowerRun(profiles.get(userId).towerRun, '2026-12-30');
    const initialItemNames = initialSerialized.shop.items.map((it) => it.name);
    const initialSpecialNames = initialSerialized.shop.megaEvent.items.map((it) => it.name);
    expect(initialItemNames.length).toBeGreaterThanOrEqual(4);
    expect(initialSpecialNames.length).toBeGreaterThanOrEqual(2);

    // 1. Compra 1 item da Loja Especial para a mochila -> NÃO pode alterar a Loja de Itens nem os outros itens da Loja Especial!
    const specialTarget = initialSpecialNames[0];
    const afterSpecialBuy = await manager.buyTowerShop({
      userId,
      kind: 'mega',
      itemName: specialTarget,
      targetBag: true,
    });
    expect(afterSpecialBuy.towerRun.shop.items.map((it) => it.name)).toEqual(initialItemNames);
    expect(afterSpecialBuy.towerRun.shop.megaEvent.items.map((it) => it.name)).toEqual(
      initialSpecialNames
    );
    expect(
      afterSpecialBuy.towerRun.shop.megaEvent.items.find((it) => it.name === specialTarget)
        ?.purchased
    ).toBe(true);

    // 2. Agora compra 1 item da Loja de Itens equipando no Pokémon 0 -> NÃO pode alterar os demais itens da Loja de Itens nem a Loja Especial!
    const itemTarget = initialItemNames[0];
    const afterItemBuy = await manager.buyTowerShop({
      userId,
      kind: 'item',
      partyIndex: 0,
      itemName: itemTarget,
    });
    expect(afterItemBuy.towerRun.shop.items.map((it) => it.name)).toEqual(initialItemNames);
    expect(
      afterItemBuy.towerRun.shop.items.find((it) => it.name === itemTarget)?.purchased
    ).toBe(true);
    expect(afterItemBuy.towerRun.shop.megaEvent.items.map((it) => it.name)).toEqual(
      initialSpecialNames
    );
    expect(
      afterItemBuy.towerRun.shop.megaEvent.items.find((it) => it.name === specialTarget)?.purchased
    ).toBe(true);
  });

  it('EVs e Natureza refletem status reais com HP par em todos os níveis (50/54/100) e atualizam também Mega formas', async () => {
    // 1. Garante HP par em TODOS os 10 kits de EV nos níveis 50, 54 (Augments) e 100
    const speciesList = ['Garchomp', 'Incineroar', 'Charizard', 'Dragapult', 'Umbreon'];
    for (const spName of speciesList) {
      const sp = Dex.species.get(spName);
      for (const lv of [50, 54, 100]) {
        for (const kit of Object.values(TOWER_EV_KITS)) {
          const spread = ensureEvenHpSpread(spName, kit.evs, lv);
          const hpMatch = spread.match(/(\d+)\s+HP/i);
          const hpEv = hpMatch ? Number(hpMatch[1]) : 0;
          const hpStat =
            Math.floor(((2 * sp.baseStats.hp + 31 + Math.floor(hpEv / 4)) * lv) / 100) + lv + 10;
          expect(hpStat % 2, `${spName} Nv.${lv} ${kit.id} (${spread}) -> HP ${hpStat}`).toBe(0);
        }
      }
    }

    // 2. Preview de Pokémon com Mega Pedra calcula stats reais da forma base E da forma Mega, refletindo EVs e Natureza
    const charLine = ROGUELIKE_EVOLUTION_LINES.find((l) =>
      l.stages.some((s) => s.species === 'Charizard')
    );
    expect(charLine).toBeTruthy();

    const baseModest = buildMemberPreview(
      {
        lineId: charLine.lineId,
        stageIndex: charLine.stages.length - 1,
        customItem: 'Charizardite Y',
        customEvKit: 'special_fast',
        customNature: 'Modest',
      },
      'doubles'
    );
    const baseTimid = buildMemberPreview(
      {
        lineId: charLine.lineId,
        stageIndex: charLine.stages.length - 1,
        customItem: 'Charizardite Y',
        customEvKit: 'special_fast',
        customNature: 'Timid',
      },
      'doubles'
    );
    const baseBulkyDef = buildMemberPreview(
      {
        lineId: charLine.lineId,
        stageIndex: charLine.stages.length - 1,
        customItem: 'Charizardite Y',
        customEvKit: 'defensive_physical',
        customNature: 'Bold',
      },
      'doubles'
    );

    expect(baseModest.megaForm?.species).toBe('Charizard-Mega-Y');
    // Modest (+SpA) > Timid (neutral SpA), e Timid (+Spe) > Modest (neutral Spe) em base E Mega
    expect(baseModest.stats.spa).toBeGreaterThan(baseTimid.stats.spa);
    expect(baseTimid.stats.spe).toBeGreaterThan(baseModest.stats.spe);
    expect(baseModest.megaForm.stats.spa).toBeGreaterThan(baseTimid.megaForm.stats.spa);
    expect(baseTimid.megaForm.stats.spe).toBeGreaterThan(baseModest.megaForm.stats.spe);
    // Trocar kit para Defensivo Físico + Bold eleva HP e Def reais tanto na forma base quanto na Mega
    expect(baseBulkyDef.stats.hp).toBeGreaterThan(baseTimid.stats.hp);
    expect(baseBulkyDef.stats.def).toBeGreaterThan(baseTimid.stats.def);
    expect(baseBulkyDef.megaForm.stats.def).toBeGreaterThan(baseTimid.megaForm.stats.def);
  });

  it('adia Pokémon sem evolução e ex-evoluções completas (ex.: Spinda, Duraludon, Scyther) para o Andar 3+ em jogador, inimigos e saves legados', async () => {
    for (const id of [
      'spinda',
      'flamigo',
      'morpeko',
      'duraludon',
      'scyther',
      'stantler',
      'girafarig',
      'dunsparce',
      'sneasel-hisui',
      'qwilfish-hisui',
      'basculin-white',
      'corsola-galar',
      'farfetchd-galar',
    ]) {
      const line = getEvolutionLine(id);
      expect(line, `Linha ${id} deve existir`).toBeTruthy();
      expect(isDeferredUntilFloor3(line), `${id} deveria ser adiado até andar 3`).toBe(true);
      expect(getPlayerLineMinFloor(line), `${id} deve ter minFloor >= 3`).toBeGreaterThanOrEqual(3);
    }

    for (const id of ['charmander', 'slowpoke', 'drilbur', 'ponyta']) {
      const line = getEvolutionLine(id);
      expect(isDeferredUntilFloor3(line), `${id} deveria liberar no andar 1`).toBe(false);
    }

    for (const floor of [1, 2]) {
      for (const fmt of ['singles', 'doubles']) {
        for (let i = 0; i < 15; i += 1) {
          const choices = rollSelectiveRandomChoices({
            party: floor === 1 ? [] : [{ lineId: 'charmander', stageIndex: 0, battlesWon: 1 }],
            floorNumber: floor,
            format: fmt,
            seedKey: `floor3-gate-${floor}-${fmt}-${i}`,
            count: floor === 1 ? 6 : 3,
          });
          for (const c of choices) {
            expect(
              isDeferredUntilFloor3(getEvolutionLine(c.lineId)),
              `Jogador andar ${floor} (${fmt}) não deve receber ${c.lineId}`
            ).toBe(false);
          }

          const enemy = buildRoguelikeBossForFloor({
            floorNumber: floor,
            format: fmt,
            seedKey: `enemy-floor3-gate-${floor}-${fmt}-${i}`,
          });
          for (const m of enemy.members) {
            expect(
              isDeferredUntilFloor3(getEvolutionLine(m.lineId)),
              `Inimigo andar ${floor} (${fmt}) não deve receber ${m.lineId}`
            ).toBe(false);
          }
        }
      }
    }

    let sawDeferredFloor3 = false;
    for (let i = 0; i < 60; i += 1) {
      const choices = rollSelectiveRandomChoices({
        party: [{ lineId: 'charmander', stageIndex: 0, battlesWon: 2 }],
        floorNumber: 3,
        format: 'doubles',
        seedKey: `floor3-allow-${i}`,
        count: 3,
      });
      if (choices.some((c) => isDeferredUntilFloor3(getEvolutionLine(c.lineId)))) {
        sawDeferredFloor3 = true;
        break;
      }
    }
    expect(sawDeferredFloor3).toBe(true);

    // Sanitização de save legado no Andar 2 (reward_draft) com Spinda e Duraludon
    const profiles = new Map();
    const storage = {
      async getPvEProfile(uid) {
        return profiles.get(uid) || null;
      },
      async getPvEProfilesForUsers(uids) {
        return uids.map((u) => profiles.get(u)).filter(Boolean);
      },
      async savePvEProfile(profile) {
        profiles.set(profile.userId, JSON.parse(JSON.stringify(profile)));
      },
      async getPvEDailyEntry() {
        return null;
      },
      async getPvEDailyEntriesForUsers() {
        return [];
      },
      async savePvEDailyEntry() {},
      async getAcceptedFriendsForUser() {
        return [];
      },
    };
    const manager = new PvEManager({ storage });
    const started = await manager.startTowerRun({ userId: 'u-f3-gate', format: 'doubles' });
    const saved = profiles.get('u-f3-gate');
    saved.towerRun.pendingChoices[0].lineId = 'duraludon';
    saved.towerRun.pendingChoices[1].lineId = 'spinda';
    const ov1 = await manager.getOverviewForUser('u-f3-gate', 'Gate');
    for (const c of ov1.tower.activeRun.pendingChoices) {
      expect(['duraludon', 'spinda']).not.toContain(c.lineId);
      expect(isDeferredUntilFloor3(getEvolutionLine(c.lineId))).toBe(false);
    }

    const saved2 = profiles.get('u-f3-gate');
    saved2.towerRun.phase = 'reward_draft';
    saved2.towerRun.currentFloor = 2;
    saved2.towerRun.party = [
      { lineId: 'charmander', stageIndex: 0, battlesWon: 1 },
      { lineId: 'slowpoke', stageIndex: 0, battlesWon: 1 },
      { lineId: 'drilbur', stageIndex: 0, battlesWon: 1 },
      { lineId: 'mudkip', stageIndex: 0, battlesWon: 1 },
    ];
    saved2.towerRun.pendingChoices = [
      { choiceId: 'c1', lineId: 'duraludon', stageIndex: 0, setIndex: 0 },
      { choiceId: 'c2', lineId: 'spinda', stageIndex: 0, setIndex: 0 },
      { choiceId: 'c3', lineId: 'scyther', stageIndex: 0, setIndex: 0 },
    ];
    const ov2 = await manager.getOverviewForUser('u-f3-gate', 'Gate');
    expect(ov2.tower.activeRun.runId).toBe(started.towerRun.runId);
    for (const c of ov2.tower.activeRun.pendingChoices) {
      expect(['duraludon', 'spinda', 'scyther']).not.toContain(c.lineId);
      expect(isDeferredUntilFloor3(getEvolutionLine(c.lineId))).toBe(false);
    }
  });
});
