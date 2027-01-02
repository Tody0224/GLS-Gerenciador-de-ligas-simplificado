import React from 'react';
import { Clock, EyeOff } from 'lucide-react';
import { TeamPreviewPokemon } from '../../../domain/models/tournament';

interface TeamPreviewStripProps {
  teamPreview?: TeamPreviewPokemon[] | null;
  compact?: boolean;
  showPrivacyBadge?: boolean;
  emptyLabel?: string;
}

/**
 * Exibe exclusivamente os Pokémon inscritos (sprites e nomes das espécies).
 * Golpes, itens, habilidades, natureza, EVs e IVs permanecem ocultos.
 */
export const TeamPreviewStrip: React.FC<TeamPreviewStripProps> = ({
  teamPreview = [],
  compact = false,
  showPrivacyBadge = false,
  emptyLabel = 'Equipe ainda não enviada',
}) => {
  const list = Array.isArray(teamPreview) ? teamPreview : [];

  if (list.length === 0) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-amber-950/30 border border-dashed border-amber-700/50 text-[11px] font-medium text-amber-300">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{emptyLabel}</span>
      </div>
    );
  }

  const slotCount = Math.max(6, list.length);
  const slots = Array.from({ length: slotCount }, (_, idx) =>
    list.find((p) => p.slot === idx + 1) ?? list[idx] ?? null
  );

  return (
    <div className="space-y-1.5">
      {showPrivacyBadge && (
        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8793A1]">
          <EyeOff className="w-3 h-3 text-[#38C8E8]" />
          <span>Prévia da equipe (apenas espécies visíveis • configurações ocultas)</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {slots.map((poke, idx) => {
          if (!poke) {
            return (
              <div
                key={idx}
                title="Espaço vazio"
                className={`${
                  compact ? 'w-8 h-8' : 'w-11 h-11'
                } rounded-sm bg-[#080A0E]/80 border border-dashed border-[#28313C] flex items-center justify-center font-mono text-[10px] text-[#8793A1]/60`}
              >
                —
              </div>
            );
          }

          const formattedName = poke.speciesName.replace(/-/g, ' ');

          return (
            <div
              key={`${poke.pokemonId}-${idx}`}
              title={formattedName}
              className={`group relative rounded-sm bg-[#080A0E] border border-[#28313C] hover:border-[#38C8E8]/60 flex items-center gap-1.5 transition-colors ${
                compact ? 'p-0.5' : 'px-2 py-1'
              }`}
            >
              <img
                src={poke.spriteUrl}
                alt={formattedName}
                loading="lazy"
                className={`${compact ? 'w-7 h-7' : 'w-8 h-8'} object-contain shrink-0`}
              />
              {!compact && (
                <span className="text-[11px] font-medium text-[#F0F2F5] capitalize max-w-[92px] truncate">
                  {formattedName}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
