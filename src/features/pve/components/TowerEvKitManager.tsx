import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { PvEEvKitId, PvEFormat, PvERoguelikeMemberPreview, PvEStatKey } from '../../../domain/models/pve';
import {
  getPvESpriteCandidates,
  resolveEvKitDisplay,
  TOWER_EV_KIT_GROUPS,
  TOWER_EV_KIT_LIST,
  TOWER_NATURE_LIST,
} from '../../../domain/pveRules';

interface TowerEvKitManagerProps {
  party: PvERoguelikeMemberPreview[];
  format: PvEFormat;
  mutatingRun?: boolean;
  onChangeEvKit?: (
    partyIndex: number,
    evKitId: PvEEvKitId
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
  format,
  mutatingRun = false,
  onChangeEvKit,
  onChangeNature,
}) => {
  const [selectedPartyIdx, setSelectedPartyIdx] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (selectedPartyIdx >= party.length) {
      setSelectedPartyIdx(0);
    }
  }, [party.length, selectedPartyIdx]);

  if (!party || party.length === 0) {
    return <p className="text-xs text-[#8793A1]">Sem Pokémon na equipe.</p>;
  }

  const safeIdx = Math.max(0, Math.min(party.length - 1, selectedPartyIdx));
  const selectedMon = party[safeIdx];
  const activeKit = resolveEvKitDisplay(selectedMon);
  const level = selectedMon.statsLevel ?? selectedMon.level ?? (format === 'doubles' ? 50 : 100);

  const handleApplyKit = async (evKitId: PvEEvKitId) => {
    if (!onChangeEvKit || evKitId === activeKit.id) return;
    const targetKit = TOWER_EV_KIT_LIST.find((k) => k.id === evKitId);
    setFeedback(null);
    const res = await onChangeEvKit(safeIdx, evKitId);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok && targetKit) {
        setFeedback({
          type: 'success',
          text: `EVs de ${selectedMon.species} atualizados para ${targetKit.label} (${targetKit.evs}).`,
        });
      } else if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.error || 'Não foi possível alterar o kit de EVs.',
        });
      }
    }
  };

  const handleApplyNature = async (natureName: string) => {
    if (!onChangeNature || natureName === selectedMon.nature) return;
    setFeedback(null);
    const res = await onChangeNature(safeIdx, natureName);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: `Natureza de ${selectedMon.species} alterada para ${natureName}.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'Não foi possível alterar a natureza.',
        });
      }
    }
  };

  return (
    <div className="space-y-4" data-testid="tower-ev-kit-manager">
      {feedback && (
        <div
          className={`rounded border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/45 bg-red-500/10 text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {feedback.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="text-current opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Passo 1: Seleção do Pokémon da equipe */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
          1. Escolha o Pokémon da equipe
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
                  setSelectedPartyIdx(idx);
                  setFeedback(null);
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
                    {mon.evs || kit.evs}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Passo 2: Painel do Pokémon selecionado + escolha do kit */}
      <div className="rounded border border-[#28313C] bg-[#0B0E14] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#1D2430]">
          <div className="flex items-center gap-3 min-w-0">
            <EvPartySprite
              dexNum={selectedMon.dexNum}
              species={selectedMon.species}
              spriteId={selectedMon.spriteId}
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#F0F2F5]">{selectedMon.species}</h3>
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono leading-none ${activeKit.badgeClass}`}
                  data-testid="ev-tab-selected-label"
                >
                  {activeKit.label}
                </span>
                <span className="text-[10px] font-mono text-[#8793A1]">
                  IVs: 31 em tudo
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono">
                <span className="text-[#8793A1]">
                  Natureza:{' '}
                  <strong className="text-[#E6ECF3] font-medium">
                    {selectedMon.nature || '—'}
                  </strong>
                </span>
                <span className="text-[#38C8E8]" data-testid="ev-tab-selected-evs">
                  EVs: {selectedMon.evs || activeKit.evs}
                </span>
                {selectedMon.stats && selectedMon.stats.hp > 1 && selectedMon.stats.hp % 2 === 0 && (
                  <span className="px-1.5 py-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 text-[10px] font-mono text-emerald-300">
                    HP par ({selectedMon.stats.hp})
                  </span>
                )}
              </div>
            </div>
          </div>

          {selectedMon.stats && (
            <div className="grid grid-cols-6 gap-1.5 shrink-0">
              {STAT_COLUMNS.map(({ key, label }) => {
                const isPlus = selectedMon.naturePlus === key;
                const isMinus = selectedMon.natureMinus === key;
                const evVal = selectedMon.evsMap?.[key] ?? 0;
                const finalVal = selectedMon.stats![key];
                return (
                  <div
                    key={key}
                    className="rounded bg-[#111722] border border-[#1E2633] px-2 py-1 text-center min-w-[46px]"
                    title={`${label} (Nv.${level}): ${finalVal} · ${evVal} EV · 31 IV`}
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
                    <div className="text-xs font-mono font-bold tabular-nums text-[#F0F2F5] mt-0.5">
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
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
              <span>2. Selecione o kit de EVs (gratuito)</span>
            </span>
            <span className="text-[10px] normal-case text-emerald-300/90">
              HP sempre ajustado para valor par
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
                    const isCurrent = kit.id === activeKit.id;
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

        {/* Passo 3: Natureza independente do kit de EVs */}
        <div className="space-y-2 border-t border-[#1D2430] pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              <span>3. Selecione a Natureza (independente do kit de EVs · gratuito)</span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
            {TOWER_NATURE_LIST.map((nat) => {
              const isCurrent = selectedMon.nature === nat.name;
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
                      : 'border-[#242E3B] bg-[#0E131B] hover:border-emerald-400/60 hover:bg-[#131B26] cursor-pointer disabled:opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-[#F0F2F5] truncate">
                      {nat.name}
                    </span>
                    {isCurrent && <Check className="w-3 h-3 text-emerald-300 shrink-0" />}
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
        </div>
      </div>
    </div>
  );
};
