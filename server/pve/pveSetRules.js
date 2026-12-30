import showdownPkg from 'pokemon-showdown';
const { Dex } = showdownPkg;

const BERRY_ITEM_NAMES = new Set(
  Dex.items
    .all()
    .filter((i) => i && i.exists && i.isBerry)
    .map((i) => i.name)
);

export const CHOICE_ITEMS = new Set(['Choice Band', 'Choice Specs', 'Choice Scarf']);

export const CONSUMABLE_ITEMS = new Set([
  ...BERRY_ITEM_NAMES,
  'Focus Sash',
  'Booster Energy',
  'White Herb',
  'Power Herb',
  'Weakness Policy',
  'Throat Spray',
  'Mirror Herb',
  'Mental Herb',
  'Grassy Seed',
  'Electric Seed',
  'Psychic Seed',
  'Misty Seed',
  'Red Card',
  'Eject Button',
  'Eject Pack',
  'Air Balloon',
  'Normal Gem',
  'Flying Gem',
]);

export const CHOICE_ALLOWED_STATUS_MOVES = new Set([
  'trick',
  'switcheroo',
  'sleeptalk',
  'healingwish',
  'lunardance',
  'memento',
  'partingshot',
  'finalgambit',
]);

export const SLEEP_INDUCING_MOVES = new Set([
  'spore',
  'sleeppowder',
  'hypnosis',
  'yawn',
  'sing',
  'darkvoid',
  'lovelykiss',
  'grasswhistle',
]);

export const SELF_STAT_DROP_MOVES = new Set([
  'shellsmash',
  'closecombat',
  'dracometeor',
  'leafstorm',
  'overheat',
  'superpower',
  'vcreate',
  'headlongrush',
  'armorcannon',
  'clangingscales',
  'makeitrain',
  'psychoboost',
  'fleurcannon',
  'spinout',
  'scaleshot',
  'dragonascent',
  'hammerarm',
  'icehammer',
]);

export const NON_ATK_PHYSICAL_MOVES = new Set([
  'foulplay',
  'seismictoss',
  'nightshade',
  'bodypress',
  'superfang',
  'ruination',
  'endeavor',
  'counter',
  'mirrorcoat',
  'metalburst',
  'finalgambit',
]);

export const PHYSICAL_SETUP_MOVES = new Set([
  'swordsdance',
  'dragondance',
  'bulkup',
  'bellydrum',
  'honeclaws',
  'coil',
  'shiftgear',
  'victorydance',
  'tidyup',
  'howl',
]);

export const SPECIAL_SETUP_MOVES = new Set([
  'nastyplot',
  'calmmind',
  'quiverdance',
  'tailglow',
  'takeheart',
]);

export const DOUBLES_ONLY_MOVES = new Set([
  'helpinghand',
  'followme',
  'ragepowder',
  'wideguard',
  'quickguard',
  'allyswitch',
  'afteryou',
  'coaching',
  'instruct',
  'healpulse',
  'decorate',
  'spotlight',
  'quash',
  'craftyshield',
  'matblock',
  'gearup',
  'magneticflux',
  'floralhealing',
  'aromaticmist',
]);

export const DOUBLES_ONLY_ABILITIES = new Set([
  'Friend Guard',
  'Telepathy',
  'Symbiosis',
  'Receiver',
  'Power of Alchemy',
  'Hospitality',
  'Commander',
  'Costar',
  'Battery',
  'Power Spot',
  'Plus',
  'Minus',
  'Healer',
]);

export const SINGLES_HAZARD_MOVES = new Set([
  'stealthrock',
  'spikes',
  'toxicspikes',
  'stickyweb',
]);

const AVOID_AUTO_ABILITIES = new Set([
  'Truant',
  'Slow Start',
  'Defeatist',
  'Klutz',
  'Stall',
]);

// Golpes condicionais/gimmick que nunca devem ser escolhidos automaticamente sem combo dedicado
export const UNSAFE_AUTO_MOVES = new Set([
  'terablast',
  'belch',
  'stuffcheeks',
  'naturalgift',
  'recycle',
  'dreameater',
  'nightmare',
  'sleeptalk',
  'snore',
  'spitup',
  'swallow',
  'lastresort',
  'focuspunch',
  'steelroller',
  'synchronoise',
  'facade',
  'acrobatics',
  'auroraveil',
  'rest',
  'solarbeam',
  'solarblade',
  'meteorbeam',
  'electroshot',
  'skyattack',
  'skullbash',
  'geomancy',
  'hyperbeam',
  'gigaimpact',
  'blastburn',
  'frenzyplant',
  'hydrocannon',
  'rockwrecker',
  'roaroftime',
  'eternabeam',
  'explosion',
  'selfdestruct',
  'mistyexplosion',
  'steelbeam',
  'chloroblast',
  'bide',
  'counter',
  'mirrorcoat',
  'metalburst',
  'endeavor',
  'destinybond',
  'perishsong',
  'metronome',
  'splash',
  'transform',
  'sketch',
  'assist',
  'copycat',
  'mefirst',
  'fling',
  'covet',
  'thief',
  'bestow',
  'roleplay',
  'skillswap',
  'entrainment',
  'imprison',
  'grudge',
  'spite',
  'falseswipe',
  'holdback',
  'present',
  'celebrate',
  'holdhands',
  'happyhour',
  'teatime',
]);

export const ATE_ABILITIES = new Set([
  'Pixilate',
  'Aerilate',
  'Refrigerate',
  'Galvanize',
  'Dragonize',
  'Normalize',
]);

export const RECOIL_IMMUNE_OR_BOOST_ABILITIES = new Set([
  'Rock Head',
  'Magic Guard',
  'Reckless',
]);

// Golpes fracos, lock-in ou de preenchimento que nunca devem ser escolhidos automaticamente
// quando existem alternativas competitivas reais no learnset da espécie.
export const POOR_AUTO_MOVE_IDS = new Set([
  'takedown',
  'thrash',
  'petaldance',
  'uproar',
  'megakick',
  'megapunch',
  'headbutt',
  'tackle',
  'scratch',
  'pound',
  'slam',
  'vicegrip',
  'bind',
  'wrap',
  'strength',
  'rockclimb',
  'submission',
  'swift',
  'round',
  'cut',
  'chipaway',
  'retaliate',
  'slash',
  'stomp',
  'furycutter',
  'furyattack',
  'doublehit',
  'hyperfang',
  'feintattack',
  'hornattack',
  'razorwind',
  'crushclaw',
  'incinerate',
  'aircutter',
  'gust',
  'ember',
  'watergun',
  'vinewhip',
  'peck',
  'thundershock',
  'astonish',
  'confusion',
  'mudslap',
  'absorb',
  'megadrain',
  'bubblebeam',
  'aurorabeam',
  'psybeam',
  'silverwind',
  'ominouswind',
  'ancientpower',
  'spark',
  'flamewheel',
  'rockthrow',
  'wingattack',
  'karatechop',
  'twister',
  'smog',
  'acid',
  'poisonsting',
  'lick',
  'echoedvoice',
]);

/**
 * Rejeita golpes de baixa qualidade, lock-in ou recuo sem sinergia para escolha automática.
 * Permite exceções competitivas legítimas (ex.: Double-Edge em Normal/Rock Head/Reckless/-ate,
 * Outrage em Dragon, Head Smash em Rock/Rock Head/Reckless, Bite/Wing Attack em Technician).
 */
export function isBadAutoMoveForSpecies(moveOrId, { species = '', ability = '', format = 'singles' } = {}) {
  const mv = typeof moveOrId === 'string' ? Dex.moves.get(moveOrId) : moveOrId;
  if (!mv || !mv.exists) return true;

  const sp = Dex.species.get(species || '');
  const types = Array.isArray(sp?.types) ? sp.types : [];
  const ab = String(ability || '').trim();
  const hasRecoilSynergy = RECOIL_IMMUNE_OR_BOOST_ABILITIES.has(ab);
  const hasAteSynergy = ATE_ABILITIES.has(ab);

  if (mv.id === 'doubleedge') {
    return !(types.includes('Normal') || hasRecoilSynergy || hasAteSynergy);
  }
  if (mv.id === 'bodyslam' && types.length > 0 && !types.includes('Normal') && !hasAteSynergy) {
    // Em Singles/Doubles defensivos, Body Slam ainda pode fazer sentido por 30% paralise
    // apenas em Normal/-ate ou se for STAB; deixamos permitido para suportes/bulky.
    return false;
  }
  if (mv.id === 'outrage') {
    return !types.includes('Dragon');
  }
  if (mv.id === 'ragingfury') {
    return !types.includes('Fire');
  }
  if (mv.id === 'headsmash') {
    return !(types.includes('Rock') || hasRecoilSynergy);
  }
  if (mv.id === 'supercellslam') {
    return !(types.includes('Electric') || ab === 'Reckless');
  }
  if (mv.id === 'bite') {
    return !(types.includes('Dark') || ab === 'Technician' || ab === 'Strong Jaw');
  }
  if (mv.id === 'strugglebug') {
    return format !== 'doubles';
  }
  if ((mv.id === 'doublehit' || mv.id === 'wingattack') && ab === 'Technician') {
    return false;
  }
  if (POOR_AUTO_MOVE_IDS.has(mv.id)) {
    return true;
  }
  return false;
}

export function isBerryItem(itemName) {
  return BERRY_ITEM_NAMES.has(String(itemName || '').trim());
}

export function isConsumableItem(itemName) {
  return CONSUMABLE_ITEMS.has(String(itemName || '').trim());
}

/**
 * Infere se o moveset/build é focado em ataques Físicos, Especiais ou Misto,
 * respeitando Nature, EVs e golpes reais do set primário.
 */
export function inferBuildAttackBias({ species, nature, evs, moves }) {
  const sp = Dex.species.get(species || '');
  const nat = Dex.natures.get(nature || '');
  const moveObjs = (moves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const physCount = moveObjs.filter(
    (m) => m.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(m.id)
  ).length;
  const specCount = moveObjs.filter((m) => m.category === 'Special').length;

  const evStr = typeof evs === 'string' ? evs : '';
  const hasAtkEv = /\b(1\d\d|2\d\d)\s+Atk\b/i.test(evStr) || Number(evs?.atk) >= 120;
  const hasSpaEv = /\b(1\d\d|2\d\d)\s+SpA\b/i.test(evStr) || Number(evs?.spa) >= 120;

  if (hasAtkEv && !hasSpaEv) return 'Physical';
  if (hasSpaEv && !hasAtkEv) return 'Special';
  if (nat?.minus === 'spa' && physCount > 0) return 'Physical';
  if (nat?.minus === 'atk' && specCount > 0) return 'Special';
  if (physCount >= 2 && specCount === 0) return 'Physical';
  if (specCount >= 2 && physCount === 0) return 'Special';

  const stats = sp?.baseStats || { atk: 80, spa: 80 };
  if (stats.atk >= stats.spa + 12) return 'Physical';
  if (stats.spa >= stats.atk + 12) return 'Special';
  return 'Mixed';
}

/**
 * Verifica se um golpe candidato faz sentido lógico/competitivo para ser adicionado a um set.
 */
export function isMoveCoherentForAutoSet(moveIdOrName, { species, format = 'singles', attackBias = 'Mixed', existingMoves = [], item = '', ability = '', nature = '' } = {}) {
  const mv = Dex.moves.get(moveIdOrName);
  if (!mv || !mv.exists || mv.isNonstandard) return false;
  if (UNSAFE_AUTO_MOVES.has(mv.id)) return false;
  if (isBadAutoMoveForSpecies(mv, { species, ability, format })) return false;
  if (mv.flags?.charge || mv.flags?.recharge || mv.ohko || mv.selfdestruct) return false;
  if (format === 'singles' && DOUBLES_ONLY_MOVES.has(mv.id)) return false;
  if (format === 'doubles' && SINGLES_HAZARD_MOVES.has(mv.id)) return false;

  const existingObjs = (existingMoves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const hasRealPhys = existingObjs.some(
    (m) => m.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(m.id)
  );
  const hasRealSpec = existingObjs.some((m) => m.category === 'Special');
  const nat = Dex.natures.get(nature || '');

  if (PHYSICAL_SETUP_MOVES.has(mv.id)) {
    if (attackBias === 'Special' || nat?.minus === 'atk' || !hasRealPhys) return false;
  }
  if (SPECIAL_SETUP_MOVES.has(mv.id)) {
    if (attackBias === 'Physical' || nat?.minus === 'spa' || !hasRealSpec) return false;
  }

  // Não adiciona Status se o item já travado for Assault Vest ou Choice (exceto Trick/Switcheroo)
  if (mv.category === 'Status') {
    if (item === 'Assault Vest') return false;
    if (CHOICE_ITEMS.has(item) && !CHOICE_ALLOWED_STATUS_MOVES.has(mv.id)) return false;
  }
  if (mv.id === 'fakeout' && CHOICE_ITEMS.has(item)) return false;

  // Bloqueia golpes que só fazem sentido em condições não presentes
  const megaFormForAuto = getMegaFormInfoForItem(species, item);
  const autoEffectiveAbility = megaFormForAuto?.abilities?.[0] || ability;
  if (
    mv.id === 'weatherball' &&
    !['Drought', 'Drizzle', 'Sand Stream', 'Snow Warning', 'Orichalcum Pulse', 'Mega Sol'].includes(ability) &&
    !['Drought', 'Drizzle', 'Sand Stream', 'Snow Warning', 'Orichalcum Pulse', 'Mega Sol'].includes(autoEffectiveAbility)
  ) {
    return false;
  }

  // Bloqueia golpe físico em atacante -Atk ou especial em atacante -SpA (exceto utilidade)
  if (mv.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(mv.id)) {
    if (attackBias === 'Special' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'mortalspin', 'feint', 'nuzzle'].includes(mv.id)) {
      return false;
    }
    if (nat?.minus === 'atk' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'mortalspin', 'nuzzle'].includes(mv.id)) {
      return false;
    }
  }
  if (mv.category === 'Special') {
    if (attackBias === 'Physical' && !['icywind', 'snarl', 'electroweb', 'acidspray', 'strugglebug', 'voltswitch', 'chillingwater'].includes(mv.id)) {
      return false;
    }
    if (nat?.minus === 'spa' && !['icywind', 'snarl', 'electroweb', 'acidspray', 'chillingwater'].includes(mv.id)) {
      return false;
    }
  }

  // Impede golpe que exija tipo específico ou espécie específica
  const sp = Dex.species.get(species || '');
  if (mv.id === 'aurawheel' && sp?.name !== 'Morpeko') return false;

  return true;
}

const ITEM_TRANSFER_MOVE_IDS = new Set(['trick', 'switcheroo', 'bestow', 'fling']);

export function getMegaFormInfoForItem(species, itemName) {
  const itemObj = Dex.items.get(String(itemName || '').trim());
  if (!itemObj?.exists || !itemObj.megaStone || typeof itemObj.megaStone !== 'object') return null;
  const baseSp = Dex.species.get(species || '');
  if (!baseSp?.exists) return null;
  const targetName =
    itemObj.megaStone[baseSp.name] ||
    Object.entries(itemObj.megaStone).find(([k]) => Dex.toID(k) === baseSp.id)?.[1];
  if (!targetName) return null;
  const megaSp = Dex.species.get(targetName);
  return megaSp?.exists ? megaSp : null;
}

export function isMegaStoneItem(itemName) {
  const itemObj = Dex.items.get(String(itemName || '').trim());
  return Boolean(itemObj?.exists && itemObj.megaStone && typeof itemObj.megaStone === 'object');
}

/**
 * Verifica se um item é 100% compatível com a espécie, habilidade e golpes do Pokémon.
 */
export function isItemCompatibleWithSet(itemName, { species, ability = '', moves = [] } = {}) {
  const item = String(itemName || '').trim();
  if (!item) return true;

  const sp = Dex.species.get(species || '');
  const megaSp = getMegaFormInfoForItem(species, item);
  const effectiveAbility = megaSp?.abilities?.[0] || ability;
  const moveObjs = (moves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const moveIds = new Set(moveObjs.map((m) => m.id));
  const hasStatus = moveObjs.some((m) => m.category === 'Status');
  const hasBerry = isBerryItem(item);
  const hasConsumable = isConsumableItem(item);

  // Mega Pedras não podem ser trocadas, doadas nem arremessadas
  if (isMegaStoneItem(item) && moveObjs.some((m) => ITEM_TRANSFER_MOVE_IDS.has(m.id))) {
    return false;
  }

  // Golpes que exigem Berry, consumível ou Power Herb
  if ((moveIds.has('belch') || moveIds.has('stuffcheeks') || moveIds.has('naturalgift')) && !hasBerry) {
    return false;
  }
  if ((moveIds.has('acrobatics') || moveIds.has('recycle')) && !hasConsumable) {
    return false;
  }
  if (
    (moveIds.has('meteorbeam') || moveIds.has('skyattack') || moveIds.has('skullbash') || moveIds.has('geomancy')) &&
    item !== 'Power Herb'
  ) {
    return false;
  }
  const hasSun =
    ability === 'Drought' ||
    ability === 'Orichalcum Pulse' ||
    ability === 'Mega Sol' ||
    effectiveAbility === 'Drought' ||
    effectiveAbility === 'Orichalcum Pulse' ||
    effectiveAbility === 'Mega Sol' ||
    moveIds.has('sunnyday');
  if ((moveIds.has('solarbeam') || moveIds.has('solarblade')) && !hasSun && item !== 'Power Herb') {
    return false;
  }
  const hasRain =
    ability === 'Drizzle' ||
    effectiveAbility === 'Drizzle' ||
    moveIds.has('raindance');
  if (moveIds.has('electroshot') && !hasRain && item !== 'Power Herb') {
    return false;
  }

  // Assault Vest bloqueia todos os golpes de Status
  if (item === 'Assault Vest' && hasStatus) return false;

  // Itens Choice bloqueiam utilidade/setup e Fake Out
  if (CHOICE_ITEMS.has(item)) {
    const hasBadStatus = moveObjs.some(
      (m) => m.category === 'Status' && !CHOICE_ALLOWED_STATUS_MOVES.has(m.id)
    );
    if (hasBadStatus) return false;
    if (moveIds.has('fakeout')) return false;
    if (item === 'Choice Scarf' && moveIds.has('trickroom')) return false;
    const physCount = moveObjs.filter(
      (m) => m.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(m.id)
    ).length;
    const specCount = moveObjs.filter((m) => m.category === 'Special').length;
    if (item === 'Choice Band' && physCount === 0) return false;
    if (item === 'Choice Specs' && specCount === 0) return false;
  }

  // Rest sem Sleep Talk/Natural Cure/Shed Skin/Hydration/Early Bird precisa de Chesto ou Lum Berry
  if (
    moveIds.has('rest') &&
    !moveIds.has('sleeptalk') &&
    !['Natural Cure', 'Shed Skin', 'Hydration', 'Early Bird'].includes(ability) &&
    item !== 'Chesto Berry' &&
    item !== 'Lum Berry'
  ) {
    return false;
  }

  if (item === 'Eviolite' && (!sp?.evos || sp.evos.length === 0)) return false;
  if (item === 'Focus Sash' && ability === 'Sturdy') return false;
  // Itens de precisão/crítico/potência precisam de golpes que se beneficiem deles
  const attackMoves = moveObjs.filter((m) => m.category !== 'Status');
  if (item === 'Wide Lens' || item === 'Zoom Lens') {
    const hasMultiHitAcc =
      moveIds.has('populationbomb') || moveIds.has('tripleaxel') || moveIds.has('triplekick');
    if (sp?.name === 'Maushold' && !moveIds.has('populationbomb')) return false;
    const hasLowAcc = moveObjs.some((m) => typeof m.accuracy === 'number' && m.accuracy <= 85);
    const imperfectAttacks = attackMoves.filter(
      (m) => typeof m.accuracy === 'number' && m.accuracy < 100
    ).length;
    if (!hasMultiHitAcc && !hasLowAcc && imperfectAttacks < 2) return false;
  }
  if (item === 'Scope Lens' || item === 'Razor Claw') {
    const hasCritSynergy =
      ability === 'Sniper' ||
      ability === 'Super Luck' ||
      moveIds.has('focusenergy') ||
      moveIds.has('dragoncheer') ||
      attackMoves.some((m) => (m.critRatio || 1) > 1 || m.willCrit);
    if (!hasCritSynergy) return false;
  }
  if (item === 'Muscle Band' && !attackMoves.some((m) => m.category === 'Physical')) return false;
  if (item === 'Wise Glasses' && !attackMoves.some((m) => m.category === 'Special')) return false;
  if (item === 'Life Orb' && attackMoves.length < 2) return false;
  if (item === 'Booster Energy' && ability !== 'Protosynthesis' && ability !== 'Quark Drive') return false;
  if (item === 'Black Sludge' && !sp?.types?.includes('Poison')) return false;
  if (item === 'Throat Spray' && !moveObjs.some((m) => m.flags?.sound)) return false;
  if (item === 'Loaded Dice' && !moveObjs.some((m) => Array.isArray(m.multihit))) return false;
  if (item === 'Power Herb' && !moveObjs.some((m) => m.flags?.charge)) return false;
  if (item === 'White Herb' && !moveObjs.some((m) => SELF_STAT_DROP_MOVES.has(m.id))) return false;
  if (item === 'Light Clay' && !moveIds.has('reflect') && !moveIds.has('lightscreen') && !moveIds.has('auroraveil')) return false;
  if (item === 'Punching Glove' && !moveObjs.some((m) => m.flags?.punch)) return false;
  if (item === 'Air Balloon' && (sp?.types?.includes('Flying') || ability === 'Levitate')) return false;
  if (item === 'Heat Rock' && ability !== 'Drought' && !moveIds.has('sunnyday')) return false;
  if (item === 'Damp Rock' && ability !== 'Drizzle' && !moveIds.has('raindance')) return false;
  if (item === 'Smooth Rock' && ability !== 'Sand Stream' && !moveIds.has('sandstorm')) return false;
  if (item === 'Icy Rock' && ability !== 'Snow Warning' && !moveIds.has('snowscape')) return false;
  if (item === 'Terrain Extender' && !['Grassy Surge', 'Electric Surge', 'Psychic Surge', 'Misty Surge', 'Hadron Engine'].includes(ability) && !moveObjs.some((m) => m.id.endsWith('terrain'))) return false;
  if (
    (item === 'Flame Orb' || item === 'Toxic Orb') &&
    !['Guts', 'Magic Guard', 'Poison Heal', 'Marvel Scale', 'Quick Feet', 'Flare Boost', 'Toxic Boost', 'Klutz'].includes(ability) &&
    !moveIds.has('trick') &&
    !moveIds.has('switcheroo') &&
    !moveIds.has('fling')
  ) {
    return false;
  }

  return true;
}

export function isAbilityCoherentWithSet(ability, { species, format = 'singles', moves = [] } = {}) {
  if (!ability) return true;
  const sp = Dex.species.get(species || '');
  const legalAbilities = sp?.exists ? Object.values(sp.abilities || {}).filter(Boolean) : [];
  if (legalAbilities.length > 0 && !legalAbilities.includes(ability)) return false;

  if (format === 'singles' && DOUBLES_ONLY_ABILITIES.has(ability)) {
    return false;
  }

  const moveObjs = (moves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const attacks = moveObjs.filter((m) => m.category !== 'Status');
  const statuses = moveObjs.filter((m) => m.category === 'Status');

  if (ability === 'Prankster' && statuses.length === 0) return false;
  if (ability === 'Technician' && !attacks.some((m) => m.basePower > 0 && m.basePower <= 60)) return false;
  if (ability === 'Iron Fist' && !attacks.some((m) => m.flags?.punch)) return false;
  if (ability === 'Strong Jaw' && !attacks.some((m) => m.flags?.bite)) return false;
  if (ability === 'Mega Launcher' && !attacks.some((m) => m.flags?.pulse)) return false;
  if (ability === 'Sharpness' && !attacks.some((m) => m.flags?.slicing)) return false;
  if (ability === 'Skill Link' && !attacks.some((m) => Array.isArray(m.multihit))) return false;
  if (ability === 'Reckless' && !attacks.some((m) => m.recoil || m.hasCrashDamage)) return false;
  if (ability === 'Rock Head' && !attacks.some((m) => m.recoil)) return false;
  if (ability === 'Punk Rock' && !moveObjs.some((m) => m.flags?.sound)) return false;
  if (ability === 'Sheer Force' && !attacks.some((m) => m.secondary || (m.secondaries && m.secondaries.length))) return false;
  if (['Pixilate', 'Aerilate', 'Refrigerate', 'Galvanize'].includes(ability) && !attacks.some((m) => m.type === 'Normal')) return false;
  if (ability === 'Tough Claws' && !attacks.some((m) => m.flags?.contact)) return false;
  if (ability === 'Moxie' && !attacks.some((m) => m.category === 'Physical')) return false;
  if (ability === 'Serene Grace' && !attacks.some((m) => m.secondary || (m.secondaries && m.secondaries.length))) return false;

  return true;
}

export function resolveCoherentAbilityForSet({ species, format = 'singles', ability = '', moves = [] } = {}) {
  const sp = Dex.species.get(species || '');
  if (!sp || !sp.exists) return ability;
  if (isAbilityCoherentWithSet(ability, { species, format, moves })) return ability;

  const legalAbilities = [...new Set(Object.values(sp.abilities || {}).filter(Boolean))];
  if (legalAbilities.length <= 1) return legalAbilities[0] || ability;

  const coherent = legalAbilities.filter(
    (ab) =>
      ab !== ability &&
      !AVOID_AUTO_ABILITIES.has(ab) &&
      isAbilityCoherentWithSet(ab, { species, format, moves })
  );
  if (coherent.length > 0) return coherent[0];

  const nonDoubles = legalAbilities.filter(
    (ab) =>
      ab !== ability &&
      !AVOID_AUTO_ABILITIES.has(ab) &&
      (format !== 'singles' || !DOUBLES_ONLY_ABILITIES.has(ab))
  );
  if (nonDoubles.length > 0) return nonDoubles[0];

  return ability;
}

/**
 * Audita um set completo e devolve lista de incoerências (vazia = set 100% coerente).
 */
export function auditPvESetCoherence({ species, format = 'singles', item = '', ability = '', nature = '', moves = [] }) {
  const issues = [];
  const sp = Dex.species.get(species || '');
  if (!sp || !sp.exists) {
    return [`Espécie inexistente: ${species}`];
  }

  const moveObjs = (moves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const moveIds = new Set(moveObjs.map((m) => m.id));
  const hasBerry = isBerryItem(item);
  const hasConsumable = isConsumableItem(item);

  if (moveIds.size !== (moves || []).length) issues.push('Golpes duplicados');
  if (moveIds.has('belch') && !hasBerry) issues.push(`Belch sem Berry (${item})`);
  if (moveIds.has('stuffcheeks') && !hasBerry) issues.push(`Stuff Cheeks sem Berry (${item})`);
  if (moveIds.has('naturalgift') && !hasBerry) issues.push(`Natural Gift sem Berry (${item})`);
  if (moveIds.has('recycle') && !hasConsumable) issues.push(`Recycle sem item consumível (${item})`);
  if (moveIds.has('acrobatics') && item && !hasConsumable) issues.push(`Acrobatics com item permanente (${item})`);

  if (item === 'Assault Vest' && moveObjs.some((m) => m.category === 'Status')) {
    issues.push('Assault Vest com golpe de Status');
  }
  if (CHOICE_ITEMS.has(item)) {
    const badStatus = moveObjs.filter(
      (m) => m.category === 'Status' && !CHOICE_ALLOWED_STATUS_MOVES.has(m.id)
    );
    if (badStatus.length > 0) issues.push(`${item} com golpe Status: ${badStatus.map((m) => m.name).join(', ')}`);
    if (moveIds.has('fakeout')) issues.push(`${item} com Fake Out`);
    if (item === 'Choice Scarf' && moveIds.has('trickroom')) issues.push('Choice Scarf com Trick Room');
  }

  if ((moveIds.has('dreameater') || moveIds.has('nightmare')) && !moveObjs.some((m) => SLEEP_INDUCING_MOVES.has(m.id))) {
    issues.push('Dream Eater/Nightmare sem golpe de sono');
  }
  if ((moveIds.has('sleeptalk') || moveIds.has('snore')) && !moveIds.has('rest')) {
    issues.push('Sleep Talk/Snore sem Rest');
  }
  if (moveIds.has('lastresort')) issues.push('Last Resort em set de 4 golpes');
  if ((moveIds.has('spitup') || moveIds.has('swallow')) && !moveIds.has('stockpile')) {
    issues.push('Spit Up/Swallow sem Stockpile');
  }

  if (isMegaStoneItem(item)) {
    const badTransfer = moveObjs.filter((m) => ITEM_TRANSFER_MOVE_IDS.has(m.id));
    if (badTransfer.length > 0) {
      issues.push(`${item} com golpe de transferência de item: ${badTransfer.map((m) => m.name).join(', ')}`);
    }
  }

  const megaSp = getMegaFormInfoForItem(species, item);
  const effectiveAbility = megaSp?.abilities?.[0] || ability;
  const hasSun =
    ability === 'Drought' ||
    ability === 'Orichalcum Pulse' ||
    ability === 'Mega Sol' ||
    effectiveAbility === 'Drought' ||
    effectiveAbility === 'Orichalcum Pulse' ||
    effectiveAbility === 'Mega Sol' ||
    moveIds.has('sunnyday');
  const hasRain =
    ability === 'Drizzle' ||
    effectiveAbility === 'Drizzle' ||
    moveIds.has('raindance');
  if ((moveIds.has('solarbeam') || moveIds.has('solarblade')) && !hasSun && item !== 'Power Herb') {
    issues.push('Solar Beam/Blade sem Sol ou Power Herb');
  }
  if (moveIds.has('meteorbeam') && item !== 'Power Herb') {
    issues.push(`Meteor Beam sem Power Herb (${item})`);
  }
  if (moveIds.has('electroshot') && !hasRain && item !== 'Power Herb') {
    issues.push(`Electro Shot sem Chuva ou Power Herb (${item})`);
  }
  if (moveIds.has('skyattack') && item !== 'Power Herb') {
    issues.push(`Sky Attack sem Power Herb (${item})`);
  }
  if (moveIds.has('focuspunch') && !moveIds.has('substitute')) {
    issues.push('Focus Punch sem Substitute');
  }
  if (moveObjs.some((m) => m.flags?.recharge)) {
    issues.push('Golpe com turno de recarga');
  }
  if (
    moveIds.has('auroraveil') &&
    !['Snow Warning', 'Hail'].includes(ability) &&
    !['Snow Warning', 'Hail'].includes(effectiveAbility) &&
    !moveIds.has('snowscape')
  ) {
    issues.push('Aurora Veil sem neve');
  }
  if (moveIds.has('steelroller')) issues.push('Steel Roller sem terreno garantido');

  if (
    moveIds.has('rest') &&
    !moveIds.has('sleeptalk') &&
    item !== 'Chesto Berry' &&
    item !== 'Lum Berry' &&
    !['Natural Cure', 'Shed Skin', 'Hydration', 'Early Bird'].includes(ability)
  ) {
    issues.push(`Rest sem Sleep Talk/Chesto/Lum/Natural Cure (${item})`);
  }
  if (
    moveIds.has('facade') &&
    item !== 'Flame Orb' &&
    item !== 'Toxic Orb' &&
    !['Guts', 'Quick Feet', 'Toxic Boost', 'Poison Heal'].includes(ability)
  ) {
    issues.push(`Facade sem Orb/Guts (${item})`);
  }

  if (format === 'singles') {
    for (const m of moveObjs) {
      if (DOUBLES_ONLY_MOVES.has(m.id)) {
        issues.push(`${m.name} em Singles`);
      }
    }
    const legalAbilities = [...new Set(Object.values(sp.abilities || {}).filter(Boolean))];
    if (
      ability &&
      DOUBLES_ONLY_ABILITIES.has(ability) &&
      legalAbilities.some((ab) => !DOUBLES_ONLY_ABILITIES.has(ab) && !AVOID_AUTO_ABILITIES.has(ab))
    ) {
      issues.push(`Habilidade de Doubles em Singles (${ability})`);
    }
  } else if (format === 'doubles') {
    for (const m of moveObjs) {
      if (SINGLES_HAZARD_MOVES.has(m.id)) {
        issues.push(`${m.name} em Doubles`);
      }
    }
  }

  const realPhys = moveObjs.filter(
    (m) => m.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(m.id)
  );
  const realSpec = moveObjs.filter((m) => m.category === 'Special');
  if (moveObjs.some((m) => PHYSICAL_SETUP_MOVES.has(m.id)) && realPhys.length === 0) {
    issues.push('Setup físico sem golpe Physical');
  }
  if (moveObjs.some((m) => SPECIAL_SETUP_MOVES.has(m.id)) && realSpec.length === 0) {
    issues.push('Setup especial sem golpe Special');
  }

  if (item && !isItemCompatibleWithSet(item, { species, ability, moves })) {
    issues.push(`Item incompatível (${item})`);
  }

  return [...new Set(issues)];
}

export const TRUE_PROTECT_MOVE_IDS = new Set([
  'protect',
  'detect',
  'spikyshield',
  'kingsshield',
  'banefulbunker',
  'obstruct',
  'silktrap',
  'burningbulwark',
]);

export const ANY_PROTECT_MOVE_IDS = new Set([
  ...TRUE_PROTECT_MOVE_IDS,
  'maxguard',
  'endure',
]);

export const NO_PROTECT_ITEMS = new Set([
  'Choice Band',
  'Choice Specs',
  'Choice Scarf',
  'Assault Vest',
]);

export const SPECIFIC_SINGLES_PROTECT_ABILITIES = new Set([
  'Speed Boost',
  'Moody',
  'Poison Heal',
  'Truant',
]);

const SINGLES_STALL_RECOVERY_IDS = new Set([
  'recover',
  'roost',
  'slackoff',
  'softboiled',
  'milkdrink',
  'shoreup',
  'wish',
  'leechseed',
  'substitute',
  'strengthsap',
  'painsplit',
  'synthesis',
  'moonlight',
  'morningsun',
]);

export const DOUBLES_SUPPORT_FOURTH_MOVE_SCORES = new Map([
  ['fakeout', 102],
  ['followme', 100],
  ['ragepowder', 100],
  ['tailwind', 98],
  ['spore', 98],
  ['helpinghand', 96],
  ['partingshot', 95],
  ['icywind', 94],
  ['electroweb', 94],
  ['pollenpuff', 94],
  ['trickroom', 93],
  ['nuzzle', 92],
  ['snarl', 92],
  ['willowisp', 92],
  ['knockoff', 91],
  ['taunt', 90],
  ['encore', 90],
  ['thunderwave', 90],
  ['glare', 90],
  ['wideguard', 90],
  ['decorate', 90],
  ['coaching', 88],
  ['instruct', 88],
  ['healpulse', 88],
  ['floralhealing', 88],
  ['sleeppowder', 88],
  ['breakingswipe', 88],
  ['spiritbreak', 87],
  ['uturn', 86],
  ['voltswitch', 86],
  ['flipturn', 86],
  ['quickguard', 86],
  ['feint', 86],
  ['reflect', 86],
  ['lightscreen', 86],
  ['yawn', 86],
  ['lifedew', 85],
  ['chillingwater', 84],
  ['haze', 84],
  ['clearsmog', 84],
  ['strengthsap', 84],
  ['afteryou', 84],
  ['strugglebug', 82],
  ['mysticalfire', 82],
  ['allyswitch', 82],
  ['quash', 82],
  ['leechseed', 82],
  ['recover', 82],
  ['roost', 82],
  ['slackoff', 82],
  ['softboiled', 82],
  ['milkdrink', 82],
  ['shoreup', 82],
  ['lunge', 80],
  ['pounce', 80],
  ['skittersmack', 80],
  ['psychicnoise', 80],
  ['wish', 80],
  ['synthesis', 80],
  ['moonlight', 80],
  ['morningsun', 80],
  ['auroraveil', 80],
  ['brickbreak', 78],
  ['painsplit', 78],
  ['safeguard', 78],
  ['charm', 78],
  ['eerieimpulse', 78],
  ['sunnyday', 76],
  ['raindance', 76],
  ['snowscape', 76],
  ['sandstorm', 76],
  ['electricterrain', 76],
  ['grassyterrain', 76],
  ['psychicterrain', 76],
  ['mistyterrain', 76],
  ['scaryface', 75],
  ['featherdance', 75],
  ['bodyslam', 74],
]);

const DOUBLES_LOW_PRIORITY_HAZARD_OR_FILLER_IDS = new Set([
  'stealthrock',
  'spikes',
  'toxicspikes',
  'toxic',
  'rapidspin',
  'defog',
  'substitute',
  'endure',
  'painsplit',
  'whirlwind',
  'roar',
  'curse',
]);

const DOUBLES_MAJOR_STATUS_OR_CONTROL_IDS = new Set([
  'swordsdance',
  'nastyplot',
  'dragondance',
  'quiverdance',
  'calmmind',
  'bulkup',
  'irondefense',
  'shellsmash',
  'bellydrum',
  'shiftgear',
  'victorydance',
  'tidyup',
  'tailglow',
  'agility',
  'rockpolish',
  'trailblaze',
  'flamecharge',
  'curse',
  'workup',
  'honeclaws',
  'coil',
  'noretreat',
  'filletaway',
  'growth',
  'meteorbeam',
  'clangoroussoul',
  'acidarmor',
  'amnesia',
  'cottonguard',
  'geomancy',
  'cosmicpower',
  'poweruppunch',
  'chargebeam',
  'tailwind',
  'trickroom',
  'spore',
  'followme',
  'ragepowder',
  'willowisp',
  'thunderwave',
  'encore',
  'taunt',
  'auroraveil',
  'reflect',
  'lightscreen',
]);

const DOUBLES_HIGH_VALUE_UTILITY_ATTACK_IDS = new Set([
  'uturn',
  'voltswitch',
  'flipturn',
  'knockoff',
  'icywind',
  'snarl',
  'electroweb',
  'rockslide',
  'muddywater',
  'dazzlinggleam',
  'heatwave',
  'earthquake',
  'partingshot',
  'breakingswipe',
  'spiritbreak',
  'chillingwater',
]);

const REPLACEMENT_UTILITY_MOVE_IDS = new Set([
  'fakeout',
  'swordsdance',
  'nastyplot',
  'dragondance',
  'calmmind',
  'bulkup',
  'quiverdance',
  'shellsmash',
  'agility',
  'tailwind',
  'trickroom',
  'willowisp',
  'thunderwave',
  'toxic',
  'encore',
  'taunt',
  'recover',
  'roost',
  'slackoff',
  'synthesis',
  'moonlight',
  'morningsun',
  'wish',
  'stealthrock',
  'spikes',
  'toxicspikes',
  'stickyweb',
  'uturn',
  'voltswitch',
  'flipturn',
  'partingshot',
  'knockoff',
  'helpinghand',
  'followme',
  'ragepowder',
  'icywind',
  'electroweb',
  'snarl',
  'haze',
  'clearsmog',
  'trick',
  'switcheroo',
  'reflect',
  'lightscreen',
  'auroraveil',
  'yawn',
  'spore',
  'sleeppowder',
  'glare',
  'nuzzle',
  'leechseed',
  'substitute',
  'rapidspin',
  'mortalspin',
  'defog',
  'wideguard',
  'quickguard',
  'feint',
  'lifedew',
  'irondefense',
  'cottonguard',
  'strengthsap',
  'shoreup',
  'softboiled',
  'milkdrink',
  'painsplit',
  'pollenpuff',
  'coaching',
  'healingwish',
  'memento',
  'roar',
  'whirlwind',
  'raindance',
  'sunnyday',
  'snowscape',
  'sandstorm',
  'electricterrain',
  'grassyterrain',
  'psychicterrain',
  'mistyterrain',
  'shiftgear',
  'victorydance',
  'tidyup',
  'coil',
  'courtchange',
]);

const REPLACEMENT_PRIORITY_OR_MULTI_IDS = new Set([
  'extremespeed',
  'bulletpunch',
  'aquajet',
  'iceshard',
  'machpunch',
  'shadowsneak',
  'suckerpunch',
  'firstimpression',
  'vacuumwave',
  'quickattack',
  'accelerock',
  'jetpunch',
  'watershuriken',
  'thunderclap',
  'upperhand',
  'grassyglide',
  'tripleaxel',
  'scaleshot',
  'bulletseed',
  'rockblast',
  'iciclespear',
  'dualwingbeat',
  'populationbomb',
  'tailslap',
  'pinmissile',
  'surgingstrikes',
  'wickedblow',
  'tachyoncutter',
  'twinbeam',
  'bodypress',
  'foulplay',
  'superfang',
  'ruination',
  'nightshade',
  'seismictoss',
  'ceaselessedge',
  'stoneaxe',
  'dragontail',
  'saltcure',
  'poltergeist',
  'kowtowcleave',
  'bitterblade',
  'armorcannon',
  'ragefist',
  'makeitrain',
  'flowertrick',
  'torchsong',
  'aquastep',
  'gigatonhammer',
  'wavecrash',
  'headlongrush',
  'luminacrash',
  'triplearrows',
  'direclaw',
  'barbbarrage',
  'esperwing',
  'mountaingale',
  'infernalparade',
  'bittermalice',
  'lastrespects',
  'glaiverush',
  'sacredsword',
  'psychicnoise',
  'scorchingsands',
  'freezedry',
  'malignantchain',
]);

/**
 * Em Singles, Protect só faz sentido em arquétipos muito específicos:
 * - Habilidades que lucram por turno (Speed Boost, Poison Heal, Moody, Truant)
 * - Stance Change (King's Shield)
 * - Wish + Protect
 * - Leech Seed + Protect (em sets defensivos/suporte ou com Leftovers/Black Sludge)
 * - Stall residual (Toxic/Toxic Spikes/Salt Cure/Baneful Bunker + Leftovers/Black Sludge + recuperação)
 */
export function isSpecificSinglesProtectBuild({
  ability = '',
  role = '',
  item = '',
  moves = [],
} = {}) {
  const safeItem = String(item || '').trim();
  if (NO_PROTECT_ITEMS.has(safeItem)) return false;

  const moveIds = new Set((moves || []).map((m) => Dex.toID(m)).filter(Boolean));
  if (SPECIFIC_SINGLES_PROTECT_ABILITIES.has(ability)) return true;
  if (ability === 'Stance Change' && moveIds.has('kingsshield')) return true;
  if (moveIds.has('wish')) return true;
  if (
    moveIds.has('leechseed') &&
    (role === 'bulky' || role === 'support' || safeItem === 'Leftovers' || safeItem === 'Black Sludge')
  ) {
    return true;
  }

  const hasResidualStallMove =
    moveIds.has('toxic') ||
    moveIds.has('toxicspikes') ||
    moveIds.has('saltcure') ||
    moveIds.has('banefulbunker');
  const hasRecovery = [...SINGLES_STALL_RECOVERY_IDS].some((id) => moveIds.has(id));
  if (
    hasResidualStallMove &&
    hasRecovery &&
    (safeItem === 'Leftovers' || safeItem === 'Black Sludge') &&
    (role === 'bulky' || role === 'support')
  ) {
    return true;
  }

  return false;
}

function scoreProtectReplacementCandidate({
  moveObj,
  speciesObj,
  format,
  attackBias,
  nature,
}) {
  const isStab = speciesObj?.types?.includes(moveObj.type);
  const nat = Dex.natures.get(nature || '');

  if (moveObj.category === 'Status') {
    if (!REPLACEMENT_UTILITY_MOVE_IDS.has(moveObj.id)) return -Infinity;
    let score = 72;
    if (
      format === 'doubles' &&
      [
        'tailwind',
        'trickroom',
        'helpinghand',
        'followme',
        'ragepowder',
        'taunt',
        'encore',
        'willowisp',
        'thunderwave',
        'yawn',
        'haze',
        'spore',
        'wideguard',
      ].includes(moveObj.id)
    ) {
      score += 24;
    } else if (
      format !== 'doubles' &&
      [
        'swordsdance',
        'nastyplot',
        'dragondance',
        'calmmind',
        'bulkup',
        'quiverdance',
        'roost',
        'recover',
        'slackoff',
        'stealthrock',
        'spikes',
        'willowisp',
        'thunderwave',
        'encore',
        'taunt',
        'substitute',
        'wish',
      ].includes(moveObj.id)
    ) {
      score += 22;
    }
    if (moveObj.id === 'trickroom' && nat?.plus === 'spe') score -= 45;
    return score;
  }

  if (moveObj.basePower < 40 && !REPLACEMENT_PRIORITY_OR_MULTI_IDS.has(moveObj.id) && !['fakeout', 'nuzzle'].includes(moveObj.id)) {
    return -Infinity;
  }
  if (
    typeof moveObj.accuracy === 'number' &&
    moveObj.accuracy < 75 &&
    !['focusblast', 'hurricane', 'blizzard', 'hydropump', 'stoneedge', 'thunder'].includes(moveObj.id)
  ) {
    return -Infinity;
  }

  let score = (moveObj.basePower || 55) + (isStab ? 26 : 0) + (moveObj.priority > 0 ? 22 : 0);
  if (attackBias === 'Physical' && moveObj.category === 'Special' && !['icywind', 'snarl', 'electroweb', 'chillingwater'].includes(moveObj.id)) {
    score -= 38;
  }
  if (attackBias === 'Special' && moveObj.category === 'Physical' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'feint', 'nuzzle'].includes(moveObj.id)) {
    score -= 38;
  }
  if (['uturn', 'voltswitch', 'flipturn', 'knockoff', 'fakeout', 'icywind', 'snarl', 'electroweb'].includes(moveObj.id)) {
    score += 24;
  }
  if (format === 'doubles' && moveObj.target === 'allAdjacentFoes') score += 16;
  if (format === 'doubles' && moveObj.target === 'allAdjacent') score -= 16;
  return score;
}

export function stripProtectMovesCoherently({
  species,
  format = 'singles',
  item = '',
  ability = '',
  nature = '',
  evs = '',
  moves = [],
  legalMoveIds = [],
  stripIds = ANY_PROTECT_MOVE_IDS,
}) {
  const safeMoves = Array.isArray(moves) ? moves.slice(0, 4) : [];
  const hasTarget = safeMoves.some((mv) => stripIds.has(Dex.toID(mv)));
  if (!hasTarget) return safeMoves;

  const sp = Dex.species.get(species || '');
  if (!sp || !sp.exists) return safeMoves;

  const keptMoves = safeMoves.filter((mv) => !stripIds.has(Dex.toID(mv)));
  const usedIds = new Set(keptMoves.map((mv) => Dex.toID(mv)));
  const attackBias = inferBuildAttackBias({
    species,
    nature,
    evs,
    moves: keptMoves.length > 0 ? keptMoves : safeMoves,
  });

  const scoredCandidates = [];
  for (const moveId of legalMoveIds) {
    if (usedIds.has(moveId) || ANY_PROTECT_MOVE_IDS.has(moveId)) continue;
    const mv = Dex.moves.get(moveId);
    if (!mv || !mv.exists || mv.isNonstandard || mv.isZ || mv.isMax || mv.id === 'terablast') continue;
    if (
      !isMoveCoherentForAutoSet(moveId, {
        species,
        format,
        attackBias,
        existingMoves: keptMoves,
        item,
        ability,
        nature,
      })
    ) {
      continue;
    }

    const score = scoreProtectReplacementCandidate({
      moveObj: mv,
      speciesObj: sp,
      format,
      attackBias,
      nature,
    });
    if (!Number.isFinite(score)) continue;
    scoredCandidates.push({ name: mv.name, id: mv.id, score });
  }

  scoredCandidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // Fallback para estágios iniciais com learnset minúsculo
  if (scoredCandidates.length === 0) {
    const blockStatus = item === 'Assault Vest';
    for (const moveId of legalMoveIds) {
      if (usedIds.has(moveId) || ANY_PROTECT_MOVE_IDS.has(moveId)) continue;
      const mv = Dex.moves.get(moveId);
      if (!mv || !mv.exists || mv.isNonstandard || mv.id === 'terablast') continue;
      if (blockStatus && mv.category === 'Status') continue;
      if (CHOICE_ITEMS.has(item) && mv.category === 'Status' && !CHOICE_ALLOWED_STATUS_MOVES.has(mv.id)) continue;
      scoredCandidates.push({ name: mv.name, id: mv.id, score: mv.basePower || 20 });
    }
    scoredCandidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  return safeMoves.map((mv) => {
    if (!stripIds.has(Dex.toID(mv))) return mv;
    for (const cand of scoredCandidates) {
      if (usedIds.has(cand.id)) continue;
      const testMoves = safeMoves.map((m) => (m === mv ? cand.name : m));
      if (auditPvESetCoherence({ species, format, item, ability, nature, moves: testMoves }).length === 0) {
        usedIds.add(cand.id);
        return cand.name;
      }
    }
    const fallback = scoredCandidates.find((c) => !usedIds.has(c.id));
    if (fallback) {
      usedIds.add(fallback.id);
      return fallback.name;
    }
    return mv;
  });
}

function pickDoublesFourthSupportMove({
  species,
  item = '',
  ability = '',
  nature = '',
  evs = '',
  moves = [],
  legalMoveIds = [],
}) {
  const safeMoves = Array.isArray(moves) ? moves.slice(0, 4) : [];
  const protectIdx = safeMoves.findIndex((mv) => TRUE_PROTECT_MOVE_IDS.has(Dex.toID(mv)));
  if (protectIdx < 0) return safeMoves;

  const sp = Dex.species.get(species || '');
  if (!sp || !sp.exists) return safeMoves;

  const keptMoves = safeMoves.filter((_, idx) => idx !== protectIdx);
  const keptIds = new Set(keptMoves.map((mv) => Dex.toID(mv)));
  const nat = Dex.natures.get(nature || '');
  const evStr = typeof evs === 'string' ? evs : '';
  const hasHighSpeEv = /\b(1\d\d|2\d\d)\s+Spe\b/i.test(evStr) || Number(evs?.spe) >= 120;
  const attackBias = inferBuildAttackBias({
    species,
    nature,
    evs,
    moves: keptMoves.length > 0 ? keptMoves : safeMoves,
  });

  const hasNonVolatileStatus = [...keptIds].some((id) =>
    ['willowisp', 'thunderwave', 'nuzzle', 'glare', 'spore', 'sleeppowder', 'yawn', 'toxic'].includes(id)
  );
  const megaSpForSupport = getMegaFormInfoForItem(species, item);
  const supportEffectiveAbility = megaSpForSupport?.abilities?.[0] || ability;
  const hasSun =
    ability === 'Drought' ||
    ability === 'Orichalcum Pulse' ||
    ability === 'Mega Sol' ||
    supportEffectiveAbility === 'Drought' ||
    supportEffectiveAbility === 'Orichalcum Pulse' ||
    supportEffectiveAbility === 'Mega Sol' ||
    keptIds.has('sunnyday');
  const hasRain = ability === 'Drizzle' || supportEffectiveAbility === 'Drizzle' || keptIds.has('raindance');
  const hasSand = ability === 'Sand Stream' || supportEffectiveAbility === 'Sand Stream' || keptIds.has('sandstorm');
  const hasSnow = ability === 'Snow Warning' || supportEffectiveAbility === 'Snow Warning' || keptIds.has('snowscape');

  const candidates = [];
  for (const moveId of legalMoveIds) {
    if (keptIds.has(moveId) || ANY_PROTECT_MOVE_IDS.has(moveId)) continue;
    const baseScore = DOUBLES_SUPPORT_FOURTH_MOVE_SCORES.get(moveId);
    if (!baseScore) continue;

    const mv = Dex.moves.get(moveId);
    if (!mv || !mv.exists || mv.isNonstandard || mv.isZ || mv.isMax) continue;
    if (
      !isMoveCoherentForAutoSet(moveId, {
        species,
        format: 'doubles',
        attackBias,
        existingMoves: keptMoves,
        item,
        ability,
        nature,
      })
    ) {
      continue;
    }

    if (moveId === 'trickroom' && (nat?.plus === 'spe' || ((sp.baseStats?.spe || 0) > 85 && hasHighSpeEv))) {
      continue;
    }
    if (hasSun && ['raindance', 'sandstorm', 'snowscape'].includes(moveId)) continue;
    if (hasRain && ['sunnyday', 'sandstorm', 'snowscape'].includes(moveId)) continue;
    if (hasSand && ['sunnyday', 'raindance', 'snowscape'].includes(moveId)) continue;
    if (hasSnow && ['sunnyday', 'raindance', 'sandstorm'].includes(moveId)) continue;

    const testMoves = safeMoves.map((m, idx) => (idx === protectIdx ? mv.name : m));
    if (
      auditPvESetCoherence({
        species,
        format: 'doubles',
        item,
        ability,
        nature,
        moves: testMoves,
      }).length > 0
    ) {
      continue;
    }

    let score = baseScore;
    if (keptIds.has('reflect') && moveId === 'lightscreen') score += 16;
    if (keptIds.has('lightscreen') && moveId === 'reflect') score += 16;
    if (keptIds.has('icywind') && moveId === 'electroweb') score -= 18;
    if (keptIds.has('electroweb') && moveId === 'icywind') score -= 18;
    if (keptIds.has('followme') && moveId === 'ragepowder') score -= 16;
    if (keptIds.has('ragepowder') && moveId === 'followme') score -= 16;
    if (hasNonVolatileStatus && ['willowisp', 'thunderwave', 'nuzzle', 'glare', 'spore', 'sleeppowder', 'yawn'].includes(moveId)) {
      score -= 14;
    }

    candidates.push({ name: mv.name, score });
  }

  if (candidates.length === 0) return safeMoves;
  candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const nextMoves = safeMoves.slice();
  nextMoves[protectIdx] = candidates[0].name;
  return nextMoves;
}

function injectDoublesProtectIntoMoves({
  species,
  item = '',
  ability = '',
  nature = '',
  moves = [],
  legalMoveIds = [],
}) {
  const safeMoves = Array.isArray(moves) ? moves.slice(0, 4) : [];
  if (safeMoves.length === 0) return safeMoves;
  if (safeMoves.some((mv) => TRUE_PROTECT_MOVE_IDS.has(Dex.toID(mv)))) return safeMoves;

  const legalSet = legalMoveIds instanceof Set ? legalMoveIds : new Set(legalMoveIds || []);
  const protectName = legalSet.has('protect')
    ? 'Protect'
    : legalSet.has('detect')
      ? 'Detect'
      : null;
  if (!protectName) return safeMoves;

  const sp = Dex.species.get(species || '');
  const megaSp = getMegaFormInfoForItem(species, item);
  const effectiveSp = megaSp || sp;
  const effectiveAbility = megaSp?.abilities?.[0] || ability;
  const types = Array.isArray(effectiveSp?.types) ? effectiveSp.types : [];
  const hasWeatherAbility = [
    'Drought',
    'Drizzle',
    'Sand Stream',
    'Snow Warning',
    'Orichalcum Pulse',
    'Mega Sol',
  ].includes(effectiveAbility) || [
    'Drought',
    'Drizzle',
    'Sand Stream',
    'Snow Warning',
    'Orichalcum Pulse',
    'Mega Sol',
  ].includes(ability);
  const hasAteAbility = ATE_ABILITIES.has(effectiveAbility) || ATE_ABILITIES.has(ability);
  const moveObjs = safeMoves.map((m) => Dex.moves.get(m));

  const stabAttackCountByType = new Map();
  for (const mv of moveObjs) {
    if (!mv || !mv.exists || mv.category === 'Status') continue;
    const isAteStab = hasAteAbility && mv.type === 'Normal';
    if (types.includes(mv.type) || isAteStab) {
      const key = isAteStab ? 'ate-stab' : mv.type;
      stabAttackCountByType.set(key, (stabAttackCountByType.get(key) || 0) + 1);
    }
  }

  let bestSlotIdx = -1;
  let lowestKeepValue = Infinity;

  for (let i = 0; i < safeMoves.length; i++) {
    const candidateMoves = safeMoves.map((m, idx) => (idx === i ? protectName : m));
    if (
      auditPvESetCoherence({
        species,
        format: 'doubles',
        item,
        ability,
        nature,
        moves: candidateMoves,
      }).length > 0
    ) {
      continue;
    }

    const mv = moveObjs[i];
    let keepValue = 50;
    if (!mv || !mv.exists) {
      keepValue = -10;
    } else if (DOUBLES_LOW_PRIORITY_HAZARD_OR_FILLER_IDS.has(mv.id)) {
      keepValue = 12;
    } else if (mv.id === 'fakeout') {
      keepValue = 108;
    } else if (mv.id === 'weatherball' && hasWeatherAbility) {
      keepValue = 84;
    } else if (DOUBLES_MAJOR_STATUS_OR_CONTROL_IDS.has(mv.id)) {
      keepValue = 78;
    } else if (mv.category === 'Status') {
      keepValue = 46;
    } else {
      const isAteStab = hasAteAbility && mv.type === 'Normal';
      const isStab = types.includes(mv.type) || isAteStab;
      const isPriority = mv.priority > 0;
      const isPivot = ['uturn', 'voltswitch', 'flipturn', 'partingshot'].includes(mv.id);
      if (isStab) {
        const stabKey = isAteStab ? 'ate-stab' : mv.type;
        const sameTypeCount = stabAttackCountByType.get(stabKey) || 1;
        if (sameTypeCount === 1) {
          keepValue = 92 + Math.min(28, (mv.basePower || 60) / 4);
        } else {
          // 2+ STABs do mesmo tipo: preserva prioridade/pivô/mais forte e sacrifica o redundante
          keepValue = isPriority || isPivot
            ? 84
            : 34 + Math.min(24, (mv.basePower || 60) / 5);
        }
      } else if (isPriority) {
        keepValue = 72;
      } else if (DOUBLES_HIGH_VALUE_UTILITY_ATTACK_IDS.has(mv.id)) {
        keepValue = 62;
      } else {
        keepValue = 40 + Math.min(20, (mv.basePower || 60) / 6);
        if (mv.target === 'allAdjacent') keepValue -= 8;
      }
    }

    // Desempate favorece preservar golpes iniciais e substituir slots posteriores
    const effectiveKeepValue = keepValue - i * 1.5;
    if (effectiveKeepValue < lowestKeepValue) {
      lowestKeepValue = effectiveKeepValue;
      bestSlotIdx = i;
    }
  }

  if (bestSlotIdx < 0) return safeMoves;
  const nextMoves = safeMoves.slice();
  nextMoves[bestSlotIdx] = protectName;
  return nextMoves;
}

/**
 * Aplica as regras oficiais de Protect para Singles e Doubles em qualquer set PvE:
 * - IA (`forbidProtect: true`) ou itens `Choice Specs`/`Choice Scarf`/`Choice Band`/`Assault Vest`: nunca usam Protect.
 * - Doubles (`!forbidProtect` e item != Choice/Assault Vest):
 *   - `role === 'support'`: prefere um 4º golpe de suporte/utilidade no lugar de Protect.
 *   - Demais papéis (`physical`, `special`, `bulky`): garante `Protect` (ou `Detect`), caso a espécie aprenda.
 * - Singles (`!forbidProtect`): mantém Protect apenas em casos muito específicos (`isSpecificSinglesProtectBuild`).
 */
export function enforceFormatProtectAndSupportMoves({
  species,
  role = 'physical',
  format = 'singles',
  item = '',
  ability = '',
  nature = '',
  evs = '',
  moves = [],
  legalMoveIds = [],
  forbidProtect = false,
} = {}) {
  const safeMoves = Array.isArray(moves) ? moves.slice(0, 4) : [];
  const safeItem = String(item || '').trim();
  const normalizedFormat = format === 'doubles' ? 'doubles' : 'singles';

  if (forbidProtect) {
    return stripProtectMovesCoherently({
      species,
      format: normalizedFormat,
      item: safeItem,
      ability,
      nature,
      evs,
      moves: safeMoves,
      legalMoveIds,
      stripIds: ANY_PROTECT_MOVE_IDS,
    });
  }

  if (NO_PROTECT_ITEMS.has(safeItem)) {
    return stripProtectMovesCoherently({
      species,
      format: normalizedFormat,
      item: safeItem,
      ability,
      nature,
      evs,
      moves: safeMoves,
      legalMoveIds,
      stripIds: TRUE_PROTECT_MOVE_IDS,
    });
  }

  if (normalizedFormat === 'singles') {
    const hasProtect = safeMoves.some((mv) => TRUE_PROTECT_MOVE_IDS.has(Dex.toID(mv)));
    if (!hasProtect) return safeMoves;
    if (isSpecificSinglesProtectBuild({ species, role, ability, item: safeItem, moves: safeMoves })) {
      return safeMoves;
    }
    return stripProtectMovesCoherently({
      species,
      format: 'singles',
      item: safeItem,
      ability,
      nature,
      evs,
      moves: safeMoves,
      legalMoveIds,
      stripIds: TRUE_PROTECT_MOVE_IDS,
    });
  }

  if (role === 'support') {
    return pickDoublesFourthSupportMove({
      species,
      item: safeItem,
      ability,
      nature,
      evs,
      moves: safeMoves,
      legalMoveIds,
    });
  }

  return injectDoublesProtectIntoMoves({
    species,
    item: safeItem,
    ability,
    nature,
    moves: safeMoves,
    legalMoveIds,
  });
}
