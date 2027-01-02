import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, CheckCircle2, RefreshCw } from 'lucide-react';
import { PokemonDetail, PokemonIndexItem } from '../../../domain/models/pokemon';
import { fetchPokemonDetail } from '../../../services/pokeapi/endpoints';
import { getBaseSpeedTier } from '../../../domain/calculators/speedTier';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

interface AllowedPokemonResultCardProps {
  pokemon: PokemonIndexItem;
  isAlreadyInTeam: boolean;
  targetSlotLabel: string;
  isSelectedForSwap?: boolean;
  onToggleSelectForSwap?: (detail: PokemonDetail) => void;
  onAddToTeam: (detail: PokemonDetail) => void;
  onOpenDetail?: (pokemonId: number) => void;
}

export const AllowedPokemonResultCard: React.FC<AllowedPokemonResultCardProps> = ({
  pokemon,
  isAlreadyInTeam,
  targetSlotLabel,
  isSelectedForSwap = false,
  onToggleSelectForSwap,
  onAddToTeam,
  onOpenDetail,
}) => {
  const { data: detail, isLoading } = useQuery({
    queryKey: ['pokemon-detail', pokemon.id],
    queryFn: () => fetchPokemonDetail(pokemon.id),
  });

  const bst = detail
    ? Object.values(detail.baseStats).reduce((acc, v) => acc + v, 0)
    : null;

  const speedTier = detail ? getBaseSpeedTier(detail.baseStats.speed) : null;

  return (
    <div
      data-testid={`catalog-pokemon-card-${pokemon.id}`}
      data-selected-swap={isSelectedForSwap ? 'true' : 'false'}
      onClick={() => {
        if (detail && onToggleSelectForSwap) {
          onToggleSelectForSwap(detail);
        }
      }}
      className={`gls-pokedex-card [--gls-card-bg:#080A0E] [--gls-card-hover-bg:#0E131B] w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] max-w-sm rounded-sm border p-4 flex flex-col items-center justify-between gap-3 text-center transition-colors ${
        onToggleSelectForSwap && detail ? 'cursor-pointer' : ''
      } ${
        isSelectedForSwap
          ? 'border-[#38C8E8] ring-1 ring-[#38C8E8]/60 shadow-[0_0_18px_rgba(56,200,232,0.16)]'
          : 'border-[#28313C] hover:border-[#38C8E8]/70'
      }`}
    >
      <div className="w-full flex flex-col items-center gap-1.5">
        <div className="w-full flex items-center justify-between gap-1 pb-2 border-b border-[#28313C]/70">
          <span className="text-[11px] font-mono tabular-nums text-[#8793A1]">
            #{String(pokemon.dexNumber ?? pokemon.id).padStart(4, '0')}
          </span>
          <div className="flex items-center gap-1.5">
            {speedTier && (
              <span
                title={speedTier.label}
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm border ${speedTier.badgeClasses}`}
              >
                {speedTier.shortLabel}
              </span>
            )}
            {isSelectedForSwap ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#38C8E8]">
                <RefreshCw className="w-3 h-3" />
                Selecionado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                Permitido
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail?.(pokemon.id);
          }}
          title={`Ver detalhes de ${pokemon.name.replace(/-/g, ' ')}`}
          className="group/sprite relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#38C8E8] rounded-sm transition-transform hover:scale-105 mt-1"
          aria-label={`Ver detalhes de ${pokemon.name.replace(/-/g, ' ')}`}
        >
          <img
            src={detail?.spriteUrl ?? pokemon.spriteUrl}
            alt={pokemon.name}
            loading="lazy"
            className="w-16 h-16 object-contain bg-[#11151B] rounded-sm p-1 border border-[#28313C] group-hover/sprite:border-[#38C8E8] transition-colors"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail?.(pokemon.id);
          }}
          title={`Ver detalhes de ${pokemon.name.replace(/-/g, ' ')}`}
          className="text-sm font-display font-bold text-[#F0F2F5] hover:text-[#38C8E8] capitalize truncate max-w-full cursor-pointer transition-colors focus:outline-none focus:underline"
        >
          {pokemon.name.replace(/-/g, ' ')}
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
          {isLoading ? (
            <span className="text-[11px] font-mono text-[#8793A1]">Carregando tipos...</span>
          ) : (
            detail?.types.map((t) => <TypeBadge key={t} type={t} size="sm" />)
          )}
        </div>
      </div>

      <div className="w-full space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#8793A1]">
          Habilidades
        </p>
        {isLoading || !detail ? (
          <div className="h-5 bg-[#11151B] rounded-sm animate-pulse" />
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1">
            {detail.abilities.map((ab) => (
              <span
                key={`${ab.name}-${ab.slot}`}
                className={`text-[11px] px-2 py-0.5 rounded-sm capitalize border ${
                  ab.isHidden
                    ? 'bg-amber-950/30 border-amber-700/50 text-amber-300'
                    : 'bg-[#11151B] border-[#28313C] text-[#F0F2F5]/90'
                }`}
              >
                {ab.name.replace(/-/g, ' ')} {ab.isHidden && '(Oculta)'}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="w-full space-y-1.5 pt-2 border-t border-[#28313C]/80">
        <div className="flex items-center justify-between text-[10px] text-[#8793A1]">
          <span className="font-mono uppercase tracking-wider">Atributos Base</span>
          {bst !== null && (
            <span className="font-mono tabular-nums text-[#38C8E8]">Total {bst}</span>
          )}
        </div>
        {isLoading || !detail ? (
          <div className="h-8 bg-[#11151B] rounded-sm animate-pulse" />
        ) : (
          <div className="grid grid-cols-6 gap-1 text-center bg-[#11151B] rounded-sm p-1.5 border border-[#28313C]">
            <div>
              <p className="text-[9px] font-mono text-[#8793A1]">PS</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">{detail.baseStats.hp}</p>
            </div>
            <div>
              <p className="text-[9px] font-mono text-[#8793A1]">ATQ</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">{detail.baseStats.attack}</p>
            </div>
            <div>
              <p className="text-[9px] font-mono text-[#8793A1]">DEF</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">{detail.baseStats.defense}</p>
            </div>
            <div>
              <p className="text-[9px] font-mono text-[#8793A1]">ATQ.ESP</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">
                {detail.baseStats.specialAttack}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-mono text-[#8793A1]">DEF.ESP</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">
                {detail.baseStats.specialDefense}
              </p>
            </div>
            <div className="rounded-sm bg-[#1A2029] border border-[#38C8E8]/40">
              <p className="text-[9px] font-mono text-[#38C8E8] font-semibold">VEL</p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#F0F2F5]">
                {detail.baseStats.speed}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="w-full flex items-center gap-1.5">
        {onToggleSelectForSwap && (
          <button
            type="button"
            disabled={!detail}
            onClick={(e) => {
              e.stopPropagation();
              if (detail) onToggleSelectForSwap(detail);
            }}
            data-testid={`catalog-select-swap-btn-${pokemon.id}`}
            title="Selecionar para trocar clicando na gaveta do time"
            className={`px-2.5 py-2 rounded-sm border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isSelectedForSwap
                ? 'bg-[#38C8E8] border-[#38C8E8] text-[#080A0E]'
                : 'bg-[#11151B] border-[#28313C] text-[#C3CCD6] hover:border-[#38C8E8] hover:text-[#38C8E8]'
            }`}
          >
            {isSelectedForSwap ? 'Selecionado' : 'Selecionar'}
          </button>
        )}
        <button
          type="button"
          disabled={!detail}
          onClick={(e) => {
            e.stopPropagation();
            if (detail) onAddToTeam(detail);
          }}
          className="flex-1 min-w-0 py-2 px-3 rounded-sm bg-[#1A2029] hover:bg-[#38C8E8] border border-[#28313C] hover:border-[#38C8E8] disabled:opacity-50 text-xs font-semibold text-[#F0F2F5] hover:text-[#080A0E] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          {isAlreadyInTeam ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Adicionar novamente ({targetSlotLabel})</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Adicionar ({targetSlotLabel})</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
