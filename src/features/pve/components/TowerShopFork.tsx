import React from 'react';
import {
  CheckCircle2,
  Coins,
  Gift,
  Lock,
  Package,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PvEShopDivision } from '../../../domain/models/pve';

interface TowerShopForkProps {
  chosenDivision: PvEShopDivision | null;
  routeFreeRewardClaimed: boolean;
  bonusDivision: PvEShopDivision | null;
  activeDivision: PvEShopDivision | null;
  itemCost: number;
  moveCost: number;
  abilityCost: number;
  baseItemCost: number;
  baseMoveCost: number;
  baseAbilityCost: number;
  itemShopBlocked: boolean;
  itemShopBlockedBy?: string | null;
  mutatingRun: boolean;
  onSelectActiveDivision: (division: PvEShopDivision) => void;
  onChooseDivision: (division: PvEShopDivision) => void;
}

const formatCostText = (cost: number, base: number) => {
  if (cost === 0) return 'Grátis (Augment)';
  if (cost < base) return `${cost} moedas (era ${base})`;
  return `${cost} moedas`;
};

export const TowerShopFork: React.FC<TowerShopForkProps> = ({
  chosenDivision,
  routeFreeRewardClaimed,
  bonusDivision,
  activeDivision,
  itemCost,
  moveCost,
  abilityCost,
  baseItemCost,
  baseMoveCost,
  baseAbilityCost,
  itemShopBlocked,
  itemShopBlockedBy,
  mutatingRun,
  onSelectActiveDivision,
  onChooseDivision,
}) => {
  const divisions: Array<{
    id: PvEShopDivision;
    title: string;
    subtitle: string;
    costLabel: string;
    blocked: boolean;
    blockedReason?: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'items',
      title: 'Loja de Itens',
      subtitle: 'Vitrine sorteada de itens competitivos únicos (Item Clause).',
      costLabel: formatCostText(itemCost, baseItemCost),
      blocked: itemShopBlocked,
      blockedReason: itemShopBlocked
        ? `Bloqueada por ${itemShopBlockedBy || 'Augment'}`
        : undefined,
      Icon: Package,
    },
    {
      id: 'moves',
      title: 'Dojo de Golpes',
      subtitle: 'Substitua um golpe atual por outra opção legal do learnset.',
      costLabel: formatCostText(moveCost, baseMoveCost),
      blocked: false,
      Icon: Wand2,
    },
    {
      id: 'abilities',
      title: 'Laboratório de Habilidades',
      subtitle: 'Altere a habilidade de um Pokémon, incluindo Habilidade Oculta.',
      costLabel: formatCostText(abilityCost, baseAbilityCost),
      blocked: false,
      Icon: Sparkles,
    },
  ];

  const isLegacyUnchosen = !chosenDivision && !bonusDivision;

  const getStroke = (divId: PvEShopDivision) => {
    if (activeDivision === divId) {
      if (divId === chosenDivision && !routeFreeRewardClaimed) return '#34d399';
      return '#fbbf24';
    }
    if (divId === chosenDivision && !routeFreeRewardClaimed) return '#10b981';
    if (divId === bonusDivision) return '#d97706';
    return '#28313C';
  };

  return (
    <div className="space-y-3" data-testid="tower-shop-fork">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#F0F2F5]">
          <Gift className="w-4 h-4 text-emerald-400" />
          <span>
            {isLegacyUnchosen
              ? 'Escolha 1 divisão para sua recompensa grátis pós-vitória'
              : 'Recompensa Grátis da Rota + Loja Bônus Sorteada'}
          </span>
        </div>
        <span className="text-[11px] font-mono text-[#8793A1]">
          {isLegacyUnchosen
            ? '1 uso grátis + 1 Loja Bônus sorteada'
            : routeFreeRewardClaimed
              ? 'Grátis resgatado · gaste moedas na Loja Bônus'
              : '1× grátis da rota + compras extras com moedas na Loja Bônus'}
        </span>
      </div>

      {/* Conector visual em desktop */}
      <div className="hidden md:block h-5 w-full" aria-hidden="true">
        <svg viewBox="0 0 600 24" className="w-full h-full" preserveAspectRatio="none">
          <path
            d="M 300 0 C 300 12, 100 10, 100 24"
            fill="none"
            stroke={getStroke('items')}
            strokeWidth={activeDivision === 'items' ? 2.2 : 1.25}
          />
          <path
            d="M 300 0 L 300 24"
            fill="none"
            stroke={getStroke('moves')}
            strokeWidth={activeDivision === 'moves' ? 2.2 : 1.25}
          />
          <path
            d="M 300 0 C 300 12, 500 10, 500 24"
            fill="none"
            stroke={getStroke('abilities')}
            strokeWidth={activeDivision === 'abilities' ? 2.2 : 1.25}
          />
        </svg>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {divisions.map((div) => {
          const Icon = div.Icon;
          const isRouteReward = chosenDivision === div.id;
          const isFreeAvailable = isRouteReward && !routeFreeRewardClaimed && !div.blocked;
          const isBonusShop = bonusDivision === div.id && !div.blocked;
          const isClaimedOnly = isRouteReward && routeFreeRewardClaimed && !isBonusShop;
          const isOpen = isFreeAvailable || isBonusShop;
          const isLocked = !isLegacyUnchosen && !isOpen && !isClaimedOnly;
          const isActive = activeDivision === div.id;

          const disabled =
            mutatingRun ||
            div.blocked ||
            (!isLegacyUnchosen && !isOpen);

          const handleClick = () => {
            if (isLegacyUnchosen) {
              onChooseDivision(div.id);
              return;
            }
            if (isOpen) {
              onSelectActiveDivision(div.id);
            }
          };

          const cardClass = isActive && isFreeAvailable
            ? 'border-emerald-400 bg-emerald-500/12 cursor-pointer'
            : isActive && isBonusShop
              ? 'border-amber-400 bg-amber-500/12 cursor-pointer'
              : div.blocked || isLocked
                ? 'border-[#1E2633] bg-[#090C11] opacity-50 cursor-not-allowed'
                : isClaimedOnly
                  ? 'border-emerald-500/30 bg-emerald-500/6 opacity-75 cursor-default'
                  : isFreeAvailable
                    ? 'border-emerald-500/55 bg-[#0B1211] hover:border-emerald-400 cursor-pointer'
                    : isBonusShop
                      ? 'border-amber-500/50 bg-[#12100B] hover:border-amber-400 cursor-pointer'
                      : 'border-[#28313C] bg-[#0B0E14] hover:border-emerald-400/65 cursor-pointer';

          return (
            <button
              key={div.id}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={handleClick}
              className={`rounded border p-3.5 text-left transition-colors duration-150 flex flex-col justify-between gap-2.5 ${cardClass}`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      isFreeAvailable
                        ? 'text-emerald-300'
                        : isBonusShop
                          ? 'text-amber-300'
                          : isClaimedOnly
                            ? 'text-emerald-200/80'
                            : 'text-[#F0F2F5]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{div.title}</span>
                  </span>

                  {isFreeAvailable ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-emerald-300 shrink-0">
                      <Gift className="w-3 h-3" />
                      <span>1× Grátis</span>
                    </span>
                  ) : isClaimedOnly ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : isBonusShop ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-amber-300 shrink-0">
                      <Coins className="w-3 h-3" />
                      <span>Bônus</span>
                    </span>
                  ) : div.blocked || isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-[#6E7C8C] shrink-0" />
                  ) : null}
                </div>
                <p className="text-[11px] text-[#8793A1] leading-snug">{div.subtitle}</p>
              </div>

              <div className="pt-2 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span
                  className={
                    div.blocked
                      ? 'text-amber-300'
                      : isFreeAvailable
                        ? 'text-emerald-300'
                        : isClaimedOnly
                          ? 'text-emerald-300/80'
                          : isBonusShop
                            ? 'text-amber-200'
                            : isLocked
                              ? 'text-[#6E7C8C]'
                              : 'text-[#C3CCD6]'
                  }
                >
                  {div.blocked
                    ? div.blockedReason
                    : isFreeAvailable
                      ? 'Recompensa da rota · 0 moedas'
                      : isClaimedOnly
                        ? 'Grátis resgatado neste andar'
                        : isBonusShop
                          ? `Loja sorteada · ${div.costLabel}`
                          : isLocked
                            ? 'Fechada neste andar'
                            : '1× Grátis (rota)'}
                </span>

                {isOpen && (
                  <span
                    className={`font-semibold shrink-0 ${
                      isActive
                        ? isFreeAvailable
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                        : 'text-[#C3CCD6]'
                    }`}
                  >
                    {isActive ? 'Aberta' : 'Ver'}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
