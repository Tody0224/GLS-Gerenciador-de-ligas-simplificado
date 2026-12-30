import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PvEPokemonPreview, PvEStatKey } from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { TYPE_COLORS } from '../../../domain/constants/types';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

const STAT_COLUMNS: Array<{ key: PvEStatKey; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
];

const STAT_NAME_SHORT: Record<PvEStatKey, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

function getCategoryShort(category: string): { label: string; className: string } {
  if (category === 'Physical') return { label: 'Fís', className: 'text-orange-300' };
  if (category === 'Special') return { label: 'Esp', className: 'text-sky-300' };
  return { label: 'St', className: 'text-[#8793A1]' };
}

function formatNatureSummary(mon: PvEPokemonPreview): string {
  if (!mon.nature) return '—';
  if (mon.naturePlus && mon.natureMinus) {
    return `${mon.nature} (+${STAT_NAME_SHORT[mon.naturePlus]}, -${STAT_NAME_SHORT[mon.natureMinus]})`;
  }
  return `${mon.nature} (Neutra)`;
}

interface PvEPokemonStripProps {
  pokemon: PvEPokemonPreview[];
  detailed?: boolean;
  collapsible?: boolean;
  columns?: 2 | 3;
  emptyLabel?: string;
}

export const PvEPokemonStrip: React.FC<PvEPokemonStripProps> = ({
  pokemon,
  detailed = false,
  collapsible = false,
  columns,
  emptyLabel = 'Sem Pokémon configurados.',
}) => {
  const [spriteStepByKey, setSpriteStepByKey] = useState<Record<string, number>>({});
  const [expandedByKey, setExpandedByKey] = useState<Record<string, boolean>>({});

  // Sincroniza quando o usuário clica no atalho global "Expandir todos / Recolher todos"
  useEffect(() => {
    if (!collapsible) return;
    const next: Record<string, boolean> = {};
    pokemon.forEach((mon, idx) => {
      const key = `${mon.speciesId}-${mon.spriteId || ''}-${idx}`;
      next[key] = detailed;
    });
    setExpandedByKey(next);
  }, [collapsible, detailed, pokemon]);

  if (!pokemon || pokemon.length === 0) {
    return <p className="text-xs text-[#8793A1]">{emptyLabel}</p>;
  }

  const anyExpanded = collapsible
    ? pokemon.some((mon, idx) => {
        const key = `${mon.speciesId}-${mon.spriteId || ''}-${idx}`;
        return Boolean(expandedByKey[key]);
      })
    : detailed;

  const gridClass =
    collapsible || detailed
      ? columns === 3
        ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 items-start'
        : anyExpanded
          ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5 items-start'
          : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 items-start'
      : columns === 2 || pokemon.length <= 2
        ? 'grid grid-cols-2 gap-2'
        : 'grid grid-cols-2 sm:grid-cols-3 gap-2';

  const toggleCard = (key: string) => {
    setExpandedByKey((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className={gridClass}>
      {pokemon.map((mon, idx) => {
        const key = `${mon.speciesId}-${mon.spriteId || ''}-${idx}`;
        const candidates = getPvESpriteCandidates(mon.dexNum, mon.spriteId, mon.species);
        const step = spriteStepByKey[key] ?? 0;
        const spriteUrl = candidates[step] ?? null;
        const isMega = Boolean(mon.isMegaHolder);
        const isExpanded = collapsible ? Boolean(expandedByKey[key]) : detailed;

        // Modo somente resumo compacto (ex.: elenco do oponente)
        if (!collapsible && !detailed) {
          return (
            <div
              key={key}
              className={`border bg-[#0B0E14] rounded-md px-2.5 py-2 flex items-center gap-2.5 min-w-0 transition-colors ${
                isMega ? 'border-fuchsia-500/45' : 'border-[#28313C]'
              }`}
              title={
                isMega && mon.megaFormSpecies
                  ? `${mon.species} · ${mon.item} → ${mon.megaFormSpecies}`
                  : undefined
              }
            >
              <div
                className={`w-12 h-12 shrink-0 rounded bg-[#141A24] border flex items-center justify-center overflow-hidden p-0.5 ${
                  isMega ? 'border-fuchsia-500/40' : 'border-[#222B36]'
                }`}
              >
                {spriteUrl ? (
                  <img
                    src={spriteUrl}
                    alt={mon.species}
                    loading="lazy"
                    className="w-full h-full object-contain"
                    onError={() =>
                      setSpriteStepByKey((prev) => ({
                        ...prev,
                        [key]: (prev[key] ?? 0) + 1,
                      }))
                    }
                  />
                ) : (
                  <span className="font-mono text-[11px] font-semibold text-[#8793A1]">
                    {mon.species.slice(0, 3).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="text-xs font-bold text-[#F0F2F5] truncate" title={mon.species}>
                    {mon.species}
                  </div>
                  {isMega && (
                    <span
                      className="text-[9px] font-mono font-bold uppercase tracking-[0.04em] px-1 py-0.5 rounded border border-fuchsia-500/40 bg-fuchsia-500/12 text-fuchsia-300 shrink-0"
                      title={mon.megaFormSpecies ? `Mega Evolui → ${mon.megaFormSpecies}` : 'Mega Pedra'}
                    >
                      MEGA
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {mon.types.map((t) => (
                    <TypeBadge key={t} type={t} size="sm" />
                  ))}
                </div>
              </div>
            </div>
          );
        }

        const movesList =
          mon.movesMeta && mon.movesMeta.length > 0
            ? mon.movesMeta
            : mon.moves.map((name) => ({
                name,
                type: 'Normal',
                category: 'Status',
                basePower: 0,
                accuracy: null,
                priority: 0,
              }));
        const level = mon.statsLevel ?? 50;

        return (
          <div
            key={key}
            className={`rounded-md border bg-[#0B0E14] flex flex-col min-w-0 transition-colors ${
              isMega
                ? 'border-fuchsia-500/45'
                : isExpanded
                  ? 'border-[#38C8E8]/55'
                  : 'border-[#28313C] hover:border-[#3E4C5E]'
            }`}
          >
            {/* Cabeçalho clicável (retrátil por Pokémon quando collapsible=true) */}
            {collapsible ? (
              <button
                type="button"
                aria-expanded={isExpanded}
                data-testid={`daily-pokemon-toggle-${idx}`}
                onClick={() => toggleCard(key)}
                className="w-full p-2.5 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
              >
                <div
                  className={`w-12 h-12 shrink-0 rounded bg-[#141A24] border flex items-center justify-center overflow-hidden p-0.5 ${
                    isMega ? 'border-fuchsia-500/40' : 'border-[#222B36]'
                  }`}
                >
                  {spriteUrl ? (
                    <img
                      src={spriteUrl}
                      alt={mon.species}
                      loading="lazy"
                      className="w-full h-full object-contain"
                      onError={() =>
                        setSpriteStepByKey((prev) => ({
                          ...prev,
                          [key]: (prev[key] ?? 0) + 1,
                        }))
                      }
                    />
                  ) : (
                    <span className="font-mono text-xs font-semibold text-[#8793A1]">
                      {mon.species.slice(0, 3).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] px-1 py-0.5 rounded border border-[#242E3B] bg-[#111722] text-[#8793A1] shrink-0 leading-none">
                        #{idx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-[#F0F2F5] truncate" title={mon.species}>
                        {mon.species}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMega && (
                        <span
                          className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border border-fuchsia-500/40 bg-fuchsia-500/12 text-fuchsia-300"
                          title={mon.megaFormSpecies ? `Mega Evolui → ${mon.megaFormSpecies}` : 'Mega Pedra'}
                        >
                          MEGA
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-[#38C8E8]">Nv.{level}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#38C8E8]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#8793A1]" />
                      )}
                    </div>
                  </div>
                  <div className="flex flex-nowrap items-center gap-1">
                    {mon.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                  </div>
                  {!isExpanded && (
                    <div className="flex items-center gap-1 text-[10px] font-mono text-[#8793A1] min-w-0 h-4">
                      {mon.item ? (
                        <>
                          <ItemSprite
                            name={mon.item}
                            className="w-3.5 h-3.5 object-contain shrink-0"
                            loading="lazy"
                          />
                          <span className="truncate" title={mon.item}>
                            {mon.item}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#566373]">Sem item</span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            ) : (
              <div className="p-3 pb-0 flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-12 h-12 shrink-0 rounded bg-[#141A24] border flex items-center justify-center overflow-hidden p-0.5 ${
                    isMega ? 'border-fuchsia-500/40' : 'border-[#222B36]'
                  }`}
                >
                  {spriteUrl ? (
                    <img
                      src={spriteUrl}
                      alt={mon.species}
                      loading="lazy"
                      className="w-full h-full object-contain"
                      onError={() =>
                        setSpriteStepByKey((prev) => ({
                          ...prev,
                          [key]: (prev[key] ?? 0) + 1,
                        }))
                      }
                    />
                  ) : (
                    <span className="font-mono text-xs font-semibold text-[#8793A1]">
                      {mon.species.slice(0, 3).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] px-1 py-0.5 rounded border border-[#242E3B] bg-[#111722] text-[#8793A1] shrink-0 leading-none">
                        #{idx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-[#F0F2F5] truncate" title={mon.species}>
                        {mon.species}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMega && (
                        <span
                          className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border border-fuchsia-500/40 bg-fuchsia-500/12 text-fuchsia-300"
                          title={mon.megaFormSpecies ? `Mega Evolui → ${mon.megaFormSpecies}` : 'Mega Pedra'}
                        >
                          MEGA
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-[#38C8E8]">Nv.{level}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {mon.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Corpo detalhado retrátil estilo Torre */}
            {isExpanded && (
              <div className="px-3 pb-3 pt-0 flex flex-col gap-2.5">
                {/* Especificações competitivas: Item, Habilidade, Natureza, EVs */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-[#1D2430] pt-2 text-[11px]">
                  <div className="col-span-2 flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">Item</span>
                    <span className={`inline-flex items-center gap-1 font-mono min-w-0 ${isMega ? 'text-fuchsia-200' : 'text-[#E6ECF3]'}`}>
                      {mon.item && (
                        <ItemSprite
                          name={mon.item}
                          className="w-4 h-4 object-contain shrink-0"
                          loading="lazy"
                        />
                      )}
                      <span className="truncate" title={mon.item || 'Sem item'}>
                        {mon.item || 'Sem item'}
                      </span>
                    </span>
                  </div>

                  <div className="col-span-2 flex items-baseline justify-between gap-2 min-w-0">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">Habilidade</span>
                    <span className="font-mono text-[#E6ECF3] truncate text-right" title={mon.ability || '—'}>
                      {mon.ability || '—'}
                    </span>
                  </div>

                  {mon.nature && (
                    <div className="col-span-2 flex items-baseline justify-between gap-2 min-w-0">
                      <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">Natureza</span>
                      <span className="font-mono text-[10px] text-[#C8D2DE] truncate text-right">
                        {formatNatureSummary(mon)}
                      </span>
                    </div>
                  )}

                  {mon.evs && (
                    <div className="col-span-2 flex items-baseline justify-between gap-2 min-w-0">
                      <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">EVs</span>
                      <span className="font-mono text-[10px] text-[#38C8E8] truncate text-right" title={mon.evs}>
                        {mon.evs}
                      </span>
                    </div>
                  )}
                </div>

                {/* Atributos finais estilo Torre */}
                {mon.stats && (
                  <div className="border-t border-[#1D2430] pt-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#6E7C8C]">
                      <span>Atributos finais (Nv.{level})</span>
                      {typeof mon.bst === 'number' && <span>BST {mon.bst}</span>}
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {STAT_COLUMNS.map(({ key: statKey, label }) => {
                        const isPlus = mon.naturePlus === statKey;
                        const isMinus = mon.natureMinus === statKey;
                        const evVal = mon.evsMap?.[statKey] ?? 0;
                        const finalVal = mon.stats![statKey];
                        return (
                          <div
                            key={statKey}
                            className="rounded bg-[#111722] border border-[#1E2633] px-1 py-1 text-center"
                            title={`${label}: ${finalVal} (${evVal} EV · 31 IV)`}
                          >
                            <div
                              className={`text-[9px] font-mono uppercase leading-none ${
                                isPlus
                                  ? 'text-emerald-300 font-bold'
                                  : isMinus
                                    ? 'text-rose-300 font-bold'
                                    : 'text-[#6E7C8C]'
                              }`}
                            >
                              {label}
                              {isPlus ? '+' : isMinus ? '-' : ''}
                            </div>
                            <div className="text-[11px] font-mono font-bold tabular-nums text-[#F0F2F5] mt-0.5 leading-tight">
                              {finalVal}
                            </div>
                            <div
                              className={`text-[9px] font-mono tabular-nums leading-none mt-0.5 ${
                                evVal > 0 ? 'text-[#38C8E8]' : 'text-[#3D4958]'
                              }`}
                            >
                              {evVal > 0 ? evVal : '·'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4 Golpes estilo Torre com tipo, categoria e poder */}
                <div className="border-t border-[#1D2430] pt-2 grid grid-cols-2 gap-1.5">
                  {movesList.map((mv, slotIdx) => {
                    const cat = getCategoryShort(mv.category);
                    const dotClass = TYPE_COLORS[mv.type.toLowerCase()] ?? 'bg-[#384657]';
                    return (
                      <div
                        key={`${mv.name}-${slotIdx}`}
                        className="rounded border border-[#1E2633] bg-[#111722] px-2 py-1.5 flex items-center justify-between gap-1.5 min-w-0"
                        title={`${mv.name} · ${mv.type} · ${mv.category}${mv.basePower ? ` · ${mv.basePower} BP` : ''}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                          <span className="text-[11px] font-medium text-[#E6ECF3] truncate">
                            {mv.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
                          <span className={cat.className}>{cat.label}</span>
                          {mv.basePower > 0 && <span className="text-[#8793A1]">{mv.basePower}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
