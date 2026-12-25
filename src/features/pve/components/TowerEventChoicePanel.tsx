import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  HelpCircle,
  Loader2,
  MinusCircle,
  PlusCircle,
} from 'lucide-react';
import { PvETowerPendingEvent } from '../../../domain/models/pve';

interface TowerEventChoicePanelProps {
  pendingEvent: PvETowerPendingEvent;
  coins: number;
  mutatingRun: boolean;
  onConfirmOption: (params: {
    laneIndex: number;
    eventOptionId: string;
  }) => Promise<{ ok: boolean; error?: string; notice?: string } | void>;
}

export const TowerEventChoicePanel: React.FC<TowerEventChoicePanelProps> = ({
  pendingEvent,
  coins,
  mutatingRun,
  onConfirmOption,
}) => {
  const { eventData, floor, laneIndex } = pendingEvent;
  const options = eventData?.options || [];
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    options[0]?.id || null
  );

  useEffect(() => {
    setSelectedOptionId(options[0]?.id || null);
  }, [eventData?.id, floor, laneIndex]);

  const selectedOption = options.find((opt) => opt.id === selectedOptionId) || null;
  const canAfford = !selectedOption || (selectedOption.coinCost || 0) <= coins;

  return (
    <section
      className="gls-panel overflow-hidden flex flex-col border border-pink-400/35"
      data-testid="tower-event-choice-panel"
    >
      <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-pink-500 via-fuchsia-400 to-amber-400" />

      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
        <div className="border-b border-[#222B36] pb-3.5 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.08em] text-pink-300">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Evento Revelado · Andar {String(floor).padStart(2, '0')} · Sem Batalha
              </span>
            </div>
            <h2
              className="text-lg font-bold text-[#F0F2F5]"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              {eventData.title}
            </h2>
            <p className="text-xs text-[#9EAAB8] max-w-2xl">{eventData.subtitle}</p>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-amber-500/35 bg-amber-500/10 font-mono text-xs text-amber-200 tabular-nums shrink-0">
            <Coins className="w-3.5 h-3.5 text-amber-300" />
            <span>{coins} moedas</span>
          </div>
        </div>

        <div className="rounded border border-[#242D3B] bg-[#0C1119] px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-[#B8C4D4]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            Cada carta concede <strong className="text-emerald-300">1 bônus</strong> e aplica{' '}
            <strong className="text-rose-300">1 penalidade fora de batalha</strong> (mapa, loja,
            recrutamento ou moedas) — nada altera os atributos ou dano dentro das lutas.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {options.map((evOpt) => {
            const isPicked = selectedOptionId === evOpt.id;
            const affordable = (evOpt.coinCost || 0) <= coins;

            return (
              <button
                key={evOpt.id}
                type="button"
                disabled={!affordable || mutatingRun}
                aria-pressed={isPicked}
                data-testid={`event-option-${evOpt.id}`}
                onClick={() => setSelectedOptionId(evOpt.id)}
                className={`text-left rounded border p-3.5 transition-colors flex flex-col justify-between gap-3 ${
                  !affordable
                    ? 'border-[#252E3A] bg-[#0B0E14]/60 opacity-45 cursor-not-allowed'
                    : isPicked
                      ? 'border-pink-400 bg-pink-500/12 cursor-pointer'
                      : 'border-[#28313C] bg-[#0B0E14] hover:border-pink-400/55 cursor-pointer'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className="text-sm font-bold text-[#F0F2F5] leading-snug"
                      style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                    >
                      {evOpt.label}
                    </h3>
                    <span className="font-mono text-[10px] text-pink-200/85 shrink-0 pt-0.5">
                      {evOpt.riskTag}
                    </span>
                  </div>

                  {/* Buff block */}
                  <div className="rounded border border-emerald-500/30 bg-emerald-500/8 p-2.5 space-y-1">
                    <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase tracking-[0.06em] text-emerald-300">
                      <PlusCircle className="w-3 h-3 shrink-0" />
                      <span>Bônus</span>
                    </div>
                    <div className="text-xs font-medium text-emerald-100 leading-snug">
                      {evOpt.buffLabel}
                    </div>
                  </div>

                  {/* Non-battle Debuff block */}
                  <div className="rounded border border-rose-500/30 bg-rose-500/8 p-2.5 space-y-1">
                    <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase tracking-[0.06em] text-rose-300">
                      <MinusCircle className="w-3 h-3 shrink-0" />
                      <span>Penalidade · Fora de Batalha</span>
                    </div>
                    <div className="text-xs font-medium text-rose-100 leading-snug">
                      {evOpt.debuffLabel}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#1D2430] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8793A1]">Sem impacto em combate</span>
                  {!affordable ? (
                    <span className="font-mono text-rose-300">Sem moedas</span>
                  ) : isPicked ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-pink-300">
                      <Check className="w-3.5 h-3.5" />
                      <span>Selecionada</span>
                    </span>
                  ) : (
                    <span className="text-[#C3CCD6] font-medium">Escolher</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="border-t border-[#222B36] pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#9EAAB8] min-w-0">
            {selectedOption ? (
              <div className="space-y-0.5">
                <div className="text-[#F0F2F5] font-semibold">
                  Carta selecionada: {selectedOption.label}
                </div>
                <div className="text-[11px]">
                  <span className="text-emerald-300">+ {selectedOption.buffLabel}</span>
                  <span className="text-[#6E7C8C] mx-1.5">·</span>
                  <span className="text-rose-300">− {selectedOption.debuffLabel}</span>
                </div>
              </div>
            ) : (
              <span>Selecione uma das 3 cartas acima para prosseguir.</span>
            )}
          </div>

          <button
            type="button"
            disabled={mutatingRun || !selectedOption || !canAfford}
            data-testid="resolve-event-btn"
            onClick={() => {
              if (selectedOption) {
                void onConfirmOption({
                  laneIndex,
                  eventOptionId: selectedOption.id,
                });
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded text-sm font-semibold bg-pink-400 text-[#190611] hover:bg-pink-300 transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {mutatingRun ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Aplicando Escolha...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar Escolha</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
