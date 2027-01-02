import showdownPkg from 'pokemon-showdown';
const { Dex } = showdownPkg;
import {
  buildMemberPreview,
  buildPendingEvolutionEntryForMember,
  createSeededRng,
  getBuildForMember,
  getEvolutionLine,
  getEvolutionStageRequirement,
  getLegalAbilitiesForSpecies,
  getLineDexKey,
  getPlayerLineMinFloor,
  getRecruitStageForFloor,
  getStageBranches,
  hashSeed,
  isMegaStoneCompatibleWithMember,
  isRareLegendaryLine,
  isRestrictedLegendaryLine,
  pickRandomNature,
  pickRandomRegularAbilityForSpecies,
  resolveStageFromLine,
  resolveUniqueTeamBuilds,
  ROGUELIKE_EVOLUTION_LINES,
  TOWER_ITEMLESS_SENTINEL,
  TOWER_MEGA_STONES,
  TOWER_SHOP_ITEMS,
} from './roguelikeTowerEngine.js';

export const SPECIAL_EVENT_TYPES = [
  'evolution_altar',
  'hidden_ability_mentor',
  'mystery_trade',
  'risk_pact',
  'item_forge',
];

const ELITE_FORGE_ITEM_NAMES = [
  'Choice Scarf',
  'Choice Band',
  'Choice Specs',
  'Life Orb',
  'Focus Sash',
  'Leftovers',
  'Assault Vest',
  'Heavy-Duty Boots',
  'Clear Amulet',
  'Covert Cloak',
  'Rocky Helmet',
  'Safety Goggles',
  'Expert Belt',
  'Loaded Dice',
  'Weakness Policy',
  'Sitrus Berry',
];

const SHOP_ITEM_BY_ID = new Map(
  TOWER_SHOP_ITEMS.map((entry) => [Dex.toID(entry.name), entry])
);

const MEGA_STONE_ID_SET = new Set(TOWER_MEGA_STONES.map((st) => Dex.toID(st.name)));

const BASE_COSTS = {
  evolution_altar: 45,
  hidden_ability_mentor: 40,
  mystery_trade: 0,
  risk_pact: 0,
  item_forge: 0,
};

function scaleEventCost(baseCost, mods) {
  if (!baseCost || baseCost <= 0) return 0;
  const discountPct = Number(mods?.itemAbilityDiscountPct) || 0;
  const discounted = Math.round(baseCost * (1 - discountPct / 100));
  const hasMarkup = Array.isArray(mods?.activeEventDebuffs)
    ? mods.activeEventDebuffs.some((d) => d?.type === 'shop_price_markup')
    : false;
  const multiplier = hasMarkup ? 1.35 : 1;
  return Math.max(10, Math.round(discounted * multiplier));
}

function getOwnedItemIdSet(run, format) {
  const owned = new Set();
  const builds = resolveUniqueTeamBuilds(run?.party || [], format);
  for (const { resolved } of builds) {
    if (resolved?.item && resolved.item !== TOWER_ITEMLESS_SENTINEL) {
      owned.add(Dex.toID(resolved.item));
    }
  }
  for (const item of run?.itemInventory || []) {
    if (item && item !== TOWER_ITEMLESS_SENTINEL) {
      owned.add(Dex.toID(item));
    }
  }
  return owned;
}

function collectFusableSources(run, format) {
  const sources = [];
  const inv = Array.isArray(run?.itemInventory) ? run.itemInventory : [];
  inv.forEach((itemName, bagIndex) => {
    if (!itemName || itemName === TOWER_ITEMLESS_SENTINEL) return;
    if (MEGA_STONE_ID_SET.has(Dex.toID(itemName))) return;
    const meta = SHOP_ITEM_BY_ID.get(Dex.toID(itemName));
    sources.push({
      id: `bag:${bagIndex}`,
      source: 'bag',
      bagIndex,
      partyIndex: null,
      itemName,
      category: meta?.category || 'Item',
      ownerLabel: 'Mochila',
    });
  });

  const builds = resolveUniqueTeamBuilds(run?.party || [], format);
  builds.forEach(({ member, resolved }, partyIndex) => {
    const itemName =
      member?.customItem === TOWER_ITEMLESS_SENTINEL
        ? null
        : member?.customItem || resolved?.item || null;
    if (!itemName || itemName === TOWER_ITEMLESS_SENTINEL) return;
    if (MEGA_STONE_ID_SET.has(Dex.toID(itemName))) return;
    const meta = SHOP_ITEM_BY_ID.get(Dex.toID(itemName));
    sources.push({
      id: `party:${partyIndex}`,
      source: 'party',
      bagIndex: null,
      partyIndex,
      itemName,
      category: meta?.category || 'Item',
      ownerLabel: resolved?.stage?.species || `Slot #${partyIndex + 1}`,
    });
  });

  return sources;
}

function collectEvolutionAltarTargets(run, format) {
  const pendingSet = new Set(
    (Array.isArray(run?.pendingBranchEvolutions) ? run.pendingBranchEvolutions : []).map(
      (p) => Number(p.partyIndex)
    )
  );
  const targets = [];
  (run?.party || []).forEach((member, partyIndex) => {
    if (pendingSet.has(partyIndex)) return;
    const line = getEvolutionLine(member?.lineId);
    if (!line) return;
    const prevStage = Math.max(0, Math.min(line.stages.length - 1, member.stageIndex || 0));
    const maxStage = line.stages.length - 1;
    if (prevStage >= maxStage) return;

    const req = getEvolutionStageRequirement(line, prevStage);
    const requiredBattles = req?.requiredBattles ?? 3;
    const currentBattles = Number(member.battlesWon) || 0;
    const boostedBattles = currentBattles + 2;
    const willUnlockNow = boostedBattles >= requiredBattles;

    const currentStage = resolveStageFromLine(line, prevStage, member.branchId);
    const nextStageIndex = prevStage + 1;
    const branches = getStageBranches(line, nextStageIndex);
    const nextSpeciesNames =
      branches.length > 0 && !member.branchId
        ? branches.map((b) => resolveStageFromLine(line, nextStageIndex, b.branchId).species)
        : [resolveStageFromLine(line, nextStageIndex, member.branchId).species];

    const preview = buildMemberPreview(member, format);
    targets.push({
      partyIndex,
      species: preview?.species || currentStage.species,
      spriteId: preview?.spriteId || currentStage.species.toLowerCase(),
      dexNum: preview?.dexNum || 0,
      currentBattles,
      requiredBattles,
      boostedBattles,
      willUnlockNow,
      nextSpeciesNames,
    });
  });
  return targets;
}

function collectHiddenAbilityTargets(run, format) {
  const targets = [];
  (run?.party || []).forEach((member, partyIndex) => {
    const resolved = getBuildForMember(member, format);
    if (!resolved?.stage?.species) return;
    const preview = buildMemberPreview(member, format);
    const currentAbility = preview?.ability || resolved.ability || '';
    const legal = getLegalAbilitiesForSpecies(resolved.stage.species);
    const hidden = legal.find((ab) => ab.isHidden);
    if (!hidden) return;
    if (Dex.toID(hidden.name) === Dex.toID(currentAbility)) return;

    targets.push({
      partyIndex,
      species: preview?.species || resolved.stage.species,
      spriteId: preview?.spriteId || resolved.stage.species.toLowerCase(),
      dexNum: preview?.dexNum || 0,
      currentAbility,
      hiddenAbility: hidden.name,
      hiddenDesc: hidden.shortDesc || 'Habilidade Oculta da espécie.',
    });
  });
  return targets;
}

function rollPactOfferings(run, format, floorNum, rng) {
  const ownedIds = getOwnedItemIdSet(run, format);
  const candidateItems = ELITE_FORGE_ITEM_NAMES.filter((name) => !ownedIds.has(Dex.toID(name)));
  const pool = candidateItems.length > 0 ? candidateItems : ELITE_FORGE_ITEM_NAMES;
  const rewardItem = pool[Math.floor(rng() * pool.length)] || 'Life Orb';
  const rewardItemMeta = SHOP_ITEM_BY_ID.get(Dex.toID(rewardItem));

  const hasEvolvable = (run?.party || []).some((m) => {
    const line = getEvolutionLine(m?.lineId);
    return line && (m.stageIndex || 0) < line.stages.length - 1;
  });

  const nextStopFloor = floorNum + 1;
  const pacts = [
    {
      id: 'pact_gold',
      title: 'Pacto da Fortuna',
      rewardLabel: '+110 moedas imediatas',
      rewardDetail: 'Crédito instantâneo para investir agora em golpes, habilidades ou itens.',
      penaltyLabel: `Lojas +35% mais caras na próxima parada`,
      debuffType: 'shop_price_markup',
      debuffScope: 'shop_stop',
      debuffTargetFloor: nextStopFloor,
      coinsGain: 110,
      itemGain: null,
      evoBoostAll: 0,
    },
    {
      id: 'pact_item',
      title: 'Pacto do Arsenal',
      rewardLabel: `${rewardItem} grátis · +1 troca de EVs e Natureza`,
      rewardDetail: rewardItemMeta?.description || 'Item competitivo enviado direto para sua Mochila.',
      penaltyLabel: 'Rerolls bloqueados na próxima parada',
      debuffType: 'no_rerolls',
      debuffScope: 'shop_stop',
      debuffTargetFloor: nextStopFloor,
      coinsGain: 0,
      itemGain: rewardItem,
      evoBoostAll: 0,
      freeEvSwapsGain: 1,
      freeNatureSwapsGain: 1,
    },
    hasEvolvable
      ? {
          id: 'pact_evo',
          title: 'Pacto da Ascensão',
          rewardLabel: '+1 evolução · +2 trocas de EVs e Natureza',
          rewardDetail: 'Acelera toda a equipe rumo à próxima forma e concede trocas grátis de treino.',
          penaltyLabel: '-35% moedas na próxima batalha',
          debuffType: 'coin_penalty_next',
          debuffScope: 'next_floor',
          debuffTargetFloor: floorNum,
          coinsGain: 0,
          itemGain: null,
          evoBoostAll: 1,
          freeEvSwapsGain: 2,
          freeNatureSwapsGain: 2,
        }
      : {
          id: 'pact_contraband',
          title: 'Pacto do Contrabando',
          rewardLabel: '+140 moedas · +2 trocas de EVs e Natureza',
          rewardDetail: 'Reserva pesada de moedas e trocas grátis para ajustar a build do time final.',
          penaltyLabel: 'Apenas 1 compra por categoria na próxima parada',
          debuffType: 'limit_shop_one',
          debuffScope: 'shop_stop',
          debuffTargetFloor: nextStopFloor,
          coinsGain: 140,
          itemGain: null,
          evoBoostAll: 0,
          freeEvSwapsGain: 2,
          freeNatureSwapsGain: 2,
        },
  ];
  return pacts;
}

function rollForgeOutputs(run, format, rng) {
  const ownedIds = getOwnedItemIdSet(run, format);
  const outputs = [];
  const usedIds = new Set();

  // Prioridade 1: se algum Pokémon do time (ou sua evolução final) for compatível com uma Mega Pedra não possuída
  const compatibleStones = TOWER_MEGA_STONES.filter((stone) => {
    const sid = Dex.toID(stone.name);
    if (ownedIds.has(sid) || usedIds.has(sid)) return false;
    return (run?.party || []).some((member) => isMegaStoneCompatibleWithMember(stone.name, member));
  });
  if (compatibleStones.length > 0) {
    const chosenStone = compatibleStones[Math.floor(rng() * compatibleStones.length)];
    usedIds.add(Dex.toID(chosenStone.name));
    outputs.push({
      name: chosenStone.name,
      category: 'Mega Pedra',
      description: chosenStone.description || `Mega Pedra compatível com sua equipe.`,
      isMegaStone: true,
    });
  }

  // Demais opções: itens competitivos Tier S ainda não possuídos
  const availableElite = ELITE_FORGE_ITEM_NAMES.filter((name) => {
    const id = Dex.toID(name);
    return !ownedIds.has(id) && !usedIds.has(id);
  });
  const pool = [...(availableElite.length >= 3 ? availableElite : ELITE_FORGE_ITEM_NAMES)];
  while (outputs.length < 3 && pool.length > 0) {
    const pickIdx = Math.floor(rng() * pool.length);
    const [pickedName] = pool.splice(pickIdx, 1);
    const id = Dex.toID(pickedName);
    if (usedIds.has(id)) continue;
    usedIds.add(id);
    const meta = SHOP_ITEM_BY_ID.get(id);
    outputs.push({
      name: pickedName,
      category: meta?.category || 'Competitivo',
      description: meta?.description || 'Item competitivo de alto impacto.',
      isMegaStone: false,
    });
  }

  return outputs;
}

const EVENT_METADATA = {
  evolution_altar: {
    title: 'Altar de Evolução',
    subtitle: 'Acelere a evolução de 1 Pokémon da equipe (+2 vitórias de progresso).',
    badge: 'Progresso Evolutivo',
  },
  hidden_ability_mentor: {
    title: 'Mentor de Habilidade Oculta',
    subtitle: 'Desperte a Habilidade Oculta de 1 Pokémon com 50% de desconto.',
    badge: 'Desconto Especial',
  },
  mystery_trade: {
    title: 'Troca Misteriosa',
    subtitle: 'Troque 1 Pokémon da equipe por um aliado surpresa já equipado com item competitivo.',
    badge: 'Grátis · Surpresa',
  },
  risk_pact: {
    title: 'Pacto de Risco',
    subtitle: 'Aceite um bônus imediato em troca de uma penalidade temporária fora de batalha.',
    badge: 'Alto Risco',
  },
  item_forge: {
    title: 'Forja de Itens',
    subtitle: 'Funda 2 itens (da Mochila ou da equipe) em 1 item competitivo superior.',
    badge: 'Grátis · Fusão 2→1',
  },
};

export function getOrBuildSpecialEventForRun({ run, format, floorNum, mods }) {
  const safeFloor = Math.max(1, Number(floorNum) || 1);
  const stockKey = `${run?.runId || 'run'}:${safeFloor}:${run?.floorsCleared || 0}`;
  const rng = createSeededRng(hashSeed(`special-event|${stockKey}`));

  let baseStock =
    run?.specialEventStock && run.specialEventStock.key === stockKey
      ? run.specialEventStock
      : null;

  if (!baseStock) {
    const evoTargets = collectEvolutionAltarTargets(run, format);
    const haTargets = collectHiddenAbilityTargets(run, format);
    const fusableSources = collectFusableSources(run, format);

    const eligibleTypes = [];
    if (evoTargets.length > 0) eligibleTypes.push('evolution_altar');
    if (haTargets.length > 0) eligibleTypes.push('hidden_ability_mentor');
    if ((run?.party || []).length > 0) eligibleTypes.push('mystery_trade');
    eligibleTypes.push('risk_pact');
    if (fusableSources.length >= 2) eligibleTypes.push('item_forge');

    const prevType = run?.lastSpecialEventType || null;
    const withoutRepeat = eligibleTypes.filter((t) => t !== prevType);
    const pickPool = withoutRepeat.length > 0 ? withoutRepeat : eligibleTypes;
    const chosenType = pickPool[Math.floor(rng() * pickPool.length)] || 'risk_pact';

    baseStock = {
      key: stockKey,
      type: chosenType,
      resolved: false,
      resolvedSummary: null,
      tradeResult: null,
      pacts: chosenType === 'risk_pact' ? rollPactOfferings(run, format, safeFloor, rng) : [],
      forgeOutputs: chosenType === 'item_forge' ? rollForgeOutputs(run, format, rng) : [],
    };
    run.specialEventStock = baseStock;
    run.lastSpecialEventType = chosenType;
  }

  const type = baseStock.type;
  const meta = EVENT_METADATA[type] || EVENT_METADATA.risk_pact;
  const baseCost = BASE_COSTS[type] ?? 0;
  const cost = scaleEventCost(baseCost, mods);

  const evoTargets = type === 'evolution_altar' ? collectEvolutionAltarTargets(run, format) : [];
  const haTargets = type === 'hidden_ability_mentor' ? collectHiddenAbilityTargets(run, format) : [];
  const fusableSources = type === 'item_forge' ? collectFusableSources(run, format) : [];

  const available =
    baseStock.resolved ||
    (type === 'evolution_altar'
      ? evoTargets.length > 0
      : type === 'hidden_ability_mentor'
        ? haTargets.length > 0
        : type === 'mystery_trade'
          ? (run?.party || []).length > 0
          : type === 'item_forge'
            ? fusableSources.length >= 2 && (baseStock.forgeOutputs || []).length > 0
            : (baseStock.pacts || []).length > 0);

  return {
    active: true,
    type,
    title: meta.title,
    subtitle: meta.subtitle,
    badge: meta.badge,
    cost,
    baseCost,
    normalAbilityCost: mods?.shopCosts?.abilitySwap ?? 80,
    available,
    resolved: Boolean(baseStock.resolved),
    resolvedSummary: baseStock.resolvedSummary || null,
    tradeResult: baseStock.tradeResult || null,
    evolutionTargets: evoTargets,
    hiddenAbilityTargets: haTargets,
    pacts: baseStock.pacts || [],
    forgeSources: fusableSources,
    forgeOutputs: baseStock.forgeOutputs || [],
  };
}

export function resolveSpecialEventAction({
  run,
  format,
  floorNum,
  mods,
  maxInventorySlots = 6,
  partyIndex = null,
  pactId = null,
  forgeSourceIds = null,
  targetItemName = null,
}) {
  const eventState = getOrBuildSpecialEventForRun({ run, format, floorNum, mods });
  if (!eventState.active) {
    throw new Error('Nenhum evento especial aberto neste andar.');
  }
  if (eventState.resolved) {
    throw new Error('Este evento especial já foi concluído neste andar.');
  }

  const coins = Number(run.coins) || 0;
  if (eventState.cost > 0 && coins < eventState.cost) {
    throw new Error(
      `Moedas insuficientes para este evento (custa ${eventState.cost} moedas; você tem ${coins}).`
    );
  }

  let summary = '';
  let tradeResult = null;

  if (eventState.type === 'evolution_altar') {
    const idx = Number(partyIndex);
    const target = eventState.evolutionTargets.find((t) => t.partyIndex === idx);
    if (!target) {
      throw new Error('Escolha um Pokémon da equipe que ainda possa evoluir.');
    }
    const member = run.party[idx];
    const line = getEvolutionLine(member.lineId);
    const prevStage = Math.max(0, Math.min(line.stages.length - 1, member.stageIndex || 0));
    const nextBattles = (Number(member.battlesWon) || 0) + 2;

    run.coins = Math.max(0, coins - eventState.cost);
    run.party = run.party.map((m, i) => (i === idx ? { ...m, battlesWon: nextBattles } : m));

    const req = getEvolutionStageRequirement(line, prevStage);
    const unlockedNow = req ? nextBattles >= req.requiredBattles : true;
    if (unlockedNow) {
      const entry = buildPendingEvolutionEntryForMember(
        run.party[idx],
        idx,
        prevStage + 1,
        format,
        nextBattles
      );
      if (entry) {
        const existing = Array.isArray(run.pendingBranchEvolutions)
          ? run.pendingBranchEvolutions.filter((p) => Number(p.partyIndex) !== idx)
          : [];
        run.pendingBranchEvolutions = [...existing, entry];
      }
      summary = `${target.species} recebeu +2 de progresso evolutivo e já está pronto para evoluir!`;
    } else {
      const missing = Math.max(1, (req?.requiredBattles ?? 3) - nextBattles);
      summary = `${target.species} avançou +2 vitórias no Altar (faltam ${missing} para evoluir).`;
    }
  } else if (eventState.type === 'hidden_ability_mentor') {
    const idx = Number(partyIndex);
    const target = eventState.hiddenAbilityTargets.find((t) => t.partyIndex === idx);
    if (!target) {
      throw new Error('Escolha um Pokémon elegível para despertar a Habilidade Oculta.');
    }
    run.coins = Math.max(0, coins - eventState.cost);
    run.party = run.party.map((m, i) =>
      i === idx ? { ...m, customAbility: target.hiddenAbility } : m
    );
    summary = `${target.species} despertou a Habilidade Oculta ${target.hiddenAbility}!`;
  } else if (eventState.type === 'mystery_trade') {
    const idx = Number(partyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= (run.party || []).length) {
      throw new Error('Escolha qual Pokémon da equipe enviar na Troca Misteriosa.');
    }

    const outgoing = run.party[idx];
    const outgoingPreview = buildMemberPreview(outgoing, format);
    const outgoingStage = Number(outgoing.stageIndex) || 0;
    const outgoingBuilds = resolveUniqueTeamBuilds(run.party, format);
    const outgoingItem =
      outgoing.customItem === TOWER_ITEMLESS_SENTINEL
        ? null
        : outgoing.customItem || outgoingBuilds[idx]?.resolved?.item || null;

    // Guarda item antigo na Mochila se houver espaço
    const inv = Array.isArray(run.itemInventory)
      ? run.itemInventory.filter(Boolean).slice(0, maxInventorySlots)
      : [];
    if (outgoingItem && inv.length < maxInventorySlots) {
      inv.push(outgoingItem);
      run.itemInventory = inv;
    }

    const ownedDexKeys = new Set(
      run.party.map((m) => getLineDexKey(m.lineId)).filter(Boolean)
    );
    const rng = createSeededRng(
      hashSeed(`mystery-trade|${run.runId}|${floorNum}|${idx}|${outgoing.lineId}`)
    );

    const eligibleLines = ROGUELIKE_EVOLUTION_LINES.filter((line) => {
      if (isRestrictedLegendaryLine(line)) return false;
      if (getPlayerLineMinFloor(line) > floorNum) return false;
      const dk = getLineDexKey(line);
      if (dk && ownedDexKeys.has(dk)) return false;
      if (isRareLegendaryLine(line) && floorNum < 11) return false;
      return true;
    });
    const pool =
      eligibleLines.length > 0
        ? eligibleLines
        : ROGUELIKE_EVOLUTION_LINES.filter((l) => !isRestrictedLegendaryLine(l));

    const pickedLine = pool[Math.floor(rng() * pool.length)];
    const maxStage = pickedLine.stages.length - 1;
    const floorStage = getRecruitStageForFloor(pickedLine, floorNum);
    const nextStageIndex = Math.min(maxStage, Math.max(outgoingStage, floorStage));
    const branches = getStageBranches(pickedLine, nextStageIndex);
    const branchId =
      branches.length > 0 ? branches[Math.floor(rng() * branches.length)].branchId : null;
    const setIndex = Math.floor(rng() * 2);
    const stageObj = resolveStageFromLine(pickedLine, nextStageIndex, branchId);
    const randomAbility = pickRandomRegularAbilityForSpecies(stageObj.species, rng, format);
    const randomNature = pickRandomNature(rng);

    const usedItemsAfterSwap = getOwnedItemIdSet(
      { ...run, party: run.party.filter((_, i) => i !== idx) },
      format
    );
    const itemPool = ELITE_FORGE_ITEM_NAMES.filter((name) => !usedItemsAfterSwap.has(Dex.toID(name)));
    const finalItemPool = itemPool.length > 0 ? itemPool : ELITE_FORGE_ITEM_NAMES;
    const giftItem = finalItemPool[Math.floor(rng() * finalItemPool.length)] || 'Leftovers';

    const newMember = {
      lineId: pickedLine.lineId,
      stageIndex: nextStageIndex,
      branchId,
      setIndex,
      customItem: giftItem,
      customAbility: randomAbility,
      customNature: randomNature,
      levelOffset: Number(outgoing.levelOffset) || 0,
      battlesWon: 0,
    };

    run.party = run.party.map((m, i) => (i === idx ? newMember : m));
    if (Array.isArray(run.pendingBranchEvolutions)) {
      run.pendingBranchEvolutions = run.pendingBranchEvolutions.filter(
        (p) => Number(p.partyIndex) !== idx
      );
    }
    if (Array.isArray(run.pendingSignatureMoves)) {
      run.pendingSignatureMoves = run.pendingSignatureMoves.filter(
        (p) => Number(p.partyIndex) !== idx
      );
    }

    const incomingPreview = buildMemberPreview(newMember, format);
    tradeResult = {
      sentSpecies: outgoingPreview?.species || outgoing.lineId,
      receivedSpecies: incomingPreview?.species || stageObj.species,
      receivedSpriteId: incomingPreview?.spriteId || stageObj.species.toLowerCase(),
      receivedDexNum: incomingPreview?.dexNum || 0,
      receivedAbility: incomingPreview?.ability || randomAbility || '',
      receivedItem: giftItem,
    };
    summary = `Troca concluída: ${tradeResult.sentSpecies} → ${tradeResult.receivedSpecies} equipado com ${giftItem}!`;
  } else if (eventState.type === 'risk_pact') {
    const safePactId = String(pactId || '').trim();
    const pact = (eventState.pacts || []).find((p) => p.id === safePactId);
    if (!pact) {
      throw new Error('Escolha um dos pactos disponíveis.');
    }

    if (pact.coinsGain > 0) {
      run.coins = coins + pact.coinsGain;
    }
    if (pact.freeEvSwapsGain > 0) {
      run.freeEvSwaps = Math.max(0, Number(run.freeEvSwaps) || 0) + pact.freeEvSwapsGain;
    }
    if (pact.freeNatureSwapsGain > 0) {
      run.freeNatureSwaps = Math.max(0, Number(run.freeNatureSwaps) || 0) + pact.freeNatureSwapsGain;
    }
    if (pact.itemGain) {
      const inv = Array.isArray(run.itemInventory)
        ? run.itemInventory.filter(Boolean).slice(0, maxInventorySlots)
        : [];
      if (inv.length < maxInventorySlots) {
        inv.push(pact.itemGain);
        run.itemInventory = inv;
      } else {
        const emptySlotIdx = (run.party || []).findIndex(
          (m) => m.customItem === TOWER_ITEMLESS_SENTINEL
        );
        if (emptySlotIdx >= 0) {
          run.party = run.party.map((m, i) =>
            i === emptySlotIdx ? { ...m, customItem: pact.itemGain } : m
          );
        } else {
          // Substitui último item se mochila e equipe estiverem 100% lotadas
          inv[inv.length - 1] = pact.itemGain;
          run.itemInventory = inv;
        }
      }
    }
    if (pact.evoBoostAll > 0) {
      const existingPending = Array.isArray(run.pendingBranchEvolutions)
        ? [...run.pendingBranchEvolutions]
        : [];
      const pendingIndices = new Set(existingPending.map((p) => Number(p.partyIndex)));
      run.party = (run.party || []).map((member, idx) => {
        const line = getEvolutionLine(member?.lineId);
        if (!line) return member;
        const prevStage = Math.max(0, Math.min(line.stages.length - 1, member.stageIndex || 0));
        const maxStage = line.stages.length - 1;
        const nextBattles = (Number(member.battlesWon) || 0) + pact.evoBoostAll;
        const updated = { ...member, battlesWon: nextBattles };
        if (prevStage < maxStage && !pendingIndices.has(idx)) {
          const req = getEvolutionStageRequirement(line, prevStage);
          if (req && nextBattles >= req.requiredBattles) {
            const entry = buildPendingEvolutionEntryForMember(
              updated,
              idx,
              prevStage + 1,
              format,
              nextBattles
            );
            if (entry) {
              existingPending.push(entry);
              pendingIndices.add(idx);
            }
          }
        }
        return updated;
      });
      run.pendingBranchEvolutions = existingPending;
    }

    const existingDebuffs = Array.isArray(run.eventDebuffs) ? [...run.eventDebuffs] : [];
    existingDebuffs.push({
      type: pact.debuffType,
      label: pact.penaltyLabel,
      targetFloor: pact.debuffTargetFloor,
      scope: pact.debuffScope,
      sourceEventTitle: 'Pacto de Risco',
      sourceOptionLabel: pact.title,
    });
    run.eventDebuffs = existingDebuffs;
    summary = `${pact.title} selado: ${pact.rewardLabel} (Penalidade: ${pact.penaltyLabel}).`;
  } else if (eventState.type === 'item_forge') {
    const requestedIds = Array.isArray(forgeSourceIds)
      ? Array.from(new Set(forgeSourceIds.map((s) => String(s || '').trim()).filter(Boolean)))
      : [];
    if (requestedIds.length !== 2) {
      throw new Error('Selecione exatamente 2 itens para fundir na Forja.');
    }
    const chosenSources = requestedIds
      .map((id) => eventState.forgeSources.find((src) => src.id === id))
      .filter(Boolean);
    if (chosenSources.length !== 2) {
      throw new Error('Um ou mais itens selecionados para a Forja não estão mais disponíveis.');
    }

    const requestedOutput = String(targetItemName || '').trim();
    const chosenOutput = (eventState.forgeOutputs || []).find(
      (out) => Dex.toID(out.name) === Dex.toID(requestedOutput)
    );
    if (!chosenOutput) {
      throw new Error('Escolha qual item forjado deseja receber.');
    }

    // Remove itens da Mochila em ordem decrescente de índice para não deslocar índices
    const bagIndicesToRemove = chosenSources
      .filter((s) => s.source === 'bag' && Number.isInteger(s.bagIndex))
      .map((s) => s.bagIndex)
      .sort((a, b) => b - a);
    const nextInv = Array.isArray(run.itemInventory) ? [...run.itemInventory] : [];
    for (const bagIdx of bagIndicesToRemove) {
      if (bagIdx >= 0 && bagIdx < nextInv.length) {
        nextInv.splice(bagIdx, 1);
      }
    }

    // Remove itens da equipe selecionados
    const partyIndicesToClear = chosenSources
      .filter((s) => s.source === 'party' && Number.isInteger(s.partyIndex))
      .map((s) => s.partyIndex);
    if (partyIndicesToClear.length > 0) {
      const clearSet = new Set(partyIndicesToClear);
      run.party = run.party.map((m, i) =>
        clearSet.has(i) ? { ...m, customItem: TOWER_ITEMLESS_SENTINEL } : m
      );
    }

    // Entrega o item forjado na Mochila (ou direto no primeiro Pokémon esvaziado se Mochila estiver cheia)
    if (nextInv.length < maxInventorySlots) {
      nextInv.push(chosenOutput.name);
      run.itemInventory = nextInv;
    } else if (partyIndicesToClear.length > 0) {
      const targetSlot = partyIndicesToClear[0];
      run.party = run.party.map((m, i) =>
        i === targetSlot ? { ...m, customItem: chosenOutput.name } : m
      );
      run.itemInventory = nextInv;
    } else {
      nextInv.push(chosenOutput.name);
      run.itemInventory = nextInv.slice(0, maxInventorySlots);
    }

    summary = `Forja concluída: ${chosenSources[0].itemName} + ${chosenSources[1].itemName} → ${chosenOutput.name}!`;
  }

  run.specialEventStock = {
    ...run.specialEventStock,
    resolved: true,
    resolvedSummary: summary,
    tradeResult,
  };

  const prevDone = Array.isArray(run.rewardStepsDone) ? run.rewardStepsDone : [];
  if (!prevDone.includes('loja')) {
    run.rewardStepsDone = [...prevDone, 'loja'];
  }
  if (Array.isArray(run.rewardStepsSkipped)) {
    run.rewardStepsSkipped = run.rewardStepsSkipped.filter((s) => s !== 'loja');
  }

  return {
    summary,
    tradeResult,
    eventType: eventState.type,
  };
}
