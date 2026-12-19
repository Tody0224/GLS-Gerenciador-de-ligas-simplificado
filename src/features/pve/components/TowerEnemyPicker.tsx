import React from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Crown,
  Loader2,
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
  onHoverDivision: (division: PvEShopDivision | null) => void;
  onStartBattle: () => void;
  starting: boolean;
  mutatingRun: boolean;
}

const DIVISION_UI: Record<
  PvEShopDivision,
  {
    title: string;
    borderSelected: string;
    borderIdle: string;
    bgSelected: string;
    accentText: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  items: {
    title: 'Loja de Itens',
    borderSelected: 'border-amber-400',
    borderIdle: 'border-[#252E3A] hover:border-amber-400/60',
    bgSelected: 'bg-amber-500/10',
    accentText: 'text-amber-300',
    Icon: Package,
  },
  moves: {
    title: 'Dojo de Golpes',
    borderSelected: 'border-[#38C8E8]',
    borderIdle: 'border-[#252E3A] hover:border-[#38C8E8]/60',
    bgSelected: 'bg-[#38C8E8]/10',
    accentText: 'text-[#38C8E8]',
    Icon: Wand2,
  },
  abilities: {
    title: 'Laboratório de Habilidades',
    borderSelected: 'border-violet-400',
    borderIdle: 'border-[#252E3A] hover:border-violet-400/60',
    bgSelected: 'bg-violet-500/10',
    accentText: 'text-violet-300',
    Icon: Sparkles,
  },
};

const EnemySpriteTile: React.FC<{ mon: PvETowerEnemyKeySprite }> = ({ mon }) => {
  const candidates = getPvESpriteCandidates(mon.dexNum, mon.species, mon.spriteId);
  const [idx, setIdx] = React.useState(0);
  const src = candidates[idx];

  return (
    <div className="h-12 sm:h-13 rounded border border-[#1E2633] bg-[#10151F] flex items-center justify-center overflow-hidden p-1">
      {src ? (
        <img
          src={src}
          alt={mon.species}
          className="w-10 h-10 sm:w-11 sm:h-11 object-contain"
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
  onHoverDivision,
  onStartBattle,
  starting,
  mutatingRun,
}) => {
  const isFinalFloor = floor >= totalFloors;
  const isMilestoneFloor = options.some((opt) => opt.isMilestone);
  const activeOption = options.find((opt) => opt.tier === selectedTier) || null;
  const sharedBossAugment = options.find((opt) => opt.bossAugment)?.bossAugment || null;

  return (
    <section className="gls-panel overflow-hidden">
      {isMilestoneFloor && (
        <div className="h-[2px] w-full" style={{ background: 'var(--gls-rainbow)' }} />
      )}

      <div className="p-4 sm:p-5 space-y-4">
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
                ? 'Escolha um dos 3 desafiantes finais observando a recompensa e a equipe adversária.'
                : 'Vencer dá 1× grátis da divisão escolhida + moedas extras para a Loja Bônus sorteada.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#6E7C8C]">
            3 rotas · Global do Dia
          </span>
        </div>

        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
          data-testid="tower-enemy-options"
        >
          {options.map((opt) => {
            const div = opt.rewardShopDivision || 'moves';
            const ui = DIVISION_UI[div] || DIVISION_UI.moves;
            const RewardIcon = isFinalFloor ? Crown : ui.Icon;
            const isSelected = selectedTier === opt.tier;
            const isBlockedItemRoute = !isFinalFloor && div === 'items' && itemShopBlocked;

            return (
              <button
                key={`${div}-${opt.tier}`}
                type="button"
                disabled={starting || mutatingRun}
                aria-pressed={isSelected}
                onMouseEnter={() => onHoverDivision(div)}
                onMouseLeave={() => onHoverDivision(null)}
                onFocus={() => onHoverDivision(div)}
                onBlur={() => onHoverDivision(null)}
                onClick={() => onSelectTier(opt.tier)}
                className={`text-left rounded border p-3.5 transition-colors duration-150 flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  isSelected
                    ? `${ui.borderSelected} ${ui.bgSelected}`
                    : `${ui.borderIdle} bg-[#0B0E14]`
                }`}
              >
                <div className="space-y-3">
                  {/* Recompensa: Divisão da Loja desbloqueada + Moedas */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold min-w-0 ${ui.accentText}`}
                    >
                      <RewardIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {isFinalFloor ? 'Cúpula Final' : opt.rewardShopLabel || ui.title}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-300 tabular-nums shrink-0">
                      <Coins className="w-3.5 h-3.5" />
                      <span>+{opt.estimatedCoins}</span>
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

                  {/* Treinador */}
                  <div>
                    <div
                      className="text-sm font-bold text-[#F0F2F5] truncate"
                      style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                    >
                      {opt.trainerName}
                    </div>
                    <div className="text-[11px] text-[#8793A1] truncate">
                      {opt.trainerTitle}
                    </div>
                  </div>

                  {/* Todos os Pokémon da equipe adversária (até 6) — apenas imagem */}
                  <div className="space-y-1.5 border-t border-[#1D2430] pt-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#6E7C8C]">
                      Equipe adversária ({opt.teamSize})
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {opt.keySprites.slice(0, 6).map((mon, idx) => (
                        <EnemySpriteTile key={`${div}-${mon.species}-${idx}`} mon={mon} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8793A1] truncate">
                    {isFinalFloor
                      ? 'Batalha decisiva'
                      : isBlockedItemRoute
                        ? 'Apenas moedas bônus'
                        : `1× ${opt.rewardShopLabel || ui.title} grátis`}
                  </span>
                  {isSelected ? (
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
            {activeOption
              ? format === 'doubles'
                ? `${activeOption.trainerName} · Doubles (traz ${partySize}, escolhe 4) · ${
                    isFinalFloor
                      ? 'batalha final da Torre.'
                      : `vitória dá 1× ${activeOption.rewardShopLabel} grátis + moedas bônus.`
                  }`
                : `${activeOption.trainerName} · ${partySize}v${activeOption.teamSize} · ${
                    isFinalFloor
                      ? 'batalha final da Torre.'
                      : `vitória dá 1× ${activeOption.rewardShopLabel} grátis + moedas bônus.`
                  }`
              : 'Selecione uma das 3 rotas acima para iniciar a batalha.'}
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
                  {activeOption
                    ? `Desafiar ${activeOption.trainerName} · Andar ${floor}`
                    : 'Escolha uma rota'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
