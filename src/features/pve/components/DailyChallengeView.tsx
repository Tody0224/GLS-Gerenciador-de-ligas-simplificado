import React, { useState } from 'react';
import { Swords, CheckCircle2, Loader2, Eye, EyeOff, Flame } from 'lucide-react';
import {
  PvEDailyChallenge,
  PvEDailyEntry,
  PvEFormat,
  PvELeaderboardRow,
} from '../../../domain/models/pve';
import { formatDailyDatePtBr } from '../../../domain/pveRules';
import { PvEPokemonStrip } from './PvEPokemonStrip';
import { FriendsLeaderboardPanel } from './FriendsLeaderboardPanel';

interface DailyChallengeViewProps {
  selectedFormat: PvEFormat;
  onChangeFormat: (format: PvEFormat) => void;
  challenge: PvEDailyChallenge;
  todayEntry: PvEDailyEntry;
  leaderboard: PvELeaderboardRow[];
  selectedRentalIndex: number;
  onSelectRentalIndex: (index: number) => void;
  currentStreak: number;
  starting: boolean;
  onStartDaily: () => void;
}

export const DailyChallengeView: React.FC<DailyChallengeViewProps> = ({
  selectedFormat,
  onChangeFormat,
  challenge,
  todayEntry,
  leaderboard,
  selectedRentalIndex,
  onSelectRentalIndex,
  currentStreak,
  starting,
  onStartDaily,
}) => {
  const [showMoves, setShowMoves] = useState(false);

  const rentalOptions =
    challenge.rentalOptions && challenge.rentalOptions.length > 0
      ? challenge.rentalOptions
      : [
          {
            id: 'rental-1',
            index: 0,
            name: challenge.rentalTeamName || 'Opção 1',
            preview: challenge.rentalPreview,
          },
        ];

  const safeRentalIndex = Math.max(0, Math.min(rentalOptions.length - 1, selectedRentalIndex));
  const activeRental = rentalOptions[safeRentalIndex] || rentalOptions[0];
  const shortFormatLabel = selectedFormat === 'doubles' ? 'Doubles VGC' : 'Singles 6v6';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Coluna principal: Desafio Diário + 3 Opções de Equipes Emprestadas */}
      <div className="lg:col-span-8 flex flex-col h-full">
        <section className="gls-panel overflow-hidden h-full flex flex-col">
          <div className="h-[2px] w-full" style={{ background: 'var(--gls-rainbow)' }} />

          <div className="p-4 sm:p-5 space-y-4">
            {/* Barra de seleção de formato: Singles 6v6 | Doubles VGC */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#28313C] pb-3.5">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8793A1]">
                  Formato
                </span>
                <div
                  className="inline-grid grid-cols-2 border border-[#28313C] rounded bg-[#0B0E14] p-0.5"
                  role="tablist"
                  aria-label="Formato do Desafio Diário"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedFormat === 'singles'}
                    onClick={() => onChangeFormat('singles')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                      selectedFormat === 'singles'
                        ? 'bg-[#1A2029] text-[#F0F2F5] border border-[#38C8E8]/50'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    Singles 6v6
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedFormat === 'doubles'}
                    onClick={() => onChangeFormat('doubles')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                      selectedFormat === 'doubles'
                        ? 'bg-[#1A2029] text-[#F0F2F5] border border-[#38C8E8]/50'
                        : 'text-[#8793A1] hover:text-[#F0F2F5] border border-transparent'
                    }`}
                  >
                    Doubles (VGC)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                <span className="text-xs font-mono text-[#8793A1] tabular-nums">
                  {formatDailyDatePtBr(challenge.dateKey)}
                </span>
                <button
                  type="button"
                  disabled={starting}
                  onClick={onStartDaily}
                  title={`Jogar ${shortFormatLabel} · Opção ${safeRentalIndex + 1}`}
                  aria-label={`Jogar ${shortFormatLabel} com a Opção ${safeRentalIndex + 1}`}
                  data-testid="daily-play-button"
                  className={`inline-flex items-center justify-center gap-1.5 w-[116px] h-[32px] px-3 rounded text-xs font-bold tracking-[0.02em] whitespace-nowrap shrink-0 ${
                    !starting
                      ? 'gls-btn-play cursor-pointer'
                      : 'bg-[#1A2029] text-[#6E7C8C] border border-[#28313C] cursor-not-allowed'
                  }`}
                >
                  {starting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Abrindo...</span>
                    </>
                  ) : (
                    <>
                      <Swords className="w-3.5 h-3.5 shrink-0" />
                      <span>Jogar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Cabeçalho do desafio */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-[#F0F2F5] tracking-tight">
                  {challenge.title}
                </h2>
                {challenge.themeLabel && (
                  <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                    Tema do dia: {challenge.themeLabel}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#8793A1]">
                  {challenge.rulesSummary.map((rule) => (
                    <span key={rule}>• {rule}</span>
                  ))}
                </div>
              </div>

              <div className="sm:text-right shrink-0 space-y-0.5">
                <div className="text-[11px] uppercase tracking-[0.06em] text-[#8793A1]">
                  Status de Hoje
                </div>
                <div className="font-mono text-sm font-bold tabular-nums flex sm:justify-end items-center gap-1.5">
                  {todayEntry.completed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Streak garantido ({currentStreak}d)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#38C8E8]">
                      <Flame className="w-4 h-4" />
                      Vença para somar +1d
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#8793A1]">
                  Novas equipes à meia-noite
                </div>
              </div>
            </div>

            {/* Banner se já venceu hoje */}
            {todayEntry.completed && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-emerald-500/35 bg-emerald-500/8 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Concluído ({shortFormatLabel}) · jogue de novo para treinar.
                  </span>
                </div>
                {todayEntry.bestTurns && (
                  <span className="font-mono text-[11px] text-emerald-200/80 tabular-nums">
                    Melhor: {todayEntry.bestTurns} turnos · {todayEntry.bestRemainingPokemon ?? 0} restantes
                  </span>
                )}
              </div>
            )}

            {/* Elenco do oponente */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8793A1]">
                  Oponente · <span className="text-[#F0F2F5]">{challenge.opponentName}</span>
                </div>
                <span className="text-[11px] font-mono text-[#6E7C8C]">Elenco diário</span>
              </div>
              <PvEPokemonStrip pokemon={challenge.opponentPreview} />
            </div>

            {/* Seletor das 3 Equipes Emprestadas */}
            <div className="border-t border-[#28313C] pt-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8793A1]">
                    Sua Equipe (3 opções)
                  </h3>
                  <p className="text-[11px] text-[#6E7C8C] mt-0.5">
                    Clique em um Pokémon para ver ou recolher detalhes ({shortFormatLabel}).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMoves((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-medium text-[#38C8E8] bg-[#0B0E14] border border-[#28313C] hover:border-[#38C8E8]/60 self-start sm:self-auto shrink-0 cursor-pointer"
                >
                  {showMoves ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showMoves ? 'Recolher todos' : 'Expandir todos'}</span>
                </button>
              </div>

              {/* Tabs das 3 opções de equipe emprestada */}
              <div
                className="grid grid-cols-3 gap-2"
                role="tablist"
                aria-label="Opções de equipe emprestada do Desafio Diário"
              >
                {rentalOptions.map((opt, idx) => {
                  const isSelected = idx === safeRentalIndex;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => onSelectRentalIndex(idx)}
                      className={`px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#16202B] border-[#38C8E8] text-[#F0F2F5]'
                          : 'bg-[#0B0E14] border-[#28313C] text-[#8793A1] hover:border-[#3E4C5E] hover:text-[#F0F2F5]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">Opção {idx + 1}</span>
                        {isSelected && (
                          <span className="text-[10px] font-mono uppercase text-[#38C8E8]">
                            Ativa
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#6E7C8C] truncate mt-0.5">
                        {opt.preview
                          .slice(0, 3)
                          .map((p) => p.species)
                          .join(', ')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Preview da equipe emprestada selecionada */}
              {activeRental && (
                <div className="border border-[#28313C] rounded bg-[#0F131A] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F0F2F5]">{activeRental.name}</span>
                    <span className="font-mono text-[11px] text-[#8793A1]">
                      {challenge.formatLabel}
                    </span>
                  </div>
                  <PvEPokemonStrip pokemon={activeRental.preview} detailed={showMoves} collapsible />
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Coluna lateral: Placar de Streak entre Amigos */}
      <div className="lg:col-span-4 flex flex-col h-full">
        <FriendsLeaderboardPanel
          dateKey={challenge.dateKey}
          formatLabel={shortFormatLabel}
          rows={leaderboard}
        />
      </div>
    </div>
  );
};
