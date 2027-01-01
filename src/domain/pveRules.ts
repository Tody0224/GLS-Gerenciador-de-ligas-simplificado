import { CompetitiveTeam, TeamMember } from './models/team';
import {
  PvEDifficulty,
  PvEEvKitId,
  PvEFormat,
  PvERoguelikeMemberPreview,
  PvERoguelikeRole,
  PvERoguelikeRun,
  PvEShopDivision,
  PvEStatMap,
  PvETowerRewardStep,
} from './models/pve';
import { normalizeItemSlug } from './constants/competitiveItems';
import { MEGA_FORM_STONE_BY_SPECIES } from './constants/megaStones';

export interface PvETeamEligibility {
  eligible: boolean;
  memberCount: number;
  issues: string[];
}

/**
 * Valida rapidamente uma equipe salva no Team Builder contra as regras de um desafio/andar PvE.
 * A validação definitiva contra o simulador Showdown continua sendo executada no servidor ao iniciar.
 */
export function evaluateTeamForPvEFormat(
  team: CompetitiveTeam,
  format: PvEFormat
): PvETeamEligibility {
  const members = team.members.filter((m): m is TeamMember => m !== null);
  const issues: string[] = [];

  const minMembers = format === 'doubles' ? 4 : 1;
  if (members.length < minMembers) {
    issues.push(
      format === 'doubles'
        ? `Doubles VGC exige ao menos 4 Pokémon (atual: ${members.length}).`
        : 'A equipe precisa ter ao menos 1 Pokémon.'
    );
  }

  // Species Clause
  const seenSpecies = new Set<string>();
  const duplicateSpecies = new Set<string>();
  for (const m of members) {
    const key = String(m.speciesName || m.pokemonId)
      .toLowerCase()
      .split('-')[0];
    if (seenSpecies.has(key)) {
      duplicateSpecies.add(m.speciesName);
    }
    seenSpecies.add(key);
  }
  if (duplicateSpecies.size > 0) {
    issues.push(`Species Clause: espécie repetida (${Array.from(duplicateSpecies).join(', ')}).`);
  }

  // Item Clause em Doubles VGC
  if (format === 'doubles') {
    const seenItems = new Set<string>();
    const duplicateItems = new Set<string>();
    for (const m of members) {
      const item = (m.heldItem || '').trim().toLowerCase();
      if (!item) continue;
      if (seenItems.has(item)) {
        duplicateItems.add(m.heldItem || item);
      }
      seenItems.add(item);
    }
    if (duplicateItems.size > 0) {
      issues.push(`Item Clause (VGC): item repetido (${Array.from(duplicateItems).join(', ')}).`);
    }
  }

  // Todos os membros precisam ter ao menos 1 golpe
  const noMoves = members.filter(
    (m) => !Array.isArray(m.moves) || m.moves.filter(Boolean).length === 0
  );
  if (noMoves.length > 0) {
    issues.push(
      `${noMoves.length === 1 ? noMoves[0].speciesName : `${noMoves.length} Pokémon`} sem golpes configurados.`
    );
  }

  return {
    eligible: issues.length === 0,
    memberCount: members.length,
    issues,
  };
}

export function formatDailyDatePtBr(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

export function deriveShowdownSpriteSlug(species?: string | null): string | null {
  const raw = String(species || '').trim();
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/\s+/g, '-');

  // Casos conhecidos com hífen no nome base que no Showdown não usam hífen
  if (cleaned === 'porygon-z') return 'porygonz';
  if (cleaned === 'ho-oh') return 'hooh';
  if (cleaned === 'jangmo-o' || cleaned === 'hakamo-o' || cleaned === 'kommo-o') {
    return cleaned.replace(/-/g, '');
  }
  if (cleaned.endsWith('-mega-x')) return cleaned.replace('-mega-x', '-megax');
  if (cleaned.endsWith('-mega-y')) return cleaned.replace('-mega-y', '-megay');
  if (cleaned.endsWith('-rapid-strike')) return cleaned.replace('-rapid-strike', '-rapidstrike');
  return cleaned;
}

export function getPvESpriteCandidates(
  dexNum: number,
  spriteId?: string | null,
  species?: string | null
): string[] {
  const urls: string[] = [];
  const slug = String(spriteId || '').trim().toLowerCase() || deriveShowdownSpriteSlug(species);

  const isBaseFormSlug = !slug || !slug.includes('-');
  if (Number.isFinite(dexNum) && dexNum > 0 && isBaseFormSlug) {
    urls.push(
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNum}.png`
    );
  }

  if (slug) {
    urls.push(`https://play.pokemonshowdown.com/sprites/dex/${slug}.png`);
    urls.push(`/showdown-client/ps/sprites/dex/${slug}.png`);
    urls.push(`https://play.pokemonshowdown.com/sprites/gen5/${slug}.png`);
  }

  if (Number.isFinite(dexNum) && dexNum > 0) {
    urls.push(
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dexNum}.png`
    );
  }

  return urls;
}

export function getPvESpriteUrl(
  dexNum: number,
  spriteId?: string | null,
  species?: string | null
): string | null {
  return getPvESpriteCandidates(dexNum, spriteId, species)[0] ?? null;
}

export function getDifficultyAccentClass(difficulty: PvEDifficulty): string {
  switch (difficulty) {
    case 'master':
      return 'text-amber-400';
    case 'advanced':
      return 'text-[#38C8E8]';
    default:
      return 'text-emerald-400';
  }
}

export function formatScoreNumber(score: number): string {
  return Math.max(0, Math.round(score || 0)).toLocaleString('pt-BR');
}

const MEGA_STONE_SLUGS = new Set(Object.values(MEGA_FORM_STONE_BY_SPECIES));

const MEGA_TARGET_SPECIES_BY_STONE: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const [megaSpecies, stoneSlug] of Object.entries(MEGA_FORM_STONE_BY_SPECIES)) {
    const baseName = megaSpecies.replace(/-mega(-[xy]|-z)?$/, '');
    if (!map[stoneSlug]) map[stoneSlug] = [];
    map[stoneSlug].push(baseName);
  }
  return map;
})();

const STRICT_SIGNATURE_SPECIES_BY_ITEM: Record<string, string[]> = {
  'light-ball': ['pikachu'],
  'thick-club': ['cubone', 'marowak', 'marowak-alola'],
  leek: ['farfetchd', 'farfetchd-galar', 'sirfetchd'],
  'lucky-punch': ['chansey'],
  'deep-sea-tooth': ['clamperl'],
  'deep-sea-scale': ['clamperl'],
  'soul-dew': ['latias', 'latios'],
};

export const TOWER_ITEM_SELL_RATE = 0.3;

export function getTowerItemSellValueClient(itemName: string): number {
  const slug = normalizeItemSlug(itemName || '');
  if (!slug) return 0;
  if (MEGA_STONE_SLUGS.has(slug)) {
    return Math.round(140 * TOWER_ITEM_SELL_RATE);
  }
  if (Object.prototype.hasOwnProperty.call(STRICT_SIGNATURE_SPECIES_BY_ITEM, slug)) {
    return Math.round(95 * TOWER_ITEM_SELL_RATE);
  }
  return Math.round(70 * TOWER_ITEM_SELL_RATE);
}

function normalizeSpeciesLookup(species?: string | null): string {
  return String(species || '')
    .trim()
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/\s+/g, '-');
}

function validateItemForMemberClient(
  recipient: PvERoguelikeMemberPreview,
  incomingItem: string
): string | null {
  if (!incomingItem) return null;
  const slug = normalizeItemSlug(incomingItem);
  if (slug === 'eviolite' && recipient.isFinalStage) {
    return `Eviolite exige pré-evolução (${recipient.species} já é final)`;
  }


  const spKey = normalizeSpeciesLookup(recipient.species);
  const nextSpKey = normalizeSpeciesLookup(recipient.nextEvolutionSpecies);

  if (MEGA_STONE_SLUGS.has(slug)) {
    const allowedBases = MEGA_TARGET_SPECIES_BY_STONE[slug] || [];
    const matchesCurrentOrNext =
      allowedBases.includes(spKey) || (Boolean(nextSpKey) && allowedBases.includes(nextSpKey));
    if (recipient.isFinalStage && !matchesCurrentOrNext) {
      return `${incomingItem} é exclusiva da linha Mega correspondente`;
    }
  }

  const sigTargets = STRICT_SIGNATURE_SPECIES_BY_ITEM[slug];
  if (sigTargets) {
    const matchesSig =
      sigTargets.includes(spKey) || (Boolean(nextSpKey) && sigTargets.includes(nextSpKey));
    if (!matchesSig) {
      return `${incomingItem} é exclusiva de ${sigTargets.join(' / ')}`;
    }
  }

  return null;
}

export interface TowerItemSwapCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Valida no cliente se dois Pokémon da Torre podem trocar seus itens atuais entre si.
 * O servidor também valida com o catálogo completo da Pokédex (incluindo pré-evoluções de Mega).
 */
export function checkTowerItemSwapCompatibility(
  fromMember: PvERoguelikeMemberPreview,
  toMember: PvERoguelikeMemberPreview
): TowerItemSwapCheck {
  const itemA = (fromMember.item || '').trim();
  const itemB = (toMember.item || '').trim();

  if (!itemA && !itemB) {
    return { allowed: false, reason: 'Nenhum item equipado' };
  }
  if (normalizeItemSlug(itemA) === normalizeItemSlug(itemB)) {
    return { allowed: false, reason: 'Mesmo item' };
  }

  const errB = validateItemForMemberClient(toMember, itemA);
  if (errB) return { allowed: false, reason: errB };

  const errA = validateItemForMemberClient(fromMember, itemB);
  if (errA) return { allowed: false, reason: errA };

  return { allowed: true };
}

/**
 * Valida no cliente se um item da Mochila (6 slots) pode ser equipado em um Pokémon da equipe.
 */
export function checkTowerInventoryEquipCompatibility(
  recipient: PvERoguelikeMemberPreview,
  itemName: string,
  party: PvERoguelikeMemberPreview[] = [],
  recipientIndex = -1
): TowerItemSwapCheck {
  const cleaned = (itemName || '').trim();
  if (!cleaned) {
    return { allowed: false, reason: 'Item inválido' };
  }
  const incomingSlug = normalizeItemSlug(cleaned);
  if (recipient.item && normalizeItemSlug(recipient.item) === incomingSlug) {
    return { allowed: false, reason: 'Já equipado' };
  }
  const duplicateHolder = party.find(
    (other, idx) =>
      idx !== recipientIndex && other.item && normalizeItemSlug(other.item) === incomingSlug
  );
  if (duplicateHolder) {
    return {
      allowed: false,
      reason: `Item Clause (${duplicateHolder.species} já usa)`,
    };
  }
  const memberErr = validateItemForMemberClient(recipient, cleaned);
  if (memberErr) {
    return { allowed: false, reason: memberErr };
  }
  return { allowed: true };
}

export const TOWER_REWARD_STEP_ORDER: readonly PvETowerRewardStep[] = [
  'time',
  'loja',
  'moves',
  'abilities',
  'items',
];

export type TowerRewardStepStatus = 'pending' | 'done' | 'skipped';

export type TowerRewardSkipReason =
  | 'manual'
  | 'no_coins'
  | 'closed'
  | 'limit'
  | 'blocked'
  | 'unavailable';

export interface TowerRewardStepsState {
  statuses: Record<PvETowerRewardStep, TowerRewardStepStatus>;
  skipReasons: Partial<Record<PvETowerRewardStep, TowerRewardSkipReason>>;
  effectiveCosts: {
    items: number;
    moves: number;
    abilities: number;
    mega: number;
  };
  freeTabs: Record<PvETowerRewardStep, boolean>;
  resolvedCount: number;
  totalSteps: number;
  combatUnlocked: boolean;
}

/**
 * Calcula o status atual de cada etapa pós-vitória da Torre Roguelike.
 * Etapas em que o jogador não possui moedas suficientes para comprar nada,
 * ou bloqueadas/fechadas/já limitadas, são marcadas automaticamente como 'skipped'.
 */
export function computeTowerRewardStepsState(
  run: PvERoguelikeRun,
  extraSkipped: PvETowerRewardStep[] = []
): TowerRewardStepsState {
  const shop = run.shop;
  const coins = run.coins ?? 0;
  const isRecruitBlocked = Boolean(
    run.augmentModifiers?.recruitBlocked || run.shop?.recruitBlocked
  );
  const hasPendingRecruitment = (run.pendingChoices?.length ?? 0) > 0 && !isRecruitBlocked;
  const hasPendingBranch = (run.pendingBranchEvolutions?.length ?? 0) > 0;
  const hasPendingSignatureMove = (run.pendingSignatureMoves?.length ?? 0) > 0;

  const isItemShopBlocked = Boolean(shop?.itemShopBlocked);
  const itemUsed = shop?.itemPurchasesUsed ?? (shop?.itemPurchasedThisFloor ? 3 : 0);
  const itemMax = shop?.maxItemPurchasesPerFloor ?? 3;
  const itemPurchasedThisFloor = Boolean(shop?.itemPurchasedThisFloor || itemUsed >= itemMax);
  const moveUsed = shop?.movePurchasesUsed ?? (shop?.movePurchasedThisFloor ? 3 : 0);
  const moveMax = shop?.maxMovePurchasesPerFloor ?? 3;
  const movePurchasedThisFloor = Boolean(shop?.movePurchasedThisFloor || moveUsed >= moveMax);
  const abilityUsed = shop?.abilityPurchasesUsed ?? (shop?.abilityPurchasedThisFloor ? 3 : 0);
  const abilityMax = shop?.maxAbilityPurchasesPerFloor ?? 3;
  const abilityPurchasedThisFloor = Boolean(
    shop?.abilityPurchasedThisFloor || abilityUsed >= abilityMax
  );

  const chosenDivision: PvEShopDivision | null =
    run.chosenShopDivision ?? shop?.chosenDivision ?? null;
  const routeFreeRewardClaimed = Boolean(
    run.routeFreeRewardClaimed ?? shop?.routeFreeRewardClaimed
  );
  const isFreeFor = (div: PvEShopDivision) =>
    Boolean(chosenDivision === div && !routeFreeRewardClaimed && !(div === 'items' && isItemShopBlocked));

  const itemCost = shop?.costs?.itemSwap ?? 70;
  const moveCost = shop?.costs?.moveSwap ?? 90;
  const abilityCost = shop?.costs?.abilitySwap ?? 80;
  const megaEvent = shop?.megaEvent?.active ? shop.megaEvent : null;
  const specialEvent = !megaEvent && shop?.specialEvent?.active ? shop.specialEvent : null;
  const megaCost = megaEvent?.cost ?? shop?.costs?.megaStone ?? 140;

  const effectiveCosts = {
    items: isFreeFor('items') ? 0 : itemCost,
    moves: isFreeFor('moves') ? 0 : moveCost,
    abilities: isFreeFor('abilities') ? 0 : abilityCost,
    mega: megaCost,
  };

  const inventory = run.itemInventory || [];
  const maxInv = run.maxInventorySlots ?? 6;
  const hasBagSpace = inventory.length < maxInv;
  const eligibleMegaEntries = megaEvent
    ? (megaEvent.items || []).filter((stone) => {
        if (stone.purchased) return false;
        const hasMatchingMember = (stone.matchingPartyIndices || []).some((idx) =>
          Boolean(run.party[idx])
        );
        const alreadyEquippedSomewhere = run.party.some((m) => m.item === stone.name);
        return (hasMatchingMember && !alreadyEquippedSomewhere) || hasBagSpace;
      })
    : [];
  const getMegaEntryCost = (stone: NonNullable<typeof megaEvent>['items'][number]) => {
    const isSignature = Boolean(stone.isSignatureItem);
    const isRegular = Boolean(stone.isRegularShopItem);
    return (
      stone.cost ??
      (isSignature
        ? (megaEvent?.signatureCost ?? 95)
        : isRegular
          ? (megaEvent?.itemCost ?? itemCost)
          : megaCost)
    );
  };
  const hasFreeMegaEntry = Boolean(
    !isItemShopBlocked &&
      !itemPurchasedThisFloor &&
      megaEvent &&
      eligibleMegaEntries.some((stone) => getMegaEntryCost(stone) === 0)
  );

  const freeTabs: Record<PvETowerRewardStep, boolean> = {
    time: hasPendingSignatureMove,
    loja: hasFreeMegaEntry,
    moves: !movePurchasedThisFloor && effectiveCosts.moves === 0,
    abilities: !abilityPurchasedThisFloor && effectiveCosts.abilities === 0,
    items: !isItemShopBlocked && !itemPurchasedThisFloor && effectiveCosts.items === 0,
  };

  const doneSet = new Set<PvETowerRewardStep>(run.rewardStepsDone || []);
  const skippedSet = new Set<PvETowerRewardStep>([
    ...(run.rewardStepsSkipped || []),
    ...extraSkipped,
  ]);

  const statuses: Record<PvETowerRewardStep, TowerRewardStepStatus> = {
    time: 'pending',
    loja: 'pending',
    moves: 'pending',
    abilities: 'pending',
    items: 'pending',
  };
  const skipReasons: Partial<Record<PvETowerRewardStep, TowerRewardSkipReason>> = {};

  // 1. Time
  if (doneSet.has('time')) {
    statuses.time = 'done';
  } else if (skippedSet.has('time')) {
    statuses.time = 'skipped';
    skipReasons.time = 'manual';
  } else if (!hasPendingRecruitment && !hasPendingBranch) {
    statuses.time = 'done';
  }

  // 2. Evento (Mercado Mega ou Evento Especial Rotativo)
  if (doneSet.has('loja') || specialEvent?.resolved) {
    statuses.loja = 'done';
  } else if (skippedSet.has('loja')) {
    statuses.loja = 'skipped';
    skipReasons.loja = 'manual';
  } else if (megaEvent) {
    if (isItemShopBlocked) {
      statuses.loja = 'skipped';
      skipReasons.loja = 'blocked';
    } else if (itemPurchasedThisFloor) {
      statuses.loja = 'skipped';
      skipReasons.loja = 'limit';
    } else if (eligibleMegaEntries.length === 0) {
      statuses.loja = 'skipped';
      skipReasons.loja = 'unavailable';
    } else {
      const canAffordAny = eligibleMegaEntries.some((stone) => coins >= getMegaEntryCost(stone));
      if (!canAffordAny) {
        statuses.loja = 'skipped';
        skipReasons.loja = 'no_coins';
      }
    }
  } else if (specialEvent) {
    if (!specialEvent.available) {
      statuses.loja = 'skipped';
      skipReasons.loja = 'unavailable';
    } else if ((specialEvent.cost ?? 0) > coins) {
      statuses.loja = 'skipped';
      skipReasons.loja = 'no_coins';
    }
  } else {
    statuses.loja = 'skipped';
    skipReasons.loja = 'closed';
  }

  // 3. Golpes
  if (doneSet.has('moves') || movePurchasedThisFloor) {
    statuses.moves = 'done';
  } else if (skippedSet.has('moves')) {
    statuses.moves = 'skipped';
    skipReasons.moves = 'manual';
  } else if (coins < effectiveCosts.moves) {
    statuses.moves = 'skipped';
    skipReasons.moves = 'no_coins';
  }

  // 4. Habilidades
  if (doneSet.has('abilities') || abilityPurchasedThisFloor) {
    statuses.abilities = 'done';
  } else if (skippedSet.has('abilities')) {
    statuses.abilities = 'skipped';
    skipReasons.abilities = 'manual';
  } else if (coins < effectiveCosts.abilities) {
    statuses.abilities = 'skipped';
    skipReasons.abilities = 'no_coins';
  }

  // 5. Itens
  if (doneSet.has('items')) {
    statuses.items = 'done';
  } else if (skippedSet.has('items')) {
    statuses.items = 'skipped';
    skipReasons.items = 'manual';
  } else if (isItemShopBlocked) {
    statuses.items = 'skipped';
    skipReasons.items = 'blocked';
  } else if (itemPurchasedThisFloor) {
    statuses.items = 'skipped';
    skipReasons.items = 'limit';
  } else if (coins < effectiveCosts.items) {
    statuses.items = 'skipped';
    skipReasons.items = 'no_coins';
  }

  const totalSteps = TOWER_REWARD_STEP_ORDER.length;
  const resolvedCount = TOWER_REWARD_STEP_ORDER.filter(
    (step) => statuses[step] === 'done' || statuses[step] === 'skipped'
  ).length;

  return {
    statuses,
    skipReasons,
    effectiveCosts,
    freeTabs,
    resolvedCount,
    totalSteps,
    combatUnlocked: resolvedCount >= totalSteps,
  };
}

/**
 * Determina a próxima aba após pular uma etapa pós-vitória.
 * Avança na ordem fixa (time -> loja -> moves -> abilities -> items) procurando a próxima etapa pendente.
 * Quando todas estiverem resolvidas, vai para 'combate' (ou volta para 'time' se houver golpe assinatura grátis pendente).
 */
export function getNextRewardTabAfterSkip(
  skippedStep: PvETowerRewardStep,
  statusesAfterSkip: Record<PvETowerRewardStep, TowerRewardStepStatus>,
  hasPendingSignatureMove = false
): PvETowerRewardStep | 'combate' {
  const startIdx = TOWER_REWARD_STEP_ORDER.indexOf(skippedStep);
  for (let offset = 1; offset < TOWER_REWARD_STEP_ORDER.length; offset += 1) {
    const candidate =
      TOWER_REWARD_STEP_ORDER[(startIdx + offset) % TOWER_REWARD_STEP_ORDER.length];
    if (statusesAfterSkip[candidate] === 'pending') {
      return candidate;
    }
  }
  if (hasPendingSignatureMove && skippedStep !== 'time') {
    return 'time';
  }
  return 'combate';
}

export interface TowerEvKitOption {
  id: PvEEvKitId;
  label: string;
  shortDesc: string;
  evs: string;
  roleCategory: PvERoguelikeRole;
  groupId: 'attack' | 'special' | 'defense';
  badgeClass: string;
  cardAccentClass: string;
  activeCardClass: string;
}

export const TOWER_EV_KITS: Record<PvEEvKitId, TowerEvKitOption> = {
  physical_fast: {
    id: 'physical_fast',
    label: 'Atacante Físico',
    shortDesc: 'Atk + Spe',
    evs: '2 HP / 32 Atk / 32 Spe',
    roleCategory: 'physical',
    groupId: 'attack',
    badgeClass: 'text-red-300 border-red-500/45 bg-red-500/12',
    cardAccentClass: 'border-red-500/25 hover:border-red-400/70 hover:bg-red-500/8',
    activeCardClass: 'border-red-400 bg-red-500/15 ring-1 ring-red-400/40',
  },
  physical_bulky: {
    id: 'physical_bulky',
    label: 'Atk HP',
    shortDesc: 'HP + Atk',
    evs: '32 HP / 32 Atk / 2 SpD',
    roleCategory: 'physical',
    groupId: 'attack',
    badgeClass: 'text-rose-300 border-rose-500/45 bg-rose-500/12',
    cardAccentClass: 'border-rose-500/25 hover:border-rose-400/70 hover:bg-rose-500/8',
    activeCardClass: 'border-rose-400 bg-rose-500/15 ring-1 ring-rose-400/40',
  },
  physical_def: {
    id: 'physical_def',
    label: 'Atk Def',
    shortDesc: 'Atk + Def',
    evs: '2 HP / 32 Atk / 32 Def',
    roleCategory: 'physical',
    groupId: 'attack',
    badgeClass: 'text-orange-300 border-orange-500/45 bg-orange-500/12',
    cardAccentClass: 'border-orange-500/25 hover:border-orange-400/70 hover:bg-orange-500/8',
    activeCardClass: 'border-orange-400 bg-orange-500/15 ring-1 ring-orange-400/40',
  },
  special_fast: {
    id: 'special_fast',
    label: 'Atacante Especial',
    shortDesc: 'SpA + Spe',
    evs: '2 HP / 32 SpA / 32 Spe',
    roleCategory: 'special',
    groupId: 'special',
    badgeClass: 'text-sky-300 border-sky-500/45 bg-sky-500/12',
    cardAccentClass: 'border-sky-500/25 hover:border-sky-400/70 hover:bg-sky-500/8',
    activeCardClass: 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/40',
  },
  special_bulky: {
    id: 'special_bulky',
    label: 'SpA HP',
    shortDesc: 'HP + SpA',
    evs: '32 HP / 32 SpA / 2 SpD',
    roleCategory: 'special',
    groupId: 'special',
    badgeClass: 'text-blue-300 border-blue-500/45 bg-blue-500/12',
    cardAccentClass: 'border-blue-500/25 hover:border-blue-400/70 hover:bg-blue-500/8',
    activeCardClass: 'border-blue-400 bg-blue-500/15 ring-1 ring-blue-400/40',
  },
  special_spd: {
    id: 'special_spd',
    label: 'SpA SpD',
    shortDesc: 'SpA + SpD',
    evs: '2 HP / 32 SpA / 32 SpD',
    roleCategory: 'special',
    groupId: 'special',
    badgeClass: 'text-indigo-300 border-indigo-500/45 bg-indigo-500/12',
    cardAccentClass: 'border-indigo-500/25 hover:border-indigo-400/70 hover:bg-indigo-500/8',
    activeCardClass: 'border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40',
  },
  defensive_physical: {
    id: 'defensive_physical',
    label: 'Defensivo Físico',
    shortDesc: 'HP + Def',
    evs: '32 HP / 32 Def / 2 SpD',
    roleCategory: 'bulky',
    groupId: 'defense',
    badgeClass: 'text-amber-300 border-amber-500/45 bg-amber-500/12',
    cardAccentClass: 'border-amber-500/25 hover:border-amber-400/70 hover:bg-amber-500/8',
    activeCardClass: 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/40',
  },
  defensive_special: {
    id: 'defensive_special',
    label: 'Defensivo Especial',
    shortDesc: 'HP + SpD',
    evs: '32 HP / 2 Def / 32 SpD',
    roleCategory: 'bulky',
    groupId: 'defense',
    badgeClass: 'text-purple-300 border-purple-500/45 bg-purple-500/12',
    cardAccentClass: 'border-purple-500/25 hover:border-purple-400/70 hover:bg-purple-500/8',
    activeCardClass: 'border-purple-400 bg-purple-500/15 ring-1 ring-purple-400/40',
  },
  defensive_mixed: {
    id: 'defensive_mixed',
    label: 'Defensivo Misto',
    shortDesc: 'HP + Def + SpD',
    evs: '32 HP / 17 Def / 17 SpD',
    roleCategory: 'bulky',
    groupId: 'defense',
    badgeClass: 'text-teal-300 border-teal-500/45 bg-teal-500/12',
    cardAccentClass: 'border-teal-500/25 hover:border-teal-400/70 hover:bg-teal-500/8',
    activeCardClass: 'border-teal-400 bg-teal-500/15 ring-1 ring-teal-400/40',
  },
  support_fast: {
    id: 'support_fast',
    label: 'HP Velocidade',
    shortDesc: 'HP + Spe',
    evs: '32 HP / 2 Def / 32 Spe',
    roleCategory: 'support',
    groupId: 'defense',
    badgeClass: 'text-emerald-300 border-emerald-500/45 bg-emerald-500/12',
    cardAccentClass: 'border-emerald-500/25 hover:border-emerald-400/70 hover:bg-emerald-500/8',
    activeCardClass: 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/40',
  },
};

export interface TowerEvKitGroup {
  id: 'attack' | 'special' | 'defense';
  title: string;
  accentDotClass: string;
  headerTextClass: string;
  kits: TowerEvKitOption[];
}

export const TOWER_EV_KIT_GROUPS: TowerEvKitGroup[] = [
  {
    id: 'attack',
    title: 'Ataque Físico (Atk)',
    accentDotClass: 'bg-red-400',
    headerTextClass: 'text-red-300',
    kits: [
      TOWER_EV_KITS.physical_fast,
      TOWER_EV_KITS.physical_bulky,
      TOWER_EV_KITS.physical_def,
    ],
  },
  {
    id: 'special',
    title: 'Ataque Especial (SpA)',
    accentDotClass: 'bg-sky-400',
    headerTextClass: 'text-sky-300',
    kits: [
      TOWER_EV_KITS.special_fast,
      TOWER_EV_KITS.special_bulky,
      TOWER_EV_KITS.special_spd,
    ],
  },
  {
    id: 'defense',
    title: 'Defesa & Suporte (HP / Def / SpD / Spe)',
    accentDotClass: 'bg-emerald-400',
    headerTextClass: 'text-emerald-300',
    kits: [
      TOWER_EV_KITS.defensive_physical,
      TOWER_EV_KITS.defensive_special,
      TOWER_EV_KITS.defensive_mixed,
      TOWER_EV_KITS.support_fast,
    ],
  },
];

export const TOWER_EV_KIT_LIST: TowerEvKitOption[] = TOWER_EV_KIT_GROUPS.flatMap((g) => g.kits);

function inferEvKitIdFromStats(
  evsMap: Partial<PvEStatMap> | undefined,
  role: PvERoguelikeRole
): PvEEvKitId {
  const rawHp = evsMap?.hp ?? 0;
  const rawAtk = evsMap?.atk ?? 0;
  const rawDef = evsMap?.def ?? 0;
  const rawSpa = evsMap?.spa ?? 0;
  const rawSpd = evsMap?.spd ?? 0;
  const rawSpe = evsMap?.spe ?? 0;
  const maxVal = Math.max(rawHp, rawAtk, rawDef, rawSpa, rawSpd, rawSpe);
  const isClassic = maxVal > 32;
  const high = isClassic ? 180 : 22;
  const mid = isClassic ? 150 : 20;
  const low = isClassic ? 120 : 15;

  if (rawHp >= high) {
    if (rawAtk >= high && rawDef < mid && rawSpd < mid) return 'physical_bulky';
    if (rawSpa >= high && rawDef < mid && rawSpd < mid) return 'special_bulky';
    if (rawSpe >= high) return 'support_fast';
    if (rawDef >= high && rawSpd < low) return 'defensive_physical';
    if (rawSpd >= high && rawDef < low) return 'defensive_special';
    if (rawDef > 0 || rawSpd > 0) return 'defensive_mixed';
  }
  if (rawAtk >= high && rawDef >= high) return 'physical_def';
  if (rawSpa >= high && rawSpd >= high) return 'special_spd';
  if (rawAtk >= high && rawSpe >= high) return 'physical_fast';
  if (rawSpa >= high && rawSpe >= high) return 'special_fast';
  if (role === 'special') return 'special_fast';
  if (role === 'bulky') return 'defensive_physical';
  if (role === 'support') return 'support_fast';
  return 'physical_fast';
}

export function resolveEvKitDisplay(
  mon: Pick<PvERoguelikeMemberPreview, 'evKitId' | 'evKitLabel' | 'evsMap' | 'role'>
): TowerEvKitOption {
  if (mon.evKitId && TOWER_EV_KITS[mon.evKitId]) {
    const preset = TOWER_EV_KITS[mon.evKitId];
    if (mon.evKitLabel && mon.evKitLabel !== preset.label) {
      return { ...preset, label: mon.evKitLabel };
    }
    return preset;
  }
  const inferredId = inferEvKitIdFromStats(mon.evsMap, mon.role);
  const preset = TOWER_EV_KITS[inferredId];
  if (mon.evKitLabel && mon.evKitLabel !== preset.label) {
    return { ...preset, label: mon.evKitLabel };
  }
  return preset;
}

export interface TowerNatureOption {
  name: string;
  plus: Exclude<keyof PvEStatMap, 'hp'> | null;
  minus: Exclude<keyof PvEStatMap, 'hp'> | null;
}

export type TowerNatureStatKey = Exclude<keyof PvEStatMap, 'hp'>;

export const TOWER_NATURE_STAT_ORDER: TowerNatureStatKey[] = [
  'atk',
  'def',
  'spa',
  'spd',
  'spe',
];

/**
 * Matriz canônica 5×5 de Naturezas:
 * - Linhas = atributo aumentado (+Atk, +Def, +SpA, +SpD, +Spe)
 * - Colunas = atributo reduzido (-Atk, -Def, -SpA, -SpD, -Spe)
 * - Diagonal principal = as 5 naturezas neutras (Hardy, Docile, Bashful, Quirky, Serious)
 */
export const TOWER_NATURE_LIST: TowerNatureOption[] = [
  // +Atk
  { name: 'Hardy', plus: null, minus: null },
  { name: 'Lonely', plus: 'atk', minus: 'def' },
  { name: 'Adamant', plus: 'atk', minus: 'spa' },
  { name: 'Naughty', plus: 'atk', minus: 'spd' },
  { name: 'Brave', plus: 'atk', minus: 'spe' },
  // +Def
  { name: 'Bold', plus: 'def', minus: 'atk' },
  { name: 'Docile', plus: null, minus: null },
  { name: 'Impish', plus: 'def', minus: 'spa' },
  { name: 'Lax', plus: 'def', minus: 'spd' },
  { name: 'Relaxed', plus: 'def', minus: 'spe' },
  // +SpA
  { name: 'Modest', plus: 'spa', minus: 'atk' },
  { name: 'Mild', plus: 'spa', minus: 'def' },
  { name: 'Bashful', plus: null, minus: null },
  { name: 'Rash', plus: 'spa', minus: 'spd' },
  { name: 'Quiet', plus: 'spa', minus: 'spe' },
  // +SpD
  { name: 'Calm', plus: 'spd', minus: 'atk' },
  { name: 'Gentle', plus: 'spd', minus: 'def' },
  { name: 'Careful', plus: 'spd', minus: 'spa' },
  { name: 'Quirky', plus: null, minus: null },
  { name: 'Sassy', plus: 'spd', minus: 'spe' },
  // +Spe
  { name: 'Timid', plus: 'spe', minus: 'atk' },
  { name: 'Hasty', plus: 'spe', minus: 'def' },
  { name: 'Jolly', plus: 'spe', minus: 'spa' },
  { name: 'Naive', plus: 'spe', minus: 'spd' },
  { name: 'Serious', plus: null, minus: null },
];

const NATURE_STAT_ALIASES: Record<string, TowerNatureStatKey> = {
  atk: 'atk',
  atq: 'atk',
  attack: 'atk',
  ataque: 'atk',
  def: 'def',
  defense: 'def',
  defesa: 'def',
  spa: 'spa',
  spatk: 'spa',
  'atq.esp': 'spa',
  specialattack: 'spa',
  spd: 'spd',
  spdef: 'spd',
  'def.esp': 'spd',
  specialdefense: 'spd',
  spe: 'spe',
  vel: 'spe',
  speed: 'spe',
  velocidade: 'spe',
};

export function filterTowerNatures(query: string): TowerNatureOption[] {
  const normalized = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!normalized) return TOWER_NATURE_LIST;

  const tokens = normalized.split(/[\s,/]+/).filter(Boolean);
  if (tokens.length === 0) return TOWER_NATURE_LIST;

  return TOWER_NATURE_LIST.filter((nat) => {
    const nameLower = nat.name.toLowerCase();
    const isNeutral = !nat.plus && !nat.minus;

    return tokens.every((token) => {
      if (token === 'neutra' || token === 'neutro' || token === 'neutral') {
        return isNeutral;
      }
      if (token.startsWith('+') && token.length > 1) {
        const stat = NATURE_STAT_ALIASES[token.slice(1)];
        return stat ? nat.plus === stat : false;
      }
      if (token.startsWith('-') && token.length > 1) {
        const stat = NATURE_STAT_ALIASES[token.slice(1)];
        return stat ? nat.minus === stat : false;
      }
      if (nameLower.includes(token)) return true;
      const stat = NATURE_STAT_ALIASES[token];
      if (stat) return nat.plus === stat || nat.minus === stat;
      return isNeutral && 'neutra'.startsWith(token);
    });
  });
}
