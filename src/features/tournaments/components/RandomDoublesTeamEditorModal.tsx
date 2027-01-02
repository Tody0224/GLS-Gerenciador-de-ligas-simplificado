import React, { useEffect, useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Save, Shuffle, X } from 'lucide-react';
import { CompetitiveTeam, TeamMember } from '../../../domain/models/team';
import { PokemonDetail } from '../../../domain/models/pokemon';
import { Tournament } from '../../../domain/models/tournament';
import { cloneTeamSnapshot } from '../../../domain/calculators/teamPreview';
import { resolveStatSystem } from '../../../domain/calculators/statCalculator';
import { validateTeamAgainstRegulation } from '../../../domain/validators/teamValidator';
import {
  fetchPokemonDetail,
  getOfficialSpriteUrl,
} from '../../../services/pokeapi/endpoints';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { GlsCornerTicks } from '../../../components/gls';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { PokemonCompetitiveEditor } from '../../team-builder/components/PokemonCompetitiveEditor';

interface RandomDoublesTeamEditorModalProps {
  isOpen: boolean;
  tournament: Tournament;
  teamSnapshot: CompetitiveTeam;
  onClose: () => void;
  onSaveTeam: (team: CompetitiveTeam) => Promise<{ ok: boolean; error?: string }>;
}

export const RandomDoublesTeamEditorModal: React.FC<RandomDoublesTeamEditorModalProps> = ({
  isOpen,
  tournament,
  teamSnapshot,
  onClose,
  onSaveTeam,
}) => {
  const [draftTeam, setDraftTeam] = useState<CompetitiveTeam>(() =>
    cloneTeamSnapshot(teamSnapshot)
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const cloned = cloneTeamSnapshot(teamSnapshot);
    setDraftTeam(cloned);
    setActiveSlot(0);
    setIsSaving(false);
    setSaveError('');
  }, [isOpen, tournament.id, teamSnapshot]);

  const activeMembers = useMemo(
    () => draftTeam.members.filter((m): m is TeamMember => m !== null),
    [draftTeam.members]
  );

  const memberDetailQueries = useQueries({
    queries: isOpen
      ? activeMembers.map((member) => ({
          queryKey: ['pokemon-detail', member.pokemonId],
          queryFn: () => fetchPokemonDetail(member.pokemonId),
          staleTime: Infinity,
        }))
      : [],
  });

  const detailsById = useMemo(() => {
    const map: Record<number, PokemonDetail | undefined> = {};
    memberDetailQueries.forEach((query) => {
      if (query.data) {
        map[query.data.id] = query.data;
      }
    });
    return map;
  }, [memberDetailQueries]);

  const validationIssues = useMemo(
    () =>
      validateTeamAgainstRegulation(
        draftTeam,
        tournament.regulationSnapshot,
        detailsById,
        { maxTeamSize: Math.max(10, draftTeam.members.length) }
      ),
    [draftTeam, tournament.regulationSnapshot, detailsById]
  );

  const blockingErrors = useMemo(
    () => validationIssues.filter((issue) => issue.severity === 'error'),
    [validationIssues]
  );

  const errorSlots = useMemo(() => {
    const set = new Set<number>();
    blockingErrors.forEach((issue) => {
      if (typeof issue.slot === 'number') {
        set.add(issue.slot - 1);
      }
    });
    return set;
  }, [blockingErrors]);

  if (!isOpen) return null;

  const statSystem = resolveStatSystem(draftTeam, tournament.regulationSnapshot);
  const currentMember = draftTeam.members[activeSlot] ?? activeMembers[0] ?? null;

  const handleUpdateMember = (patch: Partial<TeamMember>) => {
    setSaveError('');
    setDraftTeam((prev) => ({
      ...prev,
      members: prev.members.map((m, idx) => (idx === activeSlot && m ? { ...m, ...patch } : m)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSave = async () => {
    if (isSaving || blockingErrors.length > 0) return;
    setIsSaving(true);
    setSaveError('');
    const result = await onSaveTeam({
      ...draftTeam,
      statSystem,
      updatedAt: new Date().toISOString(),
    });
    setIsSaving(false);
    if (!result.ok) {
      setSaveError(result.error ?? 'Não foi possível salvar as alterações da equipe.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Editar Equipe Sorteada — Random Doubles"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-7xl h-[93vh] rounded-sm bg-[#11151B] border border-[#28313C] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <GlsCornerTicks active />
        <div className="h-[2px] w-full gls-rainbow-line opacity-85 shrink-0" />

        {/* Cabeçalho */}
        <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#080A0E] border-b border-[#28313C] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shuffle className="w-5 h-5 text-[#38C8E8] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#F0F2F5] truncate">
                Editar Equipe Sorteada (10 Pokémon)
              </h3>
              <p className="text-xs text-[#8793A1] truncate">
                Personalize itens, golpes, habilidades, nature e distribuição para a regulação{' '}
                <strong className="text-[#F0F2F5]">{tournament.regulationSnapshot.name}</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor da equipe sorteada"
            className="p-1.5 rounded-sm text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#1A2029] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Faixa de seleção dos 10 Pokémon sorteados */}
        <div className="shrink-0 px-4 py-2.5 bg-[#0D1117] border-b border-[#28313C] overflow-x-auto">
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 min-w-[640px] lg:min-w-0">
            {draftTeam.members.map((member, idx) => {
              if (!member) return null;
              const isSelected = activeSlot === idx;
              const hasSlotError = errorSlots.has(idx);
              const displayName = member.speciesName.replace(/-/g, ' ');
              return (
                <button
                  key={`${member.pokemonId}-${idx}`}
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-sm border text-left transition-colors ${
                    isSelected
                      ? 'bg-[#38C8E8]/15 border-[#38C8E8] text-[#F0F2F5]'
                      : hasSlotError
                      ? 'bg-rose-950/35 border-rose-500/80 text-rose-200 hover:border-rose-400'
                      : 'bg-[#080A0E] border-[#28313C] text-[#8793A1] hover:border-[#38C8E8]/50 hover:text-[#F0F2F5]'
                  }`}
                >
                  <img
                    src={getOfficialSpriteUrl(member.pokemonId)}
                    alt={displayName}
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-[#38C8E8] tabular-nums">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      {member.heldItem && (
                        <ItemSprite
                          name={member.heldItem}
                          className="w-4 h-4 shrink-0"
                        />
                      )}
                    </div>
                    <span className="block text-[11px] font-semibold capitalize truncate">
                      {displayName}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editor idêntico ao Team Builder */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 custom-scrollbar">
          {currentMember ? (
            <PokemonCompetitiveEditor
              slotIndex={activeSlot}
              member={currentMember}
              regulation={tournament.regulationSnapshot}
              statSystem={statSystem}
              lockedSpecies={true}
              onUpdate={handleUpdateMember}
              onRemove={() => {}}
              onRequestReplacePokemon={() => {}}
            />
          ) : (
            <div className="p-8 text-center text-sm text-[#8793A1]">
              Nenhum Pokémon disponível para edição neste campeonato.
            </div>
          )}
        </div>

        {/* Rodapé com validação e salvar */}
        <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#080A0E] border-t border-[#28313C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {saveError ? (
              <div className="flex items-center gap-2 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span className="truncate">{saveError}</span>
              </div>
            ) : blockingErrors.length > 0 ? (
              <div className="flex items-start gap-2 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <div className="space-y-0.5">
                  {blockingErrors.slice(0, 2).map((issue, idx) => (
                    <p key={idx}>{issue.message}</p>
                  ))}
                  {blockingErrors.length > 2 && (
                    <p className="text-[11px] text-rose-400">
                      + {blockingErrors.length - 2} outro(s) ajuste(s) necessário(s).
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>
                  Todos os 10 Pokémon válidos para {tournament.regulationSnapshot.name}.
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-sm bg-[#1A2029] hover:bg-[#28313C] border border-[#28313C] text-xs font-semibold text-[#F0F2F5] whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSaving || blockingErrors.length > 0}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#38C8E8] hover:bg-[#5CD4EE] disabled:opacity-50 text-xs font-mono font-bold uppercase tracking-wider text-[#080A0E] whitespace-nowrap transition-colors"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? 'Salvando...' : 'Salvar Equipe (10 Pokémon)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
