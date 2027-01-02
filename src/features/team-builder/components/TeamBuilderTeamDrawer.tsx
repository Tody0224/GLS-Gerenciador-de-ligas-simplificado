import React, { useEffect, useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  GripVertical,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { CompetitiveTeam, StatSpread, TeamMember } from '../../../domain/models/team';
import { Regulation, StatTrainingSystem } from '../../../domain/models/regulation';
import { MoveDetail, PokemonDetail, StatKey } from '../../../domain/models/pokemon';
import { NATURES } from '../../../domain/constants/natures';
import { getPokemonTypeLabel, TYPE_COLORS } from '../../../domain/constants/types';
import { getRequiredMegaStoneForSpecies } from '../../../domain/constants/megaStones';
import {
  calculateFinalStats,
  CHAMPIONS_FIXED_IV,
  CHAMPIONS_FIXED_LEVEL,
} from '../../../domain/calculators/statCalculator';
import { exportTeamToPokePaste } from '../../../domain/serializers/pokepasteSerializer';
import { fetchMoveDetail, getOfficialSpriteUrl } from '../../../services/pokeapi/endpoints';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

export interface SelectedCatalogSwapTarget {
  pokemonId: number;
  speciesName: string;
  spriteUrl?: string;
}

interface TeamBuilderTeamDrawerProps {
  team: CompetitiveTeam;
  activeSlot: number;
  regulation: Regulation | null;
  statSystem: StatTrainingSystem;
  detailsById: Record<number, PokemonDetail>;
  visible?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectSlot: (slotIndex: number) => void;
  onSwapSlots: (fromIndex: number, toIndex: number) => void;
  onReorderMoves: (slotIndex: number, fromMoveSlot: number, toMoveSlot: number) => void;
  selectedCatalogPokemon?: SelectedCatalogSwapTarget | null;
  onCancelCatalogSelection?: () => void;
  onPlaceCatalogPokemonInSlot?: (slotIndex: number) => void;
}

const STAT_COLUMNS: Array<{ key: StatKey; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'Atk' },
  { key: 'defense', label: 'Def' },
  { key: 'specialAttack', label: 'SpA' },
  { key: 'specialDefense', label: 'SpD' },
  { key: 'speed', label: 'Spe' },
];

const STAT_SHORT_EN: Record<StatKey, string> = {
  hp: 'HP',
  attack: 'Atk',
  defense: 'Def',
  specialAttack: 'SpA',
  specialDefense: 'SpD',
  speed: 'Spe',
};

function formatIdentifier(value: string): string {
  return value
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatEvSummary(evs: StatSpread): string {
  const parts = STAT_COLUMNS.filter(({ key }) => (evs[key] ?? 0) > 0).map(
    ({ key, label }) => `${evs[key]} ${label}`
  );
  return parts.length > 0 ? parts.join(' / ') : '0 EVs';
}

function formatIvSummary(ivs: StatSpread, isChampions: boolean): string {
  if (isChampions) return `${CHAMPIONS_FIXED_IV} em tudo`;
  const non31 = STAT_COLUMNS.filter(({ key }) => Number(ivs[key]) !== 31).map(
    ({ key, label }) => `${ivs[key]} ${label}`
  );
  return non31.length > 0 ? non31.join(' / ') : '31 em tudo';
}

function getCategoryShort(damageClass?: MoveDetail['damageClass']): {
  label: string;
  className: string;
} {
  if (damageClass === 'physical') return { label: 'Fís', className: 'text-orange-300' };
  if (damageClass === 'special') return { label: 'Esp', className: 'text-sky-300' };
  return { label: 'St', className: 'text-[#8793A1]' };
}

const DrawerPokemonSprite: React.FC<{
  pokemonId: number;
  speciesName: string;
  shiny?: boolean;
  detail?: PokemonDetail;
  sizeClass?: string;
}> = ({ pokemonId, speciesName, shiny, detail, sizeClass = 'w-8 h-8' }) => {
  const src =
    shiny && detail?.shinyArtworkUrl
      ? detail.shinyArtworkUrl
      : detail?.spriteUrl || getOfficialSpriteUrl(pokemonId);

  return (
    <div
      className={`${sizeClass} shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5`}
    >
      <img
        src={src}
        alt={formatIdentifier(speciesName)}
        loading="lazy"
        className="w-full h-full object-contain"
      />
    </div>
  );
};

export const TeamBuilderTeamDrawer: React.FC<TeamBuilderTeamDrawerProps> = ({
  team,
  activeSlot,
  regulation,
  statSystem,
  detailsById,
  visible = true,
  isOpen,
  onToggleOpen,
  onSelectSlot,
  onSwapSlots,
  onReorderMoves,
  selectedCatalogPokemon = null,
  onCancelCatalogSelection,
  onPlaceCatalogPokemonInSlot,
}) => {
  const [copied, setCopied] = useState(false);
  const [dragPartySlot, setDragPartySlot] = useState<number | null>(null);
  const [dragOverPartySlot, setDragOverPartySlot] = useState<number | null>(null);
  const [dragMoveSlot, setDragMoveSlot] = useState<number | null>(null);
  const [dragOverMoveSlot, setDragOverMoveSlot] = useState<number | null>(null);

  const populatedEntries = useMemo(
    () =>
      team.members
        .map((member, slotIndex) => (member ? { member, slotIndex } : null))
        .filter((entry): entry is { member: TeamMember; slotIndex: number } => entry !== null),
    [team.members]
  );

  const selectedMember = team.members[activeSlot] ?? null;
  const selectedDetail = selectedMember ? detailsById[selectedMember.pokemonId] : undefined;

  const selectedMoveNames = useMemo(
    () => (selectedMember ? selectedMember.moves : [null, null, null, null]),
    [selectedMember]
  );

  const uniqueMoveNames = useMemo(
    () =>
      Array.from(
        new Set(selectedMoveNames.filter((moveName): moveName is string => Boolean(moveName)))
      ),
    [selectedMoveNames]
  );

  const moveDetailQueries = useQueries({
    queries: uniqueMoveNames.map((moveName) => ({
      queryKey: ['move-detail', moveName],
      queryFn: () => fetchMoveDetail(moveName),
    })),
  });

  const moveDetailsByName = useMemo(() => {
    const map: Record<string, MoveDetail> = {};
    moveDetailQueries.forEach((query) => {
      if (query.data) {
        map[query.data.name] = query.data;
      }
    });
    return map;
  }, [moveDetailQueries]);

  const rosterSignature = populatedEntries
    .map(
      ({ member, slotIndex }) =>
        `${slotIndex}:${member.pokemonId}:${member.heldItem || ''}:${member.moves.join(',')}`
    )
    .join('|');

  useEffect(() => {
    setDragPartySlot(null);
    setDragOverPartySlot(null);
    setDragMoveSlot(null);
    setDragOverMoveSlot(null);
  }, [rosterSignature, activeSlot]);

  const isDoubles = regulation?.battleFormat === 'doubles';
  const isChampions = statSystem === 'champions_sp';
  const generation = regulation?.generation ?? 9;
  const canReorderParty = populatedEntries.length >= 2;

  const handleCopyPaste = async () => {
    const paste = exportTeamToPokePaste(team, {
      includePrivateStats: true,
      statSystem,
    });
    if (!paste) return;
    try {
      await navigator.clipboard.writeText(paste);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignora indisponibilidade de clipboard
    }
  };

  const selectedEffectiveLevel = selectedMember
    ? isChampions
      ? CHAMPIONS_FIXED_LEVEL
      : selectedMember.level
    : 50;

  const selectedEffectiveItem = selectedMember
    ? getRequiredMegaStoneForSpecies(selectedDetail?.name ?? selectedMember.speciesName) ??
      selectedMember.heldItem
    : null;

  const selectedNatureMod = useMemo(() => {
    if (!selectedMember) return null;
    return (
      NATURES.find((n) => n.name.toLowerCase() === selectedMember.nature.toLowerCase()) ?? null
    );
  }, [selectedMember]);

  const selectedFinalStats = useMemo(() => {
    if (!selectedMember || !selectedDetail) return null;
    return calculateFinalStats({
      pokemonId: selectedMember.pokemonId,
      baseStats: selectedDetail.baseStats,
      evs: selectedMember.evs,
      ivs: selectedMember.ivs,
      nature: selectedMember.nature,
      level: selectedEffectiveLevel,
      generation,
      statSystem,
    });
  }, [selectedMember, selectedDetail, selectedEffectiveLevel, generation, statSystem]);

  const selectedBst = useMemo(() => {
    if (!selectedDetail) return null;
    const b = selectedDetail.baseStats;
    return b.hp + b.attack + b.defense + b.specialAttack + b.specialDefense + b.speed;
  }, [selectedDetail]);

  const selectedIsLead = activeSlot === 0 || (isDoubles && activeSlot === 1);
  const toggleBadgeMember = selectedMember ?? populatedEntries[0]?.member ?? null;

  return (
    <aside
      aria-label="Gaveta de resumo da equipe"
      aria-hidden={!visible}
      data-testid="team-builder-team-drawer"
      data-visible={visible ? 'true' : 'false'}
      data-open={isOpen ? 'true' : 'false'}
      className={`fixed right-0 top-[74px] z-30 pointer-events-none flex items-start transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-full'
      }`}
    >
      <div
        className={`relative pointer-events-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Alça retrátil lateral */}
        <button
          type="button"
          onClick={onToggleOpen}
          data-testid="team-builder-drawer-toggle"
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Recolher gaveta da equipe' : 'Abrir gaveta da equipe'}
          title={isOpen ? 'Recolher equipe' : `Abrir equipe (${populatedEntries.length}/6)`}
          className={`absolute right-full top-5 flex flex-col items-center justify-center gap-1.5 rounded-l-sm border border-r-0 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
            !visible ? 'pointer-events-none' : ''
          } ${
            isOpen
              ? 'w-7 py-3 border-[#28313C] bg-[#0D131D]/95 text-[#8793A1] hover:text-[#38C8E8] hover:border-[#38C8E8]/60 shadow-[-6px_4px_18px_rgba(0,0,0,0.4)]'
              : 'w-12 py-2.5 px-1.5 border-[#38C8E8]/65 bg-[#0D1522]/95 text-[#F0F2F5] hover:border-[#38C8E8] hover:bg-[#111E30] shadow-[-8px_6px_24px_rgba(0,0,0,0.55)]'
          }`}
        >
          {isOpen ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38C8E8] opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#38C8E8]" />
              </span>
              <ChevronLeft className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
              {toggleBadgeMember && (
                <DrawerPokemonSprite
                  pokemonId={toggleBadgeMember.pokemonId}
                  speciesName={toggleBadgeMember.speciesName}
                  shiny={toggleBadgeMember.shiny}
                  detail={detailsById[toggleBadgeMember.pokemonId]}
                  sizeClass="w-8 h-8"
                />
              )}
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#E6ECF3] leading-none">
                Time
              </span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-[#38C8E8] leading-none">
                {populatedEntries.length}/6
              </span>
            </>
          )}
        </button>

        {/* Corpo da gaveta flutuante do Time */}
        <div
          className={`w-[316px] max-h-[calc(100vh-92px)] flex flex-col rounded-l-sm border border-r-0 border-[#28313C] bg-[#0B0F15]/96 backdrop-blur-md shadow-[-14px_8px_36px_rgba(0,0,0,0.62)] transition-opacity duration-200 ${
            isOpen && visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="h-[2px] w-full gls-rainbow-line opacity-75 shrink-0" />

          {/* Cabeçalho da gaveta */}
          <div className="px-3 py-2 border-b border-[#1E2734] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                <span className="text-xs font-bold text-[#F0F2F5] truncate">
                  {team.name || 'Equipe'}
                </span>
                <span className="font-mono text-[10px] text-[#38C8E8] tabular-nums shrink-0">
                  {populatedEntries.length}/6
                </span>
              </div>
              <div className="text-[10px] font-mono text-[#8793A1] truncate mt-0.5">
                {isDoubles ? 'Doubles' : 'Singles'} ·{' '}
                {regulation ? regulation.name : 'Resumo da Equipe'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyPaste}
                disabled={populatedEntries.length === 0}
                data-testid="team-builder-drawer-copy-paste"
                title={copied ? 'PokePaste copiado' : 'Copiar PokePaste da equipe'}
                aria-label="Copiar PokePaste da equipe"
                className="inline-flex items-center justify-center p-1.5 rounded border border-[#242E3B] bg-[#101620] text-[#9AA6B4] hover:border-[#38C8E8]/60 hover:text-[#38C8E8] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Fechar gaveta da equipe"
                className="p-1 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#17202D] transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Corpo rolável interno */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
            {selectedCatalogPokemon && onPlaceCatalogPokemonInSlot && (
              <div
                data-testid="team-builder-drawer-swap-banner"
                className="rounded border border-[#38C8E8]/60 bg-[#0F2030] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <DrawerPokemonSprite
                      pokemonId={selectedCatalogPokemon.pokemonId}
                      speciesName={selectedCatalogPokemon.speciesName}
                      sizeClass="w-8 h-8"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[#38C8E8] font-bold">
                        Trocar por
                      </div>
                      <div className="text-xs font-bold text-[#F0F2F5] truncate">
                        {formatIdentifier(selectedCatalogPokemon.speciesName)}
                      </div>
                    </div>
                  </div>
                  {onCancelCatalogSelection && (
                    <button
                      type="button"
                      onClick={onCancelCatalogSelection}
                      aria-label="Cancelar seleção do catálogo"
                      className="p-1 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#182738] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="team-builder-drawer-swap-active-btn"
                  onClick={() => onPlaceCatalogPokemonInSlot(activeSlot)}
                  className="w-full py-1.5 px-2.5 rounded bg-[#38C8E8] hover:bg-[#5DD5F0] text-[#080A0E] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {selectedMember
                      ? `Trocar #${activeSlot + 1} (${formatIdentifier(selectedMember.speciesName)})`
                      : `Colocar no Slot #${activeSlot + 1}`}
                  </span>
                </button>
                <p className="text-[10px] text-[#9BC4D8] leading-tight">
                  Ou clique em qualquer slot abaixo para trocar direto.
                </p>
              </div>
            )}

            {/* 1. Todos os 6 slots do time */}
            <div className="space-y-1" data-testid="team-builder-drawer-roster">
              {[0, 1, 2, 3, 4, 5].map((slotIndex) => {
                const member = team.members[slotIndex] ?? null;
                const isSelected = slotIndex === activeSlot;
                const isLead = slotIndex === 0 || (isDoubles && slotIndex === 1);
                const isSwapReady = Boolean(selectedCatalogPokemon && onPlaceCatalogPokemonInSlot);

                if (!member) {
                  return (
                    <button
                      key={`empty-slot-${slotIndex}`}
                      type="button"
                      data-testid={`team-builder-drawer-member-${slotIndex}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (isSwapReady && onPlaceCatalogPokemonInSlot) {
                          onPlaceCatalogPokemonInSlot(slotIndex);
                          return;
                        }
                        onSelectSlot(slotIndex);
                      }}
                      className={`w-full rounded border border-dashed px-2.5 py-1.5 text-left transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
                        isSwapReady
                          ? 'border-[#38C8E8]/55 bg-[#0F1B28] hover:border-[#38C8E8] hover:bg-[#142537] text-[#C3E9F5]'
                          : isSelected
                            ? 'border-[#38C8E8] bg-[#111E2E] text-[#F0F2F5]'
                            : 'border-[#1E2734] bg-[#0B0F16] text-[#7E8C9B] hover:border-[#38C8E8]/55 hover:text-[#C3CCD6]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[9.5px] px-1 py-0.5 rounded border border-[#242E3B] bg-[#111722] text-[#7E8C9B] leading-none shrink-0">
                          #{slotIndex + 1}
                          {isLead ? ' Líder' : ''}
                        </span>
                        <span className="text-[11px] font-mono truncate">
                          Slot vazio
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-mono shrink-0 text-[#38C8E8]">
                        {isSwapReady ? (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>Colocar</span>
                          </>
                        ) : isSelected ? (
                          <span>Ativo</span>
                        ) : null}
                      </span>
                    </button>
                  );
                }

                const isDragSource = dragPartySlot === slotIndex;
                const isDropTarget =
                  dragPartySlot !== null &&
                  dragOverPartySlot === slotIndex &&
                  dragPartySlot !== slotIndex;
                const detail = detailsById[member.pokemonId];
                const effectiveItem =
                  getRequiredMegaStoneForSpecies(detail?.name ?? member.speciesName) ??
                  member.heldItem;
                const displayName =
                  member.nickname?.trim() || formatIdentifier(member.speciesName);

                return (
                  <div
                    key={`${member.pokemonId}-drawer-${slotIndex}`}
                    role="button"
                    tabIndex={0}
                    data-testid={`team-builder-drawer-member-${slotIndex}`}
                    aria-pressed={isSelected}
                    draggable={canReorderParty && !isSwapReady}
                    onClick={() => {
                      if (isSwapReady && onPlaceCatalogPokemonInSlot) {
                        onPlaceCatalogPokemonInSlot(slotIndex);
                        return;
                      }
                      onSelectSlot(slotIndex);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isSwapReady && onPlaceCatalogPokemonInSlot) {
                          onPlaceCatalogPokemonInSlot(slotIndex);
                          return;
                        }
                        onSelectSlot(slotIndex);
                      }
                    }}
                    onDragStart={(e) => {
                      if (!canReorderParty || isSwapReady) return;
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `tb-drawer-party:${slotIndex}`);
                      setDragPartySlot(slotIndex);
                    }}
                    onDragOver={(e) => {
                      if (!canReorderParty || dragPartySlot === null) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverPartySlot !== slotIndex) setDragOverPartySlot(slotIndex);
                    }}
                    onDrop={(e) => {
                      if (!canReorderParty || dragPartySlot === null) return;
                      e.preventDefault();
                      const from = dragPartySlot;
                      setDragPartySlot(null);
                      setDragOverPartySlot(null);
                      if (from !== slotIndex) {
                        onSwapSlots(from, slotIndex);
                      }
                    }}
                    onDragEnd={() => {
                      setDragPartySlot(null);
                      setDragOverPartySlot(null);
                    }}
                    className={`group w-full rounded border px-2 py-1.5 text-left transition-all duration-150 flex items-center gap-2 select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
                      isDropTarget
                        ? 'border-[#38C8E8] bg-[#132234] ring-1 ring-[#38C8E8]/60 cursor-grabbing'
                        : isDragSource
                          ? 'border-[#38C8E8]/60 bg-[#0D1219] opacity-60 cursor-grabbing'
                          : isSwapReady
                            ? 'border-[#2E465E] bg-[#0F1824] hover:border-[#38C8E8] hover:bg-[#142537] cursor-pointer'
                            : isSelected
                              ? 'border-[#38C8E8] bg-[#111E2E] shadow-[inset_0_0_0_1px_rgba(56,200,232,0.18)] cursor-pointer'
                              : 'border-[#1E2734] bg-[#0D1219] hover:border-[#3A4859] hover:bg-[#111822] cursor-pointer'
                    }`}
                  >
                    {canReorderParty && !isSwapReady && (
                      <GripVertical
                        className="w-3.5 h-3.5 text-[#566475] shrink-0 cursor-grab active:cursor-grabbing"
                        aria-hidden="true"
                      />
                    )}

                    <DrawerPokemonSprite
                      pokemonId={member.pokemonId}
                      speciesName={member.speciesName}
                      shiny={member.shiny}
                      detail={detail}
                      sizeClass="w-8 h-8"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`font-mono text-[9.5px] px-1 py-0.5 rounded border leading-none shrink-0 ${
                              isLead
                                ? 'border-[#38C8E8]/45 bg-[#38C8E8]/12 text-[#38C8E8] font-bold'
                                : 'border-[#242E3B] bg-[#111722] text-[#7E8C9B]'
                            }`}
                          >
                            #{slotIndex + 1}
                            {isLead ? ' Líder' : ''}
                          </span>
                          <span className="text-xs font-bold text-[#F0F2F5] truncate">
                            {displayName}
                          </span>
                        </div>
                        {isSwapReady ? (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[9px] uppercase tracking-[0.04em] text-[#38C8E8] font-semibold shrink-0">
                            <RefreshCw className="w-2.5 h-2.5" />
                            Trocar
                          </span>
                        ) : isSelected ? (
                          <span className="font-mono text-[9px] uppercase tracking-[0.05em] text-[#38C8E8] font-semibold shrink-0">
                            Ativo
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono text-[#8793A1] mt-0.5 min-w-0">
                        <span className="inline-flex items-center gap-1 min-w-0 truncate">
                          {effectiveItem ? (
                            <>
                              <ItemSprite
                                name={effectiveItem}
                                className="w-3 h-3 object-contain shrink-0"
                                loading="lazy"
                              />
                              <span className="truncate text-[#C3CCD6]">
                                {formatIdentifier(effectiveItem)}
                              </span>
                            </>
                          ) : (
                            <span className="text-[#5C6877]">Sem item</span>
                          )}
                        </span>
                        <span className="text-[9.5px] text-[#6E7C8C] truncate shrink-0">
                          {member.nature}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. Ficha completa do Pokémon selecionado */}
            {selectedMember ? (
              <section
                data-testid="team-builder-drawer-inspector"
                className="rounded border border-[#243040] bg-[#0D131D] p-3 space-y-2.5"
              >
                {/* Cabeçalho do Pokémon inspecionado */}
                <div className="flex items-start gap-2.5 min-w-0">
                  <DrawerPokemonSprite
                    pokemonId={selectedMember.pokemonId}
                    speciesName={selectedMember.speciesName}
                    shiny={selectedMember.shiny}
                    detail={selectedDetail}
                    sizeClass="w-11 h-11"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[10px] font-bold text-[#38C8E8] shrink-0">
                          #{activeSlot + 1}
                          {selectedIsLead ? ' Líder' : ''}
                        </span>
                        <h3
                          className="text-sm font-bold text-[#F0F2F5] truncate"
                          title={formatIdentifier(selectedMember.speciesName)}
                        >
                          {selectedMember.nickname?.trim() ||
                            formatIdentifier(selectedMember.speciesName)}
                        </h3>
                      </div>
                      <span className="font-mono text-[10px] text-[#38C8E8] shrink-0 whitespace-nowrap tabular-nums">
                        Nv.{selectedEffectiveLevel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {selectedDetail?.types.map((t) => (
                        <TypeBadge key={t} type={t} size="sm" />
                      ))}
                      <span className="inline-block px-1.5 py-0.5 rounded border border-[#2A3748] bg-[#131C28] text-[9.5px] font-mono leading-none text-[#9CC2D4]">
                        {isChampions ? 'Champions' : 'Clássico'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Especificações competitivas */}
                <div className="border-t border-[#1C2532] pt-2 space-y-1 text-[10.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                      Item
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[#E6ECF3] min-w-0 truncate">
                      {selectedEffectiveItem && (
                        <ItemSprite
                          name={selectedEffectiveItem}
                          className="w-3.5 h-3.5 object-contain shrink-0"
                          loading="lazy"
                        />
                      )}
                      <span className="truncate">
                        {selectedEffectiveItem ? formatIdentifier(selectedEffectiveItem) : 'Sem item'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                      Habilidade
                    </span>
                    <span className="font-mono text-[#E6ECF3] truncate text-right">
                      {selectedMember.ability ? formatIdentifier(selectedMember.ability) : '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                      Natureza
                    </span>
                    <span className="font-mono text-[#E6ECF3] truncate text-right">
                      {selectedMember.nature || '—'}
                      {selectedNatureMod?.increased && selectedNatureMod?.decreased ? (
                        <span className="ml-1 text-[9.5px]">
                          (
                          <span className="text-emerald-300">
                            +{STAT_SHORT_EN[selectedNatureMod.increased]}
                          </span>
                          ,{' '}
                          <span className="text-rose-300">
                            -{STAT_SHORT_EN[selectedNatureMod.decreased]}
                          </span>
                          )
                        </span>
                      ) : selectedMember.nature ? (
                        <span className="ml-1 text-[9.5px] text-[#6E7C8C]">(Neutra)</span>
                      ) : null}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                      EVs
                    </span>
                    <span className="font-mono text-[10px] text-[#38C8E8] text-right truncate">
                      {formatEvSummary(selectedMember.evs)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                      IVs
                    </span>
                    <span className="font-mono text-[10px] text-[#8793A1] text-right">
                      {formatIvSummary(selectedMember.ivs, isChampions)}
                    </span>
                  </div>
                </div>

                {/* Atributos finais */}
                {selectedFinalStats && selectedDetail && (
                  <div className="border-t border-[#1C2532] pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[9.5px] font-mono text-[#6E7C8C]">
                      <span>Atributos finais (Nv.{selectedEffectiveLevel})</span>
                      {selectedBst !== null && (
                        <span className="tabular-nums">BST {selectedBst}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {STAT_COLUMNS.map(({ key, label }) => {
                        const isPlus = selectedNatureMod?.increased === key;
                        const isMinus = selectedNatureMod?.decreased === key;
                        const evVal = selectedMember.evs[key] ?? 0;
                        const ivVal = isChampions ? CHAMPIONS_FIXED_IV : selectedMember.ivs[key];
                        const finalVal = selectedFinalStats[key];
                        const baseVal = selectedDetail.baseStats[key];

                        return (
                          <div
                            key={key}
                            className={`rounded border px-1 py-1 text-center ${
                              isPlus
                                ? 'bg-[#111923] border-emerald-500/35'
                                : isMinus
                                  ? 'bg-[#15141D] border-rose-500/30'
                                  : 'bg-[#111722] border-[#1E2633]'
                            }`}
                            title={`${label}: ${finalVal} (Base ${baseVal} · ${evVal} EV · ${ivVal} IV)`}
                          >
                            <div
                              className={`text-[8.5px] font-mono uppercase leading-none ${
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
                            <div
                              className={`text-[11px] font-mono font-bold tabular-nums mt-0.5 leading-tight ${
                                isPlus
                                  ? 'text-emerald-200'
                                  : isMinus
                                    ? 'text-rose-200'
                                    : 'text-[#F0F2F5]'
                              }`}
                            >
                              {finalVal}
                            </div>
                            <div
                              className={`text-[8.5px] font-mono tabular-nums leading-none mt-0.5 ${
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

                {/* 4 Golpes (2x2 com drag-and-drop para reordenar) */}
                <div className="border-t border-[#1C2532] pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[9.5px] font-mono text-[#6E7C8C]">
                    <span>Golpes</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[0, 1, 2, 3].map((slotIdx) => {
                      const moveName = selectedMoveNames[slotIdx] ?? null;
                      const moveMeta = moveName ? moveDetailsByName[moveName] : undefined;
                      const hasMove = Boolean(moveName);
                      const isMoveDragSource = dragMoveSlot === slotIdx;
                      const isMoveDropTarget =
                        dragMoveSlot !== null &&
                        dragMoveSlot !== slotIdx &&
                        dragOverMoveSlot === slotIdx;

                      if (!moveName) {
                        return (
                          <div
                            key={`empty-move-${slotIdx}`}
                            data-testid={`team-builder-drawer-move-slot-${slotIdx}`}
                            onDragOver={(e) => {
                              if (dragMoveSlot === null) return;
                              e.preventDefault();
                              e.stopPropagation();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverMoveSlot !== slotIdx) setDragOverMoveSlot(slotIdx);
                            }}
                            onDrop={(e) => {
                              if (dragMoveSlot === null) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const fromSlot = dragMoveSlot;
                              setDragMoveSlot(null);
                              setDragOverMoveSlot(null);
                              if (fromSlot !== slotIdx) {
                                onReorderMoves(activeSlot, fromSlot, slotIdx);
                              }
                            }}
                            className={`rounded border border-dashed px-2 py-1.5 min-w-0 flex items-center text-[10px] font-mono text-[#4F5D6E] ${
                              isMoveDropTarget
                                ? 'border-[#38C8E8] bg-[#16283B] text-[#38C8E8]'
                                : 'border-[#1E2633] bg-[#0B0F17]'
                            }`}
                          >
                            — Vazio
                          </div>
                        );
                      }

                      const typeKey = moveMeta?.type.toLowerCase() ?? '';
                      const dotClass = TYPE_COLORS[typeKey] ?? 'bg-[#384657]';
                      const cat = getCategoryShort(moveMeta?.damageClass);
                      const displayMove = formatIdentifier(moveName);

                      return (
                        <div
                          key={`${moveName}-${slotIdx}`}
                          draggable={hasMove}
                          data-testid={`team-builder-drawer-move-slot-${slotIdx}`}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData(
                              'text/plain',
                              `tb-drawer-move:${activeSlot}:${slotIdx}`
                            );
                            setDragMoveSlot(slotIdx);
                          }}
                          onDragOver={(e) => {
                            if (dragMoveSlot === null) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverMoveSlot !== slotIdx) setDragOverMoveSlot(slotIdx);
                          }}
                          onDrop={(e) => {
                            if (dragMoveSlot === null) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const fromSlot = dragMoveSlot;
                            setDragMoveSlot(null);
                            setDragOverMoveSlot(null);
                            if (fromSlot !== slotIdx) {
                              onReorderMoves(activeSlot, fromSlot, slotIdx);
                            }
                          }}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            setDragMoveSlot(null);
                            setDragOverMoveSlot(null);
                          }}
                          className={`rounded border px-2 py-1 min-w-0 transition-colors cursor-grab active:cursor-grabbing ${
                            isMoveDropTarget
                              ? 'border-[#38C8E8] bg-[#16283B] ring-1 ring-[#38C8E8]/60'
                              : isMoveDragSource
                                ? 'border-[#38C8E8]/60 bg-[#141A24] opacity-65'
                                : 'bg-[#121923] border-[#222B36]'
                          }`}
                          title={
                            moveMeta
                              ? `${displayMove} · ${getPokemonTypeLabel(moveMeta.type)} · ${cat.label}${
                                  moveMeta.power ? ` · ${moveMeta.power} BP` : ''
                                }${moveMeta.accuracy ? ` · ${moveMeta.accuracy}% Acc` : ' · Infalível'}`
                              : displayMove
                          }
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {moveMeta && (
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass.split(' ')[0]}`}
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-[10.5px] font-mono font-medium text-[#E6ECF3] truncate">
                              {displayMove}
                            </span>
                          </div>
                          {moveMeta && (
                            <div className="flex items-center justify-between gap-1 text-[8.5px] font-mono text-[#8793A1] mt-0.5 leading-none">
                              <span className={cat.className}>
                                {getPokemonTypeLabel(moveMeta.type)} · {cat.label}
                              </span>
                              <span className="tabular-nums shrink-0">
                                {moveMeta.power ?? '—'}
                                {moveMeta.accuracy ? `/${moveMeta.accuracy}%` : '/—'}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            ) : (
              <section
                data-testid="team-builder-drawer-inspector"
                className="rounded border border-dashed border-[#243040] bg-[#0D131D] p-3 text-center space-y-1"
              >
                <p className="text-xs font-mono font-semibold text-[#38C8E8]">
                  Slot #{activeSlot + 1} vazio
                </p>
                <p className="text-[11px] text-[#8793A1]">
                  Selecione um Pokémon na lista abaixo para preencher este espaço.
                </p>
              </section>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
