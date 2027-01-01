import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coins, Gift, Lock, Search, Sparkles, Users, X } from 'lucide-react';
import { PvEEvKitId, PvEFormat, PvERoguelikeMemberPreview, PvEStatKey, PvEStatMap } from '../../../domain/models/pve';
import {
  filterTowerNatures,
  getPvESpriteCandidates,
  resolveEvKitDisplay,
  TOWER_EV_KIT_GROUPS,
  TOWER_NATURE_LIST,
  TOWER_NATURE_STAT_ORDER,
} from '../../../domain/pveRules';

interface TowerEvKitManagerProps {
  party: PvERoguelikeMemberPreview[];
  format: PvEFormat;
  mutatingRun?: boolean;
  coins?: number;
  natureSwapCost?: number;
  evKitSwapCost?: number;
  freeNatureSwaps?: number;
  freeEvSwaps?: number;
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
  coins,
  natureSwapCost = 30,
  evKitSwapCost = 35,
  freeNatureSwaps = 0,
  freeEvSwaps = 0,
  selectedPartyIndex,
  onSelectPartyIndex,
  hideInlinePartySelector = false,
  onOpenTeamDrawer,
  onChangeEvKit,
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

  useEffect(() => {
    setErrorMessage(null);
  }, [memberStatKey]);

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
  const displayedStats = selectedMon.stats ?? null;
  const displayedMegaStats = selectedMon.megaForm?.stats ?? null;
  const hasMemberFreeEv = !selectedMon.freeEvSwapUsed;
  const hasVoucherEv = freeEvSwaps > 0;
  const hasFreeEv = hasMemberFreeEv || hasVoucherEv;
  const totalFreeEvDisplay = (hasMemberFreeEv ? 1 : 0) + freeEvSwaps;
  const hasFreeNature = freeNatureSwaps > 0;
  const canAffordEv = hasFreeEv || typeof coins !== 'number' || coins >= evKitSwapCost;
  const canAffordNature = hasFreeNature || typeof coins !== 'number' || coins >= natureSwapCost;

  const handleApplyKit = async (evKitId: PvEEvKitId) => {
    if (!onChangeEvKit || (!isCustomSpread && evKitId === activeKit.id)) return;
    setErrorMessage(null);
    const res = await onChangeEvKit(safeIdx, evKitId);
    if (res && typeof res === 'object' && 'ok' in res && !res.ok) {
      setErrorMessage(res.error || 'Não foi possível alterar o kit de EVs.');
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
                      <span className="text-xs font-bold text-[#F0F2F5] truncate inline-flex items-center gap-1">
                        <span className="truncate">{mon.species}</span>
                        {!mon.freeEvSwapUsed && (
                          <span
                            className="inline-flex items-center shrink-0"
                            aria-label="1 troca grátis de EV"
                            title="1 troca grátis de EV"
                          >
                            <Gift className="w-3 h-3 text-emerald-400" />
                          </span>
                        )}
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
                      className="xl:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#28313C] bg-[#111722] hover:border-[#38C8E8]/70 text-[10px] font-mono text-[#C3CCD6] hover:text-[#38C8E8] transition-colors cursor-pointer"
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
                    EVs: {selectedMon.evs || activeKit.evs}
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
                    const spVal = selectedMon.evsMap?.[key] ?? 0;
                    const baseVal = selectedMon.baseStats?.[key];
                    const finalVal = displayedStats[key];
                    const delta = statDeltas[key] ?? 0;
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
                            ? `${label} (Nv.${level}): ${finalVal} · Base ${baseVal} · ${spVal} EV · 31 IV`
                            : `${label} (Nv.${level}): ${finalVal} · ${spVal} EV · 31 IV`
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
                            {spVal} EV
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

        {/* Kits prontos de EVs */}
        <div className="space-y-3">
          {TOWER_EV_KIT_GROUPS.map((group, groupIdx) => (
            <div key={group.id} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${group.accentDotClass}`} />
                  <span className={`text-[11px] font-mono font-semibold uppercase tracking-[0.05em] ${group.headerTextClass}`}>
                    {group.title}
                  </span>
                </div>
                {groupIdx === 0 && (
                  hasFreeEv ? (
                    <span
                      data-testid="ev-swap-cost-badge"
                      title={
                        hasMemberFreeEv
                          ? hasVoucherEv
                            ? `1 grátis deste Pokémon + ${freeEvSwaps} de evento`
                            : '1 troca grátis de EV deste Pokémon'
                          : `${freeEvSwaps} troca(s) grátis de evento`
                      }
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-emerald-300 tabular-nums"
                    >
                      <Gift className="w-3 h-3 shrink-0" />
                      <span>{totalFreeEvDisplay}</span>
                    </span>
                  ) : (
                    <span
                      data-testid="ev-swap-cost-badge"
                      title={`Custa ${evKitSwapCost} moedas`}
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums ${
                        canAffordEv
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>{evKitSwapCost}</span>
                    </span>
                  )
                )}
              </div>
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 ${
                  group.kits.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
                } gap-2`}
              >
                  {group.kits.map((kit) => {
                    const isCurrent = !isCustomSpread && kit.id === activeKit.id;
                    const cantAfford = !isCurrent && !canAffordEv;
                    return (
                      <button
                        key={kit.id}
                        type="button"
                        disabled={mutatingRun || isCurrent || cantAfford || !onChangeEvKit}
                        data-testid={`ev-tab-kit-${kit.id}`}
                        title={
                          isCurrent
                            ? 'Ativo'
                            : hasMemberFreeEv
                              ? '1ª troca grátis deste Pokémon'
                              : hasVoucherEv
                                ? `Grátis (${freeEvSwaps} restantes)`
                                : cantAfford
                                  ? `${evKitSwapCost} moedas`
                                  : `${evKitSwapCost} moedas`
                        }
                        onClick={() => void handleApplyKit(kit.id)}
                        className={`rounded border p-2.5 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                          isCurrent
                            ? `${kit.activeCardClass} cursor-default`
                            : cantAfford
                              ? 'bg-[#0E131B] border-[#222B36] opacity-50 cursor-not-allowed'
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

        {/* Natureza independente do SP */}
        <div className="space-y-3 border-t border-[#1D2430] pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Natureza</span>
              </span>
              {hasFreeNature ? (
                <span
                  data-testid="nature-swap-cost-badge"
                  title={`${freeNatureSwaps} troca(s) grátis`}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-mono font-semibold normal-case text-emerald-300 tabular-nums"
                >
                  <Gift className="w-3 h-3 shrink-0" />
                  <span>{freeNatureSwaps}</span>
                </span>
              ) : (
                <span
                  data-testid="nature-swap-cost-badge"
                  title={`Custa ${natureSwapCost} moedas`}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold normal-case tabular-nums ${
                    canAffordNature
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span>{natureSwapCost}</span>
                </span>
              )}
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
                    if (target && target.name !== selectedMon.nature && canAffordNature) {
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
                  const cantAfford = !isCurrent && !canAffordNature;
                  const isEnterTarget = idx === 0 && !isCurrent && !cantAfford;
                  return (
                    <button
                      key={nat.name}
                      type="button"
                      disabled={mutatingRun || isCurrent || cantAfford || !onChangeNature}
                      data-testid={`nature-option-${nat.name.toLowerCase()}`}
                      title={
                        isCurrent
                          ? 'Natureza ativa'
                          : hasFreeNature
                            ? `Usar 1 troca grátis (${freeNatureSwaps} disponíveis)`
                            : cantAfford
                              ? `Precisa de ${natureSwapCost} moedas`
                              : `Custa ${natureSwapCost} moedas`
                      }
                      onClick={() => {
                        void handleApplyNature(nat.name);
                        setNatureQuery('');
                      }}
                      className={`rounded border px-2.5 py-2 text-left transition-colors ${
                        isCurrent
                          ? 'border-emerald-400 bg-emerald-500/12 cursor-default'
                          : cantAfford
                            ? 'border-[#222B36] bg-[#0E131B] opacity-50 cursor-not-allowed'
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
                      const cantAfford = !isCurrent && !canAffordNature;
                      return (
                        <button
                          key={nat.name}
                          type="button"
                          disabled={mutatingRun || isCurrent || cantAfford || !onChangeNature}
                          data-testid={`nature-option-${nat.name.toLowerCase()}`}
                          title={
                            isCurrent
                              ? 'Natureza ativa'
                              : hasFreeNature
                                ? `Usar 1 troca grátis (${freeNatureSwaps} disponíveis)`
                                : cantAfford
                                  ? `Precisa de ${natureSwapCost} moedas`
                                  : `Custa ${natureSwapCost} moedas`
                          }
                          onClick={() => void handleApplyNature(nat.name)}
                          className={`rounded border px-2.5 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'border-emerald-400 bg-emerald-500/12 cursor-default'
                              : cantAfford
                                ? 'border-[#1E2632] bg-[#0A0E14] opacity-50 cursor-not-allowed'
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
