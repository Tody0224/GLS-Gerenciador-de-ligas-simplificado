import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Crown,
  Flame,
  HelpCircle,
  Loader2,
  Package,
  Sparkles,
  Swords,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEShopDivision,
  PvETowerEnemyKeySprite,
  PvETowerEnemyOption,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { BossAugmentCallout } from './TowerAugmentHud';

interface TowerEnemyPickerProps {
  floor: number;
  totalFloors: number;
  format: 'singles' | 'doubles';
  partySize: number;
  coins?: number;
  options: PvETowerEnemyOption[];
  selectedLaneIndex?: number | null;
  selectedTier: PvEEnemyTier | null;
  itemShopBlocked?: boolean;
  itemShopBlockedBy?: string | null;
  onSelectRoute?: (selection: { laneIndex: number; tier: PvEEnemyTier }) => void;
  onSelectTier?: (tier: PvEEnemyTier) => void;
  onResolveSpecialNode?: (params: {
    laneIndex: number;
    eventOptionId?: string;
  }) => Promise<{ ok: boolean; error?: string; notice?: string } | void>;
  onStartBattle: () => void;
  starting: boolean;
  mutatingRun: boolean;
}

const DIVISION_UI: Record<
  PvEShopDivision,
  {
    title: string;
    shortTitle: string;
    borderSelected: string;
    borderIdle: string;
    bgSelected: string;
    accentText: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  items: {
    title: 'Loja de Itens',
    shortTitle: 'Itens',
    borderSelected: 'border-amber-400',
    borderIdle: 'border-[#252E3A] hover:border-amber-400/60',
    bgSelected: 'bg-amber-500/10',
    accentText: 'text-amber-300',
    Icon: Package,
  },
  moves: {
    title: 'Dojo de Golpes',
    shortTitle: 'Golpes',
    borderSelected: 'border-[#38C8E8]',
    borderIdle: 'border-[#252E3A] hover:border-[#38C8E8]/60',
    bgSelected: 'bg-[#38C8E8]/10',
    accentText: 'text-[#38C8E8]',
    Icon: Wand2,
  },
  abilities: {
    title: 'Laboratório de Habilidades',
    shortTitle: 'Habil.',
    borderSelected: 'border-violet-400',
    borderIdle: 'border-[#252E3A] hover:border-violet-400/60',
    bgSelected: 'bg-violet-500/10',
    accentText: 'text-violet-300',
    Icon: Sparkles,
  },
};

const EnemySpriteTile: React.FC<{ mon: PvETowerEnemyKeySprite }> = ({ mon }) => {
  const candidates = getPvESpriteCandidates(mon.dexNum, mon.spriteId, mon.species);
  const [idx, setIdx] = React.useState(0);
  React.useEffect(() => {
    setIdx(0);
  }, [mon.dexNum, mon.spriteId, mon.species]);
  const src = candidates[idx];

  return (
    <div className="h-12 sm:h-14 rounded border border-[#1E2633] bg-[#10151F] flex items-center justify-center overflow-hidden p-1">
      {src ? (
        <img
          src={src}
          alt={mon.species}
          className="w-full h-full object-contain"
          loading="lazy"
          onError={() => {
            if (idx + 1 < candidates.length) {
              setIdx(idx + 1);
            }
          }}
        />
      ) : (
        <span className="text-[10px] font-mono text-[#6E7C8C]">?</span>
      )}
    </div>
  );
};

export const TowerEnemyPicker: React.FC<TowerEnemyPickerProps> = ({
  floor,
  totalFloors,
  format,
  partySize,
  coins = 0,
  options,
  selectedLaneIndex = null,
  selectedTier,
  itemShopBlocked = false,
  itemShopBlockedBy = null,
  onSelectRoute,
  onSelectTier,
  onResolveSpecialNode,
  onStartBattle,
  starting,
  mutatingRun,
}) => {
  const [selectedEventOptionId, setSelectedEventOptionId] = useState<string | null>(null);

  const isFinalFloor = floor >= totalFloors;
  const isMilestoneFloor = options.some((opt) => opt.isMilestone);

  // Show ONLY reachable connected options (no fake locked gray clutter)
  const reachableOptions = useMemo(
    () =>
      options
        .filter((opt) => opt.reachable !== false)
        .sort(
          (a, b) =>
            (a.visualOrder ?? a.laneIndex ?? 0) - (b.visualOrder ?? b.laneIndex ?? 0)
        ),
    [options]
  );

  const activeOption = useMemo(() => {
    if (typeof selectedLaneIndex === 'number') {
      const byLane = reachableOptions.find((opt) => opt.laneIndex === selectedLaneIndex);
      if (byLane) return byLane;
    }
    if (selectedTier) {
      const byTier = reachableOptions.find((opt) => opt.tier === selectedTier);
      if (byTier) return byTier;
    }
    if (reachableOptions.length === 1) {
      return reachableOptions[0];
    }
    return null;
  }, [reachableOptions, selectedLaneIndex, selectedTier]);

  useEffect(() => {
    if (activeOption?.nodeKind === 'event' && activeOption.eventData?.options?.length) {
      const affordable = activeOption.eventData.options.find((o) => (o.coinCost || 0) <= coins);
      setSelectedEventOptionId(
        affordable?.id || activeOption.eventData.options[0]?.id || null
      );
    } else {
      setSelectedEventOptionId(null);
    }
  }, [activeOption?.laneIndex, activeOption?.nodeKind, activeOption?.eventData?.id, coins]);

  const sharedBossAugment = reachableOptions.find((opt) => opt.bossAugment)?.bossAugment || null;
  const reachableCount = reachableOptions.length;
  const isSingleBossShowcase = isMilestoneFloor && reachableCount === 1;

  const gridColsClass =
    reachableCount <= 1
      ? 'grid-cols-1 max-w-2xl'
      : reachableCount === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-3';

  const handleSelectCard = (opt: PvETowerEnemyOption) => {
    const laneIndex = typeof opt.laneIndex === 'number' ? opt.laneIndex : 0;
    if (onSelectRoute) {
      onSelectRoute({ laneIndex, tier: opt.tier });
    } else if (onSelectTier) {
      onSelectTier(opt.tier);
    }
  };

  const activeIsWorkshop = activeOption?.nodeKind === 'workshop';
  const activeIsEvent = activeOption?.nodeKind === 'event';
  const activeEventChoice =
    activeIsEvent && activeOption?.eventData
      ? activeOption.eventData.options.find((o) => o.id === selectedEventOptionId) || null
      : null;
  const canAffordEventChoice =
    !activeEventChoice || (activeEventChoice.coinCost || 0) <= coins;

  return (
    <section className="gls-panel overflow-hidden flex flex-col">
      {isMilestoneFloor && (
        <div className="h-[2px] w-full shrink-0" style={{ background: 'var(--gls-rainbow)' }} />
      )}

      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
        <div className="border-b border-[#222B36] pb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              className="text-lg font-bold text-[#F0F2F5] flex items-center gap-2"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              <span>
                {isSingleBossShowcase
                  ? isFinalFloor
                    ? `Campeão da Torre · Andar ${String(floor).padStart(2, '0')}`
                    : `Chefe do Ato · Andar ${String(floor).padStart(2, '0')}`
                  : `Escolha sua Rota · Andar ${String(floor).padStart(2, '0')}`}
              </span>
              {isMilestoneFloor && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
            </h2>
            <p className="text-xs text-[#8793A1]">
              {isSingleBossShowcase
                ? isFinalFloor
                  ? 'Convergência final do Ato III. O Campeão lidera com Mega Evolução.'
                  : 'Todos os caminhos convergem para o Chefe do Ato antes de abrir o próximo setor.'
                : 'Apenas as rotas conectadas ao seu caminho atual aparecem abaixo.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#6E7C8C]">
            {isSingleBossShowcase
              ? 'Chefe Único · Mega'
              : `${reachableCount} ${reachableCount === 1 ? 'opção conectada' : 'opções conectadas'}`}
          </span>
        </div>

        <div
          className={`grid ${gridColsClass} gap-3`}
          data-testid="tower-enemy-options"
        >
          {reachableOptions.map((opt) => {
            const laneIdx = typeof opt.laneIndex === 'number' ? opt.laneIndex : 0;
            const div = opt.rewardShopDivision || 'moves';
            const ui = DIVISION_UI[div] || DIVISION_UI.moves;
            const isWorkshop = opt.nodeKind === 'workshop';
            const isEvent = opt.nodeKind === 'event';
            const isSelected = activeOption?.laneIndex === opt.laneIndex;
            const isBlockedItemRoute =
              !isFinalFloor && !isWorkshop && !isEvent && div === 'items' && itemShopBlocked;
            const isEliteRoute =
              !opt.isMilestone && !isWorkshop && !isEvent && (opt.nodeKind === 'elite' || opt.tier === 'hard');

            if (isWorkshop) {
              return (
                <button
                  key={`lane-${laneIdx}-workshop`}
                  type="button"
                  disabled={starting || mutatingRun}
                  aria-pressed={isSelected}
                  data-testid={`route-card-workshop-${laneIdx}`}
                  onClick={() => handleSelectCard(opt)}
                  className={`text-left rounded border p-3.5 transition-colors duration-150 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/12'
                      : 'border-[#252E3A] hover:border-emerald-400/65 bg-[#0B0E14]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                        <Wrench className="w-3.5 h-3.5 shrink-0" />
                        <span>Oficina · Sem Batalha</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                        <Coins className="w-3.5 h-3.5" />
                        <span>+{opt.estimatedCoins}</span>
                      </span>
                    </div>

                    <div>
                      <div
                        className="text-sm font-bold text-[#F0F2F5]"
                        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                      >
                        {opt.workshopData?.title || 'Oficina de Campo'}
                      </div>
                      <div className="text-[11px] text-[#8793A1]">
                        {opt.workshopData?.subtitle || 'Parada segura antes do próximo combate'}
                      </div>
                    </div>

                    <ul className="space-y-1.5 border-t border-[#1D2430] pt-2.5 text-[11px] text-[#C8D1DC]">
                      {(opt.workshopData?.perks || []).map((perk, idx) => (
                        <li key={`perk-${idx}`} className="flex items-start gap-1.5">
                          <Check className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-emerald-300/90 font-medium">Parada segura</span>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                        <Check className="w-3.5 h-3.5" />
                        <span>Selecionado</span>
                      </span>
                    ) : (
                      <span className="text-[#C3CCD6] font-medium">Escolher</span>
                    )}
                  </div>
                </button>
              );
            }

            if (isEvent) {
              const eventData = opt.eventData;
              return (
                <button
                  key={`lane-${laneIdx}-event`}
                  type="button"
                  disabled={starting || mutatingRun}
                  aria-pressed={isSelected}
                  data-testid={`route-card-event-${laneIdx}`}
                  onClick={() => handleSelectCard(opt)}
                  className={`text-left rounded border p-3.5 transition-colors duration-150 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'border-pink-400 bg-pink-500/12'
                      : 'border-[#252E3A] hover:border-pink-400/65 bg-[#0B0E14]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-300">
                        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Evento · Sem Batalha</span>
                      </span>
                      <span className="text-[10px] font-mono text-pink-200/85">
                        {eventData?.options?.length || 3} escolhas
                      </span>
                    </div>

                    <div>
                      <div
                        className="text-sm font-bold text-[#F0F2F5]"
                        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                      >
                        {eventData?.title || 'Evento Misterioso'}
                      </div>
                      <div className="text-[11px] text-[#8793A1]">
                        {eventData?.subtitle || 'Decisão de risco e recompensa na Torre.'}
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-[#1D2430] pt-2.5">
                      {(eventData?.options || []).map((evOpt) => (
                        <div
                          key={evOpt.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-[#C8D1DC]"
                        >
                          <span className="truncate">{evOpt.label}</span>
                          <span className="font-mono text-[10px] text-pink-200/90 shrink-0">
                            {evOpt.riskTag}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-pink-300/90 font-medium">Risco &amp; Recompensa</span>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-pink-300">
                        <Check className="w-3.5 h-3.5" />
                        <span>Selecionado</span>
                      </span>
                    ) : (
                      <span className="text-[#C3CCD6] font-medium">Escolher</span>
                    )}
                  </div>
                </button>
              );
            }

            const RewardIcon = opt.isMilestone ? Crown : ui.Icon;

            return (
              <button
                key={`lane-${laneIdx}-${div}`}
                type="button"
                disabled={starting || mutatingRun}
                aria-pressed={isSelected}
                data-testid={`enemy-route-card-${laneIdx}`}
                data-division={div}
                data-visual-order={opt.visualOrder ?? laneIdx}
                onClick={() => handleSelectCard(opt)}
                className={`text-left rounded border p-3.5 transition-colors duration-150 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isSelected
                    ? opt.isMilestone
                      ? 'border-fuchsia-400 bg-fuchsia-500/12'
                      : `${ui.borderSelected} ${ui.bgSelected}`
                    : opt.isMilestone
                      ? 'border-fuchsia-500/45 hover:border-fuchsia-400 bg-[#0B0E14]'
                      : `${ui.borderIdle} bg-[#0B0E14]`
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold min-w-0 ${
                        opt.isMilestone ? 'text-fuchsia-300' : ui.accentText
                      }`}
                    >
                      <RewardIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">
                        {isFinalFloor
                          ? 'Campeão Final'
                          : opt.isMilestone
                            ? `Chefe · ${ui.shortTitle}`
                            : ui.shortTitle}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      {isEliteRoute && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold text-rose-300">
                          <Flame className="w-3 h-3 text-rose-400 shrink-0" />
                          <span>Elite</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                        <Coins className="w-3.5 h-3.5" />
                        <span>+{opt.estimatedCoins}</span>
                      </span>
                    </span>
                  </div>

                  {isBlockedItemRoute && (
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-300/90">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Bloqueada por {itemShopBlockedBy || 'Augment'} (só moedas)
                      </span>
                    </div>
                  )}

                  <div>
                    <div
                      className="text-sm font-bold text-[#F0F2F5] truncate flex items-center gap-1.5"
                      style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                    >
                      <span className="truncate">{opt.trainerName}</span>
                    </div>
                    <div className="text-[11px] text-[#8793A1] truncate">
                      {opt.trainerTitle}
                    </div>
                  </div>

                  {opt.isMilestone && opt.hasMegaAce && opt.megaAce && (
                    <div className="border-t border-fuchsia-400/25 pt-2 flex items-center gap-1.5 text-[10px] font-mono text-fuchsia-300">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Mega Evolução: {opt.megaAce.megaFormSpecies}
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5 border-t border-[#1D2430] pt-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.06em] text-[#6E7C8C]">
                      <span className="whitespace-nowrap shrink-0">Equipe ({opt.teamSize})</span>
                    </div>
                    <div
                      className={`grid gap-1.5 ${
                        isSingleBossShowcase ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3'
                      }`}
                    >
                      {opt.keySprites.slice(0, 6).map((mon, idx) => (
                        <EnemySpriteTile key={`${laneIdx}-${mon.species}-${idx}`} mon={mon} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8793A1] whitespace-nowrap">
                    {isFinalFloor
                      ? 'Final'
                      : isBlockedItemRoute
                        ? 'Só moedas'
                        : `1 grátis em ${ui.shortTitle}`}
                  </span>
                  {isSelected ? (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                        opt.isMilestone ? 'text-fuchsia-300' : ui.accentText
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Selecionado</span>
                    </span>
                  ) : (
                    <span className="text-[#C3CCD6] font-medium shrink-0">Escolher</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Event Choice Panel when an Event node is selected */}
        {activeIsEvent && activeOption?.eventData && (
          <div
            className="rounded border border-pink-400/35 bg-[#120B14] p-3.5 space-y-2.5"
            data-testid="tower-event-choice-panel"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-200">
                <HelpCircle className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                <span>Escolha sua decisão · {activeOption.eventData.title}</span>
              </div>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                Saldo: {coins} moedas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {activeOption.eventData.options.map((evOpt) => {
                const isPicked = selectedEventOptionId === evOpt.id;
                const affordable = (evOpt.coinCost || 0) <= coins;
                return (
                  <button
                    key={evOpt.id}
                    type="button"
                    disabled={!affordable || mutatingRun}
                    onClick={() => setSelectedEventOptionId(evOpt.id)}
                    data-testid={`event-option-${evOpt.id}`}
                    className={`text-left rounded border p-2.5 transition-colors flex flex-col justify-between gap-2 ${
                      !affordable
                        ? 'border-[#252E3A] bg-[#0B0E14]/60 opacity-45 cursor-not-allowed'
                        : isPicked
                          ? 'border-pink-400 bg-pink-500/18 cursor-pointer'
                          : 'border-[#28313C] bg-[#0B0E14] hover:border-pink-400/55 cursor-pointer'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F0F2F5]">
                          {evOpt.label}
                        </span>
                        {evOpt.coinCost > 0 && (
                          <span className="font-mono text-[10px] text-rose-300 shrink-0">
                            -{evOpt.coinCost}
                          </span>
                        )}
                        {evOpt.coinCost === 0 && evOpt.coinReward > 0 && (
                          <span className="font-mono text-[10px] text-amber-300 shrink-0">
                            +{evOpt.coinReward}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#9EAAB8] leading-snug">{evOpt.detail}</p>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-pink-200/85">{evOpt.riskTag}</span>
                      {!affordable ? (
                        <span className="text-rose-300">Sem moedas</span>
                      ) : isPicked ? (
                        <span className="text-pink-300 font-semibold">Marcada</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {sharedBossAugment && !activeIsWorkshop && !activeIsEvent && (
          <BossAugmentCallout
            bossAugment={sharedBossAugment}
            bossName={activeOption?.trainerName || `Desafiantes do Andar ${floor}`}
          />
        )}

        <div className="border-t border-[#222B36] pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#8793A1]">
            {activeIsWorkshop ? (
              <span className="text-emerald-200">
                Oficina de Campo · Sem combate · +{activeOption?.estimatedCoins || 0} moedas e Loja Especial aberta
              </span>
            ) : activeIsEvent ? (
              <span className="text-pink-200">
                {activeEventChoice
                  ? `Decisão marcada: ${activeEventChoice.label}`
                  : 'Selecione uma opção do evento acima.'}
              </span>
            ) : activeOption ? (
              <div>
                {format === 'doubles'
                  ? `${activeOption.trainerName} · Doubles (escolhe 4 de ${partySize})`
                  : `${activeOption.trainerName} · ${partySize}v${activeOption.teamSize}`}
              </div>
            ) : (
              'Escolha uma rota acima.'
            )}
          </div>

          {activeIsWorkshop ? (
            <button
              type="button"
              disabled={starting || mutatingRun || !onResolveSpecialNode}
              data-testid="resolve-workshop-btn"
              onClick={() => {
                if (activeOption && onResolveSpecialNode) {
                  void onResolveSpecialNode({
                    laneIndex: typeof activeOption.laneIndex === 'number' ? activeOption.laneIndex : 0,
                  });
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-emerald-400 text-[#06140E] hover:bg-emerald-300 transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {mutatingRun ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Entrando na Oficina...</span>
                </>
              ) : (
                <>
                  <Wrench className="w-4 h-4" />
                  <span>Entrar na Oficina</span>
                </>
              )}
            </button>
          ) : activeIsEvent ? (
            <button
              type="button"
              disabled={
                starting ||
                mutatingRun ||
                !onResolveSpecialNode ||
                !activeEventChoice ||
                !canAffordEventChoice
              }
              data-testid="resolve-event-btn"
              onClick={() => {
                if (activeOption && activeEventChoice && onResolveSpecialNode) {
                  void onResolveSpecialNode({
                    laneIndex: typeof activeOption.laneIndex === 'number' ? activeOption.laneIndex : 0,
                    eventOptionId: activeEventChoice.id,
                  });
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-pink-400 text-[#190611] hover:bg-pink-300 transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {mutatingRun ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Resolvendo Evento...</span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-4 h-4" />
                  <span>Confirmar Escolha</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={starting || mutatingRun || !activeOption}
              onClick={onStartBattle}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {starting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Abrindo Arena...</span>
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4" />
                  <span>
                    {activeOption ? `Desafiar ${activeOption.trainerName}` : 'Escolha uma rota'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
