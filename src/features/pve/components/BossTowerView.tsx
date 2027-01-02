import React, { useEffect, useMemo, useState } from 'react';
import { TowerMilestoneTrack, TowerStatusChips } from '../ui/TowerHudChips';
import {
  Bookmark,
  Calendar,
  Check,
  Coins,
  Gift,
  GitBranch,
  Loader2,
  Package,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEEvKitId,
  PvEFormat,
  PvERoguelikeChoice,
  PvERoguelikeMemberPreview,
  PvERoguelikeRun,
  PvEShopDivision,
  PvEStatMap,
  PvETowerMode,
  PvETowerRewardStep,
  PvETowerSaveSummary,
  PvETowerSector,
  PvEWeeklyTowerInfo,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates, resolveEvKitDisplay } from '../../../domain/pveRules';
import {
  BuyTowerShopParams,
  ChooseTowerBranchParams,
  ClaimTowerSignatureMoveParams,
  ManageTowerInventoryParams,
} from '../../../store/usePvEStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { shouldUseLocalBrowserCache } from '../../../services/storage/localBrowserCache';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TowerAugmentDraftView } from './TowerAugmentDraftView';
import { ActiveAugmentsStrip } from './TowerAugmentHud';
import { TowerEvKitManager } from './TowerEvKitManager';
import { TowerRouteMap } from './TowerRouteMap';
import { TowerEnemyPicker } from './TowerEnemyPicker';
import { TowerEventChoicePanel } from './TowerEventChoicePanel';
import { TowerRewardHub } from './TowerRewardHub';
import { TowerRunHeader } from './TowerRunHeader';
import { TowerSignatureMoveBanner } from './TowerSignatureMoveBanner';
import { TowerHubTabId, TowerTabDefinition, TowerTabRail } from './TowerTabRail';
import { TowerTeamDrawer } from './TowerTeamDrawer';
import { TowerVisualItemManager } from './TowerVisualItemManager';

interface BossTowerViewProps {
  sectors: PvETowerSector[];
  bestFloor: number;
  totalFloors: number;
  weekly?: PvEWeeklyTowerInfo;
  activeRun: PvERoguelikeRun | null;
  savedRuns?: PvETowerSaveSummary[];
  maxSaves?: number;
  starting: boolean;
  mutatingRun: boolean;
  topBarRightSlot?: React.ReactNode;
  errorBanner?: React.ReactNode;
  onStartRun: (format: PvEFormat, towerMode: PvETowerMode) => void;
  onPickChoice: (params: {
    choiceId?: string;
    choiceIds?: string[];
    replaceIndex?: number;
    skip?: boolean;
    proceed?: boolean;
  }) => void;
  onPickAugment: (augmentId: string) => void;
  onRerollAugmentSlot: (slotIndex: number) => void;
  onRerollShop: (target?: 'items' | 'special') => Promise<{ ok: boolean; error?: string }>;
  onRerollRecruit: () => Promise<{ ok: boolean; error?: string }>;
  onChooseBranchEvolution: (params: ChooseTowerBranchParams) => void;
  onClaimSignatureMove?: (
    params: ClaimTowerSignatureMoveParams
  ) => Promise<{ ok: boolean; error?: string; learnedMove?: string } | void>;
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
  onRerollStarters?: (choiceId: string) => Promise<{ ok: boolean; error?: string }>;
  onManageInventory?: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string; coinsEarned?: number; soldItem?: string }>;
  onSelectEnemy: (
    selection:
      | PvEEnemyTier
      | { laneIndex?: number; tier?: PvEEnemyTier; division?: PvEShopDivision }
  ) => void;
  onResolveSpecialNode?: (params: {
    laneIndex: number;
    eventOptionId?: string;
  }) => Promise<{ ok: boolean; error?: string; notice?: string }>;
  onChooseShopDivision: (division: PvEShopDivision) => void;
  onLoadSave: (runId: string) => void;
  onPauseRun: () => void;
  onDeleteSave: (runId: string) => void;
  onAbandonRun: () => void;
  onStartBattle: () => void;
}

function getStageLabel(member: PvERoguelikeMemberPreview): string {
  if (member.isFinalStage) return 'Final';
  if (member.stageIndex === 0) return 'Base';
  return 'Intermediário';
}

const SpriteBox: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
  size?: 'sm' | 'md';
}> = ({ dexNum, species, spriteId, size = 'md' }) => {
  const candidates = useMemo(
    () => getPvESpriteCandidates(dexNum, spriteId, species),
    [dexNum, spriteId, species]
  );
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, spriteId, species]);

  const url = candidates[step] ?? null;
  const boxClass = size === 'sm' ? 'w-11 h-11' : 'w-14 h-14';

  return (
    <div
      className={`${boxClass} shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5`}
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
        <span className="font-mono text-xs font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

const RoguelikeChoiceCard: React.FC<{
  choice: PvERoguelikeChoice;
  selected?: boolean;
  selectionOrder?: number | null;
  disabled?: boolean;
  actionLabel: string;
  onSelect: () => void;
  onReroll?: () => void;
  rerollDisabled?: boolean;
  rerollLoading?: boolean;
  rerollTestId?: string;
  rerollTitle?: string;
}> = ({
  choice,
  selected = false,
  selectionOrder = null,
  disabled = false,
  actionLabel,
  onSelect,
  onReroll,
  rerollDisabled = false,
  rerollLoading = false,
  rerollTestId,
  rerollTitle,
}) => {
  const mon = choice.preview;

  return (
    <div
      className={`border rounded bg-[#0B0E14] p-4 flex flex-col justify-between gap-3.5 transition-colors ${
        selected
          ? 'border-[#38C8E8] bg-[#131C26]'
          : 'border-[#28313C] hover:border-[#3E4C5E]'
      }`}
    >
      <div className="space-y-3">
        {/* Topo: sprite + nome + estágio/papel */}
        <div className="flex items-start gap-3">
          <SpriteBox dexNum={mon.dexNum} species={mon.species} spriteId={mon.spriteId} size="md" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <h3 className="text-sm font-bold text-[#F0F2F5] truncate">{mon.species}</h3>
              {selectionOrder ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#38C8E8] text-[#080A0E] font-mono text-[10px] font-bold shrink-0">
                  <Check className="w-3 h-3" />
                  <span>#{selectionOrder}</span>
                </span>
              ) : (
                <span className="font-mono text-[10px] uppercase text-[#8793A1] shrink-0">
                  {typeof mon.level === 'number'
                    ? `Nv.${mon.level} · ${getStageLabel(mon)}`
                    : getStageLabel(mon)}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[#8793A1]">
              {mon.types.join(' / ')}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {(() => {
                const evKit = resolveEvKitDisplay(mon);
                return (
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono ${evKit.badgeClass}`}
                    title={evKit.evs}
                  >
                    {evKit.label}
                  </span>
                );
              })()}
              {mon.nextEvolutionSpecies && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300">
                  <Sparkles className="w-3 h-3" />
                  <span>→ {mon.nextEvolutionSpecies}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Build individual coerente (sem Terastallization) */}
        <div className="border-t border-[#1D2430] pt-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2 text-[#C3CCD6]">
            <span className="text-[#8793A1]">Item</span>
            <span className="inline-flex items-center gap-1.5 font-mono truncate min-w-0">
              {mon.item && (
                <ItemSprite
                  name={mon.item}
                  className="w-4 h-4 object-contain shrink-0"
                  loading="lazy"
                />
              )}
              <span className="truncate">{mon.item || '—'}</span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[#C3CCD6]">
            <span className="text-[#8793A1]">Habilidade</span>
            <span className="font-mono truncate">{mon.ability || '—'}</span>
          </div>
          {mon.nature && (
            <div className="flex items-center justify-between gap-2 text-[#C3CCD6]">
              <span className="text-[#8793A1]">Natureza</span>
              <span className="font-mono truncate">{mon.nature}</span>
            </div>
          )}
          {mon.evs && (
            <div className="flex items-center justify-between gap-2 text-[#C3CCD6]">
              <span className="text-[#8793A1]">EVs</span>
              <span className="font-mono text-[10px] text-[#38C8E8] truncate text-right" title={mon.evs}>
                {mon.evs}
              </span>
            </div>
          )}
        </div>

        {/* 4 golpes */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          {mon.moves.map((mv) => (
            <div
              key={mv}
              className="px-2 py-1 rounded bg-[#141A24] border border-[#222B36] text-[10px] font-mono text-[#D7DFE8] truncate"
              title={mv}
            >
              {mv}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onSelect}
          aria-pressed={selectionOrder !== null ? selected : undefined}
          className={`flex-1 min-w-0 py-2 px-3 rounded text-xs font-semibold transition-colors cursor-pointer ${
            selected
              ? 'bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0]'
              : 'bg-[#1A2029] text-[#F0F2F5] border border-[#28313C] hover:border-[#38C8E8] hover:text-[#38C8E8]'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <span className="truncate block">{actionLabel}</span>
        </button>

        {onReroll && (
          <button
            type="button"
            disabled={rerollDisabled}
            onClick={onReroll}
            data-testid={rerollTestId}
            aria-label={`Roletar ${mon.species}`}
            title={rerollTitle || 'Roletar apenas este Pokémon inicial'}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 rounded text-xs font-semibold text-[#38C8E8] bg-[#101824] border border-[#38C8E8]/45 hover:border-[#38C8E8] hover:bg-[#152233] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rerollLoading ? 'animate-spin' : ''}`} />
            <span>Trocar</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const BossTowerView: React.FC<BossTowerViewProps> = ({
  sectors,
  bestFloor,
  totalFloors,
  weekly,
  activeRun,
  savedRuns = [],
  maxSaves = 3,
  starting,
  mutatingRun,
  topBarRightSlot,
  errorBanner,
  onStartRun,
  onPickChoice,
  onPickAugment,
  onRerollAugmentSlot,
  onRerollShop,
  onRerollRecruit,
  onChooseBranchEvolution,
  onClaimSignatureMove,
  onBuyShop,
  onResolveSpecialEvent,
  onSkipRewardStep,
  onSwapPartyItems,
  onChangeEvKit,
  onChangeSp,
  onChangeNature,
  onReorderParty,
  onReorderMoves,
  onRerollStarters,
  onManageInventory,
  onSelectEnemy,
  onResolveSpecialNode,
  onChooseShopDivision,
  onLoadSave,
  onPauseRun,
  onDeleteSave,
  onAbandonRun,
  onStartBattle,
}) => {
  const authDbAvailable = useAuthStore((s) => s.dbAvailable);
  const authSession = useAuthStore((s) => s.session);
  const isLocalBrowserSave = shouldUseLocalBrowserCache({
    dbAvailable: authDbAvailable,
    session: authSession,
  });
  const [newRunFormat, setNewRunFormat] = useState<PvEFormat>(activeRun?.format || 'singles');
  const [newRunMode, setNewRunMode] = useState<PvETowerMode>(activeRun?.towerMode || 'classic');
  const [pendingSwapChoiceId, setPendingSwapChoiceId] = useState<string | null>(null);
  const [selectedStarterIds, setSelectedStarterIds] = useState<string[]>([]);
  const [rerollingChoiceId, setRerollingChoiceId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteSaveId, setConfirmDeleteSaveId] = useState<string | null>(null);
  const [isSavesModalOpen, setIsSavesModalOpen] = useState(false);
  const [selectedPartyIndex, setSelectedPartyIndex] = useState(0);

  useEffect(() => {
    if (!isSavesModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSavesModalOpen(false);
        setConfirmDeleteSaveId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSavesModalOpen]);
  const [isTeamDrawerOpen, setIsTeamDrawerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1280;
  });

  const towerHubRunKey = activeRun
    ? `${activeRun.runId}:${activeRun.phase}:${activeRun.currentFloor}`
    : null;

  const readSavedTowerHubTab = (key: string | null): TowerHubTabId | null => {
    if (!key) return null;
    try {
      const raw = window.localStorage.getItem('gls_tower_hub_tab');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { key?: string; tab?: TowerHubTabId };
      if (parsed.key === key && parsed.tab) return parsed.tab;
    } catch {
      // ignora erro de armazenamento
    }
    return null;
  };

  // Estado local da navegação da barra de abas esquerda
  const [activeHubTab, setActiveHubTabState] = useState<TowerHubTabId>(() => {
    const saved = readSavedTowerHubTab(towerHubRunKey);
    if (saved) return saved;
    return activeRun?.phase === 'drafting_starter' ? 'time' : 'combate';
  });

  const setActiveHubTab = (nextTab: TowerHubTabId) => {
    setActiveHubTabState(nextTab);
    if (towerHubRunKey) {
      try {
        window.localStorage.setItem(
          'gls_tower_hub_tab',
          JSON.stringify({ key: towerHubRunKey, tab: nextTab })
        );
      } catch {
        // ignora erro de armazenamento
      }
    }
  };

  useEffect(() => {
    setSelectedPartyIndex(0);
  }, [activeRun?.runId]);

  useEffect(() => {
    setSelectedStarterIds([]);
    setRerollingChoiceId(null);
    setPendingSwapChoiceId(null);
    setConfirmDeleteSaveId(null);
    setConfirmReset(false);
    const saved = readSavedTowerHubTab(towerHubRunKey);
    setActiveHubTabState(
      saved ?? (activeRun?.phase === 'drafting_starter' ? 'time' : 'combate')
    );
  }, [activeRun?.runId, activeRun?.phase, activeRun?.currentFloor]);

  const safeSelectedPartyIndex = Math.max(
    0,
    Math.min(Math.max(0, (activeRun?.party.length ?? 1) - 1), selectedPartyIndex)
  );

  const handleToggleTeamDrawer = () => {
    setIsTeamDrawerOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('gls_tower_team_drawer_open', next ? '1' : '0');
      } catch {
        // ignora indisponibilidade de storage
      }
      return next;
    });
  };

  const handleOpenTeamDrawer = () => {
    setIsTeamDrawerOpen(true);
    try {
      window.localStorage.setItem('gls_tower_team_drawer_open', '1');
    } catch {
      // ignora indisponibilidade de storage
    }
  };

  const savesCount = savedRuns.length;
  const isSavesFull = savesCount >= maxSaves;

  const getSavePhaseLabel = (phase: PvETowerSaveSummary['phase']) => {
    if (phase === 'drafting_starter') return 'Draft Inicial';
    if (phase === 'augment_draft') return 'Escolha de Augment';
    if (phase === 'event_choice') return 'Evento Misterioso';
    if (phase === 'reward_draft') return 'Loja & Recrutamento';
    return 'Pronto p/ Batalha';
  };

  // ==========================================================
  // TELA INICIAL (SEM RUN ATIVA) OU FIM DE RUN (DERROTA/VITÓRIA)
  // ==========================================================
  if (!activeRun || activeRun.phase === 'defeated' || activeRun.phase === 'victory') {
    const isEndedRun = Boolean(activeRun);
    const isVictory = activeRun?.phase === 'victory';
    const hasEndedParty = Boolean(isEndedRun && activeRun && activeRun.party.length > 0);
    const hasEndedMap = Boolean(isEndedRun && activeRun && (activeRun.mapNodes || []).length > 0);
    const endedStatusLabel = isEndedRun ? 'Encerrada' : 'Pós-luta';

    const landingTabs: TowerTabDefinition[] = [
      {
        id: 'loja',
        label: 'Eventos',
        subtitle: isEndedRun ? 'Run encerrada' : 'Após vencer',
        status: 'locked',
        badgeText: endedStatusLabel,
      },
      {
        id: 'moves',
        label: 'Golpes',
        subtitle: isEndedRun ? 'Run encerrada' : 'Após vencer',
        status: 'locked',
        badgeText: endedStatusLabel,
      },
      {
        id: 'abilities',
        label: 'Habilidades',
        subtitle: isEndedRun ? 'Run encerrada' : 'Após vencer',
        status: 'locked',
        badgeText: endedStatusLabel,
      },
      {
        id: 'items',
        label: 'Itens',
        subtitle: isEndedRun ? 'Run encerrada' : 'Após vencer',
        status: 'locked',
        badgeText: endedStatusLabel,
      },
      {
        id: 'evs',
        label: 'EVs',
        subtitle: isEndedRun ? 'Run encerrada' : 'Após vencer',
        status: 'locked',
        badgeText: endedStatusLabel,
      },
      {
        id: 'combate',
        label: 'Combate',
        subtitle: isEndedRun ? 'Nova run' : 'Iniciar',
        status: 'ready',
      },
    ];

    const landingViewTab: TowerHubTabId = 'combate';

    const newRunPanel = (
      <section className="gls-panel p-4 sm:p-5 space-y-4 min-w-0 h-full flex flex-col">
        {/* Resultado resumido se a run anterior terminou */}
        {isEndedRun && activeRun && (
          <div
            className={`rounded border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isVictory
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-red-500/35 bg-red-500/8'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isVictory ? (
                <Trophy className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-[#F0F2F5]">
                  {isVictory
                    ? 'Torre Conquistada!'
                    : `Escalada encerrada no Andar ${activeRun.currentFloor}`}
                </div>
                <div className="text-xs text-[#C3CCD6]">
                  <span className="font-mono font-semibold text-[#F0F2F5]">
                    {activeRun.floorsCleared}/{totalFloors}
                  </span>{' '}
                  andares vencidos · {activeRun.formatLabel}
                  {activeRun.towerMode === 'augments' ? ' · Augments' : ''}
                </div>
              </div>
            </div>
            {hasEndedParty && (
              <button
                type="button"
                onClick={() => setActiveHubTab('time')}
                className="px-3 py-1.5 rounded text-xs font-semibold border border-[#38C8E8]/50 bg-[#12202E] text-[#38C8E8] hover:bg-[#192D40] transition-colors shrink-0 cursor-pointer"
              >
                Ver Equipe Final
              </button>
            )}
          </div>
        )}

        {/* Faixa da Rotação Diária da Torre */}
        {weekly && (
          <div
            className={`rounded border bg-[#0B0E14] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors ${
              newRunFormat === 'doubles'
                ? 'border-violet-400/35'
                : 'border-[#38C8E8]/35'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Calendar
                className={`w-3.5 h-3.5 shrink-0 ${
                  newRunFormat === 'doubles' ? 'text-violet-300' : 'text-[#38C8E8]'
                }`}
              />
              <span
                className={`font-mono font-semibold ${
                  newRunFormat === 'doubles' ? 'text-violet-300' : 'text-[#38C8E8]'
                }`}
              >
                {newRunFormat === 'doubles'
                  ? `Torre Doubles · VGC (${weekly.dateRangeLabel})`
                  : `Torre Singles · 1v1 (${weekly.dateRangeLabel})`}
              </span>
              <span className="text-[#6E7C8C]" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-[#F0F2F5]">
                {newRunFormat === 'doubles'
                  ? weekly.doublesThemeName || weekly.themeName
                  : weekly.singlesThemeName || weekly.themeName}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#8793A1] shrink-0">
              {weekly.resetLabel}
            </span>
          </div>
        )}

        {/* Escolha de modo + formato + botão Iniciar */}
        <div className="rounded border border-[#28313C] bg-[#0B0E14] p-4 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              {/* Modo: Clássica vs Augments */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8793A1]">
                  Modo da Torre
                </span>
                <div
                  className="inline-grid grid-cols-2 border border-[#28313C] rounded bg-[#080B10] p-0.5"
                  role="tablist"
                  aria-label="Modo da Torre"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={newRunMode === 'classic'}
                    onClick={() => setNewRunMode('classic')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
                      newRunMode === 'classic'
                        ? 'bg-[#1A2029] text-[#F0F2F5] border border-[#38C8E8]/50'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    Clássica
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={newRunMode === 'augments'}
                    onClick={() => setNewRunMode('augments')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
                      newRunMode === 'augments'
                        ? 'bg-[#1D1B14] text-amber-200 border border-amber-400/55'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Augments</span>
                  </button>
                </div>
              </div>

              {/* Formato: Singles vs Doubles */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8793A1]">
                  Formato
                </span>
                <div
                  className="inline-grid grid-cols-2 border border-[#28313C] rounded bg-[#080B10] p-0.5"
                  role="tablist"
                  aria-label="Formato da Torre"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={newRunFormat === 'singles'}
                    onClick={() => setNewRunFormat('singles')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      newRunFormat === 'singles'
                        ? 'bg-[#102129] text-[#67E8F9] border border-[#38C8E8]/55'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    Singles (1v1)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={newRunFormat === 'doubles'}
                    onClick={() => setNewRunFormat('doubles')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      newRunFormat === 'doubles'
                        ? 'bg-[#1A1428] text-violet-200 border border-violet-400/55'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    Doubles (VGC)
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-stretch sm:items-end gap-1 shrink-0">
              <button
                type="button"
                disabled={mutatingRun || isSavesFull}
                onClick={() => onStartRun(newRunFormat, newRunMode)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {mutatingRun ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gerando Iniciais...</span>
                  </>
                ) : (
                  <>
                    {newRunMode === 'augments' ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <Swords className="w-4 h-4" />
                    )}
                    <span>
                      {isSavesFull
                        ? `Limite de ${maxSaves} saves atingido`
                        : newRunMode === 'augments'
                          ? isEndedRun
                            ? 'Nova Torre Augments'
                            : 'Iniciar Torre Augments'
                          : isEndedRun
                            ? 'Nova Escalada'
                            : 'Iniciar Escalada'}
                    </span>
                  </>
                )}
              </button>
              {isSavesFull && (
                <span className="text-[11px] text-amber-300">
                  Apague 1 save para iniciar outra escalada.
                </span>
              )}
            </div>
          </div>

          {newRunMode === 'augments' && (
            <div className="border-t border-[#222B36] pt-3 flex items-start gap-2.5 text-xs">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p className="text-[#9BA7B6] leading-relaxed">
                <strong className="text-[#F0F2F5]">Augments:</strong> 1 de 3 cartas nos andares{' '}
                <span className="font-mono text-amber-300">1, 5 e 10</span>. Chefes marco também
                usam Augments.
              </p>
            </div>
          )}
        </div>

        {/* 3 regras-chave compactas por formato */}
        {newRunFormat === 'doubles' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="border border-violet-400/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-violet-200">1. Draft VGC (2v2)</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Escolha 4 de 6 iniciais focados em Trick Room, Tailwind, Fake Out e suporte. Leve até 6 e escolha 4 no Team Preview.
              </p>
            </div>
            <div className="border border-violet-400/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-violet-200">2. Rota e Chefes VGC</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Mapa diário, treinadores e chefes exclusivos de Doubles, com sinergia de controle de velocidade e duplas.
              </p>
            </div>
            <div className="border border-violet-400/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-violet-200">3. Loja e Cláusulas VGC</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Itens de Doubles (Clear Amulet, Covert Cloak, Safety Goggles), Item Clause ativa e sem Tera.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="border border-[#38C8E8]/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#67E8F9]">1. Draft Singles (1v1)</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Escolha 4 de 6 iniciais focados em Hazards, Pivots, Setup e Prioridade. Time completo: 4v4, 5v5 no Andar 2 e 6v6 no Andar 3.
              </p>
            </div>
            <div className="border border-[#38C8E8]/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#67E8F9]">2. Rota e Chefes 1v1</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Mapa diário, treinadores e chefes próprios de Singles, priorizando wallbreakers, sweepers e trocas táticas.
              </p>
            </div>
            <div className="border border-[#38C8E8]/25 rounded bg-[#0B0E14] p-3.5 space-y-1">
              <div className="text-xs font-semibold text-[#67E8F9]">3. Loja e Cláusulas 1v1</div>
              <p className="text-xs text-[#8793A1] leading-relaxed">
                Itens de Singles (Heavy-Duty Boots, Leftovers, Choice e Life Orb), Sleep Clause ativa e sem Tera.
              </p>
            </div>
          </div>
        )}
      </section>
    );

    const savesModal = isSavesModalOpen ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={`Saves da Torre (${savesCount}/${maxSaves})`}
        onClick={() => {
          setIsSavesModalOpen(false);
          setConfirmDeleteSaveId(null);
        }}
      >
        <div
          className="gls-panel w-full max-w-3xl overflow-hidden border border-[#28313C] bg-[#0D1117] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="h-[2px] w-full gls-rainbow-line" />
          <div className="px-4 py-3 border-b border-[#222B36] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Bookmark className="w-4 h-4 text-[#38C8E8] shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F0F2F5] truncate">
                Saves da Torre ({savesCount}/{maxSaves})
              </span>
              <span className="hidden sm:inline text-[11px] text-[#8793A1]">
                ·{' '}
                {isLocalBrowserSave
                  ? 'Salvo automaticamente neste navegador.'
                  : 'Salvo automaticamente na conta.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsSavesModalOpen(false);
                setConfirmDeleteSaveId(null);
              }}
              aria-label="Fechar saves"
              className="p-1 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 max-h-[75vh] overflow-y-auto">
            {savedRuns.length === 0 ? (
              <div className="rounded border border-dashed border-[#28313C] bg-[#0B0E14]/70 px-4 py-6 text-center text-xs text-[#8793A1]">
                Nenhum save em andamento (limite de {maxSaves}).
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {savedRuns.map((save) => {
                  const isConfirmingDelete = confirmDeleteSaveId === save.runId;
                  return (
                    <div
                      key={save.runId}
                      className="rounded border border-[#28313C] bg-[#0B0E14] p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border ${
                              save.isToday
                                ? 'text-[#38C8E8] border-[#38C8E8]/40 bg-[#38C8E8]/10'
                                : 'text-amber-300 border-amber-400/40 bg-amber-500/10'
                            }`}
                          >
                            {save.isToday ? `Hoje · ${save.dateLabel}` : `Dia ${save.dateLabel}`}
                          </span>
                          <span className="font-mono text-[10px] text-[#8793A1]">
                            {save.towerMode === 'augments' ? (
                              <span className="text-amber-300">
                                Augments ({save.activeAugmentsCount ?? 0}/3)
                              </span>
                            ) : (
                              'Clássica'
                            )}{' '}
                            · {save.format === 'doubles' ? 'Doubles' : 'Singles'}
                          </span>
                        </div>

                        <div>
                          <div className="text-sm font-bold text-[#F0F2F5] flex items-center justify-between gap-2">
                            <span>
                              Andar {String(save.currentFloor).padStart(2, '0')}/{save.totalFloors}
                            </span>
                            <span className="font-mono text-[11px] font-normal text-amber-300 inline-flex items-center gap-1 tabular-nums">
                              <Coins className="w-3 h-3" />
                              <span>{save.coins}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-[#8793A1] truncate">
                            {getSavePhaseLabel(save.phase)} · {save.themeName}
                          </div>
                        </div>

                        {save.party.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {save.party.map((mon, idx) => (
                              <div key={`${save.runId}-${mon.species}-${idx}`} title={mon.species}>
                                <SpriteBox
                                  dexNum={mon.dexNum}
                                  species={mon.species}
                                  spriteId={mon.spriteId}
                                  size="sm"
                                />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] font-mono text-[#6E7C8C]">
                            Aguardando escolha dos 4 iniciais
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#1D2430]">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSaveId(null)}
                              className="flex-1 py-1.5 px-2.5 rounded text-xs font-medium text-[#C3CCD6] bg-[#1A2029] border border-[#28313C] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={mutatingRun}
                              onClick={() => {
                                setConfirmDeleteSaveId(null);
                                onDeleteSave(save.runId);
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-500 cursor-pointer disabled:opacity-50"
                            >
                              Apagar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={mutatingRun}
                              onClick={() => {
                                setIsSavesModalOpen(false);
                                setConfirmDeleteSaveId(null);
                                onLoadSave(save.runId);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Continuar</span>
                            </button>
                            <button
                              type="button"
                              disabled={mutatingRun}
                              onClick={() => setConfirmDeleteSaveId(save.runId)}
                              title="Apagar este save"
                              aria-label={`Apagar save do dia ${save.dateLabel}`}
                              className="inline-flex items-center justify-center p-1.5 rounded text-[#8793A1] bg-[#141A24] border border-[#28313C] hover:text-red-300 hover:border-red-500/45 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    ) : null;

    return (
      <div
        className={
          hasEndedParty
            ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-stretch'
            : 'flex flex-col'
        }
      >
        <div className="flex flex-col min-w-0">
        <TowerRunHeader
          attachedBottom
          accentStyle={isEndedRun ? (isVictory ? 'emerald' : 'danger') : 'rainbow'}
          eyebrow={
            isEndedRun && activeRun ? (
              <span className={isVictory ? 'text-emerald-400' : 'text-red-400'}>
                {isVictory ? 'VITÓRIA NA TORRE' : `FIM DE ESCALADA · ANDAR ${activeRun.currentFloor}`}{' '}
                · {activeRun.floorsCleared}/{totalFloors} andares · {activeRun.formatLabel}
              </span>
            ) : (
              <span className="text-[#38C8E8]">TORRE DIÁRIA · 15 ANDARES</span>
            )
          }
          title={
            isEndedRun
              ? isVictory
                ? 'Torre Conquistada!'
                : 'Escalada Encerrada'
              : 'Torre do Dia'
          }
          subtitle={
            isEndedRun
              ? 'Confira seu time final ou comece outra subida.'
              : 'Escolha 4 de 6 iniciais e suba 15 andares.'
          }
          progressPercent={
            isEndedRun && activeRun
              ? Math.round((activeRun.floorsCleared / Math.max(1, totalFloors)) * 100)
              : undefined
          }
          topRightSlot={topBarRightSlot}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!topBarRightSlot && (
                <div className="rounded border border-[#28313C] bg-[#0B0E14] px-3 py-1.5 flex items-center gap-2 text-xs font-mono">
                  <Trophy className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                  <span className="text-[#8793A1]">Recorde</span>
                  <span className="font-bold text-[#38C8E8] tabular-nums">
                    {bestFloor}/{totalFloors}
                  </span>
                </div>
              )}
              <button
                type="button"
                data-testid="tower-header-saves-btn"
                onClick={() => {
                  setConfirmDeleteSaveId(null);
                  setIsSavesModalOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-[#C3CCD6] bg-[#0B0E14] border border-[#28313C] hover:text-[#F0F2F5] hover:border-[#38C8E8]/60 cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                <span>
                  Saves ({savesCount}/{maxSaves})
                </span>
              </button>
            </div>
          }
        />

        <TowerTabRail
          tabs={landingTabs}
          activeTab={landingViewTab}
          onSelectTab={(tabId) => {
            if (tabId === 'combate') {
              setActiveHubTab(tabId);
            }
          }}
          resolvedCount={isEndedRun ? 5 : 0}
          totalSteps={5}
          isRewardPhase={false}
        />

        <div className="mt-4 space-y-4">
          {errorBanner}
          {hasEndedMap && activeRun ? (
            <main className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-stretch min-w-0">
              <div className="order-2 xl:order-1 min-w-0 xl:relative">
                <div className="xl:absolute xl:inset-0 min-w-0">
                  <TowerRouteMap
                    mapNodes={activeRun.mapNodes || []}
                    currentFloor={activeRun.currentFloor}
                    totalFloors={activeRun.totalFloors}
                    floorsCleared={activeRun.floorsCleared}
                    format={activeRun.format}
                    isVictory={isVictory}
                    isDefeated={!isVictory}
                    compactOnMobile={false}
                    variant="detailed"
                  />
                </div>
              </div>
              <div className="order-1 xl:order-2 min-w-0">{newRunPanel}</div>
            </main>
          ) : (
            <main className="min-w-0">{newRunPanel}</main>
          )}
        </div>
        </div>
        {hasEndedParty && activeRun && (
          <TowerTeamDrawer
            party={activeRun.party}
            format={activeRun.format}
            selectedPartyIndex={safeSelectedPartyIndex}
            onSelectPartyIndex={setSelectedPartyIndex}
            activeTab={landingViewTab}
            coins={activeRun.coins ?? 0}
            isOpen={isTeamDrawerOpen}
            onToggleOpen={handleToggleTeamDrawer}
            readOnly
          />
        )}
        {savesModal}
      </div>
    );
  }

  // ==========================================================
  // FASE 1: DRAFT INICIAL (ESCOLHER 4 DE 6 POKÉMON BASE)
  // ==========================================================
  if (activeRun.phase === 'drafting_starter') {
    const starterTarget = activeRun.starterTarget || 4;
    const poolSize = activeRun.pendingChoices.length;
    const isComplete = selectedStarterIds.length === starterTarget;

    const toggleStarter = (choiceId: string) => {
      setSelectedStarterIds((prev) => {
        if (prev.includes(choiceId)) {
          return prev.filter((id) => id !== choiceId);
        }
        if (prev.length >= starterTarget) {
          return prev;
        }
        return [...prev, choiceId];
      });
    };

    const draftTabs: TowerTabDefinition[] = [
      {
        id: 'time',
        label: 'Iniciais',
        subtitle: `Draft ${selectedStarterIds.length}/${starterTarget}`,
        status: isComplete ? 'done' : 'pending',
      },
      {
        id: 'loja',
        label: 'Eventos',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'moves',
        label: 'Golpes',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'abilities',
        label: 'Habilidades',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'items',
        label: 'Itens',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'evs',
        label: 'EVs',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'combate',
        label: 'Combate',
        subtitle: 'Andar 01',
        status: 'locked',
        badgeText: `${selectedStarterIds.length}/${starterTarget}`,
      },
    ];

    return (
      <div className="flex flex-col">
        <TowerRunHeader
          attachedBottom
          accentStyle="rainbow"
          eyebrow={
            <TowerStatusChips
              currentFloor={1}
              floorsCleared={0}
              totalFloors={activeRun.totalFloors}
              formatLabel={activeRun.formatLabel}
              isAugments={activeRun.towerMode === 'augments'}
            />
          }
          title={`Escolha ${starterTarget} de ${poolSize} iniciais`}
          subtitle={
            activeRun.towerMode === 'augments'
              ? 'Depois, 1º Augment.'
              : 'Início no Andar 1.'
          }
          progressPercent={Math.round((selectedStarterIds.length / Math.max(1, starterTarget)) * 100)}
          savesCount={savesCount}
          maxSaves={maxSaves}
          mutatingRun={mutatingRun}
          confirmReset={confirmReset}
          onSetConfirmReset={setConfirmReset}
          onPauseRun={onPauseRun}
          onAbandonRun={onAbandonRun}
          topRightSlot={topBarRightSlot}
        />

        <TowerTabRail
          tabs={draftTabs}
          activeTab="time"
          onSelectTab={() => {}}
          resolvedCount={selectedStarterIds.length}
          totalSteps={starterTarget}
          isRewardPhase={false}
        />

        <div className="mt-4 space-y-4">
          {errorBanner}
          <main className="gls-panel p-4 sm:p-5 space-y-4 min-w-0">
            {/* Barra de progresso e confirmação do Draft 4 de 6 */}
            <div className="rounded border border-[#28313C] bg-[#0B0E14] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-mono font-bold tabular-nums text-[#38C8E8]">
                  Selecionados: {selectedStarterIds.length}/{starterTarget}
                </span>
                <span className="text-[#6E7C8C]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#8793A1]">
                  {isComplete
                    ? activeRun.towerMode === 'augments'
                      ? 'Pronto! Confirme para escolher seu Augment.'
                      : 'Pronto! Confirme para ir ao Andar 1.'
                    : `Faltam ${starterTarget - selectedStarterIds.length}.`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onRerollStarters && (() => {
                  const starterRerollsRemaining =
                    activeRun.starterRerollsRemaining ??
                    Math.max(0, 2 - (activeRun.starterRerollsUsed ?? 0));
                  return (
                    <span
                      data-testid="starter-rerolls-counter"
                      className={`font-mono text-xs tabular-nums px-1.5 ${
                        starterRerollsRemaining > 0 ? 'text-[#38C8E8]' : 'text-[#6E7C8C]'
                      }`}
                    >
                      Rerolls: {starterRerollsRemaining}/2
                    </span>
                  );
                })()}
                {selectedStarterIds.length > 0 && (
                  <button
                    type="button"
                    disabled={mutatingRun}
                    onClick={() => setSelectedStarterIds([])}
                    className="px-3 py-2 rounded text-xs font-medium text-[#8793A1] bg-[#141A24] border border-[#28313C] hover:text-[#F0F2F5] cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  disabled={!isComplete || mutatingRun}
                  onClick={() => onPickChoice({ choiceIds: selectedStarterIds })}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded text-xs font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {mutatingRun && !rerollingChoiceId ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Confirmando...</span>
                    </>
                  ) : activeRun.towerMode === 'augments' ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Confirmar {starterTarget} Iniciais e Escolher 1º Augment</span>
                    </>
                  ) : (
                    <>
                      <Swords className="w-3.5 h-3.5" />
                      <span>Confirmar {starterTarget} Iniciais e Ir ao Andar 1</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Grade 3x2 com os 6 Pokémon Base sorteados */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {activeRun.pendingChoices.map((choice, slotIdx) => {
                const orderIdx = selectedStarterIds.indexOf(choice.choiceId);
                const isSelected = orderIdx !== -1;
                const isLimitReached = !isSelected && selectedStarterIds.length >= starterTarget;
                const starterRerollsRemaining =
                  activeRun.starterRerollsRemaining ??
                  Math.max(0, 2 - (activeRun.starterRerollsUsed ?? 0));
                return (
                  <RoguelikeChoiceCard
                    key={choice.choiceId}
                    choice={choice}
                    selected={isSelected}
                    selectionOrder={isSelected ? orderIdx + 1 : null}
                    disabled={mutatingRun || isLimitReached}
                    actionLabel={
                      isSelected
                        ? `Remover ${choice.preview.species}`
                        : `Selecionar ${choice.preview.species}`
                    }
                    onSelect={() => toggleStarter(choice.choiceId)}
                    onReroll={
                      onRerollStarters
                        ? async () => {
                            setRerollingChoiceId(choice.choiceId);
                            const res = await onRerollStarters(choice.choiceId);
                            setRerollingChoiceId(null);
                            if (res?.ok) {
                              setSelectedStarterIds((prev) =>
                                prev.filter((id) => id !== choice.choiceId)
                              );
                            }
                          }
                        : undefined
                    }
                    rerollDisabled={mutatingRun || starterRerollsRemaining <= 0}
                    rerollLoading={rerollingChoiceId === choice.choiceId}
                    rerollTestId={`starter-reroll-slot-${slotIdx}`}
                    rerollTitle={
                      starterRerollsRemaining > 0
                        ? `Roletar apenas ${choice.preview.species} (${starterRerollsRemaining} restante${starterRerollsRemaining === 1 ? '' : 's'})`
                        : 'Limite de 2 rerolls atingido'
                    }
                  />
                );
              })}
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ==========================================================
  // FASE 1.5: ESCOLHA DE AUGMENT COM CARTAS TÁTICAS (ANDARES 1, 5 E 10)
  // ==========================================================
  if (activeRun.phase === 'augment_draft' && activeRun.pendingAugmentDraft) {
    const draft = activeRun.pendingAugmentDraft;
    const progressPct = Math.round((activeRun.floorsCleared / activeRun.totalFloors) * 100);
    const maxInvAug = activeRun.maxInventorySlots ?? 6;
    const invAug = (activeRun.itemInventory || []).slice(0, maxInvAug);
    const pendingSigAug = activeRun.pendingSignatureMoves || [];

    const augmentTabs: TowerTabDefinition[] = [
      {
        id: 'loja',
        label: 'Eventos',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'moves',
        label: 'Golpes',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'abilities',
        label: 'Habilidades',
        subtitle: 'Após vencer',
        status: 'locked',
        badgeText: 'Pós-luta',
      },
      {
        id: 'items',
        label: 'Itens',
        subtitle: `Mochila ${invAug.length}/${maxInvAug}`,
        status: 'info',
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
        subtitle: `Augment #${draft.pickIndex}/${draft.totalPicks}`,
        status: 'ready',
      },
    ];
    const augmentViewTab: TowerHubTabId =
      activeHubTab === 'items' || activeHubTab === 'evs' ? activeHubTab : 'combate';

    return (
      <div
        className={
          activeRun.party.length > 0
            ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-stretch'
            : 'flex flex-col'
        }
      >
        <div className="flex flex-col min-w-0">
        <TowerRunHeader
          attachedBottom
          accentStyle="rainbow"
          eyebrow={
            <TowerStatusChips
              currentFloor={activeRun.currentFloor}
              floorsCleared={activeRun.floorsCleared}
              totalFloors={activeRun.totalFloors}
              formatLabel={activeRun.formatLabel}
              coins={activeRun.coins ?? 0}
              isAugments
            />
          }
          title={`Escolha de Augment #${draft.pickIndex}/${draft.totalPicks}`}
          subtitle="Escolha 1 das 3 cartas."
          progressPercent={progressPct}
          savesCount={savesCount}
          maxSaves={maxSaves}
          mutatingRun={mutatingRun}
          confirmReset={confirmReset}
          onSetConfirmReset={setConfirmReset}
          onPauseRun={onPauseRun}
          onAbandonRun={onAbandonRun}
          topRightSlot={topBarRightSlot}
          footer={
            <ActiveAugmentsStrip
              augments={activeRun.activeAugments || []}
              currentFloor={activeRun.currentFloor}
            />
          }
        />

        <TowerTabRail
          tabs={augmentTabs}
          activeTab={augmentViewTab}
          onSelectTab={(tabId) => {
            if (tabId === 'items' || tabId === 'evs' || tabId === 'combate') {
              setActiveHubTab(tabId);
            }
          }}
          resolvedCount={5}
          totalSteps={5}
          isRewardPhase={false}
        />

        <div className="mt-4 space-y-4">
          {errorBanner}
          {pendingSigAug.length > 0 && onClaimSignatureMove && (
            <TowerSignatureMoveBanner
              pending={pendingSigAug}
              party={activeRun.party}
              mutatingRun={mutatingRun}
              onClaim={onClaimSignatureMove}
            />
          )}

          {augmentViewTab === 'items' ? (
            <main className="gls-panel p-4 sm:p-5 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F0F2F5]">
                  <Package className="w-4 h-4 text-amber-300" />
                  <span>Itens &amp; Mochila</span>
                </div>
                <span className="text-[11px] text-[#8793A1]">
                  A Loja de Itens abre após vencer o combate deste andar.
                </span>
              </div>
              <TowerVisualItemManager
                party={activeRun.party}
                inventory={invAug}
                maxInventorySlots={maxInvAug}
                mutatingRun={mutatingRun}
                selectedShopIndex={safeSelectedPartyIndex}
                onSelectShopIndex={setSelectedPartyIndex}
                onSwapItems={onSwapPartyItems}
                onManageInventory={onManageInventory}
              />
            </main>
          ) : augmentViewTab === 'evs' ? (
            <main className="gls-panel p-4 sm:p-5 space-y-4 min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F0F2F5]">
                <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
                <span>EVs &amp; Natureza</span>
              </div>
              <TowerEvKitManager
                party={activeRun.party}
                format={activeRun.format}
                mutatingRun={mutatingRun}
                coins={activeRun.coins}
                natureSwapCost={activeRun.shop?.costs?.natureSwap}
                evKitSwapCost={activeRun.shop?.costs?.evKitSwap}
                freeNatureSwaps={activeRun.freeNatureSwaps ?? activeRun.shop?.freeNatureSwaps ?? 0}
                freeEvSwaps={activeRun.freeEvSwaps ?? activeRun.shop?.freeEvSwaps ?? 0}
                selectedPartyIndex={safeSelectedPartyIndex}
                onSelectPartyIndex={setSelectedPartyIndex}
                hideInlinePartySelector
                onOpenTeamDrawer={handleOpenTeamDrawer}
                onChangeEvKit={onChangeEvKit}
                onChangeSp={onChangeSp}
                onChangeNature={onChangeNature}
              />
            </main>
          ) : (
            <main className="min-w-0">
              <TowerAugmentDraftView
                run={activeRun}
                draft={draft}
                savesCount={savesCount}
                maxSaves={maxSaves}
                mutatingRun={mutatingRun}
                onPickAugment={onPickAugment}
                onRerollSlot={onRerollAugmentSlot}
                onPauseRun={onPauseRun}
                onAbandonRun={onAbandonRun}
                hideHeaderActions
              />
            </main>
          )}
        </div>
        </div>
        {activeRun.party.length > 0 && (
          <TowerTeamDrawer
            party={activeRun.party}
            format={activeRun.format}
            selectedPartyIndex={safeSelectedPartyIndex}
            onSelectPartyIndex={setSelectedPartyIndex}
            activeTab={augmentViewTab}
            coins={activeRun.coins ?? 0}
            isOpen={isTeamDrawerOpen}
            onToggleOpen={handleToggleTeamDrawer}
            mutatingRun={mutatingRun}
            onReorderParty={onReorderParty}
            onReorderMoves={onReorderMoves}
          />
        )}
      </div>
    );
  }

  // ==========================================================
  // FASE 2: RECOMPENSA PÓS-VITÓRIA (ABAS À ESQUERDA + 1 DE CADA POR VITÓRIA)
  // ==========================================================
  if (activeRun.phase === 'reward_draft') {
    return (
      <TowerRewardHub
        run={activeRun}
        savesCount={savesCount}
        maxSaves={maxSaves}
        mutatingRun={mutatingRun}
        topBarRightSlot={topBarRightSlot}
        errorBanner={errorBanner}
        onPauseRun={onPauseRun}
        onPickChoice={onPickChoice}
        onChooseBranchEvolution={onChooseBranchEvolution}
        onClaimSignatureMove={onClaimSignatureMove}
        onRerollShop={onRerollShop}
        onRerollRecruit={onRerollRecruit}
        onBuyShop={onBuyShop}
        onResolveSpecialEvent={onResolveSpecialEvent}
        onSkipRewardStep={onSkipRewardStep}
        onSwapPartyItems={onSwapPartyItems}
        onChangeEvKit={onChangeEvKit}
        onChangeSp={onChangeSp}
        onChangeNature={onChangeNature}
        onReorderParty={onReorderParty}
        onReorderMoves={onReorderMoves}
        onManageInventory={onManageInventory}
        selectedPartyIndex={safeSelectedPartyIndex}
        onSelectPartyIndex={setSelectedPartyIndex}
        isTeamDrawerOpen={isTeamDrawerOpen}
        onToggleTeamDrawer={handleToggleTeamDrawer}
        onOpenTeamDrawer={handleOpenTeamDrawer}
      />
    );
  }

  // ==========================================================
  // FASE 3: PRONTO PARA DESAFIAR O ANDAR ATUAL
  // ==========================================================
  const boss = activeRun.currentBoss;
  const isAugmentsMode = activeRun.towerMode === 'augments';
  const readyPendingBranches = activeRun.pendingBranchEvolutions || [];
  const hasReadyPendingBranch = readyPendingBranches.length > 0;
  const mapNodes = activeRun.mapNodes || [];
  const enemyOptions = activeRun.enemyOptions || [];
  const selectedLaneIndex =
    typeof activeRun.selectedLaneIndex === 'number' ? activeRun.selectedLaneIndex : null;
  const selectedEnemyOption =
    (selectedLaneIndex !== null
      ? enemyOptions.find((opt) => opt.laneIndex === selectedLaneIndex)
      : null) ||
    enemyOptions.find((opt) => opt.tier === activeRun.selectedEnemyTier && opt.reachable !== false) ||
    null;
  const selectedShopDivision: PvEShopDivision | null =
    activeRun.selectedShopDivision ?? selectedEnemyOption?.rewardShopDivision ?? null;

  const readyPendingSignatureMoves = activeRun.pendingSignatureMoves || [];
  const hasReadyPendingSignatureMove = readyPendingSignatureMoves.length > 0;
  const maxInventorySlotsReady = activeRun.maxInventorySlots ?? 6;
  const inventoryReady = (activeRun.itemInventory || []).slice(0, maxInventorySlotsReady);

  const isEventChoicePhase =
    activeRun.phase === 'event_choice' && Boolean(activeRun.pendingEvent);

  const readyTabs: TowerTabDefinition[] = [
    {
      id: 'loja',
      label: 'Eventos',
      subtitle: 'Após vencer',
      status: 'locked',
      badgeText: 'Pós-luta',
    },
    {
      id: 'moves',
      label: 'Golpes',
      subtitle: 'Após vencer',
      status: 'locked',
      badgeText: 'Pós-luta',
    },
    {
      id: 'abilities',
      label: 'Habilidades',
      subtitle: 'Após vencer',
      status: 'locked',
      badgeText: 'Pós-luta',
    },
    {
      id: 'items',
      label: 'Itens',
      subtitle: `Mochila ${inventoryReady.length}/${maxInventorySlotsReady}`,
      status: 'info',
    },
    {
      id: 'evs',
      label: 'EVs',
      subtitle: 'IVs 31 · Natureza',
      status: 'info',
    },
    {
      id: 'combate',
      label: isEventChoicePhase ? 'Evento' : 'Combate',
      subtitle: `Andar ${String(activeRun.currentFloor).padStart(2, '0')}`,
      status: 'ready',
    },
  ];
  const readyViewTab: TowerHubTabId =
    activeHubTab === 'items' || activeHubTab === 'evs' ? activeHubTab : 'combate';

  return (
    <div
      className={
        activeRun.party.length > 0
          ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-stretch'
          : 'flex flex-col'
      }
    >
      <div className="flex flex-col min-w-0">
      <TowerRunHeader
        attachedBottom
        accentStyle="rainbow"
        eyebrow={
          <TowerStatusChips
            currentFloor={activeRun.currentFloor}
            floorsCleared={activeRun.floorsCleared}
            totalFloors={activeRun.totalFloors}
            formatLabel={activeRun.formatLabel}
            coins={activeRun.coins ?? 0}
            isAugments={isAugmentsMode}
          />
        }
        subtitle={
          <>
            <span>
              {(() => {
                const sectorName =
                  boss?.sectorName ||
                  mapNodes.find((n) => n.floor === activeRun.currentFloor)?.sectorName ||
                  '';
                return sectorName
                  ? `${sectorName} · ${activeRun.floorsCleared} vitórias`
                  : `${activeRun.floorsCleared} vitórias`;
              })()}
            </span>
            {(activeRun.dateLabel || weekly) && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono ${
                    activeRun.isToday === false ? 'text-amber-300' : 'text-[#6E7C8C]'
                  }`}
                >
                  {activeRun.isToday === false
                    ? `Save de ${activeRun.dateLabel}`
                    : activeRun.themeName || weekly?.themeName || 'Torre do Dia'}
                </span>
              </>
            )}
          </>
        }
        savesCount={savesCount}
        maxSaves={maxSaves}
        mutatingRun={mutatingRun}
        starting={starting}
        confirmReset={confirmReset}
        onSetConfirmReset={setConfirmReset}
        onPauseRun={onPauseRun}
        onAbandonRun={onAbandonRun}
        topRightSlot={topBarRightSlot}
        footer={
          <div className="space-y-2.5">
            <TowerMilestoneTrack
              currentFloor={activeRun.currentFloor}
              floorsCleared={activeRun.floorsCleared}
              totalFloors={activeRun.totalFloors}
            />
            {isAugmentsMode && (
              <ActiveAugmentsStrip
                augments={activeRun.activeAugments || []}
                currentFloor={activeRun.currentFloor}
              />
            )}
          </div>
        }
      />

      <TowerTabRail
        tabs={readyTabs}
        activeTab={readyViewTab}
        onSelectTab={(tabId) => {
          if (tabId === 'items' || tabId === 'evs' || tabId === 'combate') {
            setActiveHubTab(tabId);
          }
        }}
        resolvedCount={5}
        totalSteps={5}
        isRewardPhase={false}
      />

      <div className="mt-4 flex flex-col gap-4 flex-1 min-w-0">
        {errorBanner}
        {isAugmentsMode && activeRun.lastAugmentNotice && (
        <div className="rounded border border-[#38C8E8]/35 bg-[#0E1822] px-4 py-3 flex items-center gap-2.5 text-xs text-[#D7DFE8]">
          <Sparkles className="w-4 h-4 text-[#38C8E8] shrink-0" />
          <span>{activeRun.lastAugmentNotice}</span>
        </div>
      )}

      {hasReadyPendingSignatureMove && onClaimSignatureMove && (
        <TowerSignatureMoveBanner
          pending={readyPendingSignatureMoves}
          party={activeRun.party}
          mutatingRun={mutatingRun}
          onClaim={onClaimSignatureMove}
        />
      )}

      {hasReadyPendingBranch && (
        <section className="gls-panel border border-[#38C8E8]/55 p-4 sm:p-5 space-y-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.08em] text-[#38C8E8]">
              <GitBranch className="w-3.5 h-3.5" />
              <span>Evolução Opcional Disponível</span>
            </div>
            <h3 className="text-base font-bold text-[#F0F2F5]">
              Escolha se deseja evoluir antes da batalha
            </h3>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              readyPendingBranches.length > 1 ? 'md:grid-cols-2' : ''
            }`}
          >
            {readyPendingBranches.map((branch) => {
              const isMultiBranch = branch.options.length > 1;
              const isWideBranch = branch.options.length > 2;
              const isMultiMon = readyPendingBranches.length > 1 && !isWideBranch;
              return (
                <div
                  key={`${branch.lineId}-${branch.partyIndex}`}
                  className={`border border-[#28313C] rounded bg-[#0B0E14] p-3 flex flex-col gap-2.5 h-full ${
                    isWideBranch && readyPendingBranches.length > 1 ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 text-sm font-semibold text-[#F0F2F5]">
                      <SpriteBox
                        dexNum={branch.fromDexNum}
                        species={branch.fromSpecies}
                        spriteId={branch.fromSpriteId}
                        size="sm"
                      />
                      <span className="truncate">
                        {isMultiBranch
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
                      className="shrink-0 px-2.5 py-1 rounded text-[11px] font-medium bg-[#141A24] border border-[#2F3A48] text-[#C8D2DE] hover:text-[#F0F2F5] hover:border-[#4A586B] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Manter
                    </button>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-2 flex-1 ${
                      isWideBranch
                        ? 'sm:grid-cols-2 lg:grid-cols-3'
                        : isMultiBranch
                          ? isMultiMon
                            ? 'sm:grid-cols-2'
                            : 'md:grid-cols-2'
                          : isMultiMon
                            ? ''
                            : 'md:max-w-md'
                    }`}
                  >
                    {branch.options.map((opt) => (
                      <div
                        key={opt.branchId}
                        className="border border-[#28313C] hover:border-[#38C8E8]/70 rounded bg-[#111722] p-2.5 flex flex-col justify-between gap-2.5 transition-colors h-full"
                      >
                        <div className="flex items-center gap-2.5">
                          <SpriteBox
                            dexNum={opt.preview.dexNum}
                            species={opt.preview.species}
                            spriteId={opt.preview.spriteId}
                            size={isMultiMon ? 'sm' : 'md'}
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs sm:text-sm font-bold text-[#F0F2F5] truncate">
                              {opt.preview.species}
                            </div>
                            <div className="text-[10px] sm:text-[11px] font-mono text-[#38C8E8] truncate">
                              {opt.preview.types.join(' / ')}
                            </div>
                            <div className="text-[10px] text-[#8793A1] font-mono truncate">
                              {opt.preview.ability} · {opt.preview.item || 'Sem item'}
                            </div>
                            {opt.freeSignatureMoves && opt.freeSignatureMoves.length > 0 && (
                              <div className="text-[10px] text-emerald-300 truncate flex items-center gap-1 pt-0.5">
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
                            isMultiBranch
                              ? 'w-full'
                              : 'w-full sm:w-fit sm:min-w-[224px] whitespace-nowrap'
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
        </section>
      )}

        {readyViewTab === 'items' ? (
          <main className="gls-panel p-4 sm:p-5 space-y-4 min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F0F2F5]">
                <Package className="w-4 h-4 text-amber-300" />
                <span>Itens &amp; Mochila</span>
              </div>
              <span className="text-[11px] text-[#8793A1]">
                A Loja de Itens abre após vencer o combate deste andar.
              </span>
            </div>
            <TowerVisualItemManager
              party={activeRun.party}
              inventory={inventoryReady}
              maxInventorySlots={maxInventorySlotsReady}
              mutatingRun={mutatingRun}
              selectedShopIndex={safeSelectedPartyIndex}
              onSelectShopIndex={setSelectedPartyIndex}
              onSwapItems={onSwapPartyItems}
              onManageInventory={onManageInventory}
            />
          </main>
        ) : readyViewTab === 'evs' ? (
          <main className="gls-panel p-4 sm:p-5 space-y-4 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F0F2F5]">
              <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
              <span>EVs &amp; Natureza</span>
            </div>
            <TowerEvKitManager
              party={activeRun.party}
              format={activeRun.format}
              mutatingRun={mutatingRun}
              coins={activeRun.coins}
              natureSwapCost={activeRun.shop?.costs?.natureSwap}
              evKitSwapCost={activeRun.shop?.costs?.evKitSwap}
              freeNatureSwaps={activeRun.freeNatureSwaps ?? activeRun.shop?.freeNatureSwaps ?? 0}
              freeEvSwaps={activeRun.freeEvSwaps ?? activeRun.shop?.freeEvSwaps ?? 0}
              selectedPartyIndex={safeSelectedPartyIndex}
              onSelectPartyIndex={setSelectedPartyIndex}
              hideInlinePartySelector
              onOpenTeamDrawer={handleOpenTeamDrawer}
              onChangeEvKit={onChangeEvKit}
              onChangeSp={onChangeSp}
              onChangeNature={onChangeNature}
            />
          </main>
        ) : (
          <main
            className="grid grid-cols-1 xl:grid-cols-[356px_minmax(0,1fr)] gap-4 items-stretch min-w-0 flex-1"
            data-testid="tower-focused-combat-view"
          >
            <div className="order-2 xl:order-1 min-w-0 xl:relative">
              <div className="xl:absolute xl:inset-0 min-w-0">
                <TowerRouteMap
                  mapNodes={mapNodes}
                  currentFloor={activeRun.currentFloor}
                  totalFloors={activeRun.totalFloors}
                  floorsCleared={activeRun.floorsCleared}
                  format={activeRun.format}
                  enemyOptions={enemyOptions}
                  selectedLaneIndex={selectedLaneIndex}
                  selectedDivision={selectedShopDivision}
                  onSelectRoute={
                    isEventChoicePhase ? undefined : (selection) => onSelectEnemy(selection)
                  }
                  interactive={!isEventChoicePhase}
                  variant="detailed"
                />
              </div>
            </div>

            <div className="order-1 xl:order-2 min-w-0 flex flex-col">
              {isEventChoicePhase && activeRun.pendingEvent && onResolveSpecialNode ? (
                <TowerEventChoicePanel
                  pendingEvent={activeRun.pendingEvent}
                  coins={activeRun.coins ?? 0}
                  mutatingRun={mutatingRun}
                  onConfirmOption={({ laneIndex, eventOptionId }) =>
                    onResolveSpecialNode({ laneIndex, eventOptionId })
                  }
                />
              ) : (
                <TowerEnemyPicker
                  floor={activeRun.currentFloor}
                  totalFloors={activeRun.totalFloors}
                  format={activeRun.format}
                  partySize={activeRun.party.length}
                  options={enemyOptions}
                  selectedLaneIndex={selectedLaneIndex}
                  selectedTier={activeRun.selectedEnemyTier ?? null}
                  itemShopBlocked={Boolean(activeRun.shop?.itemShopBlocked)}
                  itemShopBlockedBy={activeRun.shop?.itemShopBlockedBy}
                  activeEventDebuffs={activeRun.activeEventDebuffs || []}
                  onSelectRoute={(selection) => onSelectEnemy(selection)}
                  onResolveSpecialNode={onResolveSpecialNode}
                  onStartBattle={onStartBattle}
                  starting={starting}
                  mutatingRun={mutatingRun}
                />
              )}
            </div>
          </main>
        )}
      </div>
      </div>
      {activeRun.party.length > 0 && (
        <TowerTeamDrawer
          party={activeRun.party}
          format={activeRun.format}
          selectedPartyIndex={safeSelectedPartyIndex}
          onSelectPartyIndex={setSelectedPartyIndex}
          activeTab={readyViewTab}
          coins={activeRun.coins ?? 0}
          isOpen={isTeamDrawerOpen}
          onToggleOpen={handleToggleTeamDrawer}
          mutatingRun={mutatingRun}
          onReorderParty={onReorderParty}
          onReorderMoves={onReorderMoves}
        />
      )}
    </div>
  );
};
