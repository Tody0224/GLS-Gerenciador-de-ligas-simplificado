import React from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Crown,
  Flame,
  Loader2,
  Lock,
  Package,
  Sparkles,
  Swords,
  Wand2,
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
  options: PvETowerEnemyOption[];
  selectedTier: PvEEnemyTier | null;
  itemShopBlocked?: boolean;
  itemShopBlockedBy?: string | null;
  onSelectTier: (tier: PvEEnemyTier) => void;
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
    <div className="h-12 sm:h-13 rounded border border-[#1E2633] bg-[#10151F] flex items-center justify-center overflow-hidden p-1">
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
  selectedTier,
  itemShopBlocked = false,
  itemShopBlockedBy = null,
  onSelectTier,
  onStartBattle,
  starting,
  mutatingRun,
}) => {
  const isFinalFloor = floor >= totalFloors;
  const isMilestoneFloor = options.some((opt) => opt.isMilestone);
  const activeOption =
    options.find((opt) => opt.tier === selectedTier && opt.reachable !== false) || null;
  const sharedBossAugment = options.find((opt) => opt.bossAugment)?.bossAugment || null;
  const orderedOptions = [...options].sort(
    (a, b) =>
      (a.visualOrder ?? a.laneIndex ?? 0) - (b.visualOrder ?? b.laneIndex ?? 0)
  );
  const reachableCount = options.filter((opt) => opt.reachable !== false).length;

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
                Escolha sua Rota · Andar {String(floor).padStart(2, '0')}
              </span>
              {isMilestoneFloor && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
            </h2>
            <p className="text-xs text-[#8793A1]">
              {isFinalFloor
                ? 'Rota final. Chefes usam Mega Evolução.'
                : 'Ao vencer: até 3 golpes, 3 habilidades e 3 itens.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#6E7C8C]">
            {isMilestoneFloor
              ? `Chefe · Mega · ${reachableCount} ${reachableCount === 1 ? 'rota' : 'rotas'}`
              : `${reachableCount} ${reachableCount === 1 ? 'rota aberta' : 'rotas abertas'}`}
          </span>
        </div>

        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
          data-testid="tower-enemy-options"
        >
          {orderedOptions.map((opt) => {
            const div = opt.rewardShopDivision || 'moves';
            const ui = DIVISION_UI[div] || DIVISION_UI.moves;
            const RewardIcon = isFinalFloor ? Crown : ui.Icon;
            const isReachable = opt.reachable !== false;
            const isSelected = isReachable && selectedTier === opt.tier;
            const isBlockedItemRoute = !isFinalFloor && div === 'items' && itemShopBlocked;
            const isEliteRoute =
              !opt.isMilestone && (opt.nodeKind === 'elite' || opt.tier === 'hard');

            return (
              <button
                key={`${div}-${opt.tier}`}
                type="button"
                disabled={starting || mutatingRun || !isReachable}
                aria-pressed={isSelected}
                data-testid={`enemy-route-card-${div}`}
                data-visual-order={opt.visualOrder ?? opt.laneIndex ?? 0}
                onClick={() => {
                  if (isReachable) {
                    onSelectTier(opt.tier);
                  }
                }}
                className={`text-left rounded border p-3.5 transition-colors duration-150 flex flex-col justify-between gap-3 ${
                  !isReachable
                    ? 'border-[#1C232F] bg-[#080B10] opacity-50 cursor-not-allowed'
                    : isSelected
                      ? `${ui.borderSelected} ${ui.bgSelected} cursor-pointer`
                      : `${ui.borderIdle} bg-[#0B0E14] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`
                }`}
              >
                <div className="space-y-3">
                  {/* Recompensa: Divisão da Loja desbloqueada + Elite + Moedas */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold min-w-0 ${
                        isReachable ? ui.accentText : 'text-[#6E7C8C]'
                      }`}
                    >
                      {!isReachable ? (
                        <Lock className="w-3.5 h-3.5 shrink-0 text-[#6E7C8C]" />
                      ) : (
                        <RewardIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="whitespace-nowrap">
                        {isFinalFloor ? 'Final' : ui.shortTitle}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      {isEliteRoute && isReachable && (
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

                  {!isReachable && (
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#8793A1] border border-[#222B36] bg-[#0E131B] rounded px-2 py-1">
                      <Lock className="w-3 h-3 shrink-0 text-[#6E7C8C]" />
                      <span>Rota bloqueada pelo caminho anterior</span>
                    </div>
                  )}

                  {isReachable && isBlockedItemRoute && (
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-300/90">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Bloqueada por {itemShopBlockedBy || 'Augment'} (só moedas)
                      </span>
                    </div>
                  )}

                  {/* Treinador */}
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

                  {/* Indicador de Mega Evolução apenas para Chefes de Marco */}
                  {opt.isMilestone && opt.hasMegaAce && opt.megaAce && (
                    <div className="border-t border-fuchsia-400/25 pt-2 flex items-center gap-1.5 text-[10px] font-mono text-fuchsia-300">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        Mega Evolução: {opt.megaAce.megaFormSpecies}
                      </span>
                    </div>
                  )}

                  {/* Todos os Pokémon da equipe adversária (até 6) */}
                  <div className="space-y-1.5 border-t border-[#1D2430] pt-2.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.06em] text-[#6E7C8C]">
                      <span className="whitespace-nowrap shrink-0">Equipe ({opt.teamSize})</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {opt.keySprites.slice(0, 6).map((mon, idx) => (
                        <EnemySpriteTile key={`${div}-${mon.species}-${idx}`} mon={mon} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8793A1] whitespace-nowrap">
                    {!isReachable
                      ? 'Fechada'
                      : isFinalFloor
                        ? 'Final'
                        : isBlockedItemRoute
                          ? 'Só moedas'
                          : 'Até 3/aba'}
                  </span>
                  {!isReachable ? (
                    <span className="inline-flex items-center gap-1 text-[#6E7C8C] font-mono text-[10px] shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>Fechada</span>
                    </span>
                  ) : isSelected ? (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold shrink-0 ${ui.accentText}`}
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

        {sharedBossAugment && (
          <BossAugmentCallout
            bossAugment={sharedBossAugment}
            bossName={activeOption?.trainerName || `Desafiantes do Andar ${floor}`}
          />
        )}

        <div className="border-t border-[#222B36] pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#8793A1]">
            {activeOption ? (
              <div>
                {format === 'doubles'
                  ? `${activeOption.trainerName} · Doubles (escolhe 4 de ${partySize})`
                  : `${activeOption.trainerName} · ${partySize}v${activeOption.teamSize}`}
              </div>
            ) : (
              'Escolha uma rota acima.'
            )}
          </div>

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
        </div>
      </div>
    </section>
  );
};
