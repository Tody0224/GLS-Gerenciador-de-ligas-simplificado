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
  if (mv.id === 'weatherball' && !['Drought', 'Drizzle', 'Sand Stream', 'Snow Warning', 'Orichalcum Pulse'].includes(ability)) {
    return false;
  }

  // Bloqueia golpe físico em atacante -Atk ou especial em atacante -SpA (exceto utilidade)
  if (mv.category === 'Physical' && !NON_ATK_PHYSICAL_MOVES.has(mv.id)) {
    if (attackBias === 'Special' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'mortalspin', 'feint'].includes(mv.id)) {
      return false;
    }
    if (nat?.minus === 'atk' && !['fakeout', 'uturn', 'knockoff', 'rapidspin', 'mortalspin'].includes(mv.id)) {
      return false;
    }
  }
  if (mv.category === 'Special') {
    if (attackBias === 'Physical' && !['icywind', 'snarl', 'electroweb', 'acidspray', 'strugglebug', 'voltswitch'].includes(mv.id)) {
      return false;
    }
    if (nat?.minus === 'spa' && !['icywind', 'snarl', 'electroweb', 'acidspray'].includes(mv.id)) {
      return false;
    }
  }

  // Impede golpe que exija tipo específico ou espécie específica
  const sp = Dex.species.get(species || '');
  if (mv.id === 'aurawheel' && sp?.name !== 'Morpeko') return false;

  return true;
}

/**
 * Verifica se um item é 100% compatível com a espécie, habilidade e golpes do Pokémon.
 */
export function isItemCompatibleWithSet(itemName, { species, ability = '', moves = [] } = {}) {
  const item = String(itemName || '').trim();
  if (!item) return true;

  const sp = Dex.species.get(species || '');
  const moveObjs = (moves || []).map((m) => Dex.moves.get(m)).filter((m) => m && m.exists);
  const moveIds = new Set(moveObjs.map((m) => m.id));
  const hasStatus = moveObjs.some((m) => m.category === 'Status');
  const hasBerry = isBerryItem(item);
  const hasConsumable = isConsumableItem(item);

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
  const hasSun = ability === 'Drought' || ability === 'Orichalcum Pulse' || moveIds.has('sunnyday');
  if ((moveIds.has('solarbeam') || moveIds.has('solarblade')) && !hasSun && item !== 'Power Herb') {
    return false;
  }
  const hasRain = ability === 'Drizzle' || moveIds.has('raindance');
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

  const hasSun = ability === 'Drought' || ability === 'Orichalcum Pulse' || moveIds.has('sunnyday');
  const hasRain = ability === 'Drizzle' || moveIds.has('raindance');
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
  if (moveIds.has('auroraveil') && !['Snow Warning', 'Hail'].includes(ability) && !moveIds.has('snowscape')) {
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
