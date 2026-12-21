import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Flame,
  Gauge,
  Search,
  Sparkles,
  Swords,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { PvETowerShopMoveOption } from '../../../domain/models/pve';
import {
  EMPTY_TOWER_MOVE_FILTER_STATE,
  TOWER_MOVE_CATEGORY_LABELS,
  TOWER_MOVE_PRIORITY_LABELS,
  TowerMoveCategory,
  TowerMoveFilterSuggestion,
  TowerMovePriorityTag,
  TowerMoveSort,
  TowerMoveTagFilterState,
  applyTowerMoveSuggestion,
  buildTowerMoveFilterSuggestions,
  countActiveTowerMoveFilters,
} from '../../../domain/calculators/towerMoveFilter';
import { POKEMON_TYPES, TYPE_COLORS, getPokemonTypeLabel } from '../../../domain/constants/types';

export interface TowerMoveFilterBarProps {
  moves: ReadonlyArray<PvETowerShopMoveOption>;
  value: TowerMoveTagFilterState;
  onChange: (next: TowerMoveTagFilterState) => void;
  liveText: string;
  onLiveTextChange: (nextText: string) => void;
  sortOrder: TowerMoveSort;
  onSortOrderChange: (nextSort: TowerMoveSort) => void;
}

export const TowerMoveFilterBar: React.FC<TowerMoveFilterBarProps> = ({
  moves,
  value,
  onChange,
  liveText,
  onLiveTextChange,
  sortOrder,
  onSortOrderChange,
}) => {
  const [inputValue, setInputValue] = useState(liveText);
  const [isOpenSuggestions, setIsOpenSuggestions] = useState(false);
  const [isOpenTagPicker, setIsOpenTagPicker] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputValue(liveText);
  }, [liveText]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpenSuggestions(false);
        setIsOpenTagPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const availableTypes = useMemo(() => {
    const present = new Set(moves.map((m) => m.type).filter(Boolean));
    for (const selected of value.types) present.add(selected);
    const list = Array.from(present);
    list.sort((a, b) => {
      const idxA = POKEMON_TYPES.indexOf(a.toLowerCase() as (typeof POKEMON_TYPES)[number]);
      const idxB = POKEMON_TYPES.indexOf(b.toLowerCase() as (typeof POKEMON_TYPES)[number]);
      const rankA = idxA >= 0 ? idxA : 999;
      const rankB = idxB >= 0 ? idxB : 999;
      return rankA - rankB || a.localeCompare(b);
    });
    return list;
  }, [moves, value.types]);

  const hasEvolutionMoves = useMemo(
    () => moves.some((m) => Boolean(m.isEvolutionMove)),
    [moves]
  );

  const suggestions = useMemo(() => {
    if (!inputValue.trim()) return [];
    return buildTowerMoveFilterSuggestions({
      query: inputValue,
      state: value,
      moves,
      maxResults: 10,
    });
  }, [inputValue, value, moves]);

  const activeCount = countActiveTowerMoveFilters(value, inputValue);
  const hasAnyActive = activeCount > 0 || sortOrder !== 'recommended';

  const handleInputChange = (nextVal: string) => {
    setInputValue(nextVal);
    onLiveTextChange(nextVal);
    setIsOpenSuggestions(nextVal.trim().length > 0);
    setSelectedIndex(0);
  };

  const handleApplySuggestion = (suggestion: TowerMoveFilterSuggestion) => {
    const nextState = applyTowerMoveSuggestion(value, suggestion);
    onChange(nextState);
    setInputValue('');
    onLiveTextChange('');
    setIsOpenSuggestions(false);
    setSelectedIndex(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isOpenSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = suggestions[selectedIndex];
        if (chosen) handleApplySuggestion(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpenSuggestions(false);
        return;
      }
    }

    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();
      if (suggestions.length > 0) {
        handleApplySuggestion(suggestions[0]);
      } else {
        const clean = inputValue.trim();
        handleApplySuggestion({
          id: `name:${clean}`,
          kind: 'name',
          value: clean,
          label: clean,
          subtitle: 'Nome do golpe',
          score: 100,
        });
      }
    }
  };

  const handleClearAll = () => {
    setInputValue('');
    onLiveTextChange('');
    onChange(EMPTY_TOWER_MOVE_FILTER_STATE);
    onSortOrderChange('recommended');
    setIsOpenSuggestions(false);
    inputRef.current?.focus();
  };

  const toggleType = (type: string) => {
    const exists = value.types.includes(type);
    onChange({
      ...value,
      types: exists ? value.types.filter((t) => t !== type) : [...value.types, type],
    });
  };

  const toggleCategory = (cat: TowerMoveCategory) => {
    const exists = value.categories.includes(cat);
    onChange({
      ...value,
      categories: exists
        ? value.categories.filter((c) => c !== cat)
        : [...value.categories, cat],
    });
  };

  const togglePriority = (prio: TowerMovePriorityTag) => {
    const exists = value.priorities.includes(prio);
    onChange({
      ...value,
      priorities: exists
        ? value.priorities.filter((p) => p !== prio)
        : [...value.priorities, prio],
    });
  };

  const hasActiveTags =
    value.types.length > 0 ||
    value.categories.length > 0 ||
    value.priorities.length > 0 ||
    value.minPower !== null ||
    value.minAccuracy !== null ||
    value.onlyEvolutionMove ||
    value.nameTerms.length > 0;

  return (
    <div
      ref={containerRef}
      className="relative w-full space-y-2"
      aria-label="Filtro de golpes por tags"
    >
      {/* Barra principal (mesmo padrão visual da barra unificada do Team Builder) */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] flex items-center bg-[#080A0E] border border-[#28313C] rounded-sm focus-within:border-[#38C8E8] transition-colors">
          <div className="pl-3 pr-2 text-[#8793A1] flex items-center pointer-events-none">
            <Search className="w-3.5 h-3.5 text-[#38C8E8]" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => {
              if (inputValue.trim()) setIsOpenSuggestions(true);
            }}
            onKeyDown={handleKeyDown}
            data-testid="tower-move-search-input"
            placeholder="Buscar golpe por nome, tipo (Fogo), categoria ou prioridade..."
            className="w-full bg-transparent py-2 pr-2 text-xs text-[#F0F2F5] placeholder-[#8793A1]/75 focus:outline-none"
          />

          {inputValue && (
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                onLiveTextChange('');
                setIsOpenSuggestions(false);
                inputRef.current?.focus();
              }}
              className="p-1 mr-1 text-[#8793A1] hover:text-[#F0F2F5] rounded-sm hover:bg-[#1A2029] transition-colors cursor-pointer"
              title="Limpar texto digitado"
              aria-label="Limpar busca de golpe"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          aria-expanded={isOpenTagPicker}
          data-testid="tower-move-tags-btn"
          onClick={() => {
            setIsOpenTagPicker((prev) => !prev);
            setIsOpenSuggestions(false);
          }}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-sm text-xs font-mono font-semibold border transition-colors shrink-0 cursor-pointer ${
            isOpenTagPicker
              ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8]'
              : 'bg-[#1A2029] hover:bg-[#28313C] text-[#F0F2F5] border-[#28313C] hover:border-[#38C8E8]/50'
          }`}
          title="Abrir catálogo visual de tags de golpes"
        >
          <Tag className="w-3.5 h-3.5" />
          <span>Tags</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpenTagPicker ? 'rotate-180' : ''
            }`}
          />
        </button>

        <select
          aria-label="Ordenar golpes da Torre"
          value={sortOrder}
          onChange={(e) => onSortOrderChange(e.target.value as TowerMoveSort)}
          className="px-2.5 py-2 rounded-sm bg-[#080A0E] border border-[#28313C] text-xs text-[#F0F2F5] focus:outline-none focus:border-[#38C8E8] shrink-0 cursor-pointer"
        >
          <option value="recommended">Recomendados</option>
          <option value="name">Nome (A-Z)</option>
          <option value="power-desc">Maior Poder</option>
          <option value="accuracy-desc">Maior Precisão</option>
          <option value="type">Por Tipo</option>
        </select>

        {hasAnyActive && (
          <button
            type="button"
            data-testid="tower-move-clear-btn"
            onClick={handleClearAll}
            className="px-2.5 py-2 rounded-sm text-xs font-mono font-semibold bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/70 hover:border-rose-500 transition-colors shrink-0 cursor-pointer"
            title="Limpar todos os filtros de golpes"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Dropdown de sugestões inteligentes ao digitar */}
      {isOpenSuggestions && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-10 z-40 mt-1 max-h-64 overflow-y-auto rounded-sm bg-[#11151B] border border-[#28313C] shadow-2xl p-1.5 space-y-1">
          <div className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8793A1] flex items-center justify-between border-b border-[#28313C] mb-1">
            <span>Sugestões de filtro</span>
            <span className="text-[9px] lowercase font-normal text-[#8793A1]">
              ↑↓ navegar • Enter aplicar tag
            </span>
          </div>

          {suggestions.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => handleApplySuggestion(item)}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-sm text-left text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#38C8E8] text-[#080A0E]'
                    : 'text-[#F0F2F5] hover:bg-[#1A2029]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] font-semibold uppercase tracking-wider ${
                      isSelected
                        ? 'bg-[#080A0E]/20 text-[#080A0E]'
                        : item.kind === 'type'
                          ? 'bg-amber-500/15 text-amber-300'
                          : item.kind === 'category'
                            ? 'bg-sky-500/15 text-sky-300'
                            : item.kind === 'priority'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : item.kind === 'power' || item.kind === 'accuracy'
                                ? 'bg-orange-500/15 text-orange-300'
                                : 'bg-[#1A2029] text-[#8793A1]'
                    }`}
                  >
                    {item.kind === 'type'
                      ? 'Tipo'
                      : item.kind === 'category'
                        ? 'Cat'
                        : item.kind === 'priority'
                          ? 'Prio'
                          : item.kind === 'power'
                            ? 'Poder'
                            : item.kind === 'accuracy'
                              ? 'Prec'
                              : item.kind === 'evolution'
                                ? 'Evo'
                                : 'Golpe'}
                  </span>
                  <span className="font-medium truncate">{item.label}</span>
                </div>
                <span
                  className={`font-mono text-[10px] ml-2 shrink-0 ${
                    isSelected ? 'text-[#080A0E]/80' : 'text-[#8793A1]'
                  }`}
                >
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Catálogo visual de Tags (mesmo estilo do Team Builder) */}
      {isOpenTagPicker && (
        <div
          data-testid="tower-move-tag-picker"
          className="rounded-sm bg-[#11151B] border border-[#28313C] shadow-xl p-3 space-y-3"
        >
          {/* Categorias */}
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#8793A1] mb-1.5">
              <Swords className="w-3.5 h-3.5 text-[#38C8E8]" />
              <span>Categoria do Golpe</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['Physical', 'Special', 'Status'] as TowerMoveCategory[]).map((cat) => {
                const isSelected = value.categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                        : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                    }`}
                  >
                    <span>{TOWER_MOVE_CATEGORY_LABELS[cat]}</span>
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tipos */}
          <div className="pt-2.5 border-t border-[#28313C]">
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#8793A1] mb-1.5">
              <Zap className="w-3.5 h-3.5 text-[#38C8E8]" />
              <span>Tipos de Golpe</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableTypes.map((type) => {
                const isSelected = value.types.includes(type);
                const colorClass = TYPE_COLORS[type.toLowerCase()] ?? 'bg-[#1A2029] text-[#F0F2F5]';
                const bgOnly = colorClass.split(' ')[0];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleType(type)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                        : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-none shrink-0 ${bgOnly}`} />
                    <span>{getPokemonTypeLabel(type)}</span>
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prioridade, Poder e Precisão */}
          <div className="pt-2.5 border-t border-[#28313C]">
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold text-[#8793A1] mb-1.5">
              <Gauge className="w-3.5 h-3.5 text-[#38C8E8]" />
              <span>Prioridade, Poder & Confiabilidade</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['positive', 'neutral', 'negative'] as TowerMovePriorityTag[]).map((prio) => {
                const isSelected = value.priorities.includes(prio);
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => togglePriority(prio)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-mono font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                        : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                    }`}
                  >
                    <span>{TOWER_MOVE_PRIORITY_LABELS[prio]}</span>
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, minPower: value.minPower === 80 ? null : 80 })
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  value.minPower === 80
                    ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                    : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                }`}
              >
                <span>Poder &gt;= 80</span>
                {value.minPower === 80 && <Check className="w-3 h-3" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, minPower: value.minPower === 100 ? null : 100 })
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  value.minPower === 100
                    ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                    : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                }`}
              >
                <span>Poder &gt;= 100</span>
                {value.minPower === 100 && <Check className="w-3 h-3" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, minAccuracy: value.minAccuracy === 100 ? null : 100 })
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-mono font-medium border transition-colors cursor-pointer ${
                  value.minAccuracy === 100
                    ? 'bg-[#38C8E8] text-[#080A0E] border-[#38C8E8] font-semibold'
                    : 'bg-[#080A0E] hover:bg-[#1A2029] text-[#F0F2F5] border-[#28313C]'
                }`}
              >
                <span>Precisão 100%</span>
                {value.minAccuracy === 100 && <Check className="w-3 h-3" />}
              </button>

              {hasEvolutionMoves && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...value, onlyEvolutionMove: !value.onlyEvolutionMove })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-mono font-medium border transition-colors cursor-pointer ${
                    value.onlyEvolutionMove
                      ? 'bg-emerald-400 text-[#080A0E] border-emerald-400 font-semibold'
                      : 'bg-[#080A0E] hover:bg-[#1A2029] text-emerald-300 border-[#28313C]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Da evolução</span>
                  {value.onlyEvolutionMove && <Check className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chips de tags ativas */}
      {hasActiveTags && (
        <div
          data-testid="tower-move-active-tags"
          className="flex flex-wrap items-center gap-1.5 pt-0.5"
        >
          {value.types.map((type) => {
            const label = getPokemonTypeLabel(type);
            const colorClass = TYPE_COLORS[type.toLowerCase()] ?? 'bg-amber-600 text-white';
            const bgOnly = colorClass.split(' ')[0];
            return (
              <span
                key={`mv-type-${type}`}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-amber-950/50 text-amber-200 border border-amber-700/70"
              >
                <span className={`w-2 h-2 rounded-none shrink-0 ${bgOnly}`} />
                <span>Tipo: {label}</span>
                <button
                  type="button"
                  onClick={() => toggleType(type)}
                  className="p-0.5 hover:bg-amber-800/60 rounded-sm text-amber-300 hover:text-white transition-colors cursor-pointer"
                  aria-label={`Remover tipo ${label}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}

          {value.categories.map((cat) => (
            <span
              key={`mv-cat-${cat}`}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-sky-950/50 text-sky-200 border border-sky-700/70"
            >
              <Swords className="w-3 h-3 text-sky-400 shrink-0" />
              <span>Cat: {TOWER_MOVE_CATEGORY_LABELS[cat]}</span>
              <button
                type="button"
                onClick={() => toggleCategory(cat)}
                className="p-0.5 hover:bg-sky-800/60 rounded-sm text-sky-300 hover:text-white transition-colors cursor-pointer"
                aria-label={`Remover categoria ${TOWER_MOVE_CATEGORY_LABELS[cat]}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}

          {value.priorities.map((prio) => (
            <span
              key={`mv-prio-${prio}`}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-emerald-950/50 text-emerald-200 border border-emerald-700/70"
            >
              <Gauge className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>{TOWER_MOVE_PRIORITY_LABELS[prio]}</span>
              <button
                type="button"
                onClick={() => togglePriority(prio)}
                className="p-0.5 hover:bg-emerald-800/60 rounded-sm text-emerald-300 hover:text-white transition-colors cursor-pointer"
                aria-label={`Remover ${TOWER_MOVE_PRIORITY_LABELS[prio]}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}

          {value.minPower !== null && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-orange-950/50 text-orange-200 border border-orange-700/70">
              <Flame className="w-3 h-3 text-orange-400 shrink-0" />
              <span>Poder &gt;= {value.minPower}</span>
              <button
                type="button"
                onClick={() => onChange({ ...value, minPower: null })}
                className="p-0.5 hover:bg-orange-800/60 rounded-sm text-orange-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Remover filtro de poder"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {value.minAccuracy !== null && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-[#080A0E] text-[#38C8E8] border border-[#38C8E8]/50">
              <span>Precisão &gt;= {value.minAccuracy}%</span>
              <button
                type="button"
                onClick={() => onChange({ ...value, minAccuracy: null })}
                className="p-0.5 hover:bg-[#1A2029] rounded-sm text-[#38C8E8] hover:text-white transition-colors cursor-pointer"
                aria-label="Remover filtro de precisão"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {value.onlyEvolutionMove && (
            <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-emerald-950/50 text-emerald-200 border border-emerald-700/70">
              <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Golpes da evolução</span>
              <button
                type="button"
                onClick={() => onChange({ ...value, onlyEvolutionMove: false })}
                className="p-0.5 hover:bg-emerald-800/60 rounded-sm text-emerald-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Remover filtro de golpe da evolução"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {value.nameTerms.map((term) => (
            <span
              key={`mv-name-${term}`}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-mono font-medium bg-[#1A2029] text-[#F0F2F5] border border-[#28313C]"
            >
              <Search className="w-3 h-3 text-[#8793A1] shrink-0" />
              <span>Golpe: {term}</span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    nameTerms: value.nameTerms.filter((t) => t !== term),
                  })
                }
                className="p-0.5 hover:bg-[#28313C] rounded-sm text-[#8793A1] hover:text-white transition-colors cursor-pointer"
                aria-label={`Remover tag ${term}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
