import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  Hammer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  PvERoguelikeMemberPreview,
  PvETowerSpecialEvent,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';

interface TowerSpecialEventPanelProps {
  specialEvent: PvETowerSpecialEvent;
  party: PvERoguelikeMemberPreview[];
  coins: number;
  mutatingRun: boolean;
  selectedPartyIndex: number;
  onSelectPartyIndex: (idx: number) => void;
  onResolveSpecialEvent: (params: {
    partyIndex?: number | null;
    pactId?: string | null;
    forgeSourceIds?: string[] | null;
    targetItemName?: string | null;
  }) => Promise<{ ok: boolean; error?: string; summary?: string }>;
  onGoToRecruitTab?: () => void;
  onFeedback?: (tone: 'success' | 'error', text: string) => void;
}

const MiniSprite: React.FC<{
  dexNum: number;
  spriteId: string;
  species: string;
  size?: string;
}> = ({ dexNum, spriteId, species, size = 'w-11 h-11' }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    setIdx(0);
  }, [dexNum, spriteId, species]);
  const src = candidates[idx];
  return (
    <div
      className={`${size} rounded border border-[#28313C] bg-[#080A0E] flex items-center justify-center shrink-0 overflow-hidden`}
    >
      {src ? (
        <img
          src={src}
          alt={species}
          className="w-full h-full object-contain p-0.5"
          loading="lazy"
          onError={() => setIdx((prev) => prev + 1)}
        />
      ) : (
        <span className="text-[10px] font-mono text-[#6E7C8C]">#{dexNum || '?'}</span>
      )}
    </div>
  );
};

export const TowerSpecialEventPanel: React.FC<TowerSpecialEventPanelProps> = ({
  specialEvent,
  party,
  coins,
  mutatingRun,
  selectedPartyIndex,
  onSelectPartyIndex,
  onResolveSpecialEvent,
  onGoToRecruitTab,
  onFeedback,
}) => {
  const [selectedForgeSources, setSelectedForgeSources] = useState<string[]>([]);
  const [selectedForgeOutput, setSelectedForgeOutput] = useState<string>(
    specialEvent.forgeOutputs[0]?.name || ''
  );

  useEffect(() => {
    setSelectedForgeSources([]);
    setSelectedForgeOutput(specialEvent.forgeOutputs[0]?.name || '');
  }, [specialEvent.type, specialEvent.forgeOutputs]);

  const canAfford = coins >= (specialEvent.cost || 0);

  const runAction = async (params: {
    partyIndex?: number | null;
    pactId?: string | null;
    forgeSourceIds?: string[] | null;
    targetItemName?: string | null;
  }) => {
    const res = await onResolveSpecialEvent(params);
    if (!res.ok) {
      onFeedback?.('error', res.error || 'Não foi possível concluir o evento.');
      return;
    }
    if (res.summary) {
      onFeedback?.('success', res.summary);
    }
  };

  if (specialEvent.resolved) {
    const trade = specialEvent.tradeResult;
    return (
      <div className="rounded border border-emerald-500/35 bg-[#0D1418] p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="text-sm font-semibold text-emerald-200">
              {specialEvent.title} concluído
            </div>
            {specialEvent.resolvedSummary && (
              <p className="text-xs text-[#C3CCD6]">{specialEvent.resolvedSummary}</p>
            )}
          </div>
        </div>

        {trade && (
          <div className="rounded border border-[#28313C] bg-[#0B0E14] p-3 flex flex-wrap items-center gap-3">
            <MiniSprite
              dexNum={trade.receivedDexNum}
              spriteId={trade.receivedSpriteId}
              species={trade.receivedSpecies}
              size="w-12 h-12"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs text-[#8793A1]">
                Novo aliado recebido ({trade.sentSpecies} → {trade.receivedSpecies})
              </div>
              <div className="text-sm font-semibold text-[#F0F2F5] flex flex-wrap items-center gap-2">
                <span>{trade.receivedSpecies}</span>
                {trade.receivedAbility && (
                  <span className="text-xs font-normal text-cyan-300">
                    · {trade.receivedAbility}
                  </span>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-mono">
                <ItemSprite name={trade.receivedItem} className="w-4 h-4 shrink-0" />
                <span>{trade.receivedItem}</span>
              </div>
            </div>
          </div>
        )}

        {(specialEvent.type === 'evolution_altar' || specialEvent.type === 'risk_pact') &&
          onGoToRecruitTab && (
            <button
              type="button"
              onClick={onGoToRecruitTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              <span>Ver evoluções disponíveis em Recrutar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
      </div>
    );
  }

  if (!specialEvent.available) {
    return (
      <div className="rounded border border-dashed border-[#2C3745] bg-[#0B0E14] p-5 text-center space-y-1.5">
        <div className="text-sm font-semibold text-[#F0F2F5]">
          {specialEvent.title} indisponível para a equipe atual
        </div>
        <p className="text-xs text-[#8793A1]">
          Nenhum alvo elegível no momento. Você pode avançar para as demais abas ou pular o evento.
        </p>
      </div>
    );
  }

  const toggleForgeSource = (id: string) => {
    setSelectedForgeSources((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho compacto de custo / contexto */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#28313C] bg-[#0B0E14] px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {specialEvent.type === 'evolution_altar' && (
            <Flame className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          {specialEvent.type === 'hidden_ability_mentor' && (
            <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />
          )}
          {specialEvent.type === 'mystery_trade' && (
            <RefreshCw className="w-4 h-4 text-cyan-400 shrink-0" />
          )}
          {specialEvent.type === 'risk_pact' && (
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          {specialEvent.type === 'item_forge' && (
            <Hammer className="w-4 h-4 text-fuchsia-400 shrink-0" />
          )}
          <span className="text-[#C3CCD6]">{specialEvent.subtitle}</span>
        </div>
        <div className="flex items-center gap-2 font-mono shrink-0 whitespace-nowrap">
          {specialEvent.cost > 0 ? (
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                canAfford ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              {specialEvent.type === 'hidden_ability_mentor' &&
                specialEvent.normalAbilityCost &&
                specialEvent.normalAbilityCost > specialEvent.cost && (
                  <span className="line-through text-[#6E7C8C] font-normal mr-0.5 tabular-nums">
                    {specialEvent.normalAbilityCost}
                  </span>
                )}
              <span className="tabular-nums">{specialEvent.cost}</span>
            </span>
          ) : (
            <span className="text-emerald-300 font-semibold">Grátis</span>
          )}
        </div>
      </div>

      {!canAfford && specialEvent.cost > 0 && (
        <div className="rounded border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
          <span className="inline-flex flex-wrap items-center gap-1">
            <span>Moedas insuficientes (</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Coins className="w-3 h-3 text-amber-300" />
              {coins}
            </span>
            <span>disponíveis · custa</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Coins className="w-3 h-3 text-rose-300" />
              {specialEvent.cost}
            </span>
            <span>).</span>
          </span>
        </div>
      )}

      {/* 1. ALTAR DE EVOLUÇÃO */}
      {specialEvent.type === 'evolution_altar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {specialEvent.evolutionTargets.map((target) => {
            const isSelected = selectedPartyIndex === target.partyIndex;
            return (
              <div
                key={target.partyIndex}
                onClick={() => onSelectPartyIndex(target.partyIndex)}
                className={`rounded border p-3.5 transition-colors cursor-pointer space-y-3 ${
                  isSelected
                    ? 'border-[#38C8E8]/70 bg-[#111922]'
                    : 'border-[#28313C] bg-[#0B0E14] hover:border-[#3A4656]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <MiniSprite
                    dexNum={target.dexNum}
                    spriteId={target.spriteId}
                    species={target.species}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#F0F2F5] truncate">
                      {target.species}
                    </div>
                    <div className="text-xs text-[#8793A1] truncate">
                      Evolui para{' '}
                      <span className="text-emerald-300 font-medium">
                        {target.nextSpeciesNames.join(' / ')}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs tabular-nums shrink-0">
                    <div className="text-[#8793A1]">
                      {target.currentBattles}/{target.requiredBattles}v
                    </div>
                    <div className="text-emerald-300 font-semibold">
                      → {Math.min(target.boostedBattles, target.requiredBattles)}/
                      {target.requiredBattles}v
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E2631]">
                  <span className="text-[11px] text-[#8793A1]">
                    {target.willUnlockNow
                      ? 'Libera evolução imediatamente'
                      : 'Avança +2 vitórias de progresso'}
                  </span>
                  <button
                    type="button"
                    disabled={mutatingRun || !canAfford}
                    onClick={(e) => {
                      e.stopPropagation();
                      void runAction({ partyIndex: target.partyIndex });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-45"
                  >
                    <span>Ativar ·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Coins className="w-3.5 h-3.5" />
                      {specialEvent.cost}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. MENTOR DE HABILIDADE OCULTA */}
      {specialEvent.type === 'hidden_ability_mentor' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {specialEvent.hiddenAbilityTargets.map((target) => {
            const isSelected = selectedPartyIndex === target.partyIndex;
            return (
              <div
                key={target.partyIndex}
                onClick={() => onSelectPartyIndex(target.partyIndex)}
                className={`rounded border p-3.5 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#38C8E8]/70 bg-[#111922]'
                    : 'border-[#28313C] bg-[#0B0E14] hover:border-[#3A4656]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <MiniSprite
                      dexNum={target.dexNum}
                      spriteId={target.spriteId}
                      species={target.species}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#F0F2F5] truncate">
                        {target.species}
                      </div>
                      <div className="text-xs text-[#8793A1] flex flex-wrap items-center gap-1.5">
                        <span>{target.currentAbility}</span>
                        <ArrowRight className="w-3 h-3 text-[#6E7C8C]" />
                        <span className="text-violet-300 font-semibold">
                          {target.hiddenAbility}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#9AA6B4] leading-relaxed">{target.hiddenDesc}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E2631]">
                  <span className="text-[11px] font-mono text-violet-300">Habilidade Oculta</span>
                  <button
                    type="button"
                    disabled={mutatingRun || !canAfford}
                    onClick={(e) => {
                      e.stopPropagation();
                      void runAction({ partyIndex: target.partyIndex });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-45"
                  >
                    <span>Despertar ·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Coins className="w-3.5 h-3.5" />
                      {specialEvent.cost}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. TROCA MISTERIOSA */}
      {specialEvent.type === 'mystery_trade' && (
        <div className="space-y-3">
          <p className="text-xs text-[#9AA6B4]">
            Escolha 1 Pokémon da equipe para trocar por um aliado surpresa de estágio equivalente
            ou superior, já equipado com item competitivo. O item atual do Pokémon enviado vai para
            a Mochila se houver espaço.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {party.map((mon, idx) => {
              const isSelected = selectedPartyIndex === idx;
              return (
                <div
                  key={`${mon.lineId}-${idx}`}
                  onClick={() => onSelectPartyIndex(idx)}
                  className={`rounded border p-3 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-[#38C8E8]/70 bg-[#111922]'
                      : 'border-[#28313C] bg-[#0B0E14] hover:border-[#3A4656]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MiniSprite
                      dexNum={mon.dexNum}
                      spriteId={mon.spriteId || mon.species.toLowerCase()}
                      species={mon.species}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F0F2F5] truncate">
                        #{idx + 1} {mon.species}
                      </div>
                      <div className="text-xs text-[#8793A1] truncate">
                        {mon.ability} · {mon.item || 'Sem item'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={mutatingRun}
                    onClick={(e) => {
                      e.stopPropagation();
                      void runAction({ partyIndex: idx });
                    }}
                    className="px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    Trocar
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. PACTO DE RISCO */}
      {specialEvent.type === 'risk_pact' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {specialEvent.pacts.map((pact) => (
            <div
              key={pact.id}
              className="rounded border border-[#28313C] bg-[#0B0E14] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="text-sm font-semibold text-[#F0F2F5]">{pact.title}</div>

                <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    Bônus imediato
                  </div>
                  <div className="text-xs font-semibold text-emerald-100">{pact.rewardLabel}</div>
                  <div className="text-[11px] text-[#9AA6B4] leading-snug">{pact.rewardDetail}</div>
                </div>

                <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Penalidade temporária
                  </div>
                  <div className="text-xs font-medium text-amber-100">{pact.penaltyLabel}</div>
                </div>
              </div>

              <button
                type="button"
                disabled={mutatingRun}
                onClick={() => void runAction({ pactId: pact.id })}
                className="w-full px-3 py-2 rounded text-xs font-semibold whitespace-nowrap bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-45"
              >
                Selar {pact.title}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 5. FORJA DE ITENS */}
      {specialEvent.type === 'item_forge' && (
        <div className="space-y-4">
          {/* Passo 1: Escolher 2 itens para fundir */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F0F2F5]">
                1. Selecione 2 itens para consumir na Forja
              </span>
              <span className="font-mono tabular-nums text-[#38C8E8]">
                {selectedForgeSources.length}/2 selecionados
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {specialEvent.forgeSources.map((src) => {
                const picked = selectedForgeSources.includes(src.id);
                return (
                  <button
                    key={src.id}
                    type="button"
                    disabled={mutatingRun}
                    onClick={() => toggleForgeSource(src.id)}
                    className={`rounded border px-3 py-2 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                      picked
                        ? 'border-[#38C8E8] bg-[#10212B] text-[#F0F2F5]'
                        : 'border-[#28313C] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3A4656]'
                    }`}
                  >
                    <ItemSprite name={src.itemName} className="w-5 h-5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{src.itemName}</div>
                      <div className="text-[11px] text-[#8793A1] truncate">{src.ownerLabel}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Passo 2: Escolher item resultante */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#F0F2F5]">
              2. Escolha o item superior que será forjado
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {specialEvent.forgeOutputs.map((out) => {
                const active = selectedForgeOutput === out.name;
                return (
                  <button
                    key={out.name}
                    type="button"
                    disabled={mutatingRun}
                    onClick={() => setSelectedForgeOutput(out.name)}
                    className={`rounded border p-3 text-left transition-colors cursor-pointer space-y-1.5 ${
                      active
                        ? 'border-fuchsia-400 bg-fuchsia-500/10'
                        : 'border-[#28313C] bg-[#0B0E14] hover:border-[#3A4656]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <ItemSprite name={out.name} className="w-5 h-5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F0F2F5] truncate">
                          {out.name}
                        </div>
                        <div
                          className={`text-[10px] font-mono ${
                            out.isMegaStone ? 'text-fuchsia-300' : 'text-[#8793A1]'
                          }`}
                        >
                          {out.category}
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#9AA6B4] leading-snug">{out.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={
                mutatingRun || selectedForgeSources.length !== 2 || !selectedForgeOutput
              }
              onClick={() =>
                void runAction({
                  forgeSourceIds: selectedForgeSources,
                  targetItemName: selectedForgeOutput,
                })
              }
              className="px-4 py-2 rounded text-xs font-semibold whitespace-nowrap bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] cursor-pointer disabled:opacity-40"
            >
              Forjar {selectedForgeOutput || 'Item'} (Grátis)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
