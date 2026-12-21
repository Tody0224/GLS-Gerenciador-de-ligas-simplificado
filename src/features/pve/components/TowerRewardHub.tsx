import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Backpack,
  Bookmark,
  Check,
  CheckCircle2,
  Coins,
  Gift,
  GitBranch,
  Package,
  RefreshCw,
  ShoppingBag,
  SkipForward,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import {
  PvERoguelikeChoice,
  PvERoguelikeMemberPreview,
  PvERoguelikeRole,
  PvERoguelikeRun,
  PvEShopDivision,
  PvETowerRewardStep,
} from '../../../domain/models/pve';
import {
  checkTowerInventoryEquipCompatibility,
  getPvESpriteCandidates,
} from '../../../domain/pveRules';
import {
  BuyTowerShopParams,
  ChooseTowerBranchParams,
  ManageTowerInventoryParams,
} from '../../../store/usePvEStore';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { ActiveAugmentsStrip } from './TowerAugmentHud';
import { TowerPartySummaryGrid } from './TowerPartySummaryGrid';
import { TowerHubTabId, TowerTabDefinition, TowerTabRail } from './TowerTabRail';

interface TowerRewardHubProps {
  run: PvERoguelikeRun;
  savesCount: number;
  maxSaves: number;
  mutatingRun: boolean;
  onPauseRun: () => void;
  onPickChoice: (params: {
    choiceId?: string;
    choiceIds?: string[];
    replaceIndex?: number;
    skip?: boolean;
    proceed?: boolean;
  }) => void;
  onChooseBranchEvolution: (params: ChooseTowerBranchParams) => void;
  onRerollShop: () => Promise<{ ok: boolean; error?: string }>;
  onRerollRecruit: () => Promise<{ ok: boolean; error?: string }>;
  onBuyShop: (
    params: BuyTowerShopParams
  ) => Promise<{ ok: boolean; error?: string; storedPreviousItem?: string | null }>;
  onSkipRewardStep?: (
    step: PvETowerRewardStep
  ) => Promise<{ ok: boolean; error?: string }>;
  onSwapPartyItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onManageInventory?: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string }>;
}

const ROLE_LABELS: Record<PvERoguelikeRole, string> = {
  physical: 'Atacante Físico',
  special: 'Atacante Especial',
  bulky: 'Defensivo',
  support: 'Suporte',
};

const ROLE_COLORS: Record<PvERoguelikeRole, string> = {
  physical: 'text-orange-300 border-orange-500/35 bg-orange-500/10',
  special: 'text-sky-300 border-sky-500/35 bg-sky-500/10',
  bulky: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10',
  support: 'text-violet-300 border-violet-500/35 bg-violet-500/10',
};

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
                Nv. {mon.level}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="text-[#38C8E8]">{mon.types.join(' / ')}</span>
              <span className="text-[#4F5D6E]">·</span>
              <span className="text-[#C3CCD6]">{stageLabel}</span>
            </div>
            <span
              className={`inline-block text-[10px] font-mono px-1.5 py-0.5 rounded border ${ROLE_COLORS[mon.role]}`}
            >
              {ROLE_LABELS[mon.role]}
            </span>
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

const StepSkipHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  status: 'pending' | 'done' | 'skipped';
  doneLabel?: string;
  skipDisabled?: boolean;
  onSkip?: () => void;
}> = ({
  icon,
  title,
  description,
  status,
  doneLabel = 'Etapa concluída',
  skipDisabled = false,
  onSkip,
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#141A23] border border-dashed border-[#3B4859] text-[10px] font-mono text-[#8793A1]">
            <SkipForward className="w-3 h-3" />
            <span>Etapa pulada</span>
          </span>
        )}
      </div>
      <p className="text-xs text-[#8793A1]">{description}</p>
    </div>

    {onSkip && status === 'pending' && (
      <button
        type="button"
        disabled={skipDisabled}
        onClick={onSkip}
        data-testid="tower-skip-step-btn"
        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded text-xs font-semibold text-[#C3CCD6] bg-[#0B0E14] border border-[#2D3847] hover:border-[#4A5A70] hover:text-[#F0F2F5] transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <SkipForward className="w-3.5 h-3.5" />
        <span>Pular etapa</span>
      </button>
    )}
  </div>
);

export const TowerRewardHub: React.FC<TowerRewardHubProps> = ({
  run,
  savesCount,
  maxSaves,
  mutatingRun,
  onPauseRun,
  onPickChoice,
  onChooseBranchEvolution,
  onRerollShop,
  onRerollRecruit,
  onBuyShop,
  onSkipRewardStep,
  onSwapPartyItems,
  onManageInventory,
}) => {
  const [activeTab, setActiveTab] = useState<TowerHubTabId>('time');
  const [pendingSwapChoiceId, setPendingSwapChoiceId] = useState<string | null>(null);
  const [shopPartyIndex, setShopPartyIndex] = useState(0);
  const [selectedShopItem, setSelectedShopItem] = useState('');
  const [selectedMoveSlot, setSelectedMoveSlot] = useState(0);
  const [selectedNewMove, setSelectedNewMove] = useState('');
  const [selectedNewAbility, setSelectedNewAbility] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [equippingInvIdx, setEquippingInvIdx] = useState<number | null>(null);

  useEffect(() => {
    setActiveTab('time');
    setPendingSwapChoiceId(null);
    setShopPartyIndex(0);
    setSelectedShopItem('');
    setSelectedMoveSlot(0);
    setSelectedNewMove('');
    setSelectedNewAbility('');
    setNotice(null);
    setError(null);
    setEquippingInvIdx(null);
  }, [run.runId, run.currentFloor]);

  const activeSpecies = run.party[shopPartyIndex]?.species || '';
  useEffect(() => {
    setSelectedShopItem('');
    setSelectedNewMove('');
    setSelectedNewAbility('');
  }, [activeSpecies]);

  const isAugmentsMode = run.towerMode === 'augments';
  const mods = run.augmentModifiers;
  const isRecruitBlocked = Boolean(mods?.recruitBlocked);
  const forceFinalFloor = mods?.forceFinalEvolutionFloor ?? 7;
  const isPartyFull = run.party.length >= 6;
  const hasPendingRecruitment = run.pendingChoices.length > 0 && !isRecruitBlocked;
  const selectedChoice = run.pendingChoices.find((c) => c.choiceId === pendingSwapChoiceId);
  const pendingBranches = run.pendingBranchEvolutions || [];
  const hasPendingBranch = pendingBranches.length > 0;
  const coins = run.coins ?? 0;
  const lastCoinsEarned = run.lastCoinsEarned ?? 0;
  const maxInventorySlots = run.maxInventorySlots ?? 6;
  const inventory = (run.itemInventory || []).slice(0, maxInventorySlots);
  const inventoryFull = inventory.length >= maxInventorySlots;

  const shop = run.shop;
  const safeShopPartyIdx = Math.max(
    0,
    Math.min(Math.max(0, run.party.length - 1), shopPartyIndex)
  );
  const shopMember = run.party[safeShopPartyIdx] || null;
  const shopMoveOptions = shop?.moveOptionsByPartyIndex?.[safeShopPartyIdx] || [];
  const shopAbilityOptions = shop?.abilityOptionsByPartyIndex?.[safeShopPartyIdx] || [];

  const itemCost = shop?.costs?.itemSwap ?? 70;
  const moveCost = shop?.costs?.moveSwap ?? 90;
  const abilityCost = shop?.costs?.abilitySwap ?? 80;
  const baseItemCost = shop?.costs?.baseItemSwap ?? itemCost;
  const baseMoveCost = shop?.costs?.baseMoveSwap ?? moveCost;
  const baseAbilityCost = shop?.costs?.baseAbilitySwap ?? abilityCost;
  const megaEvent = shop?.megaEvent?.active ? shop.megaEvent : null;
  const megaCost = megaEvent?.cost ?? shop?.costs?.megaStone ?? 140;
  const baseMegaCost = megaEvent?.baseCost ?? shop?.costs?.baseMegaStone ?? megaCost;
  const isItemShopBlocked = Boolean(shop?.itemShopBlocked);
  const itemPurchasedThisFloor = Boolean(shop?.itemPurchasedThisFloor);
  const movePurchasedThisFloor = Boolean(shop?.movePurchasedThisFloor);
  const abilityPurchasedThisFloor = Boolean(shop?.abilityPurchasedThisFloor);
  const freeShopRerolls = shop?.freeShopRerollsRemaining ?? 0;
  const freeRecruitRerolls = mods?.freeRecruitRerollsRemaining ?? 0;

  const chosenDivision: PvEShopDivision | null =
    run.chosenShopDivision ?? shop?.chosenDivision ?? null;
  const routeFreeRewardClaimed = Boolean(
    run.routeFreeRewardClaimed ?? shop?.routeFreeRewardClaimed
  );
  const isFreeFor = (div: PvEShopDivision) =>
    Boolean(chosenDivision === div && !routeFreeRewardClaimed && !(div === 'items' && isItemShopBlocked));

  const effectiveItemCost = isFreeFor('items') ? 0 : itemCost;
  const effectiveMoveCost = isFreeFor('moves') ? 0 : moveCost;
  const effectiveAbilityCost = isFreeFor('abilities') ? 0 : abilityCost;

  const doneSet = new Set(run.rewardStepsDone || []);
  const skippedSet = new Set(run.rewardStepsSkipped || []);

  const getStepStatus = (step: PvETowerRewardStep): 'pending' | 'done' | 'skipped' => {
    if (doneSet.has(step)) return 'done';
    if (step === 'moves' && movePurchasedThisFloor) return 'done';
    if (step === 'abilities' && abilityPurchasedThisFloor) return 'done';
    if (skippedSet.has(step)) return 'skipped';
    if (step === 'time' && !hasPendingRecruitment && !hasPendingBranch) return 'done';
    return 'pending';
  };

  const timeStatus = getStepStatus('time');
  const lojaStatus = getStepStatus('loja');
  const movesStatus = getStepStatus('moves');
  const abilitiesStatus = getStepStatus('abilities');
  const itemsStatus = getStepStatus('items');

  const resolvedCount = [timeStatus, lojaStatus, movesStatus, abilitiesStatus, itemsStatus].filter(
    (s) => s === 'done' || s === 'skipped'
  ).length;
  const totalSteps = 5;
  const combatUnlocked = resolvedCount >= totalSteps;

  const tabs: TowerTabDefinition[] = [
    {
      id: 'time',
      label: 'Time',
      subtitle:
        timeStatus === 'done'
          ? 'Atualizado'
          : timeStatus === 'skipped'
            ? 'Pulada'
            : hasPendingRecruitment
              ? 'Recrutar'
              : hasPendingBranch
                ? 'Evoluções'
                : 'Revisar',
      status: timeStatus,
    },
    {
      id: 'loja',
      label: 'Loja',
      subtitle:
        lojaStatus === 'done'
          ? 'Comprado'
          : lojaStatus === 'skipped'
            ? 'Pulada'
            : megaEvent
              ? 'Mercado Mega'
              : 'Fechada',
      status: lojaStatus,
    },
    {
      id: 'moves',
      label: 'Golpes',
      subtitle:
        movesStatus === 'done'
          ? '1/1 usado'
          : movesStatus === 'skipped'
            ? 'Pulada'
            : isFreeFor('moves')
              ? '1× grátis'
              : `${moveCost} moedas`,
      status: movesStatus,
    },
    {
      id: 'abilities',
      label: 'Habilidades',
      subtitle:
        abilitiesStatus === 'done'
          ? '1/1 usado'
          : abilitiesStatus === 'skipped'
            ? 'Pulada'
            : isFreeFor('abilities')
              ? '1× grátis'
              : `${abilityCost} moedas`,
      status: abilitiesStatus,
    },
    {
      id: 'items',
      label: 'Itens',
      subtitle:
        itemsStatus === 'done'
          ? '1/1 usado'
          : itemsStatus === 'skipped'
            ? 'Pulada'
            : itemPurchasedThisFloor
              ? 'Limite 1/1'
              : isFreeFor('items')
                ? '1× grátis'
                : `${itemCost} moedas`,
      status: itemsStatus,
    },
    {
      id: 'combate',
      label: 'Combate',
      subtitle: combatUnlocked ? `Andar ${run.currentFloor}` : `Bloqueada`,
      status: combatUnlocked ? 'ready' : 'locked',
      badgeText: `${resolvedCount}/${totalSteps}`,
    },
  ];

  const handleSelectTab = (tabId: TowerHubTabId) => {
    setNotice(null);
    setError(null);
    if (tabId === 'combate') {
      if (!combatUnlocked) return;
      setPendingSwapChoiceId(null);
      onPickChoice({ proceed: true });
      return;
    }
    setActiveTab(tabId);
  };

  const handleSkipStep = async (step: PvETowerRewardStep) => {
    if (!onSkipRewardStep) return;
    setNotice(null);
    setError(null);
    setPendingSwapChoiceId(null);
    const res = await onSkipRewardStep(step);
    if (res.ok) {
      const labelMap: Record<PvETowerRewardStep, string> = {
        time: 'Time',
        loja: 'Loja',
        moves: 'Golpes',
        abilities: 'Habilidades',
        items: 'Itens',
      };
      setNotice(`Etapa "${labelMap[step]}" pulada.`);
    } else {
      setError(res.error || 'Não foi possível pular esta etapa.');
    }
  };

  const teammateItems = new Set(
    run.party
      .filter((_, i) => i !== safeShopPartyIdx)
      .map((m) => m.item)
      .filter((it): it is string => Boolean(it))
  );

  const handleBuyItem = async () => {
    if (!shopMember || !selectedShopItem) return;
    setNotice(null);
    setError(null);
    const wasFree = isFreeFor('items');
    const res = await onBuyShop({
      kind: 'item',
      partyIndex: safeShopPartyIdx,
      itemName: selectedShopItem,
    });
    if (res.ok) {
      const storedNote = res.storedPreviousItem
        ? ` (${res.storedPreviousItem} guardado na Mochila)`
        : '';
      setNotice(
        `Item de ${shopMember.species} trocado para ${selectedShopItem}!${storedNote}${wasFree ? ' (Grátis pela rota!)' : ''}`
      );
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
    targetPartyIdx: number,
    isSignatureItem = false
  ) => {
    const targetMon = run.party[targetPartyIdx];
    if (!targetMon || !stoneName) return;
    setNotice(null);
    setError(null);
    const res = await onBuyShop({
      kind: 'mega',
      partyIndex: targetPartyIdx,
      itemName: stoneName,
    });
    if (res.ok) {
      const storedNote = res.storedPreviousItem
        ? ` (${res.storedPreviousItem} guardado na Mochila)`
        : '';
      setNotice(
        isSignatureItem
          ? `Item assinatura ${stoneName} equipado em ${targetMon.species}!${storedNote}`
          : `${stoneName} equipada em ${targetMon.species}!${storedNote}`
      );
    } else {
      setError(res.error || 'Não foi possível concluir a compra no Mercado Mega.');
    }
  };

  const handleEquipFromInventory = async (partyIndex: number) => {
    if (!onManageInventory || equippingInvIdx === null) return;
    const itemName = inventory[equippingInvIdx];
    const targetMon = run.party[partyIndex];
    if (!itemName || !targetMon) return;
    setNotice(null);
    setError(null);
    const res = await onManageInventory({
      action: 'equip',
      inventoryIndex: equippingInvIdx,
      partyIndex,
    });
    setEquippingInvIdx(null);
    if (res.ok) {
      setNotice(`${itemName} equipado em ${targetMon.species}!`);
    } else {
      setError(res.error || 'Não foi possível equipar o item.');
    }
  };

  const handleDiscardInventory = async (invIdx: number) => {
    if (!onManageInventory) return;
    const itemName = inventory[invIdx];
    if (!itemName) return;
    setNotice(null);
    setError(null);
    setEquippingInvIdx(null);
    const res = await onManageInventory({
      action: 'discard',
      inventoryIndex: invIdx,
    });
    if (res.ok) {
      setNotice(`${itemName} descartado da Mochila.`);
    } else {
      setError(res.error || 'Não foi possível descartar o item.');
    }
  };

  const renderMemberSelector = (stepLabel: string) => (
    <div className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8793A1]">
        {stepLabel}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5 sm:gap-2">
        {run.party.map((mon, idx) => {
          const isSelected = idx === safeShopPartyIdx;
          return (
            <button
              key={`${mon.lineId}-tab-${idx}`}
              type="button"
              onClick={() => {
                setShopPartyIndex(idx);
                setSelectedShopItem('');
                setSelectedNewMove('');
                setSelectedNewAbility('');
                setSelectedMoveSlot(0);
              }}
              className={`rounded border px-2 py-2 flex items-center gap-2 text-left transition-colors cursor-pointer ${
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
                <div className="flex items-center gap-1 text-[10px] font-mono text-[#8793A1] min-w-0">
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
            </button>
          );
        })}
      </div>
    </div>
  );

  const progressPercent = Math.round((run.floorsCleared / run.totalFloors) * 100);
  const remainingFloors = Math.max(0, run.totalFloors - run.floorsCleared);
  const equippingItemName =
    equippingInvIdx !== null && inventory[equippingInvIdx] ? inventory[equippingInvIdx] : null;

  return (
    <div className="space-y-4">
      {/* Header persistente entre batalhas */}
      <section className="gls-panel overflow-hidden">
        <div className="h-[2px] w-full" style={{ background: 'var(--gls-rainbow)' }} />
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  ANDAR {run.floorsCleared} VENCIDO · PRÓXIMO: ANDAR{' '}
                  {String(run.currentFloor).padStart(2, '0')}/{run.totalFloors} · Faltam{' '}
                  {remainingFloors}
                </span>
                {isAugmentsMode && <span className="text-amber-300">· MODO AUGMENTS</span>}
              </div>
              <h2
                className="text-lg sm:text-xl font-bold text-[#F0F2F5]"
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                Preparação Pós-Vitória · 1 mudança de cada por vitória
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={mutatingRun}
                onClick={onPauseRun}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-[#C3CCD6] bg-[#0B0E14] border border-[#28313C] hover:text-[#F0F2F5] hover:border-[#38C8E8]/60 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#38C8E8]" />
                <span>Saves ({savesCount}/{maxSaves})</span>
              </button>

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
            </div>
          </div>

          <div className="w-full h-1.5 bg-[#0B0E14] border border-[#222B36] rounded overflow-hidden">
            <div
              className="h-full bg-[#38C8E8] transition-all"
              style={{ width: `${Math.max(4, progressPercent)}%` }}
            />
          </div>

          {isAugmentsMode && (
            <div className="pt-1 border-t border-[#1D2430]">
              <ActiveAugmentsStrip
                augments={run.activeAugments || []}
                currentFloor={run.currentFloor}
              />
            </div>
          )}
        </div>
      </section>

      {/* Corpo principal: Abas verticais à ESQUERDA + Aba aberta à direita */}
      <div className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)] gap-4 items-start">
        <TowerTabRail
          tabs={tabs}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          resolvedCount={resolvedCount}
          totalSteps={totalSteps}
          isRewardPhase
        />

        <main
          className="gls-panel p-4 sm:p-5 space-y-4 min-w-0"
          data-testid={`tower-active-panel-${activeTab}`}
        >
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

          {/* ================= ABA: TIME ================= */}
          {activeTab === 'time' && (
            <div className="space-y-5">
              <StepSkipHeader
                icon={<Users className="w-4 h-4 text-[#38C8E8]" />}
                title="Time & Recrutamento"
                description="Evolua Pokémon elegíveis, escolha seu novo integrante (se houver) e troque itens entre o time gratuitamente."
                status={timeStatus}
                doneLabel="Time atualizado"
                skipDisabled={mutatingRun}
                onSkip={() => void handleSkipStep('time')}
              />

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
                    {pendingBranches.map((branch) => (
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
                            className="px-2.5 py-1 rounded text-[11px] bg-[#141A24] border border-[#2F3A48] text-[#C8D2DE] hover:text-[#F0F2F5] cursor-pointer disabled:opacity-50"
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
                              className="rounded border border-[#242E3B] bg-[#101621] p-2.5 flex flex-col justify-between gap-2"
                            >
                              <div className="flex items-center gap-2">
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
                                className="w-full py-1.5 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-50"
                              >
                                Evoluir para {opt.preview.species}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recrutamento 1 de 3 */}
              {isRecruitBlocked ? (
                <div className="rounded border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Recrutamento bloqueado por {mods?.recruitBlockedBy || 'Augment de Risco'}.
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
                            setPendingSwapChoiceId(choice.choiceId);
                          } else {
                            onPickChoice({ choiceId: choice.choiceId });
                          }
                        }}
                      />
                    ))}
                  </div>

                  {isPartyFull && selectedChoice && (
                    <div className="border-t border-[#222B36] pt-3 space-y-2">
                      <div className="text-xs font-semibold text-[#F0F2F5]">
                        Quem sai para entrar{' '}
                        <span className="text-[#38C8E8]">{selectedChoice.preview.species}</span>?
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {run.party.map((mon, idx) => (
                          <button
                            key={`${mon.lineId}-${idx}`}
                            type="button"
                            disabled={mutatingRun}
                            onClick={() => {
                              const chosenId = selectedChoice.choiceId;
                              setPendingSwapChoiceId(null);
                              onPickChoice({ choiceId: chosenId, replaceIndex: idx });
                            }}
                            className="border border-[#28313C] hover:border-red-400/70 bg-[#0B0E14] rounded px-2.5 py-2 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <SpriteBox
                              dexNum={mon.dexNum}
                              species={mon.species}
                              spriteId={mon.spriteId}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#F0F2F5] truncate">
                                {mon.species}
                              </div>
                              <div className="text-[10px] font-mono text-red-300">Substituir</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}

              <TowerPartySummaryGrid
                party={run.party}
                format={run.format}
                columns={3}
                enableItemSwap={run.party.length >= 2}
                enableInventoryActions={Boolean(onManageInventory)}
                inventoryFull={inventoryFull}
                mutatingRun={mutatingRun}
                onSwapItems={onSwapPartyItems}
                onStoreItem={
                  onManageInventory
                    ? (partyIndex) => onManageInventory({ action: 'store', partyIndex })
                    : undefined
                }
                headerTitle={`Sua Equipe (${run.party.length}/6)`}
                headerSubtitle="Troque itens entre o time gratuitamente ou envie para a Mochila."
              />
            </div>
          )}

          {/* ================= ABA: LOJA (MERCADO MEGA & ASSINATURAS) ================= */}
          {activeTab === 'loja' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<ShoppingBag className="w-4 h-4 text-fuchsia-300" />}
                title="Loja · Mercado Mega & Assinaturas"
                description="Compre Mega Pedras ou Itens Assinatura compatíveis com sua equipe (compartilha o limite de 1 item por vitória)."
                status={lojaStatus}
                doneLabel="Compra realizada"
                skipDisabled={mutatingRun}
                onSkip={() => void handleSkipStep('loja')}
              />

              {itemPurchasedThisFloor && (
                <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Limite de itens por vitória atingido (1/1). Golpes e Habilidades seguem
                    disponíveis.
                  </span>
                </div>
              )}

              {!megaEvent ? (
                <div className="rounded border border-dashed border-[#2C3745] bg-[#0B0E14] p-6 text-center space-y-3">
                  <ShoppingBag className="w-7 h-7 text-[#6E7C8C] mx-auto" />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#F0F2F5]">
                      Mercado Mega fechado neste andar
                    </div>
                    <p className="text-xs text-[#8793A1] max-w-md mx-auto">
                      A loja especial de Mega Pedras e Itens Assinatura reabre em marcos ou
                      aleatoriamente após vitórias. Pule esta etapa para liberar o Combate.
                    </p>
                  </div>
                  {onSkipRewardStep && lojaStatus === 'pending' && (
                    <button
                      type="button"
                      disabled={mutatingRun}
                      onClick={() => void handleSkipStep('loja')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-45"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Pular etapa da Loja</span>
                    </button>
                  )}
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
                    <div className="rounded border border-fuchsia-400/35 bg-[#0B0E14] px-2.5 py-1 font-mono flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-amber-300" />
                      {megaCost < baseMegaCost && (
                        <span className="line-through text-[#6E7C8C]">{baseMegaCost}</span>
                      )}
                      <span className="font-bold text-amber-300">{megaCost} moedas</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {megaEvent.items.map((stone) => {
                      const isSignature = Boolean(stone.isSignatureItem);
                      const entryCost =
                        stone.cost ?? (isSignature ? (megaEvent.signatureCost ?? 95) : megaCost);
                      const matchingIndices = stone.matchingPartyIndices || [];
                      const targetIdx =
                        matchingIndices.length > 0
                          ? matchingIndices.includes(safeShopPartyIdx)
                            ? safeShopPartyIdx
                            : matchingIndices[0]
                          : -1;
                      const targetMon = targetIdx >= 0 ? run.party[targetIdx] : null;
                      const isAlreadyHeld = Boolean(targetMon && targetMon.item === stone.name);
                      const isUsedByOther = run.party.some(
                        (m, idx) => idx !== targetIdx && m.item === stone.name
                      );
                      const canAfford = coins >= entryCost;
                      const canBuy =
                        Boolean(targetMon) &&
                        !itemPurchasedThisFloor &&
                        !isAlreadyHeld &&
                        !isUsedByOther &&
                        canAfford &&
                        !mutatingRun;

                      return (
                        <div
                          key={stone.name}
                          className={`rounded border p-3 flex flex-col justify-between gap-3 ${
                            targetMon
                              ? isSignature
                                ? 'border-amber-400/45 bg-[#0B0E14]'
                                : 'border-fuchsia-400/40 bg-[#0B0E14]'
                              : 'border-[#242E3B] bg-[#090C11]/85 opacity-80'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center gap-2.5">
                              {isSignature && targetMon ? (
                                <SpriteBox
                                  dexNum={targetMon.dexNum}
                                  species={targetMon.species}
                                  spriteId={targetMon.spriteId}
                                  size="sm"
                                />
                              ) : isSignature ? (
                                <div className="w-11 h-11 shrink-0 rounded bg-[#141A24] border border-amber-400/35 flex items-center justify-center">
                                  <ItemSprite
                                    name={stone.name}
                                    className="w-6 h-6 object-contain"
                                    loading="lazy"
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
                                    loading="lazy"
                                  />
                                  <span className="text-xs font-bold text-[#F0F2F5] truncate">
                                    {stone.name}
                                  </span>
                                </div>
                                <div
                                  className={`text-[10px] font-medium truncate ${
                                    isSignature ? 'text-amber-300' : 'text-fuchsia-300'
                                  }`}
                                >
                                  {isSignature
                                    ? `Assinatura · ${stone.signatureMatchSpecies || stone.signatureTargetSpecies?.join('/') || ''}`
                                    : stone.megaFormSpecies}
                                </div>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#8793A1] leading-snug line-clamp-2">
                              {isSignature
                                ? stone.description
                                : `${(stone.megaTypes || []).join(' / ')}${stone.megaAbility ? ` · ${stone.megaAbility}` : ''}`}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => {
                              if (targetIdx >= 0) {
                                void handleBuyMegaStone(stone.name, targetIdx, isSignature);
                              }
                            }}
                            className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold transition-colors ${
                              isAlreadyHeld
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                                : canBuy
                                  ? isSignature
                                    ? 'bg-amber-400 text-[#080A0E] hover:bg-amber-300 cursor-pointer'
                                    : 'bg-fuchsia-400 text-[#080A0E] hover:bg-fuchsia-300 cursor-pointer'
                                  : 'bg-[#141A24] text-[#6E7C8C] border border-[#242E3B] cursor-not-allowed'
                            }`}
                          >
                            {isAlreadyHeld ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Equipada</span>
                              </>
                            ) : itemPurchasedThisFloor ? (
                              <span>Limite 1/1 atingido</span>
                            ) : targetMon ? (
                              <>
                                <Coins className="w-3.5 h-3.5" />
                                <span>
                                  {canAfford
                                    ? `Equipar (-${entryCost})`
                                    : `Faltam ${entryCost - coins}`}
                                </span>
                              </>
                            ) : (
                              <span>Sem compatível</span>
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

          {/* ================= ABA: GOLPES (1/1 por vitória) ================= */}
          {activeTab === 'moves' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<Wand2 className="w-4 h-4 text-sky-300" />}
                title="Dojo de Golpes (1 por vitória)"
                description={
                  isFreeFor('moves')
                    ? 'Bônus da rota vencida: sua troca de golpe neste andar é GRÁTIS.'
                    : `Altere 1 golpe legal de qualquer Pokémon do seu time (${moveCost} moedas).`
                }
                status={movesStatus}
                doneLabel="1/1 Golpe alterado"
                skipDisabled={mutatingRun}
                onSkip={() => void handleSkipStep('moves')}
              />

              {movePurchasedThisFloor && (
                <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Limite de golpes por vitória atingido (1/1).</span>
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
                      {shopMember.moves.map((mv, slotIdx) => (
                        <button
                          key={`${mv}-${slotIdx}`}
                          type="button"
                          onClick={() => setSelectedMoveSlot(slotIdx)}
                          className={`px-3 py-2 rounded border text-xs font-mono text-left cursor-pointer ${
                            selectedMoveSlot === slotIdx
                              ? 'border-[#38C8E8] bg-[#13202E] text-[#F0F2F5]'
                              : 'border-[#242E3B] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3E4C5E]'
                          }`}
                        >
                          <div className="text-[10px] text-[#8793A1]">Slot #{slotIdx + 1}</div>
                          <div className="truncate font-semibold">{mv}</div>
                        </button>
                      ))}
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
                          ? 'Limite 1/1 atingido'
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                    {shopMoveOptions.map((mv) => {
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
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= ABA: HABILIDADES (1/1 por vitória) ================= */}
          {activeTab === 'abilities' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<Sparkles className="w-4 h-4 text-violet-300" />}
                title="Laboratório de Habilidades (1 por vitória)"
                description={
                  isFreeFor('abilities')
                    ? 'Bônus da rota vencida: sua troca de habilidade neste andar é GRÁTIS.'
                    : `Altere 1 habilidade legal de qualquer Pokémon do seu time (${abilityCost} moedas).`
                }
                status={abilitiesStatus}
                doneLabel="1/1 Habilidade alterada"
                skipDisabled={mutatingRun}
                onSkip={() => void handleSkipStep('abilities')}
              />

              {abilityPurchasedThisFloor && (
                <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Limite de habilidades por vitória atingido (1/1).</span>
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
                          ? 'Limite 1/1 atingido'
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

          {/* ================= ABA: ITENS (1/1 + MOCHILA) ================= */}
          {activeTab === 'items' && (
            <div className="space-y-4">
              <StepSkipHeader
                icon={<Package className="w-4 h-4 text-amber-300" />}
                title="Itens & Mochila (1 compra por vitória)"
                description={
                  isFreeFor('items')
                    ? 'Bônus da rota vencida: sua compra de item neste andar é GRÁTIS.'
                    : `Compre 1 item competitivo para sua equipe (${itemCost} moedas) ou equipe itens da Mochila.`
                }
                status={itemsStatus}
                doneLabel="1/1 Item adquirido"
                skipDisabled={mutatingRun}
                onSkip={() => void handleSkipStep('items')}
              />

              {/* Mochila de 6 slots */}
              {onManageInventory && (
                <div className="rounded border border-[#242E3B] bg-[#0B0E14] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1.5 text-amber-300 uppercase tracking-[0.06em]">
                      <Backpack className="w-3.5 h-3.5" />
                      <span>
                        Mochila ({inventory.length}/{maxInventorySlots})
                      </span>
                    </span>
                    <span className="text-[#6E7C8C]">Equipar ou descartar não gasta o limite</span>
                  </div>

                  {inventory.length === 0 ? (
                    <div className="text-[11px] text-[#6E7C8C]">
                      Nenhum item guardado. Itens substituídos aparecem aqui.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {inventory.map((itName, invIdx) => {
                        const isPickingTarget = equippingInvIdx === invIdx;
                        return (
                          <div
                            key={`${itName}-${invIdx}`}
                            className={`rounded border px-2.5 py-2 flex items-center justify-between gap-2 ${
                              isPickingTarget
                                ? 'border-amber-400 bg-amber-500/10'
                                : 'border-[#222B36] bg-[#10151F]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <ItemSprite
                                name={itName}
                                className="w-4 h-4 object-contain shrink-0"
                                loading="lazy"
                              />
                              <span className="text-[11px] font-medium text-[#F0F2F5] truncate">
                                {itName}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={mutatingRun}
                                onClick={() =>
                                  setEquippingInvIdx(isPickingTarget ? null : invIdx)
                                }
                                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#1A2433] text-[#38C8E8] hover:bg-[#233246] cursor-pointer"
                              >
                                Usar
                              </button>
                              <button
                                type="button"
                                disabled={mutatingRun}
                                aria-label={`Descartar ${itName}`}
                                onClick={() => void handleDiscardInventory(invIdx)}
                                className="p-1 rounded text-[#6E7C8C] hover:text-red-300 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {equippingItemName && (
                    <div className="border-t border-[#222B36] pt-2 space-y-1.5">
                      <div className="text-[11px] text-amber-200">
                        Equipar <strong>{equippingItemName}</strong> em quem?
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {run.party.map((mon, pIdx) => {
                          const compat = checkTowerInventoryEquipCompatibility(
                            mon,
                            equippingItemName,
                            run.party,
                            pIdx
                          );
                          return (
                            <button
                              key={`${mon.lineId}-inv-${pIdx}`}
                              type="button"
                              disabled={mutatingRun || !compat.allowed}
                              onClick={() => void handleEquipFromInventory(pIdx)}
                              title={compat.reason || undefined}
                              className="px-2.5 py-1 rounded text-[11px] font-medium border border-[#2C3745] bg-[#121923] text-[#F0F2F5] hover:border-amber-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {mon.species}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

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
                        Limite de itens por vitória atingido (1/1) — a Mochila segue liberada.
                      </span>
                    </div>
                  )}

                  {renderMemberSelector('1. Selecione o Pokémon')}

                  {shopMember && shop && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] text-[#8793A1]">
                          Vitrine com {shop.items.length} itens
                          {itemCost < baseItemCost && !isFreeFor('items') && (
                            <span className="text-emerald-300 ml-1.5 font-mono">
                              (de {baseItemCost} por {itemCost})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {freeShopRerolls > 0 && (
                            <button
                              type="button"
                              disabled={mutatingRun}
                              onClick={() => void onRerollShop()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold text-[#38C8E8] bg-[#0B0E14] border border-[#38C8E8]/45 hover:border-[#38C8E8] cursor-pointer disabled:opacity-45"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Atualizar ({freeShopRerolls})</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={
                              mutatingRun ||
                              itemPurchasedThisFloor ||
                              !selectedShopItem ||
                              coins < effectiveItemCost
                            }
                            onClick={() => void handleBuyItem()}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              isFreeFor('items')
                                ? 'bg-emerald-400 text-[#080A0E] hover:bg-emerald-300'
                                : 'bg-amber-400 text-[#080A0E] hover:bg-amber-300'
                            }`}
                          >
                            {isFreeFor('items') ? (
                              <Gift className="w-3.5 h-3.5" />
                            ) : (
                              <Coins className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {itemPurchasedThisFloor
                                ? 'Limite 1/1 atingido'
                                : selectedShopItem
                                  ? effectiveItemCost === 0
                                    ? `Equipar ${selectedShopItem} (Grátis)`
                                    : `Equipar ${selectedShopItem} (-${effectiveItemCost})`
                                  : effectiveItemCost === 0
                                    ? 'Selecione um item (Grátis)'
                                    : `Selecione um item (${effectiveItemCost})`}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                        {shop.items.map((it) => {
                          const isCurrent = shopMember.item === it.name;
                          const blockedByFinal = Boolean(
                            it.requiresNotFullyEvolved && shopMember.isFinalStage
                          );
                          const blockedByClause = teammateItems.has(it.name);
                          const disabled =
                            itemPurchasedThisFloor || isCurrent || blockedByFinal || blockedByClause;
                          const isSelected = selectedShopItem === it.name;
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
                                    ? 'border-amber-400 bg-amber-500/12 cursor-pointer'
                                    : 'border-[#242E3B] bg-[#0B0E14] hover:border-[#3E4C5E] cursor-pointer'
                              }`}
                            >
                              <div className="w-8 h-8 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center shrink-0 mt-0.5">
                                <ItemSprite
                                  name={it.name}
                                  className="w-6 h-6 object-contain"
                                  loading="lazy"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                                    {it.name}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#8793A1] shrink-0">
                                    {isCurrent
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
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Barra inferior indicando status para liberar Combate */}
          <div className="border-t border-[#222B36] pt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#8793A1]">
              {combatUnlocked ? (
                <span className="text-emerald-300 font-medium">
                  Todas as {totalSteps} etapas foram resolvidas! A aba Combate está liberada.
                </span>
              ) : (
                <span>
                  Resolva ou pule todas as etapas ({resolvedCount}/{totalSteps}) para liberar a aba{' '}
                  <strong className="text-[#F0F2F5]">Combate</strong>.
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!combatUnlocked || mutatingRun}
              onClick={() => handleSelectTab('combate')}
              data-testid="tower-enter-combat-btn"
              className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded text-xs font-semibold transition-colors ${
                combatUnlocked
                  ? 'bg-emerald-400 text-[#080A0E] hover:bg-emerald-300 cursor-pointer'
                  : 'bg-[#141A24] text-[#6E7C8C] border border-[#242E3B] cursor-not-allowed'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>
                {combatUnlocked
                  ? `Ir para Combate · Andar ${run.currentFloor}`
                  : `Combate bloqueado (${resolvedCount}/${totalSteps})`}
              </span>
              {combatUnlocked && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};
