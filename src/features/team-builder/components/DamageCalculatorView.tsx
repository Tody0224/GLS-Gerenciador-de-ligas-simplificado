import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  Gauge,
  LoaderCircle,
  RotateCcw,
  Search,
  Shield,
  Swords,
  Upload,
  X,
} from 'lucide-react';
import { CompetitiveTeam, TeamMember } from '../../../domain/models/team';
import { Regulation, StatTrainingSystem } from '../../../domain/models/regulation';
import { MoveDetail, PokemonDetail, PokemonIndexItem } from '../../../domain/models/pokemon';
import {
  CHAMPIONS_FIXED_IVS,
  CHAMPIONS_FIXED_LEVEL,
  resolveStatSystem,
} from '../../../domain/calculators/statCalculator';
import {
  CHAMPIONS_FALLBACK_VERSION_GROUP,
  CHAMPIONS_VERSION_GROUP,
  NATIONAL_DEX_VERSION_GROUP,
  normalizeVersionGroup,
  resolveLatestMainlineVersionGroup,
} from '../../../domain/constants/versionGroups';
import { isPokemonAllowedInRegulation } from '../../../domain/validators/regulationValidator';
import {
  BattleTerrain,
  BattleWeather,
  calculateBattleDamage,
  compareMatchupSpeed,
  DamageCalculationResult,
  DamageCombatantInput,
  DamageFieldConditions,
  DamageMoveOverrides,
  DamageSideConditions,
  DEFAULT_SIDE_CONDITIONS,
  isSpreadMoveByDefault,
  RuinAuraToggles,
} from '../../../domain/calculators/damageCalculator';
import {
  formatPokeApiSlugToShowdown,
  parsePokePasteText,
  resolvePokePasteToTeamMembers,
} from '../../../domain/serializers/pokepasteSerializer';
import {
  fetchAllAbilitiesIndex,
  fetchAllMovesIndex,
  fetchAllPokemonIndex,
  fetchHoldableItemsIndex,
  fetchMoveDetail,
  fetchPokemonDetail,
  getOfficialSpriteUrl,
} from '../../../services/pokeapi/endpoints';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';
import { PokemonStatSortSelect } from '../../../components/pokemon/PokemonStatSortSelect';
import { PokemonStatSort, sortPokemonByStats } from '../../../domain/calculators/pokemonStatSort';
import { usePokemonBaseStats } from '../../../hooks/usePokemonBaseStats';
import { useToastStore } from '../../../store/useToastStore';
import { useTeamsStore } from '../../../store/useTeamsStore';
import {
  CombatantCalcState,
  DamageCalcCombatantCard,
  DEFAULT_CALC_IVS,
  DEFAULT_CALC_STAGES,
  ZERO_CALC_EVS,
} from './DamageCalcCombatantCard';

interface DamageCalculatorViewProps {
  activeTeam: CompetitiveTeam;
  regulations: Regulation[];
  activeRegulation: Regulation | null;
}

const DEFAULT_RUIN_AURAS: RuinAuraToggles = {
  tablets: false,
  vessel: false,
  sword: false,
  beads: false,
};

function createEmptyCombatantState(
  pokemonId: number | null = null,
  level = 50,
  statSystem: StatTrainingSystem = 'ev'
): CombatantCalcState {
  const isChampions = statSystem === 'champions_sp';
  return {
    pokemonId,
    level: isChampions ? CHAMPIONS_FIXED_LEVEL : level,
    statSystem,
    nature: 'Serious',
    ability: '',
    heldItem: '',
    evs: { ...ZERO_CALC_EVS },
    ivs: isChampions ? { ...CHAMPIONS_FIXED_IVS } : { ...DEFAULT_CALC_IVS },
    statStages: { ...DEFAULT_CALC_STAGES },
    status: 'none',
    currentHpPercent: 100,
    teraType: null,
    isTerastallized: false,
    alliesFainted: 0,
    moves: [null, null, null, null],
  };
}

function createStateFromTeamMember(
  member: TeamMember,
  statSystem: StatTrainingSystem = 'ev'
): CombatantCalcState {
  const isChampions = statSystem === 'champions_sp';
  return {
    pokemonId: member.pokemonId,
    level: isChampions ? CHAMPIONS_FIXED_LEVEL : member.level,
    statSystem,
    nature: member.nature,
    ability: member.ability,
    heldItem: member.heldItem ?? '',
    evs: { ...member.evs },
    ivs: isChampions ? { ...CHAMPIONS_FIXED_IVS } : { ...member.ivs },
    statStages: { ...DEFAULT_CALC_STAGES },
    status: 'none',
    currentHpPercent: 100,
    teraType: null,
    isTerastallized: false,
    alliesFainted: 0,
    moves: [
      member.moves[0] ?? null,
      member.moves[1] ?? null,
      member.moves[2] ?? null,
      member.moves[3] ?? null,
    ],
  };
}

function getLearnableMovesForRegulation(
  detail: PokemonDetail | undefined,
  versionGroup: string
): string[] {
  if (!detail) return [];
  const rawMoves = detail.moves;

  if (versionGroup === NATIONAL_DEX_VERSION_GROUP) {
    const latestVg = resolveLatestMainlineVersionGroup(rawMoves.map((m) => m.versionGroup));
    if (latestVg) {
      const filtered = Array.from(
        new Set(
          rawMoves
            .filter((m) => normalizeVersionGroup(m.versionGroup) === latestVg)
            .map((m) => m.moveName)
        )
      ).sort();
      if (filtered.length > 0) return filtered;
    }
    return Array.from(new Set(rawMoves.map((m) => m.moveName))).sort();
  }

  const direct = Array.from(
    new Set(
      rawMoves
        .filter((m) => normalizeVersionGroup(m.versionGroup) === normalizeVersionGroup(versionGroup))
        .map((m) => m.moveName)
    )
  ).sort();
  if (direct.length > 0) return direct;

  if (versionGroup === CHAMPIONS_VERSION_GROUP) {
    const fallback = Array.from(
      new Set(
        rawMoves
          .filter((m) => m.versionGroup === CHAMPIONS_FALLBACK_VERSION_GROUP)
          .map((m) => m.moveName)
      )
    ).sort();
    if (fallback.length > 0) return fallback;
  }

  return Array.from(new Set(rawMoves.map((m) => m.moveName))).sort();
}

function formatCombatantSetToPokePaste(
  detail: PokemonDetail,
  state: CombatantCalcState
): string {
  const species = formatPokeApiSlugToShowdown(detail.name);
  const itemText = state.heldItem.trim()
    ? ` @ ${formatPokeApiSlugToShowdown(state.heldItem.trim())}`
    : '';
  const lines: string[] = [`${species}${itemText}`];
  if (state.ability) {
    lines.push(`Ability: ${formatPokeApiSlugToShowdown(state.ability)}`);
  }
  const isChampions = state.statSystem === 'champions_sp';
  const effectiveLevel = isChampions ? CHAMPIONS_FIXED_LEVEL : state.level;
  if (effectiveLevel !== 100) {
    lines.push(`Level: ${effectiveLevel}`);
  }
  if (state.teraType) {
    lines.push(`Tera Type: ${formatPokeApiSlugToShowdown(state.teraType)}`);
  }
  const evParts: string[] = [];
  if (state.evs.hp > 0) evParts.push(`${state.evs.hp} HP`);
  if (state.evs.attack > 0) evParts.push(`${state.evs.attack} Atk`);
  if (state.evs.defense > 0) evParts.push(`${state.evs.defense} Def`);
  if (state.evs.specialAttack > 0) evParts.push(`${state.evs.specialAttack} SpA`);
  if (state.evs.specialDefense > 0) evParts.push(`${state.evs.specialDefense} SpD`);
  if (state.evs.speed > 0) evParts.push(`${state.evs.speed} Spe`);
  if (evParts.length > 0) {
    lines.push(`EVs: ${evParts.join(' / ')}`);
  }
  lines.push(`${state.nature} Nature`);
  if (!isChampions) {
    const ivParts: string[] = [];
    if (state.ivs.hp < 31) ivParts.push(`${state.ivs.hp} HP`);
    if (state.ivs.attack < 31) ivParts.push(`${state.ivs.attack} Atk`);
    if (state.ivs.defense < 31) ivParts.push(`${state.ivs.defense} Def`);
    if (state.ivs.specialAttack < 31) ivParts.push(`${state.ivs.specialAttack} SpA`);
    if (state.ivs.specialDefense < 31) ivParts.push(`${state.ivs.specialDefense} SpD`);
    if (state.ivs.speed < 31) ivParts.push(`${state.ivs.speed} Spe`);
    if (ivParts.length > 0) {
      lines.push(`IVs: ${ivParts.join(' / ')}`);
    }
  }
  for (const mv of state.moves) {
    if (mv) lines.push(`- ${formatPokeApiSlugToShowdown(mv)}`);
  }
  return lines.join('\n');
}

function formatTypeMultiplier(mult: number): string {
  if (mult === 0.25) return '0,25x';
  if (mult === 0.5) return '0,5x';
  return `${mult}x`;
}

function getEffectivenessColor(mult: number): string {
  if (mult >= 2) return 'text-emerald-400';
  if (mult === 0) return 'text-slate-500';
  if (mult < 1) return 'text-amber-300';
  return 'text-[#8793A1]';
}

interface PokemonPickerDropdownProps {
  label: string;
  selectedItem: PokemonIndexItem | undefined;
  allowedPokemon: PokemonIndexItem[];
  isLoadingIndex: boolean;
  onSelect: (pokemonId: number) => void;
}

const PokemonPickerDropdown: React.FC<PokemonPickerDropdownProps> = ({
  label,
  selectedItem,
  allowedPokemon,
  isLoadingIndex,
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PokemonStatSort>('default');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const matching = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allowedPokemon;
    return allowedPokemon.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        formatPokeApiSlugToShowdown(p.name).toLowerCase().includes(q) ||
        String(p.id) === q ||
        (p.dexNumber !== undefined && String(p.dexNumber) === q)
    );
  }, [allowedPokemon, search]);

  const { statsById } = usePokemonBaseStats(matching, isOpen && sort !== 'default');
  const filtered = useMemo(
    () =>
      (statsById
        ? sortPokemonByStats(matching, (p) => p.id, statsById, sort)
        : matching
      ).slice(0, 60),
    [matching, statsById, sort]
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={label}
        disabled={isLoadingIndex || allowedPokemon.length === 0}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-1.5 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8] flex items-center justify-between gap-2 text-left transition-colors disabled:opacity-50 text-xs"
      >
        {selectedItem ? (
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={getOfficialSpriteUrl(selectedItem.id)}
              alt=""
              className="w-6 h-6 object-contain shrink-0"
            />
            <span className="font-bold text-[#F0F2F5] truncate capitalize">
              {formatPokeApiSlugToShowdown(selectedItem.name)}
            </span>
          </div>
        ) : (
          <span className="text-[#8793A1]">Selecionar Pokémon da regulação...</span>
        )}
        <ChevronDown className="w-4 h-4 text-[#8793A1] shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute z-30 mt-1 w-full rounded-sm bg-[#11151B] border border-[#28313C] shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-[#28313C] bg-[#080A0E]">
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-sm bg-[#11151B] border border-[#28313C]">
              <Search className="w-3.5 h-3.5 text-[#38C8E8]" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar Pokémon..."
                className="w-full bg-transparent text-xs text-[#F0F2F5] focus:outline-none"
              />
            </div>
            <div className="mt-1.5">
              <PokemonStatSortSelect value={sort} onChange={setSort} />
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-[#28313C]/60">
            {filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  setSearch('');
                  setIsOpen(false);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between text-left text-xs text-[#F0F2F5] hover:bg-[#1A2029] capitalize"
              >
                <div className="flex items-center gap-2">
                  <img
                    src={getOfficialSpriteUrl(item.id)}
                    alt=""
                    className="w-6 h-6 object-contain"
                  />
                  <span>{formatPokeApiSlugToShowdown(item.name)}</span>
                </div>
                <span className="font-mono text-[10px] text-[#8793A1] tabular-nums">
                  #{item.id}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface SideConditionStripProps {
  title: string;
  accent: 'cyan' | 'amber';
  side: DamageSideConditions;
  isDoubles: boolean;
  onChange: (updater: (prev: DamageSideConditions) => DamageSideConditions) => void;
}

const SideConditionStrip: React.FC<SideConditionStripProps> = ({
  title,
  accent,
  side,
  isDoubles,
  onChange,
}) => {
  const accentText = accent === 'cyan' ? 'text-[#38C8E8]' : 'text-amber-300';
  const activeStyle =
    accent === 'cyan'
      ? 'bg-[#38C8E8]/20 border-[#38C8E8] text-[#38C8E8]'
      : 'bg-amber-500/20 border-amber-400 text-amber-200';
  const idleStyle = 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]';

  const toggle = (key: keyof Omit<DamageSideConditions, 'spikes'>) => {
    onChange((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const cycleSpikes = () => {
    onChange((prev) => ({
      ...prev,
      spikes: (((prev.spikes + 1) % 4) as 0 | 1 | 2 | 3),
    }));
  };

  const items: Array<{ key: keyof Omit<DamageSideConditions, 'spikes'>; label: string; doublesOnly?: boolean }> = [
    { key: 'reflect', label: 'Reflect' },
    { key: 'lightScreen', label: 'Light Screen' },
    { key: 'auroraVeil', label: 'Aurora Veil' },
    { key: 'tailwind', label: 'Tailwind' },
    { key: 'helpingHand', label: 'Helping Hand', doublesOnly: true },
    { key: 'friendGuard', label: 'Friend Guard', doublesOnly: true },
    { key: 'stealthRock', label: 'Stealth Rock' },
    { key: 'battery', label: 'Battery', doublesOnly: true },
    { key: 'powerSpot', label: 'Power Spot', doublesOnly: true },
    { key: 'steelySpirit', label: 'Steely Spirit', doublesOnly: true },
  ];

  const visibleItems = items.filter((item) => !item.doublesOnly || isDoubles);

  return (
    <div className="rounded-sm bg-[#080A0E] border border-[#28313C] p-2.5 space-y-1.5">
      <div className={`text-[10px] font-mono font-bold uppercase tracking-wider ${accentText}`}>
        {title}
      </div>
      <div className="flex flex-wrap gap-1">
        {visibleItems.map((item) => {
          const isActive = Boolean(side[item.key]);
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => toggle(item.key)}
              className={`px-2 py-1 rounded-sm border font-mono text-[10px] transition-colors whitespace-nowrap ${
                isActive ? activeStyle : idleStyle
              }`}
            >
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={cycleSpikes}
          className={`px-2 py-1 rounded-sm border font-mono text-[10px] tabular-nums transition-colors whitespace-nowrap ${
            side.spikes > 0 ? activeStyle : idleStyle
          }`}
          title="Clique para alternar camadas de Spikes (0 a 3)"
        >
          Spikes: {side.spikes}
        </button>
      </div>
    </div>
  );
};

interface MoveResultCardProps {
  res: DamageCalculationResult;
  overrideKey: string;
  override: DamageMoveOverrides | undefined;
  isDoubles: boolean;
  copiedKey: string | null;
  onUpdateOverride: (key: string, next: DamageMoveOverrides) => void;
  onCopySummary: (key: string, summary: string) => void;
}

const MoveResultCard: React.FC<MoveResultCardProps> = ({
  res,
  overrideKey,
  override,
  isDoubles,
  copiedKey,
  onUpdateOverride,
  onCopySummary,
}) => {
  const minRemainPct = Math.max(0, Math.min(100, res.minRemainingPercent));
  const maxRemainPct = Math.max(0, Math.min(100, res.maxRemainingPercent));

  const barColor =
    minRemainPct <= 0
      ? 'bg-rose-500'
      : minRemainPct <= 25
        ? 'bg-rose-400'
        : minRemainPct <= 50
          ? 'bg-amber-400'
          : 'bg-emerald-500';

  const classLabel =
    res.damageClass === 'physical' ? 'Fís' : res.damageClass === 'special' ? 'Esp' : 'Status';

  return (
    <div className="rounded-sm bg-[#080A0E] border border-[#28313C] p-3 space-y-2">
      {/* Top Row: Move Name + Type + Category + BP + Multiplier + Per-Move Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-bold text-xs text-[#F0F2F5] capitalize">
            {res.moveName.replace(/-/g, ' ')}
          </span>
          <TypeBadge type={res.moveType} size="sm" />
          <span className="text-[10px] font-mono text-[#8793A1]">
            {classLabel}
            {res.effectivePower > 0 ? ` · ${res.effectivePower} BP` : ''}
          </span>
          {res.typeEffectiveness !== 1 && (
            <span
              className={`text-[10px] font-mono font-bold tabular-nums ${getEffectivenessColor(
                res.typeEffectiveness
              )}`}
            >
              {formatTypeMultiplier(res.typeEffectiveness)}
            </span>
          )}
          {res.hits > 1 && (
            <span className="text-[10px] font-mono font-bold text-[#38C8E8]">
              {res.hits}x hits
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {res.damageClass !== 'status' && (
            <>
              <button
                type="button"
                aria-pressed={res.isCriticalApplied}
                onClick={() =>
                  onUpdateOverride(overrideKey, {
                    ...override,
                    isCriticalHit: !res.isCriticalApplied,
                  })
                }
                className={`px-1.5 py-0.5 rounded-sm border font-mono text-[10px] transition-colors whitespace-nowrap ${
                  res.isCriticalApplied
                    ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                    : 'bg-[#11151B] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
                }`}
              >
                Crit
              </button>

              {isDoubles && (
                <button
                  type="button"
                  aria-pressed={res.isSpreadApplied}
                  onClick={() =>
                    onUpdateOverride(overrideKey, {
                      ...override,
                      isSpreadMove: !res.isSpreadApplied,
                    })
                  }
                  className={`px-1.5 py-0.5 rounded-sm border font-mono text-[10px] transition-colors whitespace-nowrap ${
                    res.isSpreadApplied
                      ? 'bg-[#38C8E8]/20 border-[#38C8E8] text-[#38C8E8]'
                      : 'bg-[#11151B] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
                  }`}
                >
                  Spread
                </button>
              )}

              {res.isVariableMultiHit && (
                <select
                  aria-label={`Número de acertos de ${res.moveName}`}
                  value={override?.hits ?? res.hits}
                  onChange={(e) =>
                    onUpdateOverride(overrideKey, {
                      ...override,
                      hits: Number(e.target.value),
                    })
                  }
                  className="px-1 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] font-mono text-[10px] text-[#38C8E8]"
                >
                  {[2, 3, 4, 5].map((h) => (
                    <option key={h} value={h}>
                      {h} hits
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          <button
            type="button"
            aria-label={`Copiar cálculo de ${res.moveName}`}
            onClick={() => onCopySummary(overrideKey, res.summaryText)}
            className="p-1 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]"
          >
            {copiedKey === overrideKey ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Damage % & KO Verdict + Remaining HP Bar */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] font-mono">
          <div className="tabular-nums">
            <span className="font-bold text-[#F0F2F5]">
              {res.minPercent}% – {res.maxPercent}%
            </span>
            <span className="text-[#8793A1] ml-1.5 text-[10px]">
              ({res.minDamage}–{res.maxDamage} / {res.defenderMaxHp} HP)
            </span>
          </div>
          <span
            className={`font-bold text-[11px] ${
              res.koHits === 1
                ? 'text-rose-400'
                : res.koHits === 2
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {res.koVerdict}
          </span>
        </div>

        {/* Remaining HP bar showing range */}
        <div
          className="relative w-full h-1.5 rounded-sm bg-[#11151B] overflow-hidden border border-[#28313C]"
          title={`HP restante: ${res.minRemainingHp}–${res.maxRemainingHp} (${minRemainPct}%–${maxRemainPct}%)`}
        >
          <div
            className={`absolute inset-y-0 left-0 opacity-35 ${barColor}`}
            style={{ width: `${maxRemainPct}%` }}
          />
          <div
            className={`absolute inset-y-0 left-0 ${barColor}`}
            style={{ width: `${minRemainPct}%` }}
          />
        </div>
      </div>

      {/* Focus Sash & Applied Modifiers */}
      {(res.focusSashNote || res.appliedModifiers.length > 0) && (
        <div className="text-[10px] font-mono text-[#8793A1] leading-relaxed">
          {res.focusSashNote && (
            <span className="text-amber-300 font-semibold mr-2">{res.focusSashNote} ·</span>
          )}
          {res.appliedModifiers.join(' · ')}
        </div>
      )}

      {/* 16 Rolls */}
      <div className="text-[10px] font-mono text-[#8793A1] bg-[#11151B] px-2 py-1 rounded-sm border border-[#28313C]/60 overflow-x-auto tabular-nums whitespace-nowrap">
        Rolls: ({res.rolls.join(', ')})
      </div>
    </div>
  );
};

export const DamageCalculatorView: React.FC<DamageCalculatorViewProps> = ({
  activeTeam,
  regulations,
  activeRegulation,
}) => {
  const activeMembers = useMemo(
    () => activeTeam.members.filter((m): m is TeamMember => m !== null),
    [activeTeam.members]
  );

  const [selectedRegulationId, setSelectedRegulationId] = useState<string>('');
  const [selectedTeamSlot, setSelectedTeamSlot] = useState<number | null>(
    activeMembers[0]?.slot ?? null
  );

  const initialStatSystem = resolveStatSystem(activeTeam, activeRegulation);
  const [side1, setSide1] = useState<CombatantCalcState>(() =>
    activeMembers[0]
      ? createStateFromTeamMember(activeMembers[0], initialStatSystem)
      : createEmptyCombatantState(null, 50, initialStatSystem)
  );
  const [side2, setSide2] = useState<CombatantCalcState>(() =>
    createEmptyCombatantState(null, 50, initialStatSystem)
  );

  // Global field conditions
  const [isDoubles, setIsDoubles] = useState<boolean>(
    (activeRegulation?.battleFormat ?? 'doubles') === 'doubles'
  );
  const [weather, setWeather] = useState<BattleWeather>('none');
  const [terrain, setTerrain] = useState<BattleTerrain>('none');
  const [trickRoom, setTrickRoom] = useState(false);
  const [gravity, setGravity] = useState(false);
  const [globalCrit, setGlobalCrit] = useState(false);
  const [ruinAuras, setRuinAuras] = useState<RuinAuraToggles>({ ...DEFAULT_RUIN_AURAS });

  // Per-side field conditions
  const [side1Conditions, setSide1Conditions] = useState<DamageSideConditions>({
    ...DEFAULT_SIDE_CONDITIONS,
  });
  const [side2Conditions, setSide2Conditions] = useState<DamageSideConditions>({
    ...DEFAULT_SIDE_CONDITIONS,
  });

  // Per-move overrides (Crit / Spread / Multi-Hit count)
  const [moveOverrides, setMoveOverrides] = useState<Record<string, DamageMoveOverrides>>({});

  // Import PokePaste Modal
  const [importSide, setImportSide] = useState<'side1' | 'side2' | null>(null);
  const [importText, setImportText] = useState('');
  const [saveImportToTeam, setSaveImportToTeam] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const pushToast = useToastStore((s) => s.pushToast);
  const setTeamSlotMember = useTeamsStore((s) => s.setTeamSlotMember);

  useEffect(() => {
    if (activeTeam?.regulationId) {
      setSelectedRegulationId(activeTeam.regulationId);
    } else if (activeRegulation?.id) {
      setSelectedRegulationId(activeRegulation.id);
    } else if (regulations[0]?.id) {
      setSelectedRegulationId(regulations[0].id);
    }
  }, [activeTeam?.id, activeTeam?.regulationId, activeRegulation?.id, regulations]);

  const currentRegulation = useMemo(() => {
    return (
      regulations.find((r) => r.id === selectedRegulationId) ??
      regulations.find((r) => r.id === activeTeam?.regulationId) ??
      activeRegulation ??
      regulations[0] ??
      null
    );
  }, [regulations, selectedRegulationId, activeTeam?.regulationId, activeRegulation]);

  useEffect(() => {
    setIsDoubles((currentRegulation?.battleFormat ?? 'doubles') === 'doubles');
  }, [currentRegulation?.id, currentRegulation?.battleFormat]);

  const resolvedStatSystem = useMemo(
    () => resolveStatSystem(activeTeam, currentRegulation),
    [activeTeam, currentRegulation]
  );

  // Sync Side 1 when activeTeam changes or user clicks a team member slot
  const lastSyncedTeamMemberKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const member =
      activeMembers.find((m) => m.slot === selectedTeamSlot) ?? activeMembers[0] ?? null;
    if (!member) return;
    const evSig = `${member.evs.hp},${member.evs.attack},${member.evs.defense},${member.evs.specialAttack},${member.evs.specialDefense},${member.evs.speed}`;
    const key = `${activeTeam.id}:${resolvedStatSystem}:${member.slot}:${member.pokemonId}:${member.nature}:${member.ability}:${member.heldItem ?? ''}:${evSig}:${member.moves.join(',')}`;
    if (lastSyncedTeamMemberKeyRef.current !== key) {
      lastSyncedTeamMemberKeyRef.current = key;
      setSelectedTeamSlot(member.slot);
      setSide1(createStateFromTeamMember(member, resolvedStatSystem));
      setMoveOverrides({});
    }
  }, [activeTeam.id, activeMembers, selectedTeamSlot, resolvedStatSystem]);

  // Catalogs
  const { data: pokemonIndex = [], isLoading: isLoadingPokemonIndex } = useQuery({
    queryKey: ['pokemon-index'],
    queryFn: fetchAllPokemonIndex,
    staleTime: 1000 * 60 * 60,
  });

  const { data: movesIndex = [] } = useQuery({
    queryKey: ['moves-index'],
    queryFn: fetchAllMovesIndex,
    staleTime: 1000 * 60 * 60,
  });

  const { data: abilitiesIndex = [] } = useQuery({
    queryKey: ['abilities-index'],
    queryFn: fetchAllAbilitiesIndex,
    staleTime: 1000 * 60 * 60,
  });

  const { data: itemsIndex = [] } = useQuery({
    queryKey: ['holdable-items-index'],
    queryFn: fetchHoldableItemsIndex,
    staleTime: 1000 * 60 * 60,
  });

  const allowedRegulationPokemon = useMemo(
    () =>
      pokemonIndex.filter((p) => isPokemonAllowedInRegulation(p.id, currentRegulation, p.name)),
    [pokemonIndex, currentRegulation]
  );

  // Ensure Side 1 has a fallback Pokémon if team has no members
  useEffect(() => {
    if (allowedRegulationPokemon.length === 0) return;
    if (side1.pokemonId === null && activeMembers.length === 0) {
      setSide1((prev) => ({ ...prev, pokemonId: allowedRegulationPokemon[0].id }));
    }
  }, [allowedRegulationPokemon, side1.pokemonId, activeMembers.length]);

  // Ensure Side 2 has a valid Pokémon in the active regulation (prefer different from Side 1)
  useEffect(() => {
    if (allowedRegulationPokemon.length === 0) return;
    const isCurrentAllowed =
      side2.pokemonId !== null &&
      allowedRegulationPokemon.some((p) => p.id === side2.pokemonId);
    if (!isCurrentAllowed) {
      const side1EffectiveId =
        side1.pokemonId ?? (activeMembers.length === 0 ? allowedRegulationPokemon[0].id : null);
      const candidate =
        allowedRegulationPokemon.find((p) => p.id !== side1EffectiveId) ??
        allowedRegulationPokemon[0];
      setSide2((prev) => ({ ...prev, pokemonId: candidate.id }));
    }
  }, [allowedRegulationPokemon, side2.pokemonId, side1.pokemonId, activeMembers.length]);

  // Fetch Pokémon details for both sides
  const { data: side1Detail, isLoading: isLoadingSide1 } = useQuery({
    queryKey: ['pokemon-detail', side1.pokemonId],
    queryFn: () => fetchPokemonDetail(side1.pokemonId!),
    enabled: Boolean(side1.pokemonId),
    staleTime: 1000 * 60 * 30,
  });

  const { data: side2Detail, isLoading: isLoadingSide2 } = useQuery({
    queryKey: ['pokemon-detail', side2.pokemonId],
    queryFn: () => fetchPokemonDetail(side2.pokemonId!),
    enabled: Boolean(side2.pokemonId),
    staleTime: 1000 * 60 * 30,
  });

  const versionGroup = currentRegulation?.versionGroup ?? NATIONAL_DEX_VERSION_GROUP;
  const side1LearnableMoves = useMemo(
    () => getLearnableMovesForRegulation(side1Detail, versionGroup),
    [side1Detail, versionGroup]
  );
  const side2LearnableMoves = useMemo(
    () => getLearnableMovesForRegulation(side2Detail, versionGroup),
    [side2Detail, versionGroup]
  );

  // Auto-populate defaults when species changes (preserving PokePaste/Team values when already valid)
  const prevSide1IdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!side1Detail) return;
    if (prevSide1IdRef.current !== side1Detail.id) {
      prevSide1IdRef.current = side1Detail.id;
      setSide1((prev) => {
        const hasMoves = prev.moves.some(Boolean);
        const pool =
          side1LearnableMoves.length > 0
            ? side1LearnableMoves
            : Array.from(new Set(side1Detail.moves.map((m) => m.moveName))).sort();
        return {
          ...prev,
          ability: prev.ability || side1Detail.abilities[0]?.name || '',
          moves: hasMoves ? prev.moves : [pool[0] ?? null, pool[1] ?? null, pool[2] ?? null, pool[3] ?? null],
        };
      });
    }
  }, [side1Detail, side1LearnableMoves]);

  const prevSide2IdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!side2Detail) return;
    if (prevSide2IdRef.current !== side2Detail.id) {
      prevSide2IdRef.current = side2Detail.id;
      const pool =
        side2LearnableMoves.length > 0
          ? side2LearnableMoves
          : Array.from(new Set(side2Detail.moves.map((m) => m.moveName))).sort();
      setSide2((prev) => ({
        ...prev,
        ability: prev.ability && side2Detail.abilities.some((a) => a.name === prev.ability)
          ? prev.ability
          : side2Detail.abilities[0]?.name ?? '',
        moves: prev.moves.some(Boolean)
          ? prev.moves
          : [pool[0] ?? null, pool[1] ?? null, pool[2] ?? null, pool[3] ?? null],
      }));
    }
  }, [side2Detail, side2LearnableMoves]);

  const handleSelectSide1Species = (pokemonId: number) => {
    setSelectedTeamSlot(null);
    prevSide1IdRef.current = null;
    setSide1((prev) => ({
      ...createEmptyCombatantState(pokemonId, prev.level, prev.statSystem ?? resolvedStatSystem),
    }));
    setMoveOverrides({});
  };

  const handleSelectSide2Species = (pokemonId: number) => {
    prevSide2IdRef.current = null;
    setSide2((prev) => ({
      ...createEmptyCombatantState(pokemonId, prev.level, prev.statSystem ?? resolvedStatSystem),
    }));
    setMoveOverrides({});
  };

  const handleSwapSides = () => {
    setSelectedTeamSlot(null);
    const nextSide1 = side2;
    const nextSide2 = side1;
    prevSide1IdRef.current = nextSide1.pokemonId;
    prevSide2IdRef.current = nextSide2.pokemonId;
    setSide1(nextSide1);
    setSide2(nextSide2);
    setSide1Conditions(side2Conditions);
    setSide2Conditions(side1Conditions);
    setMoveOverrides({});
  };

  const handleResetField = () => {
    setWeather('none');
    setTerrain('none');
    setTrickRoom(false);
    setGravity(false);
    setGlobalCrit(false);
    setRuinAuras({ ...DEFAULT_RUIN_AURAS });
    setSide1Conditions({ ...DEFAULT_SIDE_CONDITIONS });
    setSide2Conditions({ ...DEFAULT_SIDE_CONDITIONS });
    setMoveOverrides({});
  };

  // Build DamageCombatantInput objects
  const combatant1: DamageCombatantInput | null = useMemo(() => {
    if (!side1Detail) return null;
    return {
      pokemonId: side1Detail.id,
      speciesName: formatPokeApiSlugToShowdown(side1Detail.name),
      types: side1Detail.types,
      baseStats: side1Detail.baseStats,
      level: side1.level,
      statSystem: side1.statSystem ?? resolvedStatSystem,
      nature: side1.nature,
      evs: side1.evs,
      ivs: side1.ivs,
      ability: side1.ability || side1Detail.abilities[0]?.name || '',
      heldItem: side1.heldItem.trim()
        ? side1.heldItem.trim().toLowerCase().replace(/\s+/g, '-')
        : null,
      status: side1.status,
      statStages: side1.statStages,
      isFullHp: side1.currentHpPercent >= 100,
      currentHpPercent: side1.currentHpPercent,
      teraType: side1.teraType,
      isTerastallized: side1.isTerastallized,
      weightKg: side1Detail.weightKg,
      alliesFainted: side1.alliesFainted,
    };
  }, [side1Detail, side1, resolvedStatSystem]);

  const combatant2: DamageCombatantInput | null = useMemo(() => {
    if (!side2Detail) return null;
    return {
      pokemonId: side2Detail.id,
      speciesName: formatPokeApiSlugToShowdown(side2Detail.name),
      types: side2Detail.types,
      baseStats: side2Detail.baseStats,
      level: side2.level,
      statSystem: side2.statSystem ?? resolvedStatSystem,
      nature: side2.nature,
      evs: side2.evs,
      ivs: side2.ivs,
      ability: side2.ability || side2Detail.abilities[0]?.name || '',
      heldItem: side2.heldItem.trim()
        ? side2.heldItem.trim().toLowerCase().replace(/\s+/g, '-')
        : null,
      status: side2.status,
      statStages: side2.statStages,
      isFullHp: side2.currentHpPercent >= 100,
      currentHpPercent: side2.currentHpPercent,
      teraType: side2.teraType,
      isTerastallized: side2.isTerastallized,
      weightKg: side2Detail.weightKg,
      alliesFainted: side2.alliesFainted,
    };
  }, [side2Detail, side2, resolvedStatSystem]);

  // Speed comparison
  const speedComparison = useMemo(() => {
    if (!combatant1 || !combatant2) return null;
    return compareMatchupSpeed({
      p1: combatant1,
      p2: combatant2,
      field: { weather, terrain, trickRoom },
      p1Side: side1Conditions,
      p2Side: side2Conditions,
    });
  }, [combatant1, combatant2, weather, terrain, trickRoom, side1Conditions, side2Conditions]);

  // Move queries
  const side1MoveSlugs = useMemo(
    () => side1.moves.filter((m): m is string => Boolean(m)),
    [side1.moves]
  );
  const side2MoveSlugs = useMemo(
    () => side2.moves.filter((m): m is string => Boolean(m)),
    [side2.moves]
  );

  const side1MoveQueries = useQueries({
    queries: side1MoveSlugs.map((slug) => ({
      queryKey: ['move-detail', slug],
      queryFn: () => fetchMoveDetail(slug),
      staleTime: 1000 * 60 * 30,
    })),
  });

  const side2MoveQueries = useQueries({
    queries: side2MoveSlugs.map((slug) => ({
      queryKey: ['move-detail', slug],
      queryFn: () => fetchMoveDetail(slug),
      staleTime: 1000 * 60 * 30,
    })),
  });

  const side1MoveDetails = useMemo(
    () => side1MoveQueries.map((q) => q.data).filter((m): m is MoveDetail => Boolean(m)),
    [side1MoveQueries]
  );
  const side2MoveDetails = useMemo(
    () => side2MoveQueries.map((q) => q.data).filter((m): m is MoveDetail => Boolean(m)),
    [side2MoveQueries]
  );

  // Bidirectional Damage Results
  const side1AttackResults = useMemo(() => {
    if (!combatant1 || !combatant2) return [];
    const field1To2: DamageFieldConditions = {
      isDoubles,
      isSpreadMove: false,
      isCriticalHit: globalCrit,
      weather,
      terrain,
      reflect: side2Conditions.reflect,
      lightScreen: side2Conditions.lightScreen,
      auroraVeil: side2Conditions.auroraVeil,
      trickRoom,
      gravity,
      ruinAuras,
      attackerSide: side1Conditions,
      defenderSide: side2Conditions,
    };

    return side1MoveDetails.map((mv, idx) => {
      const key = `p1-${idx}-${mv.name}`;
      const override = moveOverrides[key];
      const defaultSpread =
        isDoubles &&
        isSpreadMoveByDefault(mv.name, {
          terrain,
          isTerastallized: combatant1.isTerastallized,
        });
      const resolvedOverride: DamageMoveOverrides = {
        ...override,
        isSpreadMove: override?.isSpreadMove ?? defaultSpread,
      };
      return {
        key,
        override,
        result: calculateBattleDamage({
          attacker: combatant1,
          defender: combatant2,
          move: mv,
          field: field1To2,
          moveOverrides: resolvedOverride,
        }),
      };
    });
  }, [
    combatant1,
    combatant2,
    side1MoveDetails,
    isDoubles,
    globalCrit,
    weather,
    terrain,
    trickRoom,
    gravity,
    ruinAuras,
    side1Conditions,
    side2Conditions,
    moveOverrides,
  ]);

  const side2AttackResults = useMemo(() => {
    if (!combatant1 || !combatant2) return [];
    const field2To1: DamageFieldConditions = {
      isDoubles,
      isSpreadMove: false,
      isCriticalHit: globalCrit,
      weather,
      terrain,
      reflect: side1Conditions.reflect,
      lightScreen: side1Conditions.lightScreen,
      auroraVeil: side1Conditions.auroraVeil,
      trickRoom,
      gravity,
      ruinAuras,
      attackerSide: side2Conditions,
      defenderSide: side1Conditions,
    };

    return side2MoveDetails.map((mv, idx) => {
      const key = `p2-${idx}-${mv.name}`;
      const override = moveOverrides[key];
      const defaultSpread =
        isDoubles &&
        isSpreadMoveByDefault(mv.name, {
          terrain,
          isTerastallized: combatant2.isTerastallized,
        });
      const resolvedOverride: DamageMoveOverrides = {
        ...override,
        isSpreadMove: override?.isSpreadMove ?? defaultSpread,
      };
      return {
        key,
        override,
        result: calculateBattleDamage({
          attacker: combatant2,
          defender: combatant1,
          move: mv,
          field: field2To1,
          moveOverrides: resolvedOverride,
        }),
      };
    });
  }, [
    combatant1,
    combatant2,
    side2MoveDetails,
    isDoubles,
    globalCrit,
    weather,
    terrain,
    trickRoom,
    gravity,
    ruinAuras,
    side1Conditions,
    side2Conditions,
    moveOverrides,
  ]);

  const handleUpdateOverride = (key: string, next: DamageMoveOverrides) => {
    setMoveOverrides((prev) => ({ ...prev, [key]: next }));
  };

  const handleCopyText = async (key: string, text: string, title: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      pushToast({ variant: 'success', title, description: 'Texto copiado para a área de transferência.' });
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      pushToast({ variant: 'error', title: 'Falha ao copiar', description: 'Permissão de clipboard indisponível.' });
    }
  };

  const handleExecuteImport = async () => {
    if (!importText.trim() || !importSide) return;
    setIsImporting(true);
    try {
      const targetSystem =
        importSide === 'side1'
          ? (side1.statSystem ?? resolvedStatSystem)
          : (side2.statSystem ?? resolvedStatSystem);
      const parsed = parsePokePasteText(importText);
      const res = await resolvePokePasteToTeamMembers({
        parsed,
        catalog: { pokemonIndex, abilitiesIndex, movesIndex, itemsIndex },
        fetchPokemonDetailFn: fetchPokemonDetail,
        generation: currentRegulation?.generation ?? 9,
        targetStatSystem: targetSystem,
      });

      if (res.members.length === 0) {
        pushToast({
          variant: 'error',
          title: 'Erro na importação',
          description: 'Nenhum Pokémon válido encontrado no texto.',
        });
        return;
      }

      const imported = res.members[0];
      const importedState = createStateFromTeamMember(imported, targetSystem);

      if (importSide === 'side1') {
        prevSide1IdRef.current = imported.pokemonId;
        setSide1(importedState);
        if (saveImportToTeam && selectedTeamSlot !== null) {
          setTeamSlotMember(activeTeam.id, selectedTeamSlot - 1, imported);
        } else {
          setSelectedTeamSlot(null);
        }
        pushToast({
          variant: 'success',
          title: 'Lado 1 importado',
          description: `${formatPokeApiSlugToShowdown(imported.speciesName)} carregado no Lado 1.`,
        });
      } else {
        prevSide2IdRef.current = imported.pokemonId;
        setSide2(importedState);
        pushToast({
          variant: 'success',
          title: 'Lado 2 importado',
          description: `${formatPokeApiSlugToShowdown(imported.speciesName)} carregado no Lado 2.`,
        });
      }

      setMoveOverrides({});
      setImportSide(null);
      setImportText('');
      setSaveImportToTeam(false);
    } catch (err) {
      console.error(err);
      pushToast({
        variant: 'error',
        title: 'Falha na importação',
        description: 'Não foi possível processar o texto do PokePaste.',
      });
    } finally {
      setIsImporting(false);
    }
  };

  const selectedSide1ListItem = pokemonIndex.find((p) => p.id === side1.pokemonId);
  const selectedSide2ListItem = pokemonIndex.find((p) => p.id === side2.pokemonId);

  const ruinItems: Array<{ key: keyof RuinAuraToggles; label: string; effect: string }> = [
    { key: 'tablets', label: 'Tablets', effect: '-Atk' },
    { key: 'vessel', label: 'Vessel', effect: '-SpA' },
    { key: 'sword', label: 'Sword', effect: '-Def' },
    { key: 'beads', label: 'Beads', effect: '-SpD' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-sm bg-[#11151B] border border-[#28313C] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Calculator className="w-5 h-5 text-[#38C8E8] shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#F0F2F5]">
              Calculadora de Dano Competitiva
            </h2>
            <p className="text-[11px] text-[#8793A1]">
              Tera, condições por lado, hazards, auras de Ruína, velocidade efetiva e 16 rolls bidirecionais.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {regulations.length > 0 && (
            <select
              aria-label="Selecionar regulação"
              value={currentRegulation?.id ?? ''}
              onChange={(e) => setSelectedRegulationId(e.target.value)}
              className="px-2.5 py-1.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-xs font-mono font-semibold text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
            >
              {regulations.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name} ({allowedRegulationPokemon.length} Pokémon)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleSwapSides}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] text-xs font-mono text-[#F0F2F5] transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8]" />
            <span>Trocar Lados</span>
          </button>

          <button
            type="button"
            onClick={handleResetField}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] text-xs font-mono text-[#8793A1] hover:text-[#F0F2F5] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Resetar Campo</span>
          </button>
        </div>
      </div>

      {/* Live Effective Speed Comparison Strip */}
      {speedComparison && combatant1 && combatant2 && (
        <div
          data-testid="damage-calc-speed-banner"
          className="rounded-sm bg-[#11151B] border border-[#28313C] px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Gauge className="w-4 h-4 text-[#38C8E8] shrink-0" />
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono">
              <span className="text-[#38C8E8] font-bold capitalize">
                {combatant1.speciesName}: {speedComparison.p1.effectiveSpeed} Spe
              </span>
              {speedComparison.p1.modifiers.length > 0 && (
                <span className="text-[10px] text-[#8793A1]">
                  ({speedComparison.p1.modifiers.join(', ')})
                </span>
              )}
              <span className="text-[#4B5666]">vs</span>
              <span className="text-amber-300 font-bold capitalize">
                {combatant2.speciesName}: {speedComparison.p2.effectiveSpeed} Spe
              </span>
              {speedComparison.p2.modifiers.length > 0 && (
                <span className="text-[10px] text-[#8793A1]">
                  ({speedComparison.p2.modifiers.join(', ')})
                </span>
              )}
            </div>
          </div>

          <div
            className={`font-mono font-bold text-xs shrink-0 ${
              speedComparison.firstMover === 'p1'
                ? 'text-[#38C8E8]'
                : speedComparison.firstMover === 'p2'
                  ? 'text-amber-300'
                  : 'text-violet-300'
            }`}
          >
            {speedComparison.verdictLabel}
          </div>
        </div>
      )}

      {/* Competitive Field & Per-Side Conditions */}
      <div
        data-testid="damage-calc-field-bar"
        className="rounded-sm bg-[#11151B] border border-[#28313C] p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8793A1]">
            Campo Global & Auras de Ruína
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {ruinItems.map((ruin) => {
              const active = ruinAuras[ruin.key];
              return (
                <button
                  key={ruin.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setRuinAuras((prev) => ({ ...prev, [ruin.key]: !prev[ruin.key] }))
                  }
                  className={`px-2 py-0.5 rounded-sm border font-mono text-[10px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-violet-950/80 border-violet-400 text-violet-200'
                      : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
                  }`}
                >
                  {ruin.label} ({ruin.effect})
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Controls Row */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <select
            aria-label="Formato da batalha"
            value={isDoubles ? 'doubles' : 'singles'}
            onChange={(e) => setIsDoubles(e.target.value === 'doubles')}
            className="px-2 py-1.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
          >
            <option value="doubles">Doubles (VGC)</option>
            <option value="singles">Singles</option>
          </select>

          <select
            aria-label="Clima do campo"
            value={weather}
            onChange={(e) => setWeather(e.target.value as BattleWeather)}
            className="px-2 py-1.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
          >
            <option value="none">Sem Clima</option>
            <option value="sun">Sol (Sun)</option>
            <option value="rain">Chuva (Rain)</option>
            <option value="sand">Areia (Sand)</option>
            <option value="snow">Neve (Snow)</option>
          </select>

          <select
            aria-label="Terreno do campo"
            value={terrain}
            onChange={(e) => setTerrain(e.target.value as BattleTerrain)}
            className="px-2 py-1.5 rounded-sm bg-[#080A0E] border border-[#28313C] text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
          >
            <option value="none">Sem Terreno</option>
            <option value="electric">Electric Terrain</option>
            <option value="grassy">Grassy Terrain</option>
            <option value="psychic">Psychic Terrain</option>
            <option value="misty">Misty Terrain</option>
          </select>

          <button
            type="button"
            aria-pressed={trickRoom}
            onClick={() => setTrickRoom((prev) => !prev)}
            className={`px-2 py-1.5 rounded-sm border font-mono text-[11px] transition-colors whitespace-nowrap ${
              trickRoom
                ? 'bg-violet-950/80 border-violet-400 text-violet-200 font-bold'
                : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
            }`}
          >
            Trick Room
          </button>

          <button
            type="button"
            aria-pressed={gravity}
            onClick={() => setGravity((prev) => !prev)}
            className={`px-2 py-1.5 rounded-sm border font-mono text-[11px] transition-colors whitespace-nowrap ${
              gravity
                ? 'bg-[#38C8E8]/20 border-[#38C8E8] text-[#38C8E8] font-bold'
                : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
            }`}
          >
            Gravity
          </button>

          <button
            type="button"
            aria-pressed={globalCrit}
            onClick={() => setGlobalCrit((prev) => !prev)}
            className={`px-2 py-1.5 rounded-sm border font-mono text-[11px] transition-colors whitespace-nowrap ${
              globalCrit
                ? 'bg-rose-950/80 border-rose-500 text-rose-200 font-bold'
                : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
            }`}
          >
            Crítico Global
          </button>
        </div>

        {/* Per-Side Conditions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <SideConditionStrip
            title={`Condições · Lado 1 (${combatant1?.speciesName ?? 'Sua Equipe'})`}
            accent="cyan"
            side={side1Conditions}
            isDoubles={isDoubles}
            onChange={setSide1Conditions}
          />
          <SideConditionStrip
            title={`Condições · Lado 2 (${combatant2?.speciesName ?? 'Oponente'})`}
            accent="amber"
            side={side2Conditions}
            isDoubles={isDoubles}
            onChange={setSide2Conditions}
          />
        </div>
      </div>

      {/* Bidirectional Results (Shown prominently right under Field & Speed for Showdown-style instant reading) */}
      <div data-testid="damage-calc-results" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Side 1 -> Side 2 */}
        <div className="rounded-sm bg-[#11151B] border border-[#28313C] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#28313C]/70">
            <div className="flex items-center gap-2 min-w-0">
              <Swords className="w-4 h-4 text-[#38C8E8] shrink-0" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F0F2F5] truncate">
                {combatant1?.speciesName ?? 'Lado 1'} → {combatant2?.speciesName ?? 'Lado 2'}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-[#8793A1] shrink-0">
              {side1AttackResults.length} golpes
            </span>
          </div>

          {side1AttackResults.length === 0 ? (
            <p className="text-xs text-[#8793A1] py-4 text-center">
              Selecione golpes no Lado 1 para calcular o dano.
            </p>
          ) : (
            <div className="space-y-2">
              {side1AttackResults.map(({ key, override, result }) => (
                <MoveResultCard
                  key={key}
                  res={result}
                  overrideKey={key}
                  override={override}
                  isDoubles={isDoubles}
                  copiedKey={copiedKey}
                  onUpdateOverride={handleUpdateOverride}
                  onCopySummary={(k, text) => handleCopyText(k, text, 'Resumo Showdown copiado')}
                />
              ))}
            </div>
          )}
        </div>

        {/* Side 2 -> Side 1 */}
        <div className="rounded-sm bg-[#11151B] border border-[#28313C] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#28313C]/70">
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#F0F2F5] truncate">
                {combatant2?.speciesName ?? 'Lado 2'} → {combatant1?.speciesName ?? 'Lado 1'}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-[#8793A1] shrink-0">
              {side2AttackResults.length} golpes
            </span>
          </div>

          {side2AttackResults.length === 0 ? (
            <p className="text-xs text-[#8793A1] py-4 text-center">
              Selecione golpes no Lado 2 para calcular o dano.
            </p>
          ) : (
            <div className="space-y-2">
              {side2AttackResults.map(({ key, override, result }) => (
                <MoveResultCard
                  key={key}
                  res={result}
                  overrideKey={key}
                  override={override}
                  isDoubles={isDoubles}
                  copiedKey={copiedKey}
                  onUpdateOverride={handleUpdateOverride}
                  onCopySummary={(k, text) => handleCopyText(k, text, 'Resumo Showdown copiado')}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Symmetrical Combatant Editors: Side 1 & Side 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DamageCalcCombatantCard
          sideLabel={selectedTeamSlot !== null ? 'Lado 1 · Sua Equipe' : 'Lado 1 · Personalizado'}
          sideAccent="cyan"
          testId="damage-calc-side-1"
          datalistId="gls-calc-items-side-1"
          state={side1}
          detail={side1Detail}
          isLoadingDetail={isLoadingSide1}
          learnableMoves={side1LearnableMoves}
          generation={currentRegulation?.generation ?? 9}
          copiedSet={copiedKey === 'set-side1'}
          onChange={setSide1}
          onOpenImport={() => {
            setImportSide('side1');
            setImportText('');
            setSaveImportToTeam(false);
          }}
          onCopySet={() => {
            if (!side1Detail) return;
            handleCopyText(
              'set-side1',
              formatCombatantSetToPokePaste(side1Detail, side1),
              'Set do Lado 1 copiado'
            );
          }}
          selectorSlot={
            <div className="space-y-2">
              {activeMembers.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {activeMembers.map((m) => {
                    const isSelected = selectedTeamSlot === m.slot && side1.pokemonId === m.pokemonId;
                    return (
                      <button
                        key={m.slot}
                        type="button"
                        onClick={() => {
                          setSelectedTeamSlot(m.slot);
                          prevSide1IdRef.current = m.pokemonId;
                          setSide1(createStateFromTeamMember(m));
                          setMoveOverrides({});
                        }}
                        className={`p-1.5 rounded-sm border flex flex-col items-center gap-0.5 transition-colors ${
                          isSelected
                            ? 'bg-[#38C8E8]/20 border-[#38C8E8] text-[#F0F2F5]'
                            : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:border-[#8793A1]'
                        }`}
                      >
                        <img
                          src={getOfficialSpriteUrl(m.pokemonId)}
                          alt=""
                          className="w-7 h-7 object-contain"
                        />
                        <span className="text-[9px] font-semibold truncate w-full text-center capitalize">
                          {formatPokeApiSlugToShowdown(m.speciesName)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <PokemonPickerDropdown
                label="Trocar espécie do Lado 1"
                selectedItem={selectedSide1ListItem}
                allowedPokemon={allowedRegulationPokemon}
                isLoadingIndex={isLoadingPokemonIndex}
                onSelect={handleSelectSide1Species}
              />
            </div>
          }
        />

        <DamageCalcCombatantCard
          sideLabel={`Lado 2 · Regulação (${allowedRegulationPokemon.length})`}
          sideAccent="amber"
          testId="damage-calc-side-2"
          datalistId="gls-calc-items-side-2"
          state={side2}
          detail={side2Detail}
          isLoadingDetail={isLoadingSide2}
          learnableMoves={side2LearnableMoves}
          generation={currentRegulation?.generation ?? 9}
          copiedSet={copiedKey === 'set-side2'}
          onChange={setSide2}
          onOpenImport={() => {
            setImportSide('side2');
            setImportText('');
            setSaveImportToTeam(false);
          }}
          onCopySet={() => {
            if (!side2Detail) return;
            handleCopyText(
              'set-side2',
              formatCombatantSetToPokePaste(side2Detail, side2),
              'Set do Lado 2 copiado'
            );
          }}
          selectorSlot={
            <PokemonPickerDropdown
              label="Selecionar Pokémon do Lado 2"
              selectedItem={selectedSide2ListItem}
              allowedPokemon={allowedRegulationPokemon}
              isLoadingIndex={isLoadingPokemonIndex}
              onSelect={handleSelectSide2Species}
            />
          }
        />
      </div>

      {/* Modal de Importação PokePaste */}
      {importSide && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="calc-import-modal-title"
        >
          <div className="w-full max-w-lg rounded-sm bg-[#11151B] border border-[#28313C] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#28313C] flex items-center justify-between bg-[#080A0E]">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#38C8E8]" />
                <h3
                  id="calc-import-modal-title"
                  className="text-sm font-bold text-[#F0F2F5]"
                >
                  Importar PokePaste · {importSide === 'side1' ? 'Lado 1' : 'Lado 2'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar modal de importação"
                onClick={() => setImportSide(null)}
                className="p-1 text-[#8793A1] hover:text-[#F0F2F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs text-[#8793A1]">
                Cole o set no formato Pokémon Showdown / PokePaste abaixo para preencher espécie, Nature, EVs, IVs, Ability, Item e Golpes.
              </p>
              <textarea
                rows={9}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={`Flutter Mane @ Booster Energy\nAbility: Protosynthesis\nLevel: 50\nEVs: 4 HP / 252 SpA / 252 Spe\nTimid Nature\n- Moonblast\n- Shadow Ball\n- Dazzling Gleam\n- Protect`}
                className="w-full p-3 rounded-sm bg-[#080A0E] border border-[#28313C] font-mono text-xs text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
              />

              {importSide === 'side1' && selectedTeamSlot !== null && (
                <label className="flex items-center gap-2 text-xs text-[#C3CCD6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveImportToTeam}
                    onChange={(e) => setSaveImportToTeam(e.target.checked)}
                    className="accent-[#38C8E8]"
                  />
                  <span>Também salvar este Pokémon no slot {selectedTeamSlot} da minha equipe</span>
                </label>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[#28313C] bg-[#080A0E] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportSide(null)}
                className="px-3 py-1.5 rounded-sm border border-[#28313C] text-xs font-mono text-[#8793A1] hover:text-[#F0F2F5]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isImporting || !importText.trim()}
                onClick={handleExecuteImport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#38C8E8] hover:bg-[#58D4EE] text-[#080A0E] text-xs font-mono font-bold disabled:opacity-50"
              >
                {isImporting && <LoaderCircle className="w-3.5 h-3.5 animate-spin" />}
                <span>Importar Set</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
