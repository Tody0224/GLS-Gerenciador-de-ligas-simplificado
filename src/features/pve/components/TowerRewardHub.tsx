import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Backpack,
  Check,
  CheckCircle2,
  Coins,
  Gift,
  GitBranch,
  GripVertical,
  Package,
  RefreshCw,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  PvEEvKitId,
  PvERoguelikeChoice,
  PvERoguelikeMemberPreview,
  PvERoguelikeRun,
  PvEShopDivision,
  PvEStatMap,
  PvETowerRewardStep,
} from '../../../domain/models/pve';
import {
  computeTowerRewardStepsState,
  getPvESpriteCandidates,
  resolveEvKitDisplay,
  TOWER_REWARD_STEP_ORDER,
  TowerRewardSkipReason,
} from '../../../domain/pveRules';
import {
  BuyTowerShopParams,
  ChooseTowerBranchParams,
  ClaimTowerSignatureMoveParams,
  ManageTowerInventoryParams,
} from '../../../store/usePvEStore';
import {
  EMPTY_TOWER_MOVE_FILTER_STATE,
  TowerMoveSort,
  TowerMoveTagFilterState,
  filterAndSortTowerMoves,
} from '../../../domain/calculators/towerMoveFilter';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TowerSpecialEventPanel } from './TowerSpecialEventPanel';
import { ActiveAugmentsStrip } from './TowerAugmentHud';
import { TowerEvKitManager } from './TowerEvKitManager';
import { TowerMoveFilterBar } from './TowerMoveFilterBar';
import { TowerRunHeader } from './TowerRunHeader';
import { TowerSignatureMoveBanner } from './TowerSignatureMoveBanner';
import { TowerHubTabId, TowerTabDefinition, TowerTabRail } from './TowerTabRail';
import { TowerTeamDrawer } from './TowerTeamDrawer';
import { TowerVisualItemManager } from './TowerVisualItemManager';

interface TowerRewardHubProps {
  run: PvERoguelikeRun;
  savesCount: number;
  maxSaves: number;
  mutatingRun: boolean;
  topBarRightSlot?: React.ReactNode;
  errorBanner?: React.ReactNode;
  onPauseRun: () => void;
  onPickChoice: (params: {
    choiceId?: string;
    choiceIds?: string[];
    replaceIndex?: number;
    skip?: boolean;
    proceed?: boolean;
  }) => void;
  onChooseBranchEvolution: (params: ChooseTowerBranchParams) => void;
  onClaimSignatureMove?: (
    params: ClaimTowerSignatureMoveParams
  ) => Promise<{ ok: boolean; error?: string; learnedMove?: string } | void>;
  onRerollShop: (target?: 'items' | 'special') => Promise<{ ok: boolean; error?: string }>;
  onRerollRecruit: () => Promise<{ ok: boolean; error?: string }>;
  onBuyShop: (
    params: BuyTowerShopParams
  ) => Promise<{
    ok: boolean;
    error?: string;
    storedPreviousItem?: string | null;
    purchasedToBag?: boolean;
    purchasedItem?: string | null;
  }>;
  onResolveSpecialEvent?: (params: {
    partyIndex?: number | null;
    pactId?: string | null;
    forgeSourceIds?: string[] | null;
    targetItemName?: string | null;
  }) => Promise<{ ok: boolean; error?: string; summary?: string }>;
  onSkipRewardStep?: (
    step: PvETowerRewardStep
  ) => Promise<{ ok: boolean; error?: string }>;
  onSwapPartyItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onChangeEvKit?: (
    partyIndex: number,
    evKitId: PvEEvKitId
  ) => Promise<{ ok: boolean; error?: string }>;
  onChangeSp?: (
    partyIndex: number,
    spMap: PvEStatMap
  ) => Promise<{ ok: boolean; error?: string }>;
  onChangeNature?: (
    partyIndex: number,
    nature: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onReorderParty?: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onReorderMoves?: (
    partyIndex: number,
    fromSlotIndex: number,
    toSlotIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onManageInventory?: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string; coinsEarned?: number; soldItem?: string }>;
  selectedPartyIndex?: number;
  onSelectPartyIndex?: (partyIndex: number) => void;
  isTeamDrawerOpen?: boolean;
  onToggleTeamDrawer?: () => void;
  onOpenTeamDrawer?: () => void;
}

const SpriteBox: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
  size?: 'sm' | 'md';
}> = ({ dexNum, species, spriteId, size = 'md' }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, species, spriteId]);

  const url = candidates[step] ?? null;
  const dim = size === 'sm' ? 'w-11 h-11' : 'w-14 h-14';

  return (
    <div
      className={`${dim} shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-1`}
    >
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-[10px] font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

const CompactChoiceCard: React.FC<{
  choice: PvERoguelikeChoice;
  selected?: boolean;
  disabled?: boolean;
  actionLabel: string;
  onSelect: () => void;
}> = ({ choice, selected = false, disabled = false, actionLabel, onSelect }) => {
  const mon: PvERoguelikeMemberPreview = choice.preview;
  const stageLabel = mon.isFinalStage
    ? 'Final'
    : mon.stageIndex === 0
      ? 'Base'
      : 'Intermediário';

  return (
    <div
      className={`border rounded bg-[#0B0E14] p-3.5 flex flex-col justify-between gap-3 transition-colors ${
        selected
          ? 'border-[#38C8E8] bg-[#111923]'
          : 'border-[#28313C] hover:border-[#38C8E8]/55'
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-start gap-2.5">
          <SpriteBox dexNum={mon.dexNum} species={mon.species} spriteId={mon.spriteId} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <div className="font-semibold text-sm text-[#F0F2F5] truncate">{mon.species}</div>
              <span className="text-[10px] font-mono text-[#8793A1] shrink-0">
                Nv. {mon.level ?? 50}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="text-[#38C8E8]">{mon.types.join(' / ')}</span>
              <span className="text-[#4F5D6E]">·</span>
              <span className="text-[#C3CCD6]">{stageLabel}</span>
            </div>
            {(() => {
              const evKit = resolveEvKitDisplay(mon);
              return (
                <span
                  className={`inline-block text-[10px] font-mono px-1.5 py-0.5 rounded border ${evKit.badgeClass}`}
                  title={evKit.evs}
                >
                  {evKit.label}
                </span>
              );
            })()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[10px] border-t border-[#1D2430] pt-2">
          <div className="min-w-0">
            <div className="text-[#6E7C8C] uppercase tracking-[0.05em]">Habilidade</div>
            <div className="font-mono text-[#D7DFE8] truncate">{mon.ability}</div>
          </div>
          <div className="min-w-0">
            <div className="text-[#6E7C8C] uppercase tracking-[0.05em]">Item</div>
            <div className="flex items-center gap-1 font-mono text-[#D7DFE8] min-w-0">
              {mon.item && (
                <ItemSprite
                  name={mon.item}
                  className="w-3.5 h-3.5 object-contain shrink-0"
                  loading="lazy"
                />
              )}
              <span className="truncate">{mon.item || 'Sem item'}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {mon.moves.map((mv) => (
            <div
              key={mv}
              className="px-1.5 py-0.5 rounded bg-[#141A24] border border-[#222B36] text-[10px] font-mono text-[#C3CCD6] truncate"
            >
              {mv}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={onSelect}
        className="w-full min-h-[36px] rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
      >
        {actionLabel}
      </button>
    </div>
  );
};

const SKIP_REASON_SUBTITLE: Record<TowerRewardSkipReason, string> = {
  no_coins: 'Sem moedas',
  closed: 'Fechada',
  limit: 'Limite 3/3',
  blocked: 'Bloqueada',
  unavailable: 'Indisponível',
  manual: 'Pulada',
};

const SKIP_REASON_BADGE: Record<TowerRewardSkipReason, string> = {
  no_coins: 'Pulada auto (sem moedas)',
  closed: 'Fechada neste andar',
  limit: 'Limite 3/3 usado',
  blocked: 'Bloqueada neste andar',
  unavailable: 'Sem itens compatíveis',
  manual: 'Etapa pulada',
};

const REWARD_STEP_LABELS: Record<PvETowerRewardStep, string> = {
  time: 'Recrutamento & Evoluções',
  loja: 'Evento Especial',
  moves: 'Dojo de Golpes',
  abilities: 'Laboratório de Habilidades',
  items: 'Loja de Itens',
};

const StepSkipHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  status: 'pending' | 'done' | 'skipped';
  skipReason?: TowerRewardSkipReason;
  doneLabel?: string;
}> = ({
  icon,
  title,
  description,
  status,
  skipReason,
  doneLabel = 'Etapa concluída',
}) => (
  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#222B36] pb-3.5">
    <div className="space-y-1 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-[#F0F2F5]">
          {icon}
          <span>{title}</span>
        </span>
        {status === 'done' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/50 text-[10px] font-mono font-semibold text-emerald-300">
            <Check className="w-3 h-3" />
            <span>{doneLabel}</span>
          </span>
        )}
        {status === 'skipped' && (
          <span
            data-testid="tower-step-skipped-badge"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#141A23] border border-dashed border-[#3B4859] text-[10px] font-mono text-[#8793A1]"
          >
            <SkipForward className="w-3 h-3" />
            <span>{skipReason ? SKIP_REASON_BADGE[skipReason] : 'Etapa pulada'}</span>
          </span>
        )}
      </div>
      <p className="text-xs text-[#8793A1]">{description}</p>
    </div>
  </div>
);

export const TowerRewardHub: React.FC<TowerRewardHubProps> = ({
  run,
  savesCount,
  maxSaves,
  mutatingRun,
  topBarRightSlot,
  errorBanner,
  onPauseRun,
  onPickChoice,
  onChooseBranchEvolution,
  onClaimSignatureMove,
  onRerollShop,
  onRerollRecruit,
  onBuyShop,
  onResolveSpecialEvent,
  onSkipRewardStep: _onSkipRewardStep,
  onSwapPartyItems,
  onChangeEvKit,
  onChangeSp,
  onChangeNature,
  onReorderParty,
  onReorderMoves,
  onManageInventory,
  selectedPartyIndex,
  onSelectPartyIndex,
  isTeamDrawerOpen = false,
  onToggleTeamDrawer,
  onOpenTeamDrawer,
}) => {
  const rewardHubKey = `${run.runId}:${run.currentFloor}`;
  const [activeTab, setActiveTab] = useState<TowerHubTabId>(() => {
    try {
      const raw = window.localStorage.getItem('gls_tower_reward_tab');
      if (raw) {
        const parsed = JSON.parse(raw) as { key?: string; tab?: TowerHubTabId };
        if (parsed.key === rewardHubKey && parsed.tab) return parsed.tab;
      }
    } catch {
      // ignora erro de armazenamento
    }
    return 'time';
  });
  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        'gls_tower_reward_tab',
        JSON.stringify({ key: rewardHubKey, tab: activeTab })
      );
    } catch {
      // ignora erro de armazenamento
    }
  }, [rewardHubKey, activeTab]);
  const [pendingSwapChoiceId, setPendingSwapChoiceId] = useState<string | null>(null);
  const [pendingCombatModalOpen, setPendingCombatModalOpen] = useState(false);
  const [shopPartyIndex, setShopPartyIndex] = useState(0);
  const [shopTargetBag, setShopTargetBag] = useState(false);
  const [selectedShopItem, setSelectedShopItem] = useState('');
  const [selectedMoveSlot, setSelectedMoveSlot] = useState(0);
  const [dragShopMoveSlot, setDragShopMoveSlot] = useState<number | null>(null);
  const [dragOverShopMoveSlot, setDragOverShopMoveSlot] = useState<number | null>(null);
  const [selectedNewMove, setSelectedNewMove] = useState('');
  const [selectedNewAbility, setSelectedNewAbility] = useState('');
  const [moveFilterState, setMoveFilterState] = useState<TowerMoveTagFilterState>(
    EMPTY_TOWER_MOVE_FILTER_STATE
  );
  const [moveSearchText, setMoveSearchText] = useState('');
  const [moveSortOrder, setMoveSortOrder] = useState<TowerMoveSort>('recommended');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveShopPartyIndex =
    typeof selectedPartyIndex === 'number' ? selectedPartyIndex : shopPartyIndex;

  const selectPartyMember = (idx: number) => {
    setShopPartyIndex(idx);
    onSelectPartyIndex?.(idx);
    setShopTargetBag(false);
    setSelectedShopItem('');
    setSelectedNewMove('');
    setSelectedNewAbility('');
    setSelectedMoveSlot(0);
  };

  useEffect(() => {
    setActiveTab('time');
    setPendingSwapChoiceId(null);
    setPendingCombatModalOpen(false);
    setShopPartyIndex(0);
    setShopTargetBag(false);
    setSelectedShopItem('');
    setSelectedMoveSlot(0);
    setDragShopMoveSlot(null);
    setDragOverShopMoveSlot(null);
    setSelectedNewMove('');
    setSelectedNewAbility('');
    setMoveFilterState(EMPTY_TOWER_MOVE_FILTER_STATE);
    setMoveSearchText('');
    setMoveSortOrder('recommended');
    setNotice(null);
    setError(null);
  }, [run.runId, run.currentFloor]);

  const activeSpecies = run.party[effectiveShopPartyIndex]?.species || '';
  useEffect(() => {
    setSelectedShopItem('');
    setSelectedNewMove('');
    setSelectedNewAbility('');
    setSelectedMoveSlot(0);
    setDragShopMoveSlot(null);
    setDragOverShopMoveSlot(null);
  }, [activeSpecies]);

  const shopItemNamesKey = (run.shop?.items || []).map((it) => it.name).join('|');
  useEffect(() => {
    setSelectedShopItem((prev) => {
      if (!prev) return prev;
      const stillInStock = (run.shop?.items || []).some((it) => it.name === prev);
      return stillInStock ? prev : '';
    });
  }, [shopItemNamesKey, run.shop?.items]);

  const isAugmentsMode = run.towerMode === 'augments';
  const mods = run.augmentModifiers;
  const isRecruitBlocked = Boolean(mods?.recruitBlocked || run.shop?.recruitBlocked);
  const recruitBlockedBy = mods?.recruitBlockedBy || run.shop?.recruitBlockedBy || null;
  const maxPurchasesPerTab = run.shop?.maxItemPurchasesPerFloor ?? 3;
  const activeEventDebuffs = run.activeEventDebuffs || [];
  const forceFinalFloor = mods?.forceFinalEvolutionFloor ?? 9;
  const isPartyFull = run.party.length >= 6;
  const hasPendingRecruitment = run.pendingChoices.length > 0 && !isRecruitBlocked;
  const selectedChoice = run.pendingChoices.find((c) => c.choiceId === pendingSwapChoiceId);
  const pendingBranches = run.pendingBranchEvolutions || [];
  const hasPendingBranch = pendingBranches.length > 0;
  const pendingSignatureMoves = run.pendingSignatureMoves || [];
  const hasPendingSignatureMove = pendingSignatureMoves.length > 0;
  const coins = run.coins ?? 0;
  const lastCoinsEarned = run.lastCoinsEarned ?? 0;
  const maxInventorySlots = run.maxInventorySlots ?? 6;
  const inventory = (run.itemInventory || []).slice(0, maxInventorySlots);
  const inventoryFull = inventory.length >= maxInventorySlots;

  const shop = run.shop;
  const safeShopPartyIdx = Math.max(
    0,
    Math.min(Math.max(0, run.party.length - 1), effectiveShopPartyIndex)
  );
  const shopMember = run.party[safeShopPartyIdx] || null;
  const shopMoveOptions = shop?.moveOptionsByPartyIndex?.[safeShopPartyIdx] || [];
  const filteredShopMoveOptions = useMemo(
    () =>
      filterAndSortTowerMoves(
        shopMoveOptions,
        moveFilterState,
        moveSearchText,
        moveSortOrder
      ),
    [shopMoveOptions, moveFilterState, moveSearchText, moveSortOrder]
  );
  const shopAbilityOptions = shop?.abilityOptionsByPartyIndex?.[safeShopPartyIdx] || [];

  const itemCost = shop?.costs?.itemSwap ?? 70;
  const moveCost = shop?.costs?.moveSwap ?? 90;
  const abilityCost = shop?.costs?.abilitySwap ?? 80;
  const baseItemCost = shop?.costs?.baseItemSwap ?? itemCost;
  const baseMoveCost = shop?.costs?.baseMoveSwap ?? moveCost;
  const baseAbilityCost = shop?.costs?.baseAbilitySwap ?? abilityCost;
  const megaEvent = shop?.megaEvent?.active ? shop.megaEvent : null;
  const specialEvent = !megaEvent && shop?.specialEvent?.active ? shop.specialEvent : null;
  const megaCost = megaEvent?.cost ?? shop?.costs?.megaStone ?? 140;
  const baseMegaCost = megaEvent?.baseCost ?? shop?.costs?.baseMegaStone ?? megaCost;
  const megaSignatureCost = megaEvent?.signatureCost ?? shop?.costs?.signatureItem ?? 95;
  const megaRegularItemCost = megaEvent?.itemCost ?? Math.round(itemCost * 0.8);
  const baseMegaRegularItemCost = megaEvent?.baseItemCost ?? baseItemCost;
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
  const freeShopRerolls = shop?.freeShopRerollsRemaining ?? 0;
  const rerollsBlockedByEvent = Boolean(shop?.rerollsBlockedByEvent);
  const itemShopRerollCost = shop?.itemShopRerollCost ?? (freeShopRerolls > 0 ? 0 : 20);
  const specialShopRerollCost = shop?.specialShopRerollCost ?? (freeShopRerolls > 0 ? 0 : 30);
  const canRerollItemShop =
    !mutatingRun &&
    !isItemShopBlocked &&
    !rerollsBlockedByEvent &&
    (freeShopRerolls > 0 || coins >= itemShopRerollCost);
  const canRerollSpecialShop =
    !mutatingRun &&
    Boolean(megaEvent) &&
    !isItemShopBlocked &&
    !rerollsBlockedByEvent &&
    (freeShopRerolls > 0 || coins >= specialShopRerollCost);
  const freeRecruitRerolls = mods?.freeRecruitRerollsRemaining ?? 0;

  const handleRerollShop = async (target: 'items' | 'special') => {
    setError(null);
    const res = await onRerollShop(target);
    if (!res.ok) {
      setError(res.error || 'Não foi possível rolar a vitrine da loja.');
      return;
    }
    setNotice(
      target === 'special'
        ? 'Vitrine da Loja Especial atualizada.'
        : 'Vitrine da Loja de Itens atualizada.'
    );
  };

  const chosenDivision: PvEShopDivision | null =
    run.chosenShopDivision ?? shop?.chosenDivision ?? null;
  const routeFreeRewardClaimed = Boolean(
    run.routeFreeRewardClaimed ?? shop?.routeFreeRewardClaimed
  );
  const isFreeFor = (div: PvEShopDivision) =>
    Boolean(chosenDivision === div && !routeFreeRewardClaimed && !(div === 'items' && isItemShopBlocked));

  const stepsState = computeTowerRewardStepsState(run);
  const {
    statuses: stepStatuses,
    skipReasons,
    effectiveCosts,
    freeTabs,
    resolvedCount,
    totalSteps,
    combatUnlocked,
  } = stepsState;
  const effectiveItemCost = effectiveCosts.items;
  const effectiveMoveCost = effectiveCosts.moves;
  const effectiveAbilityCost = effectiveCosts.abilities;

  const timeStatus = stepStatuses.time;
  const lojaStatus = stepStatuses.loja;
  const movesStatus = stepStatuses.moves;
  const abilitiesStatus = stepStatuses.abilities;
  const itemsStatus = stepStatuses.items;

  const tabs: TowerTabDefinition[] = [
    {
      id: 'time',
      label: 'Recrutar',
      subtitle:
        hasPendingSignatureMove
          ? 'Golpe grátis!'
          : timeStatus === 'done'
            ? 'Atualizado'
            : timeStatus === 'skipped'
              ? SKIP_REASON_SUBTITLE[skipReasons.time || 'manual']
              : hasPendingRecruitment
                ? 'Novo aliado'
                : hasPendingBranch
                  ? 'Evoluções'
                  : 'Pronto',
      status: timeStatus,
      isFree: freeTabs.time,
    },
    {
      id: 'loja',
      label: 'Eventos',
      subtitle:
        lojaStatus === 'done'
          ? 'Concluído'
          : lojaStatus === 'skipped'
            ? SKIP_REASON_SUBTITLE[skipReasons.loja || 'manual']
            : freeTabs.loja
              ? 'Item grátis disponível'
              : megaEvent
                ? 'Mega · Assinaturas · Itens'
                : specialEvent
                  ? specialEvent.title
                  : 'Fechado',
      status: lojaStatus,
      isFree: freeTabs.loja,
    },
    {
      id: 'moves',
      label: 'Golpes',
      subtitle:
        movesStatus === 'skipped'
          ? SKIP_REASON_SUBTITLE[skipReasons.moves || 'manual']
          : movePurchasedThisFloor
            ? `${moveUsed}/${moveMax} usados`
            : freeTabs.moves
              ? `Grátis · ${moveUsed}/${moveMax}`
              : `${moveUsed}/${moveMax} · ${moveCost} moedas`,
      status: movesStatus,
      isFree: freeTabs.moves,
    },
    {
      id: 'abilities',
      label: 'Habilidades',
      subtitle:
        abilitiesStatus === 'skipped'
          ? SKIP_REASON_SUBTITLE[skipReasons.abilities || 'manual']
          : abilityPurchasedThisFloor
            ? `${abilityUsed}/${abilityMax} usadas`
            : freeTabs.abilities
              ? `Grátis · ${abilityUsed}/${abilityMax}`
              : `${abilityUsed}/${abilityMax} · ${abilityCost} moedas`,
      status: abilitiesStatus,
      isFree: freeTabs.abilities,
    },
    {
      id: 'items',
      label: 'Loja de Itens',
      subtitle:
        itemsStatus === 'skipped'
          ? SKIP_REASON_SUBTITLE[skipReasons.items || 'manual']
          : itemPurchasedThisFloor
            ? `${itemUsed}/${itemMax} usados`
            : freeTabs.items
              ? `Grátis · ${itemUsed}/${itemMax}`
              : `${itemUsed}/${itemMax} · ${itemCost} moedas`,
      status: itemsStatus,
      isFree: freeTabs.items,
    },
    {
      id: 'evs',
      label: 'EVs',
      subtitle: 'IVs 31 · Natureza',
      status: 'info',
    },
    {
      id: 'combate',
      label: 'Combate',
      subtitle: combatUnlocked ? `Andar ${run.currentFloor}` : 'Com pendências',
      status: combatUnlocked ? 'ready' : 'info',
      badgeText: `${resolvedCount}/${totalSteps}`,
    },
  ];

  const openPendingSteps = TOWER_REWARD_STEP_ORDER.filter(
    (step) => stepStatuses[step] === 'pending'
  );

  const handleSelectTab = (tabId: TowerHubTabId) => {
    setNotice(null);
    setError(null);
    if (tabId === 'combate') {
      setPendingSwapChoiceId(null);
      if (!combatUnlocked) {
        setPendingCombatModalOpen(true);
        return;
      }
      onPickChoice({ proceed: true });
      return;
    }
    setActiveTab(tabId);
  };

  const teammateItems = new Set(
    run.party
      .filter((_, i) => i !== safeShopPartyIdx)
      .map((m) => m.item)
      .filter((it): it is string => Boolean(it))
  );

  const handleBuyItem = async () => {
    if (!selectedShopItem) return;
    if (!shopTargetBag && !shopMember) return;
    setNotice(null);
    setError(null);
    const wasFree = isFreeFor('items');
    const res = await onBuyShop(
      shopTargetBag
        ? {
            kind: 'item',
            targetBag: true,
            itemName: selectedShopItem,
          }
        : {
            kind: 'item',
            partyIndex: safeShopPartyIdx,
            itemName: selectedShopItem,
          }
    );
    if (res.ok) {
      if (shopTargetBag || res.purchasedToBag) {
        setNotice(
          `${selectedShopItem} comprado e guardado na Mochila!${wasFree ? ' (Grátis pela rota!)' : ''}`
        );
      } else {
        const storedNote = res.storedPreviousItem
          ? ` (${res.storedPreviousItem} guardado na Mochila)`
          : '';
        setNotice(
          `Item de ${shopMember?.species || 'Pokémon'} trocado para ${selectedShopItem}!${storedNote}${wasFree ? ' (Grátis pela rota!)' : ''}`
        );
      }
      setSelectedShopItem('');
    } else {
      setError(res.error || 'Não foi possível equipar o item.');
    }
  };

  const handleBuyMove = async () => {
    if (!shopMember || !selectedNewMove) return;
    setNotice(null);
    setError(null);
    const oldMove = shopMember.moves[selectedMoveSlot] || 'golpe';
    const wasFree = isFreeFor('moves');
    const res = await onBuyShop({
      kind: 'move',
      partyIndex: safeShopPartyIdx,
      moveSlotIndex: selectedMoveSlot,
      moveName: selectedNewMove,
    });
    if (res.ok) {
      setNotice(
        `${shopMember.species} trocou ${oldMove} por ${selectedNewMove}!${wasFree ? ' (Grátis pela rota!)' : ''}`
      );
      setSelectedNewMove('');
    } else {
      setError(res.error || 'Não foi possível aprender o golpe.');
    }
  };

  const handleBuyAbility = async () => {
    if (!shopMember || !selectedNewAbility) return;
    setNotice(null);
    setError(null);
    const wasFree = isFreeFor('abilities');
    const res = await onBuyShop({
      kind: 'ability',
      partyIndex: safeShopPartyIdx,
      abilityName: selectedNewAbility,
    });
    if (res.ok) {
      setNotice(
        `Habilidade de ${shopMember.species} trocada para ${selectedNewAbility}!${wasFree ? ' (Grátis pela rota!)' : ''}`
      );
      setSelectedNewAbility('');
    } else {
      setError(res.error || 'Não foi possível trocar a habilidade.');
    }
  };

  const handleBuyMegaStone = async (
    stoneName: string,
    targetPartyIdx: number | null,
    isSignatureItem = false,
    toBag = false,
    isRegularItem = false
  ) => {
    if (!stoneName) return;
    const targetMon = !toBag && targetPartyIdx !== null ? run.party[targetPartyIdx] : null;
    if (!toBag && !targetMon) return;
    setNotice(null);
    setError(null);
    const res = await onBuyShop(
      toBag
        ? {
            kind: 'mega',
            targetBag: true,
            itemName: stoneName,
          }
        : {
            kind: 'mega',
            partyIndex: targetPartyIdx ?? 0,
            itemName: stoneName,
          }
    );
    if (res.ok) {
      if (toBag || res.purchasedToBag) {
        setNotice(`${stoneName} comprado e guardado na Mochila!`);
      } else {
        const storedNote = res.storedPreviousItem
          ? ` (${res.storedPreviousItem} guardado na Mochila)`
          : '';
        setNotice(
          isSignatureItem
            ? `Item assinatura ${stoneName} equipado em ${targetMon?.species}!${storedNote}`
            : isRegularItem
              ? `${stoneName} equipado em ${targetMon?.species}!${storedNote}`
              : `${stoneName} equipada em ${targetMon?.species}!${storedNote}`
        );
      }
    } else {
      setError(res.error || 'Não foi possível concluir a compra na Loja Especial.');
    }
  };

  const renderMemberSelector = (stepLabel: string) => {
    if (!shopMember) return null;
    return (
      <div className="rounded border border-[#222B36] bg-[#0B0E14] px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <SpriteBox
            dexNum={shopMember.dexNum}
            species={shopMember.species}
            spriteId={shopMember.spriteId}
            size="sm"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#6E7C8C]">
              {stepLabel}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#F0F2F5]">
              <span className="truncate">{shopMember.species}</span>
              <span className="text-[11px] font-mono font-normal text-[#8793A1] truncate">
                · {shopMember.ability || '—'} · {shopMember.item || 'Sem item'}
              </span>
            </div>
          </div>
        </div>
        {onOpenTeamDrawer && (
          <button
            type="button"
            onClick={onOpenTeamDrawer}
            className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-semibold border border-[#38C8E8]/45 bg-[#121822] text-[#38C8E8] hover:border-[#38C8E8] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Trocar na gaveta</span>
          </button>
        )}
      </div>
    );
  };

  const progressPercent = Math.round((run.floorsCleared / run.totalFloors) * 100);
  const remainingFloors = Math.max(0, run.totalFloors - run.floorsCleared);

  return (
    <div
      className={
        run.party.length > 0 && onToggleTeamDrawer
          ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-stretch'
          : 'flex flex-col'
      }
    >
      <div className="flex flex-col min-w-0">
      {/* Header unificado entre batalhas */}
      <TowerRunHeader
        attachedBottom
        accentStyle="rainbow"
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-2 text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              ANDAR {run.floorsCleared} VENCIDO · PRÓXIMO: ANDAR{' '}
              {String(run.currentFloor).padStart(2, '0')}/{run.totalFloors} · Faltam{' '}
              {remainingFloors}
            </span>
            {isAugmentsMode && <span className="text-amber-300">· MODO AUGMENTS</span>}
          </span>
        }
        title={`Preparação Pós-Vitória · Até ${maxPurchasesPerTab} ${maxPurchasesPerTab === 1 ? 'compra' : 'compras'} por aba`}
        progressPercent={progressPercent}
        savesCount={savesCount}
        maxSaves={maxSaves}
        mutatingRun={mutatingRun}
        onPauseRun={onPauseRun}
        topRightSlot={topBarRightSlot}
        rightSlot={
          <div className="px-3 py-1.5 rounded border border-amber-500/40 bg-amber-500/10 flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-mono text-sm font-bold tabular-nums text-amber-200">
              {coins}
            </span>
            {lastCoinsEarned > 0 && (
              <span className="font-mono text-[10px] text-emerald-300 tabular-nums">
                (+{lastCoinsEarned})
              </span>
            )}
          </div>
        }
        footer={
          isAugmentsMode ? (
            <ActiveAugmentsStrip
              augments={run.activeAugments || []}
              currentFloor={run.currentFloor}
            />
          ) : undefined
        }
      />

      <TowerTabRail
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        resolvedCount={resolvedCount}
        totalSteps={totalSteps}
        isRewardPhase
      />

      <div className="mt-4 space-y-4">
        {errorBanner}
        <main
          className="gls-panel p-4 sm:p-5 space-y-4 min-w-0"
          data-testid={`tower-active-panel-${activeTab}`}
        >
          {activeEventDebuffs.length > 0 && (
            <div
              className="rounded border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-100"
              data-testid="tower-reward-event-debuffs"
            >
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-rose-200">
                  Penalidade de Evento ativa (fora de batalha)
                </div>
                <div className="text-[11px] text-rose-100/90">
                  {activeEventDebuffs.map((d) => d.label).join(' · ')}
                </div>
              </div>
            </div>
          )}

          {notice && (
            <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ================= ABA: RECRUTAR & EVOLUÇÕES ================= */}
          {activeTab === 'time' && (
            <div className="space-y-5">
              <StepSkipHeader
                icon={<Users className="w-4 h-4 text-[#38C8E8]" />}
                title="Recrutamento & Evoluções"
                description="Evolua Pokémon elegíveis e recrute seu novo aliado. Reordene e inspecione sua equipe pela lateral direita."
                status={timeStatus}
                skipReason={skipReasons.time}
                doneLabel="Recrutamento concluído"
              />

              {hasPendingSignatureMove && onClaimSignatureMove && (
                <TowerSignatureMoveBanner
                  pending={pendingSignatureMoves}
                  party={run.party}
                  mutatingRun={mutatingRun}
                  onClaim={onClaimSignatureMove}
                />
              )}

              {run.lastSpecialNodeNotice && (
                <div
                  className="rounded border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-emerald-100"
                  data-testid="tower-special-node-notice"
                >
                  <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>{run.lastSpecialNodeNotice}</span>
                </div>
              )}

              {run.lastEvolutions.length > 0 && (
                <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 flex flex-wrap items-center gap-2.5 text-xs">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-emerald-300">Evolução concluída:</span>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono text-[#F0F2F5]">
                    {run.lastEvolutions.map((evo, i) => (
                      <span key={`${evo.lineId}-${evo.toSpecies}-${i}`}>
                        {evo.fromSpecies} →{' '}
                        <strong className="text-emerald-300">{evo.toSpecies}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Evoluções opcionais / ramificadas */}
              {hasPendingBranch && (
                <div className="rounded border border-[#38C8E8]/50 bg-[#0D151F] p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.06em] text-[#38C8E8]">
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>Evolução opcional disponível</span>
                  </div>
                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      pendingBranches.length > 1 ? 'md:grid-cols-2' : ''
                    }`}
                  >
                    {pendingBranches.map((branch) => {
                      const isSingleLinear =
                        pendingBranches.length === 1 && branch.options.length === 1;
                      const isSingleOption = branch.options.length === 1;
                      return (
                        <div
                          key={`${branch.lineId}-${branch.partyIndex}`}
                          className="rounded border border-[#28313C] bg-[#0B0E14] p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold text-[#F0F2F5]">
                              <SpriteBox
                                dexNum={branch.fromDexNum}
                                species={branch.fromSpecies}
                                spriteId={branch.fromSpriteId}
                                size="sm"
                              />
                              <span className="truncate">
                                {branch.options.length > 1
                                  ? `${branch.fromSpecies} (escolha)`
                                  : `${branch.fromSpecies} → ${branch.options[0]?.preview.species}`}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={mutatingRun}
                              onClick={() =>
                                onChooseBranchEvolution({
                                  partyIndex: branch.partyIndex,
                                  branchId: '__skip__',
                                  skip: true,
                                })
                              }
                              className="px-2.5 py-1 rounded text-[11px] bg-[#141A24] border border-[#2F3A48] text-[#C8D2DE] hover:text-[#F0F2F5] cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              Manter
                            </button>
                          </div>

                          <div
                            className={`grid grid-cols-1 gap-2 ${
                              branch.options.length > 1 ? 'sm:grid-cols-2' : ''
                            }`}
                          >
                            {branch.options.map((opt) => (
                              <div
                                key={opt.branchId}
                                className={`rounded border border-[#242E3B] bg-[#101621] p-2.5 flex gap-3 ${
                                  isSingleLinear
                                    ? 'flex-col sm:flex-row sm:items-center sm:justify-between'
                                    : 'flex-col justify-between'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <SpriteBox
                                    dexNum={opt.preview.dexNum}
                                    species={opt.preview.species}
                                    spriteId={opt.preview.spriteId}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#F0F2F5] truncate">
                                      {opt.preview.species}
                                    </div>
                                    <div className="text-[10px] font-mono text-[#38C8E8] truncate">
                                      {opt.preview.types.join(' / ')}
                                    </div>
                                    {opt.freeSignatureMoves && opt.freeSignatureMoves.length > 0 && (
                                      <div className="text-[10px] text-emerald-300 truncate flex items-center gap-1 mt-0.5">
                                        <Gift className="w-3 h-3 shrink-0" />
                                        <span className="truncate">
                                          Grátis: {opt.freeSignatureMoves.join(', ')}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={mutatingRun}
                                  onClick={() =>
                                    onChooseBranchEvolution({
                                      partyIndex: branch.partyIndex,
                                      branchId: opt.branchId,
                                    })
                                  }
                                  className={`py-2 px-4 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
                                    isSingleOption
                                      ? 'w-full sm:w-fit sm:min-w-[224px] whitespace-nowrap'
                                      : 'w-full'
                                  }`}
                                >
                                  Evoluir para {opt.preview.species}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recrutamento 1 de 3 */}
              {isRecruitBlocked ? (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Recrutamento bloqueado: {recruitBlockedBy || 'Penalidade ativa nesta parada'}.
                  </span>
                </div>
              ) : hasPendingRecruitment ? (
                <div
                  className="rounded border border-[#38C8E8]/45 bg-[#0C131C] p-3.5 space-y-3"
                  data-testid="tower-reward-3-choices"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#38C8E8]">
                      Escolha 1 entre {run.pendingChoices.length} Pokémon
                      {isPartyFull ? ' (troca opcional)' : ''}
                    </div>
                    <div className="flex items-center gap-3">
                      {freeRecruitRerolls > 0 && (
                        <button
                          type="button"
                          disabled={mutatingRun}
                          onClick={() => {
                            setPendingSwapChoiceId(null);
                            void onRerollRecruit();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold text-[#38C8E8] bg-[#0B0E14] border border-[#38C8E8]/45 hover:border-[#38C8E8] cursor-pointer disabled:opacity-45"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Trocar opções ({freeRecruitRerolls})</span>
                        </button>
                      )}
                      {run.currentFloor >= forceFinalFloor && (
                        <span className="text-[10px] font-mono text-[#38C8E8]">
                          Estágio final
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      run.pendingChoices.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
                    }`}
                  >
                    {run.pendingChoices.map((choice) => (
                      <CompactChoiceCard
                        key={choice.choiceId}
                        choice={choice}
                        selected={pendingSwapChoiceId === choice.choiceId}
                        disabled={mutatingRun}
                        actionLabel={
                          isPartyFull
                            ? pendingSwapChoiceId === choice.choiceId
                              ? 'Selecione quem sai abaixo'
                              : `Substituir por ${choice.preview.species}`
                            : `Adicionar ${choice.preview.species}`
                        }
                        onSelect={() => {
                          if (isPartyFull) {
                            setPendingSwapChoiceId((prev) =>
                              prev === choice.choiceId ? null : choice.choiceId
                            );
                          } else {
                            onPickChoice({ choiceId: choice.choiceId });
                          }
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {isPartyFull && selectedChoice && (
                <div className="rounded border border-amber-500/45 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                  <span>
                    Equipe cheia (6/6): clique no Pokémon na lateral direita que vai sair para entrar{' '}
                    <strong className="text-amber-300">{selectedChoice.preview.species}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingSwapChoiceId(null)}
                    className="px-2.5 py-1 rounded border border-amber-400/45 bg-[#11151B] text-[11px] font-semibold text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                  >
                    Cancelar troca
                  </button>
                </div>
              )}

              {!hasPendingRecruitment && !hasPendingBranch && !hasPendingSignatureMove && (
                <div className="rounded border border-[#222B36] bg-[#0B0E14] px-4 py-3 text-xs text-[#8793A1]">
                  Nenhum recrutamento ou evolução pendente neste andar. Inspecione e reordene sua equipe na lateral direita ou avance para as demais abas.
                </div>
              )}
            </div>
          )}

          {/* ================= ABA: EVENTO (MERCADO MEGA OU EVENTO ESPECIAL ROTATIVO) ================= */}
          {activeTab === 'loja' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<ShoppingBag className="w-4 h-4 text-fuchsia-300" />}
                title={
                  megaEvent
                    ? 'Evento · Mercado Mega, Assinaturas & Itens'
                    : specialEvent
                      ? `Evento · ${specialEvent.title}`
                      : 'Evento Especial'
                }
                description={
                  megaEvent
                    ? `Evento especial aberto a cada 3 vitórias e marcos (5 e 10): equipe direto em um Pokémon ou guarde na Mochila (limite de ${itemMax} itens por vitória).`
                    : specialEvent
                      ? specialEvent.subtitle
                      : 'Eventos especiais rotacionam a cada andar após a vitória.'
                }
                status={lojaStatus}
                skipReason={skipReasons.loja}
                doneLabel="Evento concluído"
              />

              {megaEvent && itemPurchasedThisFloor && (
                <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Limite de itens por vitória atingido ({itemUsed}/{itemMax}). Golpes e Habilidades seguem
                    disponíveis.
                  </span>
                </div>
              )}

              {!megaEvent && specialEvent && onResolveSpecialEvent ? (
                <TowerSpecialEventPanel
                  specialEvent={specialEvent}
                  party={run.party}
                  coins={coins}
                  mutatingRun={mutatingRun}
                  selectedPartyIndex={safeShopPartyIdx}
                  onSelectPartyIndex={selectPartyMember}
                  onResolveSpecialEvent={onResolveSpecialEvent}
                  onGoToRecruitTab={() => setActiveTab('time')}
                  onFeedback={(tone, text) => {
                    if (tone === 'error') {
                      setError(text);
                      setNotice(null);
                    } else {
                      setNotice(text);
                      setError(null);
                    }
                  }}
                />
              ) : !megaEvent ? (
                <div className="rounded border border-dashed border-[#2C3745] bg-[#0B0E14] p-6 text-center space-y-2">
                  <ShoppingBag className="w-7 h-7 text-[#6E7C8C] mx-auto" />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#F0F2F5]">
                      Evento fechado neste andar
                    </div>
                    <p className="text-xs text-[#8793A1] max-w-md mx-auto">
                      Nenhum evento especial disponível nesta parada.
                    </p>
                  </div>
                </div>
              ) : isItemShopBlocked ? (
                <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Compra de itens bloqueada por {shop?.itemShopBlockedBy || 'Augment de Risco'}.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#C3CCD6]">{megaEvent.subtitle}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="rounded border border-fuchsia-400/35 bg-[#0B0E14] px-2.5 py-1 font-mono flex flex-wrap items-center gap-2">
                        <Coins className="w-3.5 h-3.5 text-amber-300" />
                        <span className="text-fuchsia-300">
                          Mega{' '}
                          {megaCost < baseMegaCost && (
                            <span className="line-through text-[#6E7C8C] mr-1">{baseMegaCost}</span>
                          )}
                          <strong className="tabular-nums">{megaCost}</strong>
                        </span>
                        <span className="text-[#4F5D6E]">·</span>
                        <span className="text-amber-300">
                          Assinatura <strong className="tabular-nums">{megaSignatureCost}</strong>
                        </span>
                        <span className="text-[#4F5D6E]">·</span>
                        <span className="text-cyan-300">
                          Item{' '}
                          {megaRegularItemCost < baseMegaRegularItemCost && (
                            <span className="line-through text-[#6E7C8C] mr-1">
                              {baseMegaRegularItemCost}
                            </span>
                          )}
                          <strong className="tabular-nums">{megaRegularItemCost}</strong>
                          {megaRegularItemCost < itemCost && (
                            <span className="ml-1 text-[10px] text-emerald-300">(-20%)</span>
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid="special-shop-reroll-btn"
                        disabled={!canRerollSpecialShop}
                        onClick={() => void handleRerollShop('special')}
                        title={
                          rerollsBlockedByEvent
                            ? 'Rerolls bloqueados nesta parada pela penalidade do Evento.'
                            : freeShopRerolls > 0
                              ? 'Usa 1 roll grátis de loja sem alterar o custo em moedas deste andar.'
                              : 'Atualiza a vitrine da Loja Especial. O custo aumenta a cada roll neste andar e reseta no próximo.'
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold font-mono tabular-nums whitespace-nowrap border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          rerollsBlockedByEvent
                            ? 'text-[#6E7C8C] bg-[#0B0E14] border-[#28313C]'
                            : freeShopRerolls > 0
                              ? 'text-emerald-300 bg-emerald-500/10 border-emerald-400/50 hover:border-emerald-300'
                              : 'text-fuchsia-200 bg-[#0B0E14] border-fuchsia-400/45 hover:border-fuchsia-300'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                        {rerollsBlockedByEvent ? (
                          <span>Rolar bloqueado</span>
                        ) : freeShopRerolls > 0 ? (
                          <span>Rolar (Grátis · {freeShopRerolls})</span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            <span>Rolar</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-300">
                              <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{specialShopRerollCost}</span>
                            </span>
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Seletor de destino: Pokémon ou Mochila */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8793A1]">
                      1. Destino da compra: equipar em um Pokémon ou enviar para a Mochila
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-1.5">
                      {run.party.map((mon, idx) => {
                        const isSelected = !shopTargetBag && idx === safeShopPartyIdx;
                        return (
                          <button
                            key={`mega-target-${mon.lineId}-${idx}`}
                            type="button"
                            onClick={() => {
                              setShopTargetBag(false);
                              setShopPartyIndex(idx);
                            }}
                            className={`rounded border px-2 py-1.5 flex items-center gap-1.5 text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#38C8E8]/80 bg-[#13202E]'
                                : 'border-[#222B36] bg-[#0B0E14] hover:border-[#3E4C5E]'
                            }`}
                          >
                            <SpriteBox
                              dexNum={mon.dexNum}
                              species={mon.species}
                              spriteId={mon.spriteId}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-semibold text-[#F0F2F5] truncate">
                                {mon.species}
                              </div>
                              <div className="text-[9px] font-mono text-[#8793A1] truncate">
                                {mon.item || 'Sem item'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        data-testid="mega-shop-target-bag"
                        onClick={() => setShopTargetBag(true)}
                        className={`rounded border px-2.5 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                          shopTargetBag
                            ? 'border-[#38C8E8] bg-[#13202E] ring-1 ring-[#38C8E8]/45'
                            : 'border-[#222B36] bg-[#0B0E14] hover:border-amber-400/60'
                        }`}
                      >
                        <div className="w-8 h-8 rounded bg-[#141A24] border border-amber-400/35 flex items-center justify-center shrink-0">
                          <Backpack className="w-4 h-4 text-amber-300" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#F0F2F5] truncate">
                            Mochila
                          </div>
                          <div className="text-[9px] font-mono text-amber-300 truncate">
                            {inventory.length}/{maxInventorySlots} slots
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {megaEvent.items.map((stone) => {
                      const isSignature = Boolean(stone.isSignatureItem);
                      const isPurchased = Boolean(stone.purchased);
                      const isRegularItem = Boolean(stone.isRegularShopItem);
                      const entryCost =
                        stone.cost ??
                        (isSignature
                          ? megaSignatureCost
                          : isRegularItem
                            ? megaRegularItemCost
                            : megaCost);
                      const matchingIndices = stone.matchingPartyIndices || [];
                      const compatibleWithSelectedMon = Boolean(
                        shopMember &&
                          (isRegularItem
                            ? !(stone.requiresNotFullyEvolved && shopMember.isFinalStage)
                            : matchingIndices.includes(safeShopPartyIdx))
                      );
                      const firstCompatibleMon =
                        matchingIndices.length > 0 ? run.party[matchingIndices[0]] : null;
                      const isAlreadyHeld = Boolean(
                        !shopTargetBag && shopMember && shopMember.item === stone.name
                      );
                      const isUsedByOther = Boolean(
                        !shopTargetBag &&
                          run.party.some(
                            (m, idx) => idx !== safeShopPartyIdx && m.item === stone.name
                          )
                      );
                      const canEquipOnSelected = Boolean(
                        !shopTargetBag &&
                          shopMember &&
                          compatibleWithSelectedMon &&
                          !isAlreadyHeld &&
                          !isUsedByOther
                      );
                      const willSendToBag = shopTargetBag || !canEquipOnSelected;
                      const canAfford = coins >= entryCost;
                      const canBuy =
                        !isPurchased &&
                        !itemPurchasedThisFloor &&
                        canAfford &&
                        !mutatingRun &&
                        (willSendToBag ? !inventoryFull : true);

                      return (
                        <div
                          key={stone.name}
                          className={`rounded border p-3 flex flex-col justify-between gap-3 ${
                            isPurchased
                              ? 'border-emerald-500/30 bg-[#090C11]/70 opacity-65'
                              : canEquipOnSelected || willSendToBag
                                ? isSignature
                                  ? 'border-amber-400/45 bg-[#0B0E14]'
                                  : isRegularItem
                                    ? 'border-cyan-400/40 bg-[#0B0E14]'
                                    : 'border-fuchsia-400/40 bg-[#0B0E14]'
                                : 'border-[#242E3B] bg-[#090C11]/85 opacity-85'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center gap-2.5">
                              {isSignature || isRegularItem ? (
                                <div
                                  className={`w-11 h-11 shrink-0 rounded bg-[#141A24] border flex items-center justify-center ${
                                    isSignature
                                      ? 'border-amber-400/35'
                                      : 'border-cyan-400/35'
                                  }`}
                                >
                                  <ItemSprite
                                    name={stone.name}
                                    className="w-6 h-6 object-contain"
                                  />
                                </div>
                              ) : (
                                <SpriteBox
                                  dexNum={stone.megaDexNum ?? 0}
                                  species={stone.megaFormSpecies || stone.name}
                                  spriteId={stone.megaSpriteId}
                                  size="sm"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <ItemSprite
                                    name={stone.name}
                                    className="w-4 h-4 object-contain shrink-0"
                                  />
                                  <span className="text-xs font-bold text-[#F0F2F5] truncate">
                                    {stone.name}
                                  </span>
                                </div>
                                <div
                                  className={`text-[10px] font-medium truncate ${
                                    isSignature
                                      ? 'text-amber-300'
                                      : isRegularItem
                                        ? 'text-cyan-300'
                                        : 'text-fuchsia-300'
                                  }`}
                                >
                                  {isSignature
                                    ? `Assinatura · ${(stone.signatureTargetSpecies || []).join('/') || stone.signatureMatchSpecies || ''}`
                                    : isRegularItem
                                      ? `Item · ${stone.category} · -20%`
                                      : `Mega · ${stone.megaFormSpecies}`}
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#8793A1] leading-snug line-clamp-2">
                              {isSignature || isRegularItem
                                ? stone.description
                                : `${(stone.megaTypes || []).join(' / ')}${stone.megaAbility ? ` · ${stone.megaAbility}` : ''}`}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => {
                              void handleBuyMegaStone(
                                stone.name,
                                willSendToBag ? null : safeShopPartyIdx,
                                isSignature,
                                willSendToBag,
                                isRegularItem
                              );
                            }}
                            className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold transition-colors ${
                              isPurchased
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 cursor-not-allowed'
                                : canBuy
                                  ? willSendToBag
                                    ? 'bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer'
                                    : isSignature
                                      ? 'bg-amber-400 text-[#080A0E] hover:bg-amber-300 cursor-pointer'
                                      : isRegularItem
                                        ? 'bg-cyan-400 text-[#080A0E] hover:bg-cyan-300 cursor-pointer'
                                        : 'bg-fuchsia-400 text-[#080A0E] hover:bg-fuchsia-300 cursor-pointer'
                                  : 'bg-[#141A24] text-[#6E7C8C] border border-[#242E3B] cursor-not-allowed'
                            }`}
                          >
                            {isPurchased ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Comprado</span>
                              </>
                            ) : itemPurchasedThisFloor ? (
                              <span>Limite {itemUsed}/{itemMax} atingido</span>
                            ) : willSendToBag ? (
                              inventoryFull ? (
                                <span>
                                  {firstCompatibleMon && !shopTargetBag
                                    ? `Mochila cheia · Compatível c/ ${firstCompatibleMon.species}`
                                    : `Mochila cheia (${maxInventorySlots}/{maxInventorySlots})`}
                                </span>
                              ) : (
                                <>
                                  <Backpack className="w-3.5 h-3.5" />
                                  <span>
                                    {canAfford
                                      ? `Guardar na Mochila (-${entryCost})`
                                      : `Faltam ${entryCost - coins}`}
                                  </span>
                                </>
                              )
                            ) : shopMember ? (
                              <>
                                <Coins className="w-3.5 h-3.5" />
                                <span>
                                  {canAfford
                                    ? `Equipar em ${shopMember.species} (-${entryCost})`
                                    : `Faltam ${entryCost - coins}`}
                                </span>
                              </>
                            ) : (
                              <span>Selecione um destino</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= ABA: GOLPES (até 3 por vitória) ================= */}
          {activeTab === 'moves' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<Wand2 className="w-4 h-4 text-sky-300" />}
                title={`Dojo de Golpes (${moveUsed}/${moveMax} por vitória)`}
                description={
                  isFreeFor('moves')
                    ? `Bônus da rota vencida: sua 1ª troca de golpe é GRÁTIS (${moveMax - moveUsed} restantes neste andar).`
                    : `Altere até ${moveMax} golpes legais no time neste andar (${moveCost} moedas por troca) ou arraste os slots para reordenar.`
                }
                status={movesStatus}
                skipReason={skipReasons.moves}
                doneLabel={`${moveUsed}/${moveMax} ${moveUsed === 1 ? 'Golpe alterado' : 'Golpes alterados'}`}
              />

              {movePurchasedThisFloor && (
                <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Limite de golpes por vitória atingido ({moveUsed}/{moveMax}).</span>
                </div>
              )}

              {renderMemberSelector('1. Selecione o Pokémon')}

              {shopMember && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8793A1]">
                      2. Qual golpe de <span className="text-[#F0F2F5]">{shopMember.species}</span>{' '}
                      substituir?
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {shopMember.moves.map((mv, slotIdx) => {
                        const canDragMove = Boolean(onReorderMoves && !mutatingRun);
                        const isDragSource = dragShopMoveSlot === slotIdx;
                        const isDropTarget =
                          dragShopMoveSlot !== null &&
                          dragShopMoveSlot !== slotIdx &&
                          dragOverShopMoveSlot === slotIdx;
                        return (
                          <button
                            key={`${mv}-${slotIdx}`}
                            type="button"
                            draggable={canDragMove}
                            data-testid={`shop-move-slot-${slotIdx}`}
                            onDragStart={(e) => {
                              if (!canDragMove) return;
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(slotIdx));
                              setDragShopMoveSlot(slotIdx);
                            }}
                            onDragOver={(e) => {
                              if (!canDragMove || dragShopMoveSlot === null) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverShopMoveSlot !== slotIdx) {
                                setDragOverShopMoveSlot(slotIdx);
                              }
                            }}
                            onDrop={async (e) => {
                              if (!canDragMove || dragShopMoveSlot === null) return;
                              e.preventDefault();
                              const fromSlot = dragShopMoveSlot;
                              setDragShopMoveSlot(null);
                              setDragOverShopMoveSlot(null);
                              if (fromSlot !== slotIdx && onReorderMoves) {
                                const res = await onReorderMoves(safeShopPartyIdx, fromSlot, slotIdx);
                                if (res?.ok) {
                                  if (selectedMoveSlot === fromSlot) {
                                    setSelectedMoveSlot(slotIdx);
                                  } else if (selectedMoveSlot === slotIdx) {
                                    setSelectedMoveSlot(fromSlot);
                                  }
                                }
                              }
                            }}
                            onDragEnd={() => {
                              setDragShopMoveSlot(null);
                              setDragOverShopMoveSlot(null);
                            }}
                            onClick={() => setSelectedMoveSlot(slotIdx)}
                            className={`px-3 py-2 rounded border text-xs font-mono text-left transition-colors ${
                              canDragMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                            } ${
                              isDropTarget
                                ? 'border-[#38C8E8] bg-[#16283B] ring-1 ring-[#38C8E8]/60 text-[#F0F2F5]'
                                : isDragSource
                                  ? 'border-[#38C8E8]/60 bg-[#13202E] opacity-65 text-[#F0F2F5]'
                                  : selectedMoveSlot === slotIdx
                                    ? 'border-[#38C8E8] bg-[#13202E] text-[#F0F2F5]'
                                    : 'border-[#242E3B] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3E4C5E]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] text-[#8793A1]">
                              <span>Slot #{slotIdx + 1}</span>
                              {canDragMove && (
                                <GripVertical className="w-3 h-3 text-[#6E7C8C] shrink-0" aria-hidden="true" />
                              )}
                            </div>
                            <div className="truncate font-semibold">{mv}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8793A1]">
                      3. Escolha o novo golpe legal
                      {moveCost < baseMoveCost && !isFreeFor('moves') && (
                        <span className="text-emerald-300 ml-1.5 font-mono">
                          (de {baseMoveCost} por {moveCost})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={
                        mutatingRun ||
                        movePurchasedThisFloor ||
                        !selectedNewMove ||
                        coins < effectiveMoveCost
                      }
                      onClick={() => void handleBuyMove()}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isFreeFor('moves')
                          ? 'bg-emerald-400 text-[#080A0E] hover:bg-emerald-300'
                          : 'bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0]'
                      }`}
                    >
                      {isFreeFor('moves') ? (
                        <Gift className="w-3.5 h-3.5" />
                      ) : (
                        <Coins className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {movePurchasedThisFloor
                          ? `Limite ${moveUsed}/${moveMax} atingido`
                          : selectedNewMove
                            ? effectiveMoveCost === 0
                              ? `Aprender ${selectedNewMove} (Grátis)`
                              : `Aprender ${selectedNewMove} (-${effectiveMoveCost})`
                            : effectiveMoveCost === 0
                              ? 'Selecione um golpe (Grátis)'
                              : `Selecione um golpe (${effectiveMoveCost})`}
                      </span>
                    </button>
                  </div>

                  <TowerMoveFilterBar
                    moves={shopMoveOptions}
                    value={moveFilterState}
                    onChange={setMoveFilterState}
                    liveText={moveSearchText}
                    onLiveTextChange={setMoveSearchText}
                    sortOrder={moveSortOrder}
                    onSortOrderChange={setMoveSortOrder}
                  />

                  <div className="flex items-center justify-between text-[11px] font-mono text-[#8793A1]">
                    <span>
                      Mostrando{' '}
                      <strong className="text-[#F0F2F5]">{filteredShopMoveOptions.length}</strong> de{' '}
                      {shopMoveOptions.length} golpes
                    </span>
                  </div>

                  {filteredShopMoveOptions.length === 0 ? (
                    <div className="rounded border border-dashed border-[#2C3745] bg-[#0B0E14] py-8 px-4 text-center space-y-2">
                      <div className="text-xs text-[#8793A1]">
                        Nenhum golpe encontrado com a busca e tags selecionadas.
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMoveSearchText('');
                          setMoveFilterState(EMPTY_TOWER_MOVE_FILTER_STATE);
                          setMoveSortOrder('recommended');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#1A2029] text-[#38C8E8] border border-[#28313C] hover:border-[#38C8E8] cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 tall:max-h-64 tall:overflow-y-auto tall:pr-1">
                      {filteredShopMoveOptions.map((mv) => {
                        const isSelected = selectedNewMove === mv.name;
                        const catLabel =
                          mv.category === 'Physical'
                            ? 'Fís'
                            : mv.category === 'Special'
                              ? 'Esp'
                              : 'Status';
                        return (
                          <button
                            key={mv.name}
                            type="button"
                            disabled={movePurchasedThisFloor}
                            onClick={() => setSelectedNewMove(mv.name)}
                            className={`rounded border px-3 py-2 text-left transition-colors ${
                              movePurchasedThisFloor
                                ? 'border-[#1E2633] bg-[#090C11] opacity-50 cursor-not-allowed'
                                : isSelected
                                  ? 'border-[#38C8E8] bg-[#38C8E8]/12 cursor-pointer'
                                  : 'border-[#242E3B] bg-[#0B0E14] hover:border-[#3E4C5E] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                                {mv.name}
                              </span>
                              <span className="font-mono text-[10px] text-[#38C8E8] shrink-0">
                                {mv.type} · {catLabel}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[#8793A1] mt-0.5">
                              <span>BP: {mv.basePower > 0 ? mv.basePower : '—'}</span>
                              <span>Prec: {mv.accuracy}%</span>
                              {mv.priority !== 0 && (
                                <span className="text-emerald-300">
                                  Prio {mv.priority > 0 ? `+${mv.priority}` : mv.priority}
                                </span>
                              )}
                              {mv.isEvolutionMove && (
                                <span className="text-emerald-300">· Evo</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= ABA: HABILIDADES (até 3 por vitória) ================= */}
          {activeTab === 'abilities' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<Sparkles className="w-4 h-4 text-violet-300" />}
                title={`Laboratório de Habilidades (${abilityUsed}/${abilityMax} por vitória)`}
                description={
                  isFreeFor('abilities')
                    ? `Bônus da rota vencida: sua 1ª troca de habilidade é GRÁTIS (${abilityMax - abilityUsed} restantes neste andar).`
                    : `Altere até ${abilityMax} habilidades legais no time neste andar (${abilityCost} moedas cada).`
                }
                status={abilitiesStatus}
                skipReason={skipReasons.abilities}
                doneLabel={`${abilityUsed}/${abilityMax} ${abilityUsed === 1 ? 'Habilidade alterada' : 'Habilidades alteradas'}`}
              />

              {abilityPurchasedThisFloor && (
                <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Limite de habilidades por vitória atingido ({abilityUsed}/{abilityMax}).</span>
                </div>
              )}

              {renderMemberSelector('1. Selecione o Pokémon')}

              {shopMember && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8793A1]">
                      2. Nova habilidade para{' '}
                      <span className="text-[#F0F2F5]">{shopMember.species}</span>{' '}
                      <span className="font-mono text-violet-300">
                        (atual: {shopMember.ability || '—'})
                      </span>
                      {abilityCost < baseAbilityCost && !isFreeFor('abilities') && (
                        <span className="text-emerald-300 ml-1.5 font-mono">
                          (de {baseAbilityCost} por {abilityCost})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={
                        mutatingRun ||
                        abilityPurchasedThisFloor ||
                        !selectedNewAbility ||
                        coins < effectiveAbilityCost
                      }
                      onClick={() => void handleBuyAbility()}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isFreeFor('abilities')
                          ? 'bg-emerald-400 text-[#080A0E] hover:bg-emerald-300'
                          : 'bg-violet-400 text-[#080A0E] hover:bg-violet-300'
                      }`}
                    >
                      {isFreeFor('abilities') ? (
                        <Gift className="w-3.5 h-3.5" />
                      ) : (
                        <Coins className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {abilityPurchasedThisFloor
                          ? `Limite ${abilityUsed}/${abilityMax} atingido`
                          : selectedNewAbility
                            ? effectiveAbilityCost === 0
                              ? `Aplicar ${selectedNewAbility} (Grátis)`
                              : `Aplicar ${selectedNewAbility} (-${effectiveAbilityCost})`
                            : effectiveAbilityCost === 0
                              ? 'Selecione uma habilidade (Grátis)'
                              : `Selecione uma habilidade (${effectiveAbilityCost})`}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    {shopAbilityOptions.map((ab) => {
                      const isCurrent = shopMember.ability === ab.name;
                      const isSelected = selectedNewAbility === ab.name;
                      return (
                        <button
                          key={ab.name}
                          type="button"
                          disabled={isCurrent || abilityPurchasedThisFloor}
                          onClick={() => setSelectedNewAbility(ab.name)}
                          className={`rounded border px-3 py-2.5 text-left transition-colors ${
                            isCurrent || abilityPurchasedThisFloor
                              ? 'border-[#1E2633] bg-[#090C11] opacity-55 cursor-not-allowed'
                              : isSelected
                                ? 'border-violet-400 bg-violet-500/12 cursor-pointer'
                                : 'border-[#242E3B] bg-[#0B0E14] hover:border-[#3E4C5E] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                              {ab.name}
                            </span>
                            <span
                              className={`font-mono text-[10px] shrink-0 ${
                                isCurrent
                                  ? 'text-emerald-300'
                                  : ab.isHidden
                                    ? 'text-amber-300'
                                    : 'text-[#8793A1]'
                              }`}
                            >
                              {isCurrent ? 'Atual' : ab.isHidden ? 'Oculta' : 'Padrão'}
                            </span>
                          </div>
                          {ab.shortDesc && (
                            <p className="text-[10px] text-[#8793A1] mt-1 line-clamp-2">
                              {ab.shortDesc}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= ABA: LOJA DE ITENS (até 3/3 + MOCHILA) ================= */}
          {activeTab === 'items' && (
            <div className="space-y-5">
              <StepSkipHeader
                icon={<Package className="w-4 h-4 text-amber-300" />}
                title={`Loja de Itens (${itemUsed}/${itemMax} compras por vitória)`}
                description={
                  isFreeFor('items')
                    ? `1ª compra grátis (${itemMax - itemUsed} restantes)`
                    : `${itemCost} moedas cada · equipe direto em um Pokémon ou guarde na Mochila`
                }
                status={itemsStatus}
                skipReason={skipReasons.items}
                doneLabel={`${itemUsed}/${itemMax} ${itemUsed === 1 ? 'Item adquirido' : 'Itens adquiridos'}`}
              />

              {isItemShopBlocked ? (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Loja de Itens bloqueada por {shop?.itemShopBlockedBy || 'Augment de Risco'}.
                  </span>
                </div>
              ) : (
                <>
                  {itemPurchasedThisFloor && (
                    <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        Limite de itens por vitória atingido ({itemUsed}/{itemMax}) — você ainda pode trocar e gerenciar a Mochila abaixo.
                      </span>
                    </div>
                  )}

                  {shop && (
                    <div className="space-y-3" data-testid="tower-item-shop-vitrine">
                      {/* Seletor rápido do destino da compra (Pokémon ou Mochila) */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {run.party.map((mon, idx) => {
                          const isSelected = !shopTargetBag && idx === safeShopPartyIdx;
                          return (
                            <button
                              key={`item-shop-target-${mon.lineId}-${idx}`}
                              type="button"
                              onClick={() => selectPartyMember(idx)}
                              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#38C8E8] bg-[#13202E] text-[#F0F2F5]'
                                  : 'border-[#242E3B] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3E4C5E]'
                              }`}
                            >
                              <SpriteBox
                                dexNum={mon.dexNum}
                                species={mon.species}
                                spriteId={mon.spriteId}
                                size="sm"
                              />
                              <span className="truncate max-w-[90px]">{mon.species}</span>
                              <span className="font-mono text-[9px] text-amber-200/80 truncate max-w-[78px]">
                                {mon.item ? `· ${mon.item}` : ''}
                              </span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setShopTargetBag(true);
                            setSelectedShopItem('');
                          }}
                          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px] font-mono transition-colors cursor-pointer ${
                            shopTargetBag
                              ? 'border-[#38C8E8] bg-[#13202E] text-[#38C8E8] font-semibold'
                              : 'border-[#242E3B] bg-[#0B0E14] text-amber-300 hover:border-amber-400/60'
                          }`}
                        >
                          <Backpack className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Mochila ({inventory.length}/{maxInventorySlots})
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] text-[#8793A1]">
                          Vitrine da Loja ({shop.items.length} itens) ·{' '}
                          {shopTargetBag ? (
                            <>
                              Enviando para{' '}
                              <strong className="text-[#38C8E8]">
                                Mochila ({inventory.length}/{maxInventorySlots})
                              </strong>
                            </>
                          ) : (
                            <>
                              Equipando em{' '}
                              <strong className="text-[#38C8E8]">{shopMember?.species}</strong>
                            </>
                          )}
                          {itemCost < baseItemCost && !isFreeFor('items') && (
                            <span className="text-emerald-300 ml-1.5 font-mono">
                              (de {baseItemCost} por {itemCost})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="item-shop-reroll-btn"
                            disabled={!canRerollItemShop}
                            onClick={() => void handleRerollShop('items')}
                            title={
                              rerollsBlockedByEvent
                                ? 'Rerolls bloqueados nesta parada pela penalidade do Evento.'
                                : freeShopRerolls > 0
                                  ? 'Usa 1 roll grátis de loja sem alterar o custo em moedas deste andar.'
                                  : 'Atualiza a vitrine da Loja de Itens. O custo aumenta a cada roll neste andar e reseta no próximo.'
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold font-mono tabular-nums whitespace-nowrap border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              rerollsBlockedByEvent
                                ? 'text-[#6E7C8C] bg-[#0B0E14] border-[#28313C]'
                                : freeShopRerolls > 0
                                  ? 'text-emerald-300 bg-emerald-500/10 border-emerald-400/50 hover:border-emerald-300'
                                  : 'text-[#38C8E8] bg-[#0B0E14] border-[#38C8E8]/45 hover:border-[#38C8E8]'
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                            {rerollsBlockedByEvent ? (
                              <span>Rolar bloqueado</span>
                            ) : freeShopRerolls > 0 ? (
                              <span>Rolar (Grátis · {freeShopRerolls})</span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <span>Rolar</span>
                                <span className="inline-flex items-center gap-0.5 text-amber-300">
                                  <Coins className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{itemShopRerollCost}</span>
                                </span>
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={
                              mutatingRun ||
                              itemPurchasedThisFloor ||
                              (shopTargetBag && inventoryFull) ||
                              !selectedShopItem ||
                              coins < effectiveItemCost
                            }
                            onClick={() => void handleBuyItem()}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              isFreeFor('items')
                                ? 'bg-emerald-400 text-[#080A0E] hover:bg-emerald-300'
                                : shopTargetBag
                                  ? 'bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0]'
                                  : 'bg-amber-400 text-[#080A0E] hover:bg-amber-300'
                            }`}
                          >
                            {isFreeFor('items') ? (
                              <Gift className="w-3.5 h-3.5" />
                            ) : shopTargetBag ? (
                              <Backpack className="w-3.5 h-3.5" />
                            ) : (
                              <Coins className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {itemPurchasedThisFloor
                                ? `Limite ${itemUsed}/${itemMax} atingido`
                                : shopTargetBag && inventoryFull
                                  ? `Mochila cheia (${maxInventorySlots}/${maxInventorySlots})`
                                  : selectedShopItem
                                    ? shopTargetBag
                                      ? effectiveItemCost === 0
                                        ? `Guardar ${selectedShopItem} na Mochila (Grátis)`
                                        : `Guardar ${selectedShopItem} na Mochila (-${effectiveItemCost})`
                                      : effectiveItemCost === 0
                                        ? `Equipar ${selectedShopItem} (Grátis)`
                                        : `Equipar ${selectedShopItem} (-${effectiveItemCost})`
                                    : effectiveItemCost === 0
                                      ? 'Selecione um item (Grátis)'
                                      : `Selecione um item (${effectiveItemCost})`}
                            </span>
                          </button>
                        </div>
                      </div>

                      {shop.items.length === 0 ? (
                        <div className="rounded border border-dashed border-[#2C3745] bg-[#0B0E14] p-4 text-center text-xs text-[#8793A1]">
                          Nenhum item disponível na vitrine agora. Use &ldquo;Rolar&rdquo; para carregar novos itens.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 tall:max-h-64 tall:overflow-y-auto tall:pr-1">
                          {shop.items.map((it) => {
                            const isPurchased = Boolean(it.purchased);
                            const isCurrent = !shopTargetBag && shopMember?.item === it.name;
                            const blockedByFinal = Boolean(
                              !shopTargetBag && it.requiresNotFullyEvolved && shopMember?.isFinalStage
                            );
                            const blockedByClause = !shopTargetBag && teammateItems.has(it.name);
                            const disabled = isPurchased
                              ? true
                              : shopTargetBag
                                ? itemPurchasedThisFloor || inventoryFull
                                : itemPurchasedThisFloor || isCurrent || blockedByFinal || blockedByClause;
                            const isSelected = selectedShopItem === it.name && !isPurchased;
                            return (
                              <button
                                key={it.name}
                                type="button"
                                disabled={disabled}
                                onClick={() => setSelectedShopItem(it.name)}
                                className={`rounded border px-3 py-2 text-left transition-colors flex items-start gap-2.5 ${
                                  disabled
                                    ? 'border-[#1E2633] bg-[#090C11] opacity-45 cursor-not-allowed'
                                    : isSelected
                                      ? shopTargetBag
                                        ? 'border-[#38C8E8] bg-[#38C8E8]/12 cursor-pointer'
                                        : 'border-amber-400 bg-amber-500/12 cursor-pointer'
                                      : 'border-[#242E3B] bg-[#0B0E14] hover:border-[#3E4C5E] cursor-pointer'
                                }`}
                              >
                                <div className="w-8 h-8 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center shrink-0 mt-0.5">
                                  <ItemSprite
                                    name={it.name}
                                    className="w-6 h-6 object-contain"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                                      {it.name}
                                    </span>
                                    <span
                                      className={`font-mono text-[10px] shrink-0 ${
                                        isPurchased ? 'text-emerald-300 font-semibold' : 'text-[#8793A1]'
                                      }`}
                                    >
                                      {isPurchased
                                        ? 'Comprado'
                                        : isCurrent
                                          ? 'Atual'
                                          : blockedByClause
                                            ? 'Em uso'
                                            : blockedByFinal
                                              ? 'Só pré-evo'
                                              : it.category}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-[#8793A1] mt-0.5 line-clamp-2">
                                    {it.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Troca visual de itens + Mochila */}
              <div className="space-y-2.5 border-t border-[#222B36] pt-4">
                <div className="text-xs font-semibold text-[#C3CCD6]">
                  Mochila &amp; Trocas entre Pokémon
                </div>
                <TowerVisualItemManager
                  party={run.party}
                  inventory={inventory}
                  maxInventorySlots={maxInventorySlots}
                  mutatingRun={mutatingRun}
                  selectedShopIndex={isItemShopBlocked ? undefined : safeShopPartyIdx}
                  shopTargetBackpack={!isItemShopBlocked && shopTargetBag}
                  onSelectShopIndex={
                    isItemShopBlocked
                      ? undefined
                      : (idx) => {
                          selectPartyMember(idx);
                        }
                  }
                  onSelectShopBackpack={
                    isItemShopBlocked
                      ? undefined
                      : () => {
                          setShopTargetBag(true);
                          setSelectedShopItem('');
                        }
                  }
                  onSwapItems={onSwapPartyItems}
                  onManageInventory={onManageInventory}
                />
              </div>
            </div>
          )}

          {/* ================= ABA: EVs & NATUREZA ================= */}
          {activeTab === 'evs' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F0F2F5]">
                <SlidersHorizontal className="w-4 h-4 text-cyan-300 shrink-0" />
                <h2>EVs &amp; Natureza</h2>
              </div>
              <TowerEvKitManager
                party={run.party}
                format={run.format}
                mutatingRun={mutatingRun}
                coins={run.coins}
                natureSwapCost={run.shop?.costs?.natureSwap}
                evKitSwapCost={run.shop?.costs?.evKitSwap}
                freeNatureSwaps={run.freeNatureSwaps ?? run.shop?.freeNatureSwaps ?? 0}
                freeEvSwaps={run.freeEvSwaps ?? run.shop?.freeEvSwaps ?? 0}
                selectedPartyIndex={safeShopPartyIdx}
                onSelectPartyIndex={selectPartyMember}
                hideInlinePartySelector
                onOpenTeamDrawer={onOpenTeamDrawer}
                onChangeEvKit={onChangeEvKit}
                onChangeSp={onChangeSp}
                onChangeNature={onChangeNature}
              />
            </div>
          )}

          {/* Barra inferior indicando status para liberar Combate */}
          <div className="border-t border-[#222B36] pt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#8793A1]">
              {combatUnlocked ? (
                <span className="text-emerald-300 font-medium">
                  Todas as etapas concluídas. Pronto para o combate!
                </span>
              ) : (
                <span className="text-amber-300 font-medium flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Atenção: você está pulando etapas com pendências ({resolvedCount}/{totalSteps}).</span>
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={mutatingRun}
              onClick={() => {
                setNotice(null);
                setError(null);
                setPendingSwapChoiceId(null);
                onPickChoice({ proceed: true });
              }}
              data-testid="tower-enter-combat-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded text-xs font-semibold bg-emerald-400 text-[#080A0E] hover:bg-emerald-300 transition-colors cursor-pointer disabled:opacity-45"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>
                {combatUnlocked
                  ? `Ir para Combate · Andar ${run.currentFloor}`
                  : `Ir para Combate mesmo assim (Andar ${run.currentFloor})`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </main>
      </div>

      {pendingCombatModalOpen && !combatUnlocked && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tower-pending-combat-title"
          data-testid="tower-combat-pending-modal"
        >
          <div className="w-full max-w-md rounded-lg border border-[#2D3847] bg-[#0B0E14] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-amber-300">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3
                  id="tower-pending-combat-title"
                  className="text-sm sm:text-base font-bold text-[#F0F2F5]"
                >
                  Existem etapas pós-vitória pendentes
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setPendingCombatModalOpen(false)}
                className="text-[#8793A1] hover:text-[#F0F2F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#C3CCD6]">
              <p>
                Você ainda tem {openPendingSteps.length}{' '}
                {openPendingSteps.length === 1 ? 'etapa pendente' : 'etapas pendentes'} antes de seguir para o{' '}
                <strong className="text-[#F0F2F5]">Andar {run.currentFloor}</strong>:
              </p>
              <ul className="space-y-1 rounded border border-[#222B36] bg-[#10151E] p-2.5">
                {openPendingSteps.map((step) => (
                  <li key={step} className="flex items-center gap-2 text-amber-200 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span>{REWARD_STEP_LABELS[step]}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPendingCombatModalOpen(false);
                  if (openPendingSteps.length > 0) {
                    setActiveTab(openPendingSteps[0]);
                  }
                }}
                className="px-3.5 py-2 rounded text-xs font-semibold text-[#C3CCD6] bg-[#141A24] border border-[#2D3847] hover:border-[#38C8E8] hover:text-[#F0F2F5] cursor-pointer"
              >
                Voltar e revisar
              </button>
              <button
                type="button"
                disabled={mutatingRun}
                data-testid="tower-combat-modal-confirm-btn"
                onClick={() => {
                  setPendingCombatModalOpen(false);
                  setPendingSwapChoiceId(null);
                  onPickChoice({ proceed: true });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-emerald-400 text-[#080A0E] hover:bg-emerald-300 cursor-pointer disabled:opacity-45"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Ir para Combate mesmo assim</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
      {run.party.length > 0 && onToggleTeamDrawer && (
        <TowerTeamDrawer
          party={run.party}
          format={run.format}
          selectedPartyIndex={safeShopPartyIdx}
          onSelectPartyIndex={selectPartyMember}
          activeTab={activeTab}
          coins={coins}
          isOpen={isTeamDrawerOpen}
          onToggleOpen={onToggleTeamDrawer}
          mutatingRun={mutatingRun}
          onReorderParty={onReorderParty}
          onReorderMoves={onReorderMoves}
          replacementTargetSpecies={
            isPartyFull && selectedChoice ? selectedChoice.preview.species : null
          }
          onSelectReplacementSlot={(idx) => {
            if (!selectedChoice) return;
            const chosenId = selectedChoice.choiceId;
            setPendingSwapChoiceId(null);
            onPickChoice({ choiceId: chosenId, replaceIndex: idx });
          }}
          onCancelReplacement={() => setPendingSwapChoiceId(null)}
        />
      )}
    </div>
  );
};
