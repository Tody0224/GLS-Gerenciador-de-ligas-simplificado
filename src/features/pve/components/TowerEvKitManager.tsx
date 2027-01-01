import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, RotateCcw, Search, SlidersHorizontal, Sparkles, Users, X } from 'lucide-react';
import { PvEEvKitId, PvEFormat, PvERoguelikeMemberPreview, PvEStatKey, PvEStatMap } from '../../../domain/models/pve';
import {
  filterTowerNatures,
  getPvESpriteCandidates,
  resolveEvKitDisplay,
  TOWER_EV_KIT_GROUPS,
  TOWER_NATURE_LIST,
  TOWER_NATURE_STAT_ORDER,
} from '../../../domain/pveRules';

const MAX_SINGLE_SP = 32;
const MAX_TOTAL_SP = 66;

interface TowerEvKitManagerProps {
  party: PvERoguelikeMemberPreview[];
  format: PvEFormat;
  mutatingRun?: boolean;
  selectedPartyIndex?: number;
  onSelectPartyIndex?: (partyIndex: number) => void;
  hideInlinePartySelector?: boolean;
  onOpenTeamDrawer?: () => void;
  onChangeEvKit?: (
    partyIndex: number,
    evKitId: PvEEvKitId
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onChangeSp?: (
    partyIndex: number,
    spMap: PvEStatMap
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onChangeNature?: (
    partyIndex: number,
    nature: string
  ) => Promise<{ ok: boolean; error?: string } | void>;
}

const STAT_LABEL_SHORT: Record<Exclude<PvEStatKey, 'hp'>, string> = {
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

const STAT_COLUMNS: Array<{ key: PvEStatKey; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
];

function computeLiveSpStats(
  baseStats: PvEStatMap | undefined,
  spMap: PvEStatMap,
  naturePlus: Exclude<PvEStatKey, 'hp'> | null | undefined,
  natureMinus: Exclude<PvEStatKey, 'hp'> | null | undefined,
  speciesId?: string
): PvEStatMap | null {
  if (!baseStats) return null;
  const isShedinja = speciesId === 'shedinja' || baseStats.hp === 1;
  const hp = isShedinja ? 1 : baseStats.hp + 75 + spMap.hp;
  const calcOther = (key: Exclude<PvEStatKey, 'hp'>) => {
    const raw = baseStats[key] + 20 + spMap[key];
    if (naturePlus === key) return Math.floor((raw * 11) / 10);
    if (natureMinus === key) return Math.floor((raw * 9) / 10);
    return raw;
  };
  return {
    hp,
    atk: calcOther('atk'),
    def: calcOther('def'),
    spa: calcOther('spa'),
    spd: calcOther('spd'),
    spe: calcOther('spe'),
  };
}

function formatSpSpreadSummary(spMap: PvEStatMap): string {
  const parts: string[] = [];
  for (const { key, label } of STAT_COLUMNS) {
    if (spMap[key] > 0) parts.push(`${spMap[key]} ${label}`);
  }
  return parts.join(' / ') || '0 HP';
}

const EvPartySprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
}> = ({ dexNum, species, spriteId }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, spriteId, species]);

  const url = candidates[step] ?? null;

  return (
    <div className="w-11 h-11 shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5">
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-[10px] font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

export const TowerEvKitManager: React.FC<TowerEvKitManagerProps> = ({
  party,
  mutatingRun = false,
  selectedPartyIndex,
  onSelectPartyIndex,
  hideInlinePartySelector = false,
  onOpenTeamDrawer,
  onChangeEvKit,
  onChangeSp,
  onChangeNature,
}) => {
  const [internalPartyIdx, setInternalPartyIdx] = useState(0);
  const activePartyIdx =
    typeof selectedPartyIndex === 'number' ? selectedPartyIndex : internalPartyIdx;
  const setActivePartyIdx = (nextIdx: number) => {
    if (onSelectPartyIndex) {
      onSelectPartyIndex(nextIdx);
    } else {
      setInternalPartyIdx(nextIdx);
    }
  };

  const [natureQuery, setNatureQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statDeltas, setStatDeltas] = useState<Partial<Record<PvEStatKey, number>>>({});
  const prevStatsRef = useRef<{ memberKey: string; stats: PvEStatMap } | null>(null);

  const trimmedNatureQuery = natureQuery.trim();
  const filteredNatures = useMemo(
    () => filterTowerNatures(trimmedNatureQuery),
    [trimmedNatureQuery]
  );

  useEffect(() => {
    if (activePartyIdx >= party.length && party.length > 0) {
      setActivePartyIdx(0);
    }
  }, [party.length, activePartyIdx]);

  const safeIdx = Math.max(0, Math.min(Math.max(0, party.length - 1), activePartyIdx));
  const selectedMon = party[safeIdx];
  const memberStatKey = selectedMon ? `${safeIdx}:${selectedMon.lineId}:${selectedMon.species}` : '';

  const savedSpMap: PvEStatMap = useMemo(
    () => ({
      hp: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.hp ?? 0)),
      atk: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.atk ?? 0)),
      def: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.def ?? 0)),
      spa: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.spa ?? 0)),
      spd: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.spd ?? 0)),
      spe: Math.max(0, Math.min(MAX_SINGLE_SP, selectedMon?.evsMap?.spe ?? 0)),
    }),
    [
      selectedMon?.evsMap?.hp,
      selectedMon?.evsMap?.atk,
      selectedMon?.evsMap?.def,
      selectedMon?.evsMap?.spa,
      selectedMon?.evsMap?.spd,
      selectedMon?.evsMap?.spe,
    ]
  );

  const [draftSp, setDraftSp] = useState<PvEStatMap>(savedSpMap);

  useEffect(() => {
    setDraftSp(savedSpMap);
    setErrorMessage(null);
  }, [memberStatKey, savedSpMap]);

  const isSpDirty = STAT_COLUMNS.some(({ key }) => draftSp[key] !== savedSpMap[key]);
  const draftTotalSp =
    draftSp.hp + draftSp.atk + draftSp.def + draftSp.spa + draftSp.spd + draftSp.spe;

  const displayedStats = useMemo(() => {
    if (!selectedMon) return null;
    if (!isSpDirty && selectedMon.stats) return selectedMon.stats;
    return (
      computeLiveSpStats(
        selectedMon.baseStats,
        draftSp,
        selectedMon.naturePlus,
        selectedMon.natureMinus,
        selectedMon.speciesId
      ) ??
      selectedMon.stats ??
      null
    );
  }, [selectedMon, isSpDirty, draftSp]);

  const displayedMegaStats = useMemo(() => {
    if (!selectedMon?.megaForm) return null;
    if (!isSpDirty) return selectedMon.megaForm.stats;
    return (
      computeLiveSpStats(
        selectedMon.megaForm.baseStats,
        draftSp,
        selectedMon.naturePlus,
        selectedMon.natureMinus
      ) ?? selectedMon.megaForm.stats
    );
  }, [selectedMon, isSpDirty, draftSp]);

  useEffect(() => {
    if (!selectedMon?.stats) {
      prevStatsRef.current = null;
      setStatDeltas({});
      return;
    }
    const prev = prevStatsRef.current;
    if (prev && prev.memberKey === memberStatKey) {
      const nextDeltas: Partial<Record<PvEStatKey, number>> = {};
      let changed = false;
      for (const { key } of STAT_COLUMNS) {
        const diff = selectedMon.stats[key] - prev.stats[key];
        if (diff !== 0) {
          nextDeltas[key] = diff;
          changed = true;
        }
      }
      if (changed) {
        setStatDeltas(nextDeltas);
      }
    } else {
      setStatDeltas({});
    }
    prevStatsRef.current = { memberKey: memberStatKey, stats: { ...selectedMon.stats } };
  }, [memberStatKey, selectedMon?.stats]);

  if (!party || party.length === 0 || !selectedMon) {
    return <p className="text-xs text-[#8793A1]">Sem Pokémon na equipe.</p>;
  }

  const activeKit = resolveEvKitDisplay(selectedMon);
  const isCustomSpread = selectedMon.evKitLabel === 'Personalizado';
  const level = 50;

  const handleDraftSpChange = (stat: PvEStatKey, rawVal: number) => {
    const clean = Math.max(0, Math.min(MAX_SINGLE_SP, Math.floor(Number(rawVal) || 0)));
    setDraftSp((prev) => {
      const othersTotal = draftTotalSp - prev[stat];
      const maxAllowed = Math.min(MAX_SINGLE_SP, Math.max(0, MAX_TOTAL_SP - othersTotal));
      return {
        ...prev,
        [stat]: Math.min(clean, maxAllowed),
      };
    });
  };

  const handleCommitSp = async (nextSp: PvEStatMap) => {
    if (!onChangeSp) return;
    setErrorMessage(null);
    const res = await onChangeSp(safeIdx, nextSp);
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setErrorMessage(res.error || 'Não foi possível ajustar os SPs.');
    }
  };

  const handleApplyKit = async (evKitId: PvEEvKitId) => {
    if (!onChangeEvKit || (!isCustomSpread && !isSpDirty && evKitId === activeKit.id)) return;
    setErrorMessage(null);
    const res = await onChangeEvKit(safeIdx, evKitId);
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setErrorMessage(res.error || 'Não foi possível alterar o kit de SP.');
    }
  };

  const handleApplyNature = async (natureName: string) => {
    if (!onChangeNature || natureName === selectedMon.nature) return;
    setErrorMessage(null);
    const res = await onChangeNature(safeIdx, natureName);
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setErrorMessage(res.error || 'Não foi possível alterar a natureza.');
    }
  };

  return (
    <div className="space-y-4" data-testid="tower-ev-kit-manager">
      {errorMessage && (
        <div className="rounded border border-red-500/45 bg-red-500/10 px-3 py-2 flex items-center justify-between gap-2 text-xs text-red-200">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Fechar erro"
            className="text-current opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!hideInlinePartySelector && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
            Escolha o Pokémon da equipe
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {party.map((mon, idx) => {
              const kit = resolveEvKitDisplay(mon);
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={`${mon.lineId}-ev-tab-${idx}`}
                  type="button"
                  data-testid={`ev-tab-member-${idx}`}
                  onClick={() => {
                    setActivePartyIdx(idx);
                    setErrorMessage(null);
                  }}
                  className={`rounded border px-3 py-2 text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'border-[#38C8E8] bg-[#111D2B]'
                      : 'border-[#222B36] bg-[#0B0E14] hover:border-[#3A4859]'
                  }`}
                >
                  <EvPartySprite
                    dexNum={mon.dexNum}
                    species={mon.species}
                    spriteId={mon.spriteId}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F0F2F5] truncate">
                        {mon.species}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono leading-none shrink-0 ${kit.badgeClass}`}
                      >
                        {kit.label}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#8793A1] truncate">
                      {mon.nature ? `${mon.nature} · ` : ''}
                      {mon.evs || kit.evs}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Painel do Pokémon selecionado + SPs + Kits + Natureza */}
      <div className="rounded border border-[#28313C] bg-[#0B0E14] p-4 space-y-4">
        <div
          className="sticky top-[66px] z-10 rounded border border-[#2A3747] bg-[#0D131D] px-3.5 py-3 space-y-3 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
          data-testid="ev-tab-stats-panel"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <EvPartySprite
                dexNum={selectedMon.dexNum}
                species={selectedMon.species}
                spriteId={selectedMon.spriteId}
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] text-[#38C8E8]">#{safeIdx + 1}</span>
                  <h3 className="text-sm font-bold text-[#F0F2F5]">{selectedMon.species}</h3>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono leading-none ${activeKit.badgeClass}`}
                    data-testid="ev-tab-selected-label"
                  >
                    {activeKit.label}
                  </span>
                  <span className="text-[10px] font-mono text-[#8793A1] inline-flex items-center gap-1">
                    Nv.{level} · IVs 31
                    <Lock className="w-2.5 h-2.5 text-[#6E7C8C]" />
                  </span>
                  {hideInlinePartySelector && onOpenTeamDrawer && (
                    <button
                      type="button"
                      onClick={onOpenTeamDrawer}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#28313C] bg-[#111722] hover:border-[#38C8E8]/70 text-[10px] font-mono text-[#C3CCD6] hover:text-[#38C8E8] transition-colors cursor-pointer"
                    >
                      <Users className="w-3 h-3" />
                      <span>Trocar</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono">
                  <span className="text-[#8793A1]">
                    Natureza:{' '}
                    <strong className="text-[#E6ECF3] font-medium" data-testid="ev-tab-selected-nature">
                      {selectedMon.nature || '—'}
                    </strong>
                    {selectedMon.naturePlus && selectedMon.natureMinus ? (
                      <span className="ml-1 text-[10px]">
                        (<span className="text-emerald-300">+{STAT_LABEL_SHORT[selectedMon.naturePlus]}</span>
                        <span className="text-[#5C6877]"> / </span>
                        <span className="text-rose-300">-{STAT_LABEL_SHORT[selectedMon.natureMinus]}</span>)
                      </span>
                    ) : (
                      <span className="ml-1 text-[10px] text-[#6E7C8C]">(Neutra)</span>
                    )}
                  </span>
                  <span className="text-[#38C8E8]" data-testid="ev-tab-selected-evs">
                    SP: {isSpDirty ? formatSpSpreadSummary(draftSp) : selectedMon.evs || activeKit.evs}
                  </span>
                  {displayedStats && displayedStats.hp > 1 && displayedStats.hp % 2 === 0 && (
                    <span className="px-1.5 py-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 text-[10px] font-mono text-emerald-300">
                      HP par ({displayedStats.hp})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {displayedStats && (
              <div className="space-y-1 shrink-0">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#7E8C9B]">
                  <span>Status em batalha (Nv.{level})</span>
                  {typeof selectedMon.bst === 'number' && <span>BST {selectedMon.bst}</span>}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {STAT_COLUMNS.map(({ key, label }) => {
                    const isPlus = selectedMon.naturePlus === key;
                    const isMinus = selectedMon.natureMinus === key;
                    const spVal = draftSp[key];
                    const baseVal = selectedMon.baseStats?.[key];
                    const finalVal = displayedStats[key];
                    const delta = isSpDirty ? 0 : (statDeltas[key] ?? 0);
                    return (
                      <div
                        key={key}
                        data-testid={`ev-stat-box-${key}`}
                        className={`rounded border px-2 py-1 text-center min-w-[52px] transition-colors ${
                          isPlus
                            ? 'bg-emerald-500/10 border-emerald-400/55'
                            : isMinus
                              ? 'bg-rose-500/10 border-rose-400/50'
                              : 'bg-[#111722] border-[#1E2633]'
                        }`}
                        title={
                          baseVal !== undefined
                            ? `${label} (Nv.${level}): ${finalVal} · Base ${baseVal} · ${spVal} SP · 31 IV`
                            : `${label} (Nv.${level}): ${finalVal} · ${spVal} SP · 31 IV`
                        }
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
                        <div
                          data-testid={`ev-stat-value-${key}`}
                          className={`text-xs font-mono font-bold tabular-nums mt-0.5 leading-tight ${
                            isPlus
                              ? 'text-emerald-200'
                              : isMinus
                                ? 'text-rose-200'
                                : 'text-[#F0F2F5]'
                          }`}
                        >
                          {finalVal}
                        </div>
                        {delta !== 0 ? (
                          <div
                            data-testid={`ev-stat-delta-${key}`}
                            className={`text-[9px] font-mono tabular-nums leading-none mt-0.5 ${
                              delta > 0 ? 'text-[#38C8E8]' : 'text-[#8793A1]'
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </div>
                        ) : (
                          <div
                            className={`text-[9px] font-mono tabular-nums leading-none mt-0.5 ${
                              spVal > 0 ? 'text-[#38C8E8]' : 'text-[#4B5868]'
                            }`}
                          >
                            {spVal} SP
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {selectedMon.megaForm && displayedMegaStats && (
            <div
              className="border-t border-[#1E2735] pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              data-testid="ev-tab-mega-stats"
            >
              <div className="flex items-center gap-2 text-[10px] font-mono text-fuchsia-200">
                <span className="px-1.5 py-0.5 rounded border border-fuchsia-400/45 bg-fuchsia-500/15 font-semibold uppercase">
                  Mega
                </span>
                <span className="font-semibold">{selectedMon.megaForm.species}</span>
                <span className="text-[#8793A1]">
                  · {selectedMon.megaForm.ability} · BST {selectedMon.megaForm.bst}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 shrink-0">
                {STAT_COLUMNS.map(({ key, label }) => {
                  const isPlus = selectedMon.naturePlus === key;
                  const isMinus = selectedMon.natureMinus === key;
                  const megaVal = displayedMegaStats[key];
                  return (
                    <div
                      key={`mega-${key}`}
                      className="rounded bg-[#161224] border border-fuchsia-500/30 px-1.5 py-0.5 text-center min-w-[52px]"
                      title={`Mega ${label} (Nv.${level}): ${megaVal} · Base ${selectedMon.megaForm!.baseStats[key]}`}
                    >
                      <div className="text-[8.5px] font-mono uppercase text-fuchsia-300/80 leading-none">
                        {label}
                      </div>
                      <div
                        className={`text-[11px] font-mono font-bold tabular-nums leading-tight ${
                          isPlus
                            ? 'text-emerald-200'
                            : isMinus
                              ? 'text-rose-200'
                              : 'text-fuchsia-100'
                        }`}
                      >
                        {megaVal}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Ajuste manual de SP (0–32, teto 66 SP) */}
        {onChangeSp && (
          <div className="space-y-2.5 border-b border-[#1D2430] pb-4" data-testid="tower-sp-sliders">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#38C8E8]" />
                <span>Distribuição de SP (0–32)</span>
                <span className="text-[#38C8E8] font-semibold tabular-nums">
                  {draftTotalSp} / {MAX_TOTAL_SP} SP
                </span>
                <span className="text-[#6E7C8C] tabular-nums">
                  ({Math.max(0, MAX_TOTAL_SP - draftTotalSp)} rest.)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={mutatingRun || draftTotalSp === 0}
                  onClick={() =>
                    setDraftSp({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 })
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#28313C] bg-[#0E131B] hover:border-[#3A4859] text-[11px] font-mono text-[#8793A1] hover:text-[#F0F2F5] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Zerar</span>
                </button>
                <button
                  type="button"
                  disabled={mutatingRun || !isSpDirty}
                  data-testid="tower-apply-sp-btn"
                  onClick={() => void handleCommitSp(draftSp)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#38C8E8] hover:bg-[#58d2ee] text-[11px] font-mono font-bold text-[#080A0E] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <Check className="w-3 h-3" />
                  <span>Aplicar SP</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2">
              {STAT_COLUMNS.map(({ key, label }) => {
                const isPlus = selectedMon.naturePlus === key;
                const isMinus = selectedMon.natureMinus === key;
                const val = draftSp[key];
                const finalVal = displayedStats?.[key] ?? '—';
                return (
                  <div key={`sp-row-${key}`} className="flex items-center gap-2.5">
                    <span
                      className={`w-10 text-[11px] font-mono font-semibold uppercase shrink-0 ${
                        isPlus
                          ? 'text-emerald-300'
                          : isMinus
                            ? 'text-rose-300'
                            : 'text-[#C3CCD6]'
                      }`}
                    >
                      {label}
                      {isPlus ? '+' : isMinus ? '-' : ''}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={MAX_SINGLE_SP}
                      step={1}
                      value={val}
                      disabled={mutatingRun}
                      aria-label={`${label} SP`}
                      onChange={(e) => handleDraftSpChange(key, Number(e.target.value))}
                      className="flex-1 h-1.5 accent-[#38C8E8] bg-[#1A222D] rounded-lg cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0}
                      max={MAX_SINGLE_SP}
                      value={val}
                      disabled={mutatingRun}
                      aria-label={`Valor de ${label} SP`}
                      onChange={(e) => handleDraftSpChange(key, Number(e.target.value))}
                      className="w-12 px-1.5 py-1 rounded bg-[#080B10] border border-[#28313C] text-xs font-mono text-right text-[#F0F2F5] tabular-nums focus:outline-none focus:border-[#38C8E8]"
                    />
                    <span className="w-9 text-right text-xs font-mono font-bold tabular-nums text-[#8793A1]">
                      {finalVal}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Kits prontos de SP */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
              <span>Kits rápidos de SP (66 SP · gratuito)</span>
            </span>
            <span className="text-[10px] normal-case text-emerald-300/90">
              HP ajustado para valor par nos kits
            </span>
          </div>

          <div className="space-y-3">
            {TOWER_EV_KIT_GROUPS.map((group) => (
              <div key={group.id} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${group.accentDotClass}`} />
                  <span className={`text-[11px] font-mono font-semibold uppercase tracking-[0.05em] ${group.headerTextClass}`}>
                    {group.title}
                  </span>
                </div>
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${
                    group.kits.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
                  } gap-2`}
                >
                  {group.kits.map((kit) => {
                    const isCurrent = !isCustomSpread && !isSpDirty && kit.id === activeKit.id;
                    return (
                      <button
                        key={kit.id}
                        type="button"
                        disabled={mutatingRun || isCurrent || !onChangeEvKit}
                        data-testid={`ev-tab-kit-${kit.id}`}
                        onClick={() => void handleApplyKit(kit.id)}
                        className={`rounded border p-2.5 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                          isCurrent
                            ? `${kit.activeCardClass} cursor-default`
                            : `bg-[#0E131B] ${kit.cardAccentClass} cursor-pointer disabled:opacity-50`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold leading-none ${kit.badgeClass}`}
                          >
                            {kit.label}
                          </span>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#F0F2F5] font-semibold">
                              <Check className="w-3 h-3" />
                              <span>Ativo</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#E6ECF3]">{kit.evs}</div>
                        <div className="text-[10px] text-[#8793A1]">Foco: {kit.shortDesc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Natureza independente do SP */}
        <div className="space-y-3 border-t border-[#1D2430] pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Natureza (gratuito)</span>
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#6E7C8C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={natureQuery}
                data-testid="tower-nature-search"
                aria-label="Buscar ou digitar natureza"
                placeholder="Digite (ex: Jolly, +Spe -SpA)..."
                disabled={mutatingRun || !onChangeNature}
                onChange={(e) => setNatureQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && natureQuery) {
                    e.preventDefault();
                    setNatureQuery('');
                    return;
                  }
                  if (e.key === 'Enter' && trimmedNatureQuery && filteredNatures.length > 0) {
                    e.preventDefault();
                    const exact = filteredNatures.find(
                      (n) => n.name.toLowerCase() === trimmedNatureQuery.toLowerCase()
                    );
                    const target = exact ?? filteredNatures[0];
                    if (target && target.name !== selectedMon.nature) {
                      void handleApplyNature(target.name);
                      setNatureQuery('');
                    }
                  }
                }}
                className="w-full rounded border border-[#28313C] bg-[#080B10] pl-8 pr-7 py-1.5 text-xs text-[#F0F2F5] placeholder:text-[#5C6877] focus:outline-none focus:border-[#38C8E8] transition-colors disabled:opacity-50"
              />
              {natureQuery && (
                <button
                  type="button"
                  onClick={() => setNatureQuery('')}
                  aria-label="Limpar busca de natureza"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E7C8C] hover:text-[#F0F2F5] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {trimmedNatureQuery ? (
            filteredNatures.length === 0 ? (
              <div className="rounded border border-[#222B36] bg-[#0E131B] px-3 py-4 text-center text-xs text-[#8793A1]">
                Nenhuma natureza encontrada para &ldquo;{trimmedNatureQuery}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                {filteredNatures.map((nat, idx) => {
                  const isCurrent = selectedMon.nature === nat.name;
                  const isEnterTarget = idx === 0 && !isCurrent;
                  return (
                    <button
                      key={nat.name}
                      type="button"
                      disabled={mutatingRun || isCurrent || !onChangeNature}
                      data-testid={`nature-option-${nat.name.toLowerCase()}`}
                      onClick={() => {
                        void handleApplyNature(nat.name);
                        setNatureQuery('');
                      }}
                      className={`rounded border px-2.5 py-2 text-left transition-colors ${
                        isCurrent
                          ? 'border-emerald-400 bg-emerald-500/12 cursor-default'
                          : isEnterTarget
                            ? 'border-[#38C8E8]/70 bg-[#111D2B] hover:border-emerald-400/70 cursor-pointer disabled:opacity-50'
                            : 'border-[#242E3B] bg-[#0E131B] hover:border-emerald-400/60 hover:bg-[#131B26] cursor-pointer disabled:opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                          {nat.name}
                        </span>
                        {isCurrent ? (
                          <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                        ) : isEnterTarget ? (
                          <span className="text-[9px] font-mono text-[#38C8E8] shrink-0">Enter</span>
                        ) : null}
                      </div>
                      <div className="text-[10px] font-mono mt-0.5 leading-none">
                        {nat.plus && nat.minus ? (
                          <>
                            <span className="text-emerald-300">+{STAT_LABEL_SHORT[nat.plus]}</span>
                            <span className="text-[#5C6877]"> / </span>
                            <span className="text-rose-300">-{STAT_LABEL_SHORT[nat.minus]}</span>
                          </>
                        ) : (
                          <span className="text-[#8793A1]">Neutra</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-1.5">
              <div className="hidden md:grid md:grid-cols-[52px_repeat(5,minmax(0,1fr))] gap-1.5 items-center">
                <div className="text-[10px] font-mono text-[#5C6877] text-center select-none">
                  + \ -
                </div>
                {TOWER_NATURE_STAT_ORDER.map((colStat) => (
                  <div
                    key={`col-${colStat}`}
                    className="text-[10px] font-mono font-semibold text-rose-300/85 text-center uppercase tracking-[0.04em]"
                  >
                    -{STAT_LABEL_SHORT[colStat]}
                  </div>
                ))}
              </div>

              {TOWER_NATURE_STAT_ORDER.map((rowStat, rowIdx) => {
                const rowNatures = TOWER_NATURE_LIST.slice(rowIdx * 5, rowIdx * 5 + 5);
                return (
                  <div
                    key={`row-${rowStat}`}
                    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-[52px_repeat(5,minmax(0,1fr))] gap-1.5 items-stretch"
                  >
                    <div className="col-span-2 sm:col-span-3 md:col-span-1 flex items-center md:justify-center px-1.5 md:px-0 py-0.5 md:py-0 rounded bg-[#101620] md:bg-transparent border border-[#1D2634] md:border-0 text-[10px] font-mono font-semibold text-emerald-300/90 uppercase tracking-[0.04em]">
                      +{STAT_LABEL_SHORT[rowStat]}
                    </div>
                    {rowNatures.map((nat) => {
                      const isCurrent = selectedMon.nature === nat.name;
                      const isNeutral = !nat.plus && !nat.minus;
                      return (
                        <button
                          key={nat.name}
                          type="button"
                          disabled={mutatingRun || isCurrent || !onChangeNature}
                          data-testid={`nature-option-${nat.name.toLowerCase()}`}
                          onClick={() => void handleApplyNature(nat.name)}
                          className={`rounded border px-2.5 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'border-emerald-400 bg-emerald-500/12 cursor-default'
                              : isNeutral
                                ? 'border-[#1E2632] bg-[#0A0E14] hover:border-[#3A4859] hover:bg-[#111722] cursor-pointer disabled:opacity-50'
                                : 'border-[#242E3B] bg-[#0E131B] hover:border-emerald-400/60 hover:bg-[#131B26] cursor-pointer disabled:opacity-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs font-semibold truncate ${
                                isNeutral && !isCurrent ? 'text-[#A5B1C0]' : 'text-[#F0F2F5]'
                              }`}
                            >
                              {nat.name}
                            </span>
                            {isCurrent && <Check className="w-3 h-3 text-emerald-300 shrink-0" />}
                          </div>
                          <div className="text-[10px] font-mono mt-0.5 leading-none">
                            {nat.plus && nat.minus ? (
                              <>
                                <span className="text-emerald-300">
                                  +{STAT_LABEL_SHORT[nat.plus]}
                                </span>
                                <span className="text-[#5C6877]"> / </span>
                                <span className="text-rose-300">
                                  -{STAT_LABEL_SHORT[nat.minus]}
                                </span>
                              </>
                            ) : (
                              <span className="text-[#6E7C8C]">Neutra</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
