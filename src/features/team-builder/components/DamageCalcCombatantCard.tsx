import React, { useMemo } from 'react';
import { Check, Copy, Lock, Sparkles, Upload } from 'lucide-react';
import { BaseStats, PokemonDetail, StatKey } from '../../../domain/models/pokemon';
import { StatTrainingSystem } from '../../../domain/models/regulation';
import { POKEMON_TYPES, getPokemonTypeLabel } from '../../../domain/constants/types';
import { COMPETITIVE_ITEM_SLUGS } from '../../../domain/constants/competitiveItems';
import {
  calculateFinalStats,
  CHAMPIONS_FIXED_IV,
  CHAMPIONS_FIXED_IVS,
  CHAMPIONS_FIXED_LEVEL,
  convertChampionsSpSpreadToEv,
  convertEvSpreadToChampionsSp,
  getNatureMultiplier,
  getStatSystemLimits,
  getTotalEvs,
} from '../../../domain/calculators/statCalculator';
import {
  NonVolatileStatus,
  TeraType,
} from '../../../domain/calculators/damageCalculator';
import { formatPokeApiSlugToShowdown } from '../../../domain/serializers/pokepasteSerializer';
import { getOfficialSpriteUrl } from '../../../services/pokeapi/endpoints';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';
import { NatureSelect } from './NatureSelect';

export interface CombatantCalcState {
  pokemonId: number | null;
  level: number;
  nature: string;
  ability: string;
  heldItem: string;
  evs: BaseStats;
  ivs: BaseStats;
  statSystem?: StatTrainingSystem;
  statStages: Record<Exclude<StatKey, 'hp'>, number>;
  status: NonVolatileStatus;
  currentHpPercent: number;
  teraType: TeraType | null;
  isTerastallized: boolean;
  alliesFainted: number;
  moves: (string | null)[];
}

export const DEFAULT_CALC_IVS: BaseStats = {
  hp: 31,
  attack: 31,
  defense: 31,
  specialAttack: 31,
  specialDefense: 31,
  speed: 31,
};

export const ZERO_CALC_EVS: BaseStats = {
  hp: 0,
  attack: 0,
  defense: 0,
  specialAttack: 0,
  specialDefense: 0,
  speed: 0,
};

export const DEFAULT_CALC_STAGES: Record<Exclude<StatKey, 'hp'>, number> = {
  attack: 0,
  defense: 0,
  specialAttack: 0,
  specialDefense: 0,
  speed: 0,
};

const STAGE_OPTIONS = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

const STAT_ROWS: Array<{
  key: StatKey;
  shortLabel: string;
  stageKey: Exclude<StatKey, 'hp'> | null;
}> = [
  { key: 'hp', shortLabel: 'HP', stageKey: null },
  { key: 'attack', shortLabel: 'Atk', stageKey: 'attack' },
  { key: 'defense', shortLabel: 'Def', stageKey: 'defense' },
  { key: 'specialAttack', shortLabel: 'SpA', stageKey: 'specialAttack' },
  { key: 'specialDefense', shortLabel: 'SpD', stageKey: 'specialDefense' },
  { key: 'speed', shortLabel: 'Spe', stageKey: 'speed' },
];

interface DamageCalcCombatantCardProps {
  sideLabel: string;
  sideAccent: 'cyan' | 'amber';
  testId: string;
  datalistId: string;
  state: CombatantCalcState;
  detail: PokemonDetail | undefined;
  isLoadingDetail?: boolean;
  learnableMoves: string[];
  generation?: number;
  copiedSet?: boolean;
  onChange: (updater: (prev: CombatantCalcState) => CombatantCalcState) => void;
  onOpenImport: () => void;
  onCopySet: () => void;
  selectorSlot: React.ReactNode;
}

export const DamageCalcCombatantCard: React.FC<DamageCalcCombatantCardProps> = ({
  sideLabel,
  sideAccent,
  testId,
  datalistId,
  state,
  detail,
  isLoadingDetail,
  learnableMoves,
  generation = 9,
  copiedSet,
  onChange,
  onOpenImport,
  onCopySet,
  selectorSlot,
}) => {
  const accentText = sideAccent === 'cyan' ? 'text-[#38C8E8]' : 'text-amber-300';
  const accentBorder = sideAccent === 'cyan' ? 'border-t-[#38C8E8]' : 'border-t-amber-400';

  const statSystem: StatTrainingSystem = state.statSystem ?? 'ev';
  const isChampions = statSystem === 'champions_sp';
  const limits = getStatSystemLimits(statSystem);
  const effectiveLevel = isChampions ? CHAMPIONS_FIXED_LEVEL : state.level;

  const finalStats = useMemo(() => {
    if (!detail) return null;
    return calculateFinalStats({
      pokemonId: detail.id,
      baseStats: detail.baseStats,
      evs: state.evs,
      ivs: isChampions ? CHAMPIONS_FIXED_IVS : state.ivs,
      nature: state.nature,
      level: effectiveLevel,
      generation,
      statSystem,
    });
  }, [detail, state.evs, state.ivs, state.nature, effectiveLevel, generation, statSystem, isChampions]);

  const totalPoints = getTotalEvs(state.evs);
  const currentHpValue = finalStats
    ? Math.max(1, Math.round((finalStats.hp * Math.max(1, Math.min(100, state.currentHpPercent))) / 100))
    : 0;

  const abilityOptions = useMemo(() => {
    const base = detail?.abilities.map((a) => a.name) ?? [];
    if (state.ability && !base.includes(state.ability)) {
      return [state.ability, ...base];
    }
    return base;
  }, [detail?.abilities, state.ability]);

  const moveOptions = useMemo(() => {
    const set = new Set<string>(learnableMoves);
    for (const mv of state.moves) {
      if (mv) set.add(mv);
    }
    return Array.from(set).sort();
  }, [learnableMoves, state.moves]);

  const handleToggleStatSystem = (nextSystem: StatTrainingSystem) => {
    if (nextSystem === statSystem) return;
    onChange((prev) => {
      if (nextSystem === 'champions_sp') {
        return {
          ...prev,
          statSystem: 'champions_sp',
          level: CHAMPIONS_FIXED_LEVEL,
          evs: convertEvSpreadToChampionsSp(prev.evs),
          ivs: { ...CHAMPIONS_FIXED_IVS },
        };
      }
      const converted = convertChampionsSpSpreadToEv(prev.evs, { fitTraditionalCap: true });
      return {
        ...prev,
        statSystem: 'ev',
        evs: converted.evs,
      };
    });
  };

  const handleEvChange = (key: StatKey, rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    const clamped = Number.isNaN(parsed)
      ? 0
      : Math.max(0, Math.min(limits.maxPerStat, parsed));
    onChange((prev) => ({
      ...prev,
      evs: { ...prev.evs, [key]: clamped },
    }));
  };

  const handleIvChange = (key: StatKey, rawValue: string) => {
    if (isChampions) return;
    const parsed = Number.parseInt(rawValue, 10);
    const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(31, parsed));
    onChange((prev) => ({
      ...prev,
      ivs: { ...prev.ivs, [key]: clamped },
    }));
  };

  const applyQuickSpread = (nature: string, evs: BaseStats) => {
    onChange((prev) => ({
      ...prev,
      nature,
      evs,
      ...(isChampions ? { level: CHAMPIONS_FIXED_LEVEL, ivs: { ...CHAMPIONS_FIXED_IVS } } : {}),
    }));
  };

  const normalizedAbility = state.ability.trim().toLowerCase().replace(/\s+/g, '-');

  return (
    <div
      data-testid={testId}
      className={`rounded-sm bg-[#11151B] border border-[#28313C] border-t-2 ${accentBorder} p-3.5 space-y-3`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] font-mono font-bold uppercase tracking-wider ${accentText}`}>
          {sideLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopySet}
            disabled={!detail}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] text-[10px] font-mono text-[#8793A1] hover:text-[#F0F2F5] disabled:opacity-40 whitespace-nowrap"
          >
            {copiedSet ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            <span>Copiar Set</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[#080A0E] hover:bg-[#1A2029] border border-[#28313C] text-[10px] font-mono ${accentText} whitespace-nowrap`}
          >
            <Upload className="w-3 h-3" />
            <span>Importar Paste</span>
          </button>
        </div>
      </div>

      {/* Selector Slot (Team Strip or Regulation Picker) */}
      {selectorSlot}

      {isLoadingDetail ? (
        <div className="rounded-sm bg-[#080A0E] border border-[#28313C] p-6 text-center text-xs font-mono text-[#8793A1]">
          Carregando dados do Pokémon...
        </div>
      ) : !detail ? (
        <div className="rounded-sm bg-[#080A0E] border border-[#28313C] p-6 text-center text-xs text-[#8793A1]">
          Selecione um Pokémon para configurar atributos e golpes.
        </div>
      ) : (
        <div className="rounded-sm bg-[#080A0E] border border-[#28313C] p-3 space-y-3 text-xs">
          {/* Identity + Level + Tera */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#28313C]/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={getOfficialSpriteUrl(detail.id)}
                alt={formatPokeApiSlugToShowdown(detail.name)}
                className="w-11 h-11 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#F0F2F5] truncate capitalize">
                  {formatPokeApiSlugToShowdown(detail.name)}
                </div>
                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                  {detail.types.map((t) => (
                    <TypeBadge key={t} type={t} size="sm" />
                  ))}
                  {state.isTerastallized && state.teraType && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#38C8E8] ml-1">
                      <Sparkles className="w-3 h-3" />
                      Tera {state.teraType === 'stellar' ? 'Stellar' : getPokemonTypeLabel(state.teraType)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Level + Tera Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <label className="text-[10px] font-mono text-[#8793A1]" htmlFor={`${testId}-level`}>
                  Nv.
                </label>
                {isChampions ? (
                  <span
                    title="Nível fixo em 50 no modo Champions SP"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[#11151B] border border-[#28313C] text-xs font-mono tabular-nums text-[#38C8E8]"
                  >
                    <span>{CHAMPIONS_FIXED_LEVEL}</span>
                    <Lock className="w-2.5 h-2.5 text-[#8793A1]" />
                  </span>
                ) : (
                  <>
                    <input
                      id={`${testId}-level`}
                      type="number"
                      min={1}
                      max={100}
                      value={state.level}
                      onChange={(e) => {
                        const n = Number.parseInt(e.target.value, 10);
                        onChange((prev) => ({
                          ...prev,
                          level: Number.isNaN(n) ? 50 : Math.max(1, Math.min(100, n)),
                        }));
                      }}
                      className="w-12 px-1.5 py-1 rounded-sm bg-[#11151B] border border-[#28313C] text-xs font-mono tabular-nums text-[#F0F2F5] text-center focus:outline-none focus:border-[#38C8E8]"
                    />
                    <button
                      type="button"
                      onClick={() => onChange((prev) => ({ ...prev, level: prev.level === 50 ? 100 : 50 }))}
                      className="px-1.5 py-1 rounded-sm bg-[#11151B] border border-[#28313C] text-[10px] font-mono text-[#8793A1] hover:text-[#F0F2F5] whitespace-nowrap"
                      title="Alternar entre nível 50 (VGC) e 100 (Singles)"
                    >
                      {state.level === 50 ? '100' : '50'}
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1">
                <select
                  aria-label={`Tera Type de ${sideLabel}`}
                  value={state.teraType ?? ''}
                  onChange={(e) => {
                    const val = (e.target.value || null) as TeraType | null;
                    onChange((prev) => ({
                      ...prev,
                      teraType: val,
                      isTerastallized: val ? prev.isTerastallized : false,
                    }));
                  }}
                  className="px-1.5 py-1 rounded-sm bg-[#11151B] border border-[#28313C] text-[11px] font-mono text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
                >
                  <option value="">Tera: —</option>
                  <option value="stellar">Tera Stellar</option>
                  {POKEMON_TYPES.map((type) => (
                    <option key={type} value={type}>
                      Tera {getPokemonTypeLabel(type)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-pressed={state.isTerastallized}
                  disabled={!state.teraType}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      isTerastallized: prev.teraType ? !prev.isTerastallized : false,
                    }))
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm border text-[10px] font-mono font-bold transition-colors whitespace-nowrap disabled:opacity-40 ${
                    state.isTerastallized
                      ? 'bg-[#38C8E8]/20 border-[#38C8E8] text-[#38C8E8]'
                      : 'bg-[#11151B] border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{state.isTerastallized ? 'Tera ON' : 'Tera'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Nature, Ability, Held Item */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#8793A1] mb-1">
                Natureza
              </label>
              <NatureSelect
                value={state.nature}
                onChange={(nature) => onChange((prev) => ({ ...prev, nature }))}
                className="w-full bg-[#11151B] border border-[#28313C] rounded-sm px-2 py-1 text-xs text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#8793A1] mb-1">
                Habilidade
              </label>
              <select
                aria-label={`Habilidade de ${sideLabel}`}
                value={state.ability}
                onChange={(e) => onChange((prev) => ({ ...prev, ability: e.target.value }))}
                className="w-full bg-[#11151B] border border-[#28313C] rounded-sm px-2 py-1 text-xs text-[#F0F2F5] capitalize focus:outline-none focus:border-[#38C8E8]"
              >
                {abilityOptions.map((ab) => (
                  <option key={ab} value={ab}>
                    {ab.replace(/-/g, ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#8793A1] mb-1">
                Item
              </label>
              <input
                type="text"
                aria-label={`Item de ${sideLabel}`}
                list={datalistId}
                value={state.heldItem}
                onChange={(e) => onChange((prev) => ({ ...prev, heldItem: e.target.value }))}
                placeholder="ex: life-orb, choice-band..."
                className="w-full bg-[#11151B] border border-[#28313C] rounded-sm px-2 py-1 text-xs text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
              />
              <datalist id={datalistId}>
                {Array.from(COMPETITIVE_ITEM_SLUGS)
                  .sort()
                  .map((slug) => (
                    <option key={slug} value={slug} />
                  ))}
              </datalist>
            </div>
          </div>

          {/* HP% Slider + Status (+ Supreme Overlord fainted allies) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1">
            <div className="sm:col-span-7 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-[#8793A1] uppercase tracking-wider">HP Atual</span>
                <span className="text-[#F0F2F5] tabular-nums font-semibold">
                  {currentHpValue}/{finalStats?.hp ?? 0} ({state.currentHpPercent}%)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label={`HP atual percentual de ${sideLabel}`}
                  min={1}
                  max={100}
                  value={state.currentHpPercent}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, currentHpPercent: Number(e.target.value) }))
                  }
                  className="w-full accent-[#38C8E8] h-1.5 cursor-pointer"
                />
                <input
                  type="number"
                  aria-label={`HP percentual numérico de ${sideLabel}`}
                  min={1}
                  max={100}
                  value={state.currentHpPercent}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10);
                    onChange((prev) => ({
                      ...prev,
                      currentHpPercent: Number.isNaN(n) ? 100 : Math.max(1, Math.min(100, n)),
                    }));
                  }}
                  className="w-12 px-1 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[11px] font-mono tabular-nums text-center text-[#F0F2F5]"
                />
              </div>
            </div>

            <div className="sm:col-span-5 flex items-end gap-1.5">
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-[#8793A1] mb-1">
                  Status
                </label>
                <select
                  aria-label={`Status de ${sideLabel}`}
                  value={state.status}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, status: e.target.value as NonVolatileStatus }))
                  }
                  className="w-full bg-[#11151B] border border-[#28313C] rounded-sm px-2 py-1 text-xs text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
                >
                  <option value="none">Saudável</option>
                  <option value="burn">Burn (Queimadura)</option>
                  <option value="paralysis">Paralisia</option>
                  <option value="poison">Envenenado</option>
                  <option value="badly-poisoned">Toxic (Veneno grave)</option>
                  <option value="sleep">Dormindo</option>
                  <option value="freeze">Congelado</option>
                </select>
              </div>

              {normalizedAbility === 'supreme-overlord' && (
                <div className="w-20 shrink-0">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-[#8793A1] mb-1">
                    Caídos
                  </label>
                  <select
                    aria-label={`Aliados caídos de ${sideLabel}`}
                    value={state.alliesFainted}
                    onChange={(e) =>
                      onChange((prev) => ({ ...prev, alliesFainted: Number(e.target.value) }))
                    }
                    className="w-full bg-[#11151B] border border-[#28313C] rounded-sm px-1.5 py-1 text-xs font-mono text-[#F0F2F5]"
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* EV / SP / IV / Stage / Final Stat Table */}
          <div className="pt-2.5 border-t border-[#28313C]/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="uppercase tracking-wider text-[#8793A1] font-bold">
                  {isChampions ? 'SP · IV 31 · Estágios' : 'EVs · IVs · Estágios'}
                </span>
                <span
                  className={`tabular-nums font-bold ${
                    totalPoints > limits.maxTotal ? 'text-rose-400' : 'text-[#38C8E8]'
                  }`}
                >
                  {totalPoints}/{limits.maxTotal} {limits.unitPluralLabel}
                </span>
                <div className="inline-flex rounded-sm bg-[#11151B] border border-[#28313C] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggleStatSystem('ev')}
                    className={`px-1.5 py-0.5 rounded-sm text-[9px] font-mono font-bold transition-colors whitespace-nowrap ${
                      !isChampions
                        ? 'bg-[#38C8E8] text-[#080A0E]'
                        : 'text-[#8793A1] hover:text-[#F0F2F5]'
                    }`}
                  >
                    EV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatSystem('champions_sp')}
                    className={`px-1.5 py-0.5 rounded-sm text-[9px] font-mono font-bold transition-colors whitespace-nowrap ${
                      isChampions
                        ? 'bg-[#38C8E8] text-[#080A0E]'
                        : 'text-[#8793A1] hover:text-[#F0F2F5]'
                    }`}
                  >
                    SP
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() =>
                    applyQuickSpread(
                      'Adamant',
                      isChampions
                        ? { ...ZERO_CALC_EVS, hp: 2, attack: 32, speed: 32 }
                        : { ...ZERO_CALC_EVS, hp: 4, attack: 252, speed: 252 }
                    )
                  }
                  className="px-1.5 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]"
                >
                  {isChampions ? '32 Atk' : '252 Atk'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuickSpread(
                      'Modest',
                      isChampions
                        ? { ...ZERO_CALC_EVS, hp: 2, specialAttack: 32, speed: 32 }
                        : { ...ZERO_CALC_EVS, hp: 4, specialAttack: 252, speed: 252 }
                    )
                  }
                  className="px-1.5 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]"
                >
                  {isChampions ? '32 SpA' : '252 SpA'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuickSpread(
                      'Bold',
                      isChampions
                        ? { ...ZERO_CALC_EVS, hp: 32, defense: 32, specialDefense: 2 }
                        : { ...ZERO_CALC_EVS, hp: 252, defense: 252, specialDefense: 4 }
                    )
                  }
                  className="px-1.5 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]"
                >
                  {isChampions ? '32 Def' : '252 Def'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuickSpread(
                      'Calm',
                      isChampions
                        ? { ...ZERO_CALC_EVS, hp: 32, specialDefense: 32, defense: 2 }
                        : { ...ZERO_CALC_EVS, hp: 252, specialDefense: 252, defense: 4 }
                    )
                  }
                  className="px-1.5 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-[#F0F2F5]"
                >
                  {isChampions ? '32 SpD' : '252 SpD'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      evs: { ...ZERO_CALC_EVS },
                      statStages: { ...DEFAULT_CALC_STAGES },
                    }))
                  }
                  className="px-1.5 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-[#8793A1] hover:text-rose-300"
                >
                  Zerar
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead>
                  <tr className="text-[9px] uppercase tracking-wider text-[#8793A1] border-b border-[#28313C]/70">
                    <th className="py-1 text-left font-semibold w-12">Stat</th>
                    <th className="py-1 text-right font-semibold w-10">Base</th>
                    <th className="py-1 text-center font-semibold w-16">
                      {limits.unitLabel}
                    </th>
                    <th className="py-1 text-center font-semibold w-14">IV</th>
                    <th className="py-1 text-right font-semibold w-12">Final</th>
                    <th className="py-1 text-right font-semibold w-16">Estágio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#28313C]/40">
                  {STAT_ROWS.map((row) => {
                    const natMult =
                      row.stageKey !== null ? getNatureMultiplier(state.nature, row.stageKey) : 1;
                    const natIndicator = natMult > 1 ? '+' : natMult < 1 ? '−' : '';
                    const labelColor =
                      natMult > 1
                        ? 'text-emerald-300'
                        : natMult < 1
                          ? 'text-rose-300'
                          : 'text-[#C3CCD6]';
                    const stageVal = row.stageKey ? state.statStages[row.stageKey] : 0;

                    return (
                      <tr key={row.key}>
                        <td className={`py-1 font-bold ${labelColor}`}>
                          {row.shortLabel}
                          {natIndicator && <span className="ml-0.5 text-[10px]">{natIndicator}</span>}
                        </td>
                        <td className="py-1 text-right text-[#8793A1] tabular-nums">
                          {detail.baseStats[row.key]}
                        </td>
                        <td className="py-1 px-1">
                          <input
                            type="number"
                            aria-label={`${row.shortLabel} ${limits.unitLabel} de ${sideLabel}`}
                            min={0}
                            max={limits.maxPerStat}
                            step={isChampions ? 1 : 4}
                            value={state.evs[row.key]}
                            onChange={(e) => handleEvChange(row.key, e.target.value)}
                            className="w-full px-1 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-center tabular-nums text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8]"
                          />
                        </td>
                        <td className="py-1 px-1">
                          {isChampions ? (
                            <div
                              title="IVs fixos em 31 no modo Champions SP"
                              className="w-full px-1 py-0.5 rounded-sm bg-[#11151B]/50 border border-[#28313C]/60 text-center tabular-nums text-[#8793A1] select-none"
                            >
                              {CHAMPIONS_FIXED_IV}
                            </div>
                          ) : (
                            <input
                              type="number"
                              aria-label={`${row.shortLabel} IV de ${sideLabel}`}
                              min={0}
                              max={31}
                              value={state.ivs[row.key]}
                              onChange={(e) => handleIvChange(row.key, e.target.value)}
                              className="w-full px-1 py-0.5 rounded-sm bg-[#11151B] border border-[#28313C] text-center tabular-nums text-[#C3CCD6] focus:outline-none focus:border-[#38C8E8]"
                            />
                          )}
                        </td>
                        <td className="py-1 text-right font-bold text-[#F0F2F5] tabular-nums">
                          {finalStats ? finalStats[row.key] : '—'}
                        </td>
                        <td className="py-1 pl-1.5 text-right">
                          {row.stageKey ? (
                            <select
                              aria-label={`Estágio de ${row.shortLabel} de ${sideLabel}`}
                              value={stageVal}
                              onChange={(e) => {
                                const nextStage = Number(e.target.value);
                                onChange((prev) => ({
                                  ...prev,
                                  statStages: {
                                    ...prev.statStages,
                                    [row.stageKey!]: nextStage,
                                  },
                                }));
                              }}
                              className={`w-full px-1 py-0.5 rounded-sm border text-right tabular-nums focus:outline-none focus:border-[#38C8E8] ${
                                stageVal > 0
                                  ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300'
                                  : stageVal < 0
                                    ? 'bg-rose-950/50 border-rose-700/70 text-rose-300'
                                    : 'bg-[#11151B] border-[#28313C] text-[#8793A1]'
                              }`}
                            >
                              {STAGE_OPTIONS.map((s) => (
                                <option key={s} value={s}>
                                  {s > 0 ? `+${s}` : s}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-[#4B5666] pr-2">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4 Editable Move Slots */}
          <div className="pt-2.5 border-t border-[#28313C]/80 space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#8793A1] font-bold">
              Golpes (4 slots)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((idx) => (
                <select
                  key={idx}
                  aria-label={`Golpe ${idx + 1} de ${sideLabel}`}
                  value={state.moves[idx] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    onChange((prev) => {
                      const next = [...prev.moves];
                      next[idx] = val;
                      return { ...prev, moves: next };
                    });
                  }}
                  className="bg-[#11151B] border border-[#28313C] rounded-sm px-2 py-1 text-xs text-[#F0F2F5] capitalize focus:outline-none focus:border-[#38C8E8]"
                >
                  <option value="">— Vazio —</option>
                  {moveOptions.map((mv) => (
                    <option key={mv} value={mv}>
                      {mv.replace(/-/g, ' ')}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
