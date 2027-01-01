export type PvEFormat = 'singles' | 'doubles';
export type PvEDifficulty = 'tactical' | 'advanced' | 'master';
export type PvEMode = 'daily' | 'tower';
export type PvETowerMode = 'classic' | 'augments';
export type PvEAugmentTier = 'silver' | 'gold' | 'prismatic';
export type PvEAugmentCategory = 'economy' | 'team' | 'risk';
export type PvETeamSource = 'rental' | 'own';
export type PvERoguelikeRole = 'physical' | 'special' | 'bulky' | 'support';
export type PvEEvKitId =
  | 'physical_fast'
  | 'physical_bulky'
  | 'physical_def'
  | 'special_fast'
  | 'special_bulky'
  | 'special_spd'
  | 'defensive_physical'
  | 'defensive_special'
  | 'defensive_mixed'
  | 'support_fast';
export type PvERoguelikePhase =
  | 'drafting_starter'
  | 'augment_draft'
  | 'ready'
  | 'event_choice'
  | 'reward_draft'
  | 'defeated'
  | 'victory';

export interface PvEPokemonPreview {
  species: string;
  speciesId: string;
  spriteId?: string;
  dexNum: number;
  types: string[];
  item: string | null;
  ability: string | null;
  teraType: string | null;
  moves: string[];
  movesMeta?: PvEMoveMeta[];
  nature?: string | null;
  naturePlus?: PvEStatKey | null;
  natureMinus?: PvEStatKey | null;
  evs?: string | null;
  evsMap?: PvEStatMap;
  stats?: PvEStatMap;
  statsLevel?: number;
  bst?: number;
  isMegaHolder?: boolean;
  megaFormSpecies?: string | null;
}

export interface PvEDailyRentalOption {
  id: string;
  index: number;
  name: string;
  preview: PvEPokemonPreview[];
}

export interface PvEProfile {
  userId: string;
  currentStreak: number;
  bestStreak: number;
  lastDailyWinDate: string | null;
  unlockedTowerFloor: number;
  bestTowerFloor: number;
  totalWins: number;
  totalBattles: number;
  updatedAt: string;
}

export interface PvEDailyChallenge {
  dateKey: string;
  challengeId: string;
  title: string;
  subtitle: string;
  format: PvEFormat;
  formatLabel: string;
  difficulty: PvEDifficulty;
  difficultyLabel: string;
  opponentName: string;
  opponentTitle: string;
  archetype: string;
  briefing: string;
  rulesSummary: string[];
  themeId?: string | null;
  themeLabel?: string | null;
  maxRankedAttempts: number;
  opponentPreview: PvEPokemonPreview[];
  rentalTeamName: string;
  rentalPreview: PvEPokemonPreview[];
  rentalOptions: PvEDailyRentalOption[];
}

export interface PvEDailyEntry {
  userId: string;
  dateKey: string;
  attemptsUsed: number;
  completed: boolean;
  bestScore?: number;
  bestTurns: number | null;
  bestRemainingPokemon: number | null;
  updatedAt: string | null;
}

export interface PvELeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  isSelf: boolean;
  completed: boolean;
  attemptsUsed: number;
  bestTurns: number | null;
  bestRemainingPokemon: number | null;
  currentStreak: number;
  bestStreak: number;
  bestTowerFloor: number;
  status: 'completed' | 'attempted' | 'pending';
}

export interface PvETowerSector {
  id: string;
  name: string;
  floorsRange: [number, number];
  difficulty: PvEDifficulty;
  description: string;
}

export type PvEStatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export type PvEStatMap = Record<PvEStatKey, number>;

export interface PvEMoveMeta {
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status' | string;
  basePower: number;
  accuracy: number | null;
  priority: number;
}

export interface PvERoguelikeMemberPreview extends PvEPokemonPreview {
  lineId: string;
  role: PvERoguelikeRole;
  evKitId?: PvEEvKitId;
  evKitLabel?: string;
  freeEvSwapUsed?: boolean;
  stageIndex: number;
  maxStageIndex: number;
  isFinalStage: boolean;
  branchId?: string | null;
  setIndex?: number;
  setLabel?: string;
  level?: number;
  battlesWon: number;
  nextEvolutionSpecies: string | null;
  nextEvolutionIsBranched?: boolean;
  battlesUntilEvolution: number | null;
  nature?: string;
  naturePlus?: Exclude<PvEStatKey, 'hp'> | null;
  natureMinus?: Exclude<PvEStatKey, 'hp'> | null;
  evs?: string;
  evsMap?: PvEStatMap;
  ivsMap?: PvEStatMap;
  statsLevel?: number;
  stats?: PvEStatMap;
  baseStats?: PvEStatMap;
  bst?: number;
  megaForm?: {
    species: string;
    types: string[];
    ability: string;
    baseStats: PvEStatMap;
    bst: number;
    stats: PvEStatMap;
  } | null;
  movesMeta?: PvEMoveMeta[];
}

export interface PvERoguelikeChoice {
  choiceId: string;
  lineId: string;
  stageIndex: number;
  branchId?: string | null;
  setIndex?: number;
  levelOffset?: number;
  preview: PvERoguelikeMemberPreview;
}

export interface PvEEvolutionEvent {
  lineId: string;
  fromSpecies: string;
  toSpecies: string;
}

export interface PvEPendingBranchEvolutionOption {
  branchId: string;
  preview: PvERoguelikeMemberPreview;
  freeSignatureMoves?: string[];
}

export interface PvEPendingBranchEvolution {
  partyIndex: number;
  lineId: string;
  fromSpecies: string;
  fromSpriteId?: string;
  fromDexNum: number;
  targetStageIndex: number;
  isBranched?: boolean;
  autoTriggeredByFloor7?: boolean;
  options: PvEPendingBranchEvolutionOption[];
}

export interface PvEPendingSignatureMoveOption {
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status' | string;
  basePower: number;
  accuracy: number;
  priority: number;
  shortDesc: string;
  isFinalExclusive?: boolean;
}

export interface PvEPendingSignatureMove {
  partyIndex: number;
  lineId: string;
  species: string;
  spriteId?: string;
  dexNum: number;
  fromSpecies?: string | null;
  moves: PvEPendingSignatureMoveOption[];
}

export interface PvETowerAugment {
  id: string;
  name: string;
  tier: PvEAugmentTier;
  tierLabel: string;
  category: PvEAugmentCategory;
  categoryLabel: string;
  icon: string;
  summary: string;
  description: string;
  drawback: string | null;
  chosenFloor: number | null;
}

export interface PvEBossAugment {
  id: string;
  floor: number;
  name: string;
  icon: string;
  summary: string;
  description: string;
}

export interface PvEPendingAugmentDraft {
  floor: number;
  pickIndex: number;
  totalPicks: number;
  tier: PvEAugmentTier;
  tierLabel: string;
  options: PvETowerAugment[];
  rerolledSlots: boolean[];
  upcomingBossName: string | null;
  upcomingBossAugment: PvEBossAugment | null;
}

export interface PvEAugmentModifiers {
  shopDiscountPct: number;
  coinsBonusPct: number;
  interestRatePct: number;
  interestMaxCoins: number;
  playerLevelBonus: number;
  enemyLevelBonus: number;
  milestoneBossExtraLevelBonus: number;
  recruitCount: number;
  freeRecruitRerollsRemaining: number;
  recruitBlocked: boolean;
  recruitBlockedBy: string | null;
  itemShopBlocked: boolean;
  itemShopBlockedBy: string | null;
  forceFinalEvolutionFloor: number;
  coinPenaltyFloorsLeft: number;
}

export interface PvETowerShopItemOption {
  name: string;
  category: string;
  description: string;
  requiresNotFullyEvolved?: boolean;
  purchased?: boolean;
}

export interface PvETowerShopMoveOption {
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status' | string;
  basePower: number;
  accuracy: number;
  priority: number;
  shortDesc: string;
  isEvolutionMove?: boolean;
}

export interface PvETowerShopAbilityOption {
  name: string;
  slot: string;
  isHidden: boolean;
  shortDesc: string;
}

export type PvEEnemyTier = 'easy' | 'normal' | 'hard' | 'milestone';

export type PvEShopDivision = 'items' | 'moves' | 'abilities';

export interface PvETowerEnemyKeySprite {
  species: string;
  spriteId?: string;
  dexNum: number;
}

export type PvETowerNodeKind = 'standard' | 'elite' | 'workshop' | 'event' | 'milestone';

export type PvETowerEventDebuffType =
  | 'block_extra_route'
  | 'shop_price_markup'
  | 'skip_recruit'
  | 'no_rerolls'
  | 'lock_item_shop'
  | 'limit_shop_one'
  | 'coin_penalty_next';

export interface PvETowerActiveEventDebuff {
  type: PvETowerEventDebuffType;
  label: string;
  targetFloor: number;
  scope?: 'shop_stop' | 'next_floor';
  sourceEventTitle?: string;
  sourceOptionLabel?: string;
}

export interface PvETowerEventOption {
  id: string;
  label: string;
  detail: string;
  buffLabel: string;
  debuffLabel: string;
  debuffType: PvETowerEventDebuffType;
  coinCost: number;
  coinReward: number;
  grantRandomItems: number;
  grantShopRerolls?: number;
  grantFreeEvSwaps?: number;
  grantFreeNatureSwaps?: number;
  openMegaEvent: boolean;
  evoTrainingDelta: number;
  rewardDivision: PvEShopDivision | null;
  riskTag: string;
}

export interface PvETowerEventData {
  id: string;
  title: string;
  subtitle: string;
  hidden?: boolean;
  options: PvETowerEventOption[];
}

export interface PvETowerPendingEvent {
  floor: number;
  laneIndex: number;
  division: PvEShopDivision;
  tier: PvEEnemyTier;
  eventData: PvETowerEventData;
}

export interface PvETowerWorkshopData {
  title: string;
  subtitle: string;
  bonusCoins: number;
  bonusShopRerolls?: number;
  freeDivision: PvEShopDivision;
  freeDivisionLabel: string;
  opensSpecialShop: boolean;
  perks: string[];
}

export interface PvETowerEnemyOption {
  tier: PvEEnemyTier;
  laneIndex?: number;
  visualOrder?: number;
  xSlot?: number;
  xJitter?: number;
  nodeKind?: PvETowerNodeKind;
  isNonBattle?: boolean;
  workshopData?: PvETowerWorkshopData | null;
  eventData?: PvETowerEventData | null;
  reachable?: boolean;
  label: string;
  rewardShopDivision: PvEShopDivision;
  rewardShopLabel: string;
  modifierId?: string | null;
  gainLabel?: string;
  limitationLabel?: string;
  nextLanes?: number[];
  nextDivisions?: PvEShopDivision[];
  trainerName: string;
  trainerTitle: string;
  specialty: string;
  dominantType: string;
  dominantTypeLabel: string;
  keySprites: PvETowerEnemyKeySprite[];
  hasMegaAce?: boolean;
  megaAce?: {
    species: string;
    megaFormSpecies: string;
    stoneName: string;
  } | null;
  teamSize: number;
  rewardMultiplier: number;
  estimatedCoins: number;
  difficulty: PvEDifficulty;
  difficultyLabel: string;
  difficultyNote: string;
  isMilestone: boolean;
  bossAugment?: PvEBossAugment | null;
}

export interface PvETowerRouteHistoryEntry {
  floor: number;
  tier: PvEEnemyTier;
  laneIndex?: number | null;
  nodeKind?: PvETowerNodeKind;
  bossName: string;
  dominantType: string | null;
  coinsEarned: number;
  shopDivision: PvEShopDivision | null;
  gainLabel?: string;
  limitationLabel?: string;
}

export interface PvETowerMapLane {
  laneIndex: number;
  visualOrder?: number;
  xSlot?: number;
  xJitter?: number;
  nodeKind?: PvETowerNodeKind;
  division: PvEShopDivision;
  label: string;
  tier: PvEEnemyTier;
  modifierId?: string | null;
  gainLabel: string;
  limitationLabel: string;
  nextLanes: number[];
  nextDivisions?: PvEShopDivision[];
  reachable: boolean;
  selected: boolean;
  cleared: boolean;
}

export interface PvETowerMapNode {
  floor: number;
  sectorId: string;
  sectorName: string;
  isMilestone: boolean;
  hasAugment: boolean;
  state: 'cleared' | 'current' | 'upcoming';
  historyEntry: PvETowerRouteHistoryEntry | null;
  lanes?: PvETowerMapLane[];
}

export interface PvETowerMegaStoneOption {
  name: string;
  category: string;
  isMegaStone?: boolean;
  isSignatureItem?: boolean;
  isRegularShopItem?: boolean;
  requiresNotFullyEvolved?: boolean;
  strictSpeciesLock?: boolean;
  signatureTargetSpecies?: string[];
  signatureMatchSpecies?: string;
  cost?: number;
  baseCost?: number;
  megaTargetSpecies?: string;
  megaFormSpecies?: string;
  megaTypes?: string[];
  megaAbility?: string;
  megaDexNum?: number;
  megaSpriteId?: string;
  description: string;
  purchased?: boolean;
  matchingPartyIndices: number[];
  readyPartyIndices: number[];
}

export interface PvETowerMegaEvent {
  active: boolean;
  isMilestoneSpecial?: boolean;
  isThreeTurnSpecial?: boolean;
  title: string;
  subtitle: string;
  cost: number;
  baseCost?: number;
  signatureCost?: number;
  itemCost?: number;
  baseItemCost?: number;
  items: PvETowerMegaStoneOption[];
}

export type PvETowerSpecialEventType =
  | 'evolution_altar'
  | 'hidden_ability_mentor'
  | 'mystery_trade'
  | 'risk_pact'
  | 'item_forge';

export interface PvETowerSpecialEventEvolutionTarget {
  partyIndex: number;
  species: string;
  spriteId: string;
  dexNum: number;
  currentBattles: number;
  requiredBattles: number;
  boostedBattles: number;
  willUnlockNow: boolean;
  nextSpeciesNames: string[];
}

export interface PvETowerSpecialEventHiddenAbilityTarget {
  partyIndex: number;
  species: string;
  spriteId: string;
  dexNum: number;
  currentAbility: string;
  hiddenAbility: string;
  hiddenDesc: string;
}

export interface PvETowerSpecialEventPactOption {
  id: string;
  title: string;
  rewardLabel: string;
  rewardDetail: string;
  penaltyLabel: string;
  debuffType: string;
  debuffScope: string;
  debuffTargetFloor: number;
  coinsGain: number;
  itemGain: string | null;
  evoBoostAll: number;
}

export interface PvETowerSpecialEventForgeSource {
  id: string;
  source: 'bag' | 'party';
  bagIndex: number | null;
  partyIndex: number | null;
  itemName: string;
  category: string;
  ownerLabel: string;
}

export interface PvETowerSpecialEventForgeOutput {
  name: string;
  category: string;
  description: string;
  isMegaStone?: boolean;
}

export interface PvETowerSpecialEventTradeResult {
  sentSpecies: string;
  receivedSpecies: string;
  receivedSpriteId: string;
  receivedDexNum: number;
  receivedAbility: string;
  receivedItem: string;
}

export interface PvETowerSpecialEvent {
  active: boolean;
  type: PvETowerSpecialEventType;
  title: string;
  subtitle: string;
  badge: string;
  cost: number;
  baseCost: number;
  normalAbilityCost?: number;
  available: boolean;
  resolved: boolean;
  resolvedSummary: string | null;
  tradeResult: PvETowerSpecialEventTradeResult | null;
  evolutionTargets: PvETowerSpecialEventEvolutionTarget[];
  hiddenAbilityTargets: PvETowerSpecialEventHiddenAbilityTarget[];
  pacts: PvETowerSpecialEventPactOption[];
  forgeSources: PvETowerSpecialEventForgeSource[];
  forgeOutputs: PvETowerSpecialEventForgeOutput[];
}

export interface PvETowerShopState {
  available: boolean;
  chosenDivision?: PvEShopDivision | null;
  routeFreeRewardClaimed?: boolean;
  bonusDivision?: PvEShopDivision | null;
  costs: {
    itemSwap: number;
    moveSwap: number;
    abilitySwap?: number;
    megaStone?: number;
    signatureItem?: number;
    natureSwap?: number;
    evKitSwap?: number;
    baseItemSwap?: number;
    baseMoveSwap?: number;
    baseAbilitySwap?: number;
    baseMegaStone?: number;
    baseSignatureItem?: number;
    baseNatureSwap?: number;
    baseEvKitSwap?: number;
  };
  items: PvETowerShopItemOption[];
  itemPurchasedThisFloor?: boolean;
  itemPurchasesUsed?: number;
  itemPurchasesRemaining?: number;
  maxItemPurchasesPerFloor?: number;
  movePurchasedThisFloor?: boolean;
  movePurchasesUsed?: number;
  movePurchasesRemaining?: number;
  maxMovePurchasesPerFloor?: number;
  abilityPurchasedThisFloor?: boolean;
  abilityPurchasesUsed?: number;
  abilityPurchasesRemaining?: number;
  maxAbilityPurchasesPerFloor?: number;
  megaEvent?: PvETowerMegaEvent | null;
  specialEvent?: PvETowerSpecialEvent | null;
  stockSize?: number;
  freeShopRerollsRemaining?: number;
  bonusShopRerolls?: number;
  itemShopRerollsUsed?: number;
  itemShopRerollCost?: number;
  itemShopNextPaidCost?: number;
  specialShopRerollsUsed?: number;
  specialShopRerollCost?: number;
  specialShopNextPaidCost?: number;
  freeAnyShopRemaining?: number;
  freeMoveSwapRemaining?: number;
  freeItemSwapRemaining?: number;
  freeNatureSwaps?: number;
  freeEvSwaps?: number;
  itemShopBlocked?: boolean;
  itemShopBlockedBy?: string | null;
  recruitBlocked?: boolean;
  recruitBlockedBy?: string | null;
  rerollsBlockedByEvent?: boolean;
  moveOptionsByPartyIndex: PvETowerShopMoveOption[][];
  abilityOptionsByPartyIndex?: PvETowerShopAbilityOption[][];
}

export interface PvERoguelikeBoss {
  floor: number;
  sectorId: string;
  sectorName: string;
  isMilestone: boolean;
  difficulty: PvEDifficulty;
  difficultyLabel: string;
  bossName: string;
  bossTitle: string;
  teamSize: number;
  preview: PvERoguelikeMemberPreview[];
  bossAugment?: PvEBossAugment | null;
}

export interface PvEWeeklyTowerInfo {
  weekKey: string;
  year: number;
  weekNumber: number;
  themeName: string;
  singlesThemeName?: string;
  doublesThemeName?: string;
  dateRangeLabel: string;
  resetLabel: string;
}

export interface PvETowerSavePartyMember {
  species: string;
  spriteId?: string;
  dexNum: number;
}

export interface PvETowerSaveSummary {
  runId: string;
  dateKey: string;
  dateLabel: string;
  isToday: boolean;
  themeName: string;
  format: PvEFormat;
  formatLabel: string;
  towerMode?: PvETowerMode;
  activeAugmentsCount?: number;
  phase: PvERoguelikePhase;
  currentFloor: number;
  totalFloors: number;
  floorsCleared: number;
  coins: number;
  party: PvETowerSavePartyMember[];
  isActive: boolean;
  startedAt: string | null;
  updatedAt: string | null;
}

export interface PvETowerFloorRewardModifiers {
  modifierId?: string | null;
  gainLabel?: string;
  limitationLabel?: string;
  laneIndex?: number | null;
  coinsMultiplier?: number;
  flatBonusCoins?: number;
  recruitCountDelta?: number;
  freeShopRerollsBonus?: number;
  freeRecruitRerollsBonus?: number;
  shopDiscountBonusPct?: number;
  forceMegaEvent?: boolean;
}

export type PvETowerRewardStep = 'time' | 'loja' | 'moves' | 'abilities' | 'items';

export interface PvERoguelikeRun {
  runId: string;
  dateKey?: string;
  dateLabel?: string;
  themeName?: string;
  isToday?: boolean;
  weekKey?: string;
  towerMode?: PvETowerMode;
  format: PvEFormat;
  formatLabel: string;
  phase: PvERoguelikePhase;
  currentFloor: number;
  totalFloors: number;
  floorsCleared: number;
  coins?: number;
  lastCoinsEarned?: number;
  freeNatureSwaps?: number;
  freeEvSwaps?: number;
  starterTarget: number;
  starterPoolSize?: number;
  starterRerollsUsed?: number;
  starterRerollsRemaining?: number;
  party: PvERoguelikeMemberPreview[];
  itemInventory?: string[];
  maxInventorySlots?: number;
  currentFloorRewardModifiers?: PvETowerFloorRewardModifiers | null;
  rewardStepsDone?: PvETowerRewardStep[];
  rewardStepsSkipped?: PvETowerRewardStep[];
  pendingChoices: PvERoguelikeChoice[];
  pendingBranchEvolutions?: PvEPendingBranchEvolution[];
  pendingSignatureMoves?: PvEPendingSignatureMove[];
  lastEvolutions: PvEEvolutionEvent[];
  activeAugments?: PvETowerAugment[];
  pendingAugmentDraft?: PvEPendingAugmentDraft | null;
  lastAugmentNotice?: string | null;
  augmentModifiers?: PvEAugmentModifiers | null;
  shop?: PvETowerShopState;
  selectedEnemyTier?: PvEEnemyTier | null;
  selectedLaneIndex?: number | null;
  selectedShopDivision?: PvEShopDivision | null;
  chosenShopDivision?: PvEShopDivision | null;
  routeFreeRewardClaimed?: boolean;
  bonusShopDivision?: PvEShopDivision | null;
  lastSpecialNodeNotice?: string | null;
  pendingEvent?: PvETowerPendingEvent | null;
  activeEventDebuffs?: PvETowerActiveEventDebuff[];
  routeHistory?: PvETowerRouteHistoryEntry[];
  mapNodes?: PvETowerMapNode[];
  enemyOptions?: PvETowerEnemyOption[];
  currentBoss: PvERoguelikeBoss | null;
  startedAt: string | null;
  updatedAt: string | null;
}

export interface PvEDailyFormatBundle {
  challenge: PvEDailyChallenge;
  todayEntry: PvEDailyEntry;
  friendsLeaderboard: PvELeaderboardRow[];
}

export interface PvEOverviewResponse {
  todayDateKey: string;
  profile: PvEProfile;
  dailyChallenge: PvEDailyChallenge;
  todayEntry: PvEDailyEntry;
  friendsLeaderboard: PvELeaderboardRow[];
  dailyByFormat?: Record<PvEFormat, PvEDailyFormatBundle>;
  tower: {
    sectors: PvETowerSector[];
    bestFloor: number;
    totalFloors: number;
    weekly?: PvEWeeklyTowerInfo;
    activeRun: PvERoguelikeRun | null;
    savedRuns?: PvETowerSaveSummary[];
    maxSaves?: number;
  };
}

export interface PvEActiveSession {
  sessionId: string;
  battleRoomId: string;
  battleUrl: string;
  mode: PvEMode;
  title: string;
  format: PvEFormat;
  formatLabel: string;
  difficulty: PvEDifficulty;
  difficultyLabel: string;
  playerAName: string;
  playerBName: string;
  opponentTitle: string;
  teamSource: PvETeamSource;
  teamName: string;
  floorNumber: number | null;
  isRankedAttempt: boolean;
}

export interface PvEResultSummary {
  sessionId: string;
  mode: PvEMode;
  title: string;
  playerWon: boolean;
  winnerName: string | null;
  turns: number;
  playerRemaining: number;
  aiRemaining: number;
  teamSource: PvETeamSource;
  teamName: string;
  difficulty: PvEDifficulty;
  difficultyLabel: string;
  streak: {
    previousStreak: number;
    currentStreak: number;
    bestStreak: number;
    incremented: boolean;
  };
  tower: {
    floorNumber: number;
    clearedNow: boolean;
    unlockedNextFloor: number | null;
    bestFloor: number;
    isMilestoneCleared: boolean;
    towerCompleted: boolean;
    evolutions: PvEEvolutionEvent[];
    coinsEarned?: number;
    chosenShopDivision?: PvEShopDivision | null;
    pendingBranchEvolutionsCount?: number;
    needsRewardDraft: boolean;
    runEnded: boolean;
  } | null;
}
