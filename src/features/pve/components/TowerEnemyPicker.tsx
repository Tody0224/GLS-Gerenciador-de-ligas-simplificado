import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Crown,
  Flame,
  HelpCircle,
  Loader2,
  Lock,
  Package,
  Sparkles,
  Swords,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  PvEEnemyTier,
  PvEShopDivision,
  PvETowerActiveEventDebuff,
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
  options: PvETowerEnemyOption[];
  selectedLaneIndex?: number | null;
  selectedTier: PvEEnemyTier | null;
  itemShopBlocked?: boolean;
  itemShopBlockedBy?: string | null;
  activeEventDebuffs?: PvETowerActiveEventDebuff[];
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
  options,
  selectedLaneIndex = null,
  selectedTier,
  itemShopBlocked = false,
  itemShopBlockedBy = null,
  activeEventDebuffs = [],
  onSelectRoute,
  onSelectTier,
  onResolveSpecialNode,
  onStartBattle,
  starting,
  mutatingRun,
}) => {
  const isFinalFloor = floor >= totalFloors;
  const isMilestoneFloor = options.some((opt) => opt.isMilestone);

  const floorEventDebuffs = useMemo(
    () =>
      activeEventDebuffs.filter(
        (d) =>
          d.scope === 'next_floor' ||
          d.type === 'block_extra_route' ||
          d.type === 'coin_penalty_next'
      ),
    [activeEventDebuffs]
  );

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

        {floorEventDebuffs.length > 0 && (
          <div
            className="rounded border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-100"
            data-testid="tower-active-debuff-banner"
          >
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-rose-200">
                Penalidade de Evento ativa neste andar (fora de batalha)
              </div>
              <div className="text-[11px] text-rose-100/90">
                {floorEventDebuffs.map((d) => d.label).join(' · ')}
              </div>
            </div>
          </div>
        )}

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
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-pink-200/85">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>3 cartas ocultas</span>
                      </span>
                    </div>

                    <div>
                      <div
                        className="text-sm font-bold text-[#F0F2F5]"
                        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                      >
                        Evento Misterioso
                      </div>
                      <div className="text-[11px] text-[#8793A1]">
                        As 3 cartas só são reveladas após confirmar a entrada no evento.
                      </div>
                    </div>

                    <ul className="space-y-1.5 border-t border-[#1D2430] pt-2.5 text-[11px] text-[#C8D1DC]">
                      <li className="flex items-start gap-1.5">
                        <span className="font-mono font-bold text-emerald-400 shrink-0">+</span>
                        <span>Cada carta oferece 1 bônus imediato (moedas, itens, loja ou evolução)</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="font-mono font-bold text-rose-400 shrink-0">−</span>
                        <span>Cada carta aplica 1 penalidade fora de batalha (mapa, loja ou moedas)</span>
                      </li>
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-pink-300/90 font-medium">Conteúdo oculto</span>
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
                Oficina de Campo · Sem combate · +{activeOption?.estimatedCoins || 0} moedas e 1 melhoria grátis em {activeOption?.workshopData?.freeDivisionLabel || 'Loja'}
              </span>
            ) : activeIsEvent ? (
              <span className="text-pink-200">
                Evento Misterioso · As 3 cartas serão reveladas ao confirmar a entrada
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
              disabled={starting || mutatingRun || !onResolveSpecialNode}
              data-testid="enter-event-btn"
              onClick={() => {
                if (activeOption && onResolveSpecialNode) {
                  void onResolveSpecialNode({
                    laneIndex: typeof activeOption.laneIndex === 'number' ? activeOption.laneIndex : 0,
                  });
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-pink-400 text-[#190611] hover:bg-pink-300 transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {mutatingRun ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Entrando no Evento...</span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-4 h-4" />
                  <span>Entrar no Evento</span>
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
