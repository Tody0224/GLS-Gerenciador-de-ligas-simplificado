import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  GripVertical,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  PvEFormat,
  PvEMoveMeta,
  PvERoguelikeMemberPreview,
  PvEStatKey,
  PvEStatMap,
} from '../../../domain/models/pve';
import { getPvESpriteCandidates, resolveEvKitDisplay } from '../../../domain/pveRules';
import { TYPE_COLORS } from '../../../domain/constants/types';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';
import { TowerHubTabId } from './TowerTabRail';

interface TowerTeamDrawerProps {
  party: PvERoguelikeMemberPreview[];
  format?: PvEFormat;
  selectedPartyIndex: number;
  onSelectPartyIndex: (partyIndex: number) => void;
  activeTab: TowerHubTabId;
  coins?: number;
  isOpen: boolean;
  onToggleOpen: () => void;
  mutatingRun?: boolean;
  onReorderParty?: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onReorderMoves?: (
    partyIndex: number,
    fromSlotIndex: number,
    toSlotIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  replacementTargetSpecies?: string | null;
  onSelectReplacementSlot?: (partyIndex: number) => void;
  onCancelReplacement?: () => void;
  readOnly?: boolean;
}

const STAT_COLUMNS: Array<{ key: PvEStatKey; label: string }> = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
];

const STAT_NAME_SHORT: Record<PvEStatKey, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

const TAB_CONTEXT_LABEL: Record<TowerHubTabId, string> = {
  evs: 'Alvo de EVs & Natureza',
  moves: 'Alvo do Dojo de Golpes',
  abilities: 'Alvo de Habilidades',
  items: 'Alvo de Itens & Mochila',
  loja: 'Alvo do Evento Especial',
  time: 'Equipe na Torre',
  combate: 'Equipe para o Combate',
};

function getStageLabel(member: PvERoguelikeMemberPreview): string {
  if (member.isFinalStage) return 'Final';
  if (member.stageIndex === 0) return 'Base';
  return 'Intermediário';
}

function formatIvSummary(ivsMap?: PvEStatMap): string {
  if (!ivsMap) return '31 em tudo';
  const non31 = STAT_COLUMNS.filter(({ key }) => Number(ivsMap[key]) !== 31).map(
    ({ key, label }) => `${ivsMap[key]} ${label}`
  );
  return non31.length > 0 ? non31.join(' / ') : '31 em tudo';
}

function getCategoryShort(category: string): { label: string; className: string } {
  if (category === 'Physical') return { label: 'Fís', className: 'text-orange-300' };
  if (category === 'Special') return { label: 'Esp', className: 'text-sky-300' };
  return { label: 'St', className: 'text-[#8793A1]' };
}

function buildPartyPokePaste(party: PvERoguelikeMemberPreview[]): string {
  return party
    .map((mon) => {
      const itemPart = mon.item ? ` @ ${mon.item}` : '';
      const lines: string[] = [`${mon.species}${itemPart}`];
      if (mon.ability) lines.push(`Ability: ${mon.ability}`);
      const level = mon.statsLevel ?? mon.level ?? 50;
      lines.push(`Level: ${level}`);
      if (mon.evs) lines.push(`EVs: ${mon.evs}`);
      if (mon.nature) lines.push(`${mon.nature} Nature`);
      for (const mv of mon.moves) {
        lines.push(`- ${mv}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

const DrawerSprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
  sizeClass?: string;
}> = ({ dexNum, species, spriteId, sizeClass = 'w-9 h-9' }) => {
  const candidates = useMemo(
    () => getPvESpriteCandidates(dexNum, spriteId, species),
    [dexNum, spriteId, species]
  );
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, spriteId, species]);

  const url = candidates[step] ?? null;

  return (
    <div
      className={`${sizeClass} shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5`}
    >
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-[9px] font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

export const TowerTeamDrawer: React.FC<TowerTeamDrawerProps> = ({
  party,
  format = 'singles',
  selectedPartyIndex,
  onSelectPartyIndex,
  activeTab,
  coins,
  isOpen,
  onToggleOpen,
  mutatingRun = false,
  onReorderParty,
  onReorderMoves,
  replacementTargetSpecies = null,
  onSelectReplacementSlot,
  onCancelReplacement,
  readOnly = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [dragPartyIdx, setDragPartyIdx] = useState<number | null>(null);
  const [dragOverPartyIdx, setDragOverPartyIdx] = useState<number | null>(null);
  const [dragMoveSlot, setDragMoveSlot] = useState<number | null>(null);
  const [dragOverMoveSlot, setDragOverMoveSlot] = useState<number | null>(null);

  const partySignature = party
    .map((mon) => `${mon.lineId}:${mon.species}:${mon.item || ''}:${mon.moves.join(',')}`)
    .join('|');

  useEffect(() => {
    setDragPartyIdx(null);
    setDragOverPartyIdx(null);
    setDragMoveSlot(null);
    setDragOverMoveSlot(null);
  }, [partySignature, selectedPartyIndex]);

  if (!party || party.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(party.length - 1, selectedPartyIndex));
  const selectedMon = party[safeIdx];
  const isReplacementMode = Boolean(!readOnly && replacementTargetSpecies && onSelectReplacementSlot);
  const canReorderParty = Boolean(
    !readOnly && !isReplacementMode && onReorderParty && party.length >= 2 && !mutatingRun
  );
  const canReorderMoves = Boolean(!readOnly && !isReplacementMode && onReorderMoves && !mutatingRun);
  const contextLabel = readOnly
    ? 'Equipe final da escalada'
    : isReplacementMode
      ? `Escolha quem sai → ${replacementTargetSpecies}`
      : TAB_CONTEXT_LABEL[activeTab] || 'Equipe na Torre';

  const handleCopyPaste = async () => {
    const paste = buildPartyPokePaste(party);
    try {
      await navigator.clipboard.writeText(paste);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignora indisponibilidade de clipboard
    }
  };

  const selectedLevel = selectedMon.statsLevel ?? selectedMon.level ?? 50;
  const selectedKit = resolveEvKitDisplay(selectedMon);
  const selectedIvSummary = formatIvSummary(selectedMon.ivsMap);
  const selectedIsLead = safeIdx === 0 || (format === 'doubles' && safeIdx === 1);
  const selectedMovesList: PvEMoveMeta[] =
    Array.isArray(selectedMon.movesMeta) && selectedMon.movesMeta.length > 0
      ? selectedMon.movesMeta
      : selectedMon.moves.map((name) => ({
          name,
          type: '',
          category: '',
          basePower: 0,
          accuracy: null,
          priority: 0,
        }));

  return (
    <aside
      aria-label="Gaveta do time da Torre"
      data-testid="tower-team-drawer"
      data-open={isOpen ? 'true' : 'false'}
      className="fixed right-0 top-[74px] z-30 pointer-events-none flex items-start xl:static xl:h-full xl:right-auto xl:z-20 xl:pointer-events-auto xl:flex xl:flex-col xl:w-full"
    >
      <div
        className={`relative pointer-events-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform xl:translate-x-0 xl:w-full xl:h-full xl:flex xl:flex-col ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Alça retrátil apenas em telas menores (< xl); no desktop permanece sempre aberta */}
        <button
          type="button"
          onClick={onToggleOpen}
          data-testid="tower-team-drawer-toggle"
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Recolher gaveta do time' : 'Abrir gaveta do time'}
          title={isOpen ? 'Recolher time' : `Abrir time (${party.length}/6)`}
          className={`xl:hidden absolute right-full top-5 flex flex-col items-center justify-center gap-1.5 rounded-l-sm border border-r-0 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
            isOpen
              ? 'w-7 py-3 border-[#28313C] bg-[#0D131D]/95 text-[#8793A1] hover:text-[#38C8E8] hover:border-[#38C8E8]/60 shadow-[-6px_4px_18px_rgba(0,0,0,0.4)]'
              : 'w-12 py-2.5 px-1.5 border-[#38C8E8]/65 bg-[#0D1522]/95 text-[#F0F2F5] hover:border-[#38C8E8] hover:bg-[#111E30] shadow-[-8px_6px_24px_rgba(0,0,0,0.55)]'
          }`}
        >
          {isOpen ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38C8E8] opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#38C8E8]" />
              </span>
              <ChevronLeft className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
              {selectedMon && (
                <DrawerSprite
                  dexNum={selectedMon.dexNum}
                  species={selectedMon.species}
                  spriteId={selectedMon.spriteId}
                  sizeClass="w-8 h-8"
                />
              )}
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-[#E6ECF3] leading-none">
                Time
              </span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-[#38C8E8] leading-none">
                {party.length}/6
              </span>
            </>
          )}
        </button>

        {/* Corpo da lateral fixa do Time */}
        <div
          className={`w-[320px] xl:w-full max-h-[calc(100vh-92px)] xl:max-h-none xl:flex-1 flex flex-col rounded-l-sm xl:rounded-sm border border-r-0 xl:border-r border-[#28313C] bg-[#0B0F15]/96 backdrop-blur-md shadow-[-14px_8px_36px_rgba(0,0,0,0.62)] xl:shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-opacity duration-200 xl:opacity-100 xl:pointer-events-auto ${
            isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="h-[2px] w-full gls-rainbow-line opacity-75 shrink-0" />

          {/* Cabeçalho da gaveta: Time X/6 + Moedas + Copiar PokePaste */}
          <div className="px-3 py-2 border-b border-[#1E2734] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                <span className="text-xs font-bold text-[#F0F2F5] truncate">
                  Time da Torre
                </span>
                <span className="font-mono text-[10px] text-[#38C8E8] tabular-nums shrink-0">
                  {party.length}/6
                </span>
              </div>
              <div className="text-[10px] font-mono text-[#8793A1] truncate mt-0.5">
                {contextLabel}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {typeof coins === 'number' && (
                <div
                  data-testid="tower-drawer-coins"
                  title={`${coins} moedas`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-500/35 bg-amber-500/10 text-amber-300 font-mono text-[11px] font-bold tabular-nums leading-none"
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span>{coins}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleCopyPaste}
                data-testid="tower-drawer-copy-paste"
                title={copied ? 'PokePaste copiado' : 'Copiar PokePaste da equipe'}
                aria-label="Copiar PokePaste da equipe"
                className="inline-flex items-center justify-center p-1.5 rounded border border-[#242E3B] bg-[#101620] text-[#9AA6B4] hover:border-[#38C8E8]/60 hover:text-[#38C8E8] transition-colors cursor-pointer shrink-0"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Fechar gaveta do time"
                className="xl:hidden p-1 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#17202D] transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Aviso de substituição (quando o time está 6/6 e jogador clicou em Substituir no recrutamento) */}
          {isReplacementMode && (
            <div
              className="px-3 py-2 border-b border-red-400/35 bg-red-500/12 flex items-center justify-between gap-2 text-[11px] shrink-0"
              data-testid="tower-party-replacement-banner"
            >
              <div className="flex items-center gap-1.5 text-red-100 min-w-0">
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                <span className="truncate">
                  Clique quem sai →{' '}
                  <strong className="text-[#38C8E8]">{replacementTargetSpecies}</strong>
                </span>
              </div>
              {onCancelReplacement && (
                <button
                  type="button"
                  disabled={mutatingRun}
                  onClick={onCancelReplacement}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                  <span>Cancelar</span>
                </button>
              )}
            </div>
          )}

          {/* Corpo da lateral: rolável apenas em telas menores (< xl); no desktop expande junto com a coluna esquerda */}
          <div className="flex-1 min-h-0 overflow-y-auto xl:overflow-visible p-2.5 space-y-2.5">
            {/* 1. Lista do time (seleção + drag-and-drop de ordem de entrada) */}
            <div className="space-y-1">
              {canReorderParty && (
                <div className="px-0.5 flex items-center justify-between text-[9.5px] font-mono text-[#6E7C8C]">
                  <span>Arraste para mudar a ordem</span>
                  <span>Clique para inspecionar</span>
                </div>
              )}

              <div className="space-y-1" data-testid="tower-drawer-roster">
                {party.map((mon, idx) => {
                  const isSelected = idx === safeIdx;
                  const isLead = idx === 0 || (format === 'doubles' && idx === 1);
                  const isDragSource = dragPartyIdx === idx;
                  const isDropTarget =
                    dragPartyIdx !== null && dragOverPartyIdx === idx && dragPartyIdx !== idx;
                  const kit = resolveEvKitDisplay(mon);

                  return (
                    <div
                      key={`${mon.lineId}-drawer-${idx}`}
                      role="button"
                      tabIndex={0}
                      data-testid={`tower-drawer-member-${idx}`}
                      aria-pressed={isSelected}
                      draggable={canReorderParty}
                      onClick={() => {
                        if (isReplacementMode && !mutatingRun) {
                          onSelectReplacementSlot?.(idx);
                          return;
                        }
                        onSelectPartyIndex(idx);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (isReplacementMode && !mutatingRun) {
                            onSelectReplacementSlot?.(idx);
                          } else {
                            onSelectPartyIndex(idx);
                          }
                        }
                      }}
                      onDragStart={(e) => {
                        if (!canReorderParty) return;
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', `drawer-party:${idx}`);
                        setDragPartyIdx(idx);
                      }}
                      onDragOver={(e) => {
                        if (!canReorderParty || dragPartyIdx === null) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverPartyIdx !== idx) setDragOverPartyIdx(idx);
                      }}
                      onDrop={(e) => {
                        if (!canReorderParty || dragPartyIdx === null) return;
                        e.preventDefault();
                        const from = dragPartyIdx;
                        setDragPartyIdx(null);
                        setDragOverPartyIdx(null);
                        if (from !== idx && onReorderParty) {
                          void onReorderParty(from, idx);
                          if (selectedPartyIndex === from) {
                            onSelectPartyIndex(idx);
                          } else if (selectedPartyIndex === idx) {
                            onSelectPartyIndex(from);
                          }
                        }
                      }}
                      onDragEnd={() => {
                        setDragPartyIdx(null);
                        setDragOverPartyIdx(null);
                      }}
                      className={`w-full rounded border px-2 py-1.5 text-left transition-all duration-150 flex items-center gap-2 select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
                        isReplacementMode
                          ? 'cursor-pointer border-red-400/50 bg-red-500/8 hover:border-red-400 hover:bg-red-500/15'
                          : isDropTarget
                            ? 'border-[#38C8E8] bg-[#132234] ring-1 ring-[#38C8E8]/60 cursor-grabbing'
                            : isDragSource
                              ? 'border-[#38C8E8]/60 bg-[#0D1219] opacity-60 cursor-grabbing'
                              : isSelected
                                ? 'border-[#38C8E8] bg-[#111E2E] shadow-[inset_0_0_0_1px_rgba(56,200,232,0.18)] cursor-pointer'
                                : 'border-[#1E2734] bg-[#0D1219] hover:border-[#3A4859] hover:bg-[#111822] cursor-pointer'
                      }`}
                    >
                      {canReorderParty && (
                        <GripVertical
                          className="w-3.5 h-3.5 text-[#566475] shrink-0 cursor-grab active:cursor-grabbing"
                          aria-hidden="true"
                        />
                      )}

                      <DrawerSprite
                        dexNum={mon.dexNum}
                        species={mon.species}
                        spriteId={mon.spriteId}
                        sizeClass="w-8 h-8"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`font-mono text-[9.5px] px-1 py-0.5 rounded border leading-none shrink-0 ${
                                isLead
                                  ? 'border-[#38C8E8]/45 bg-[#38C8E8]/12 text-[#38C8E8] font-bold'
                                  : 'border-[#242E3B] bg-[#111722] text-[#7E8C9B]'
                              }`}
                            >
                              #{idx + 1}
                              {isLead ? ' Líder' : ''}
                            </span>
                            <span className="text-xs font-bold text-[#F0F2F5] truncate">
                              {mon.species}
                            </span>
                          </div>
                          {isReplacementMode ? (
                            <span className="font-mono text-[9px] uppercase text-red-300 font-semibold shrink-0">
                              Trocar
                            </span>
                          ) : isSelected ? (
                            <span className="font-mono text-[9px] uppercase tracking-[0.05em] text-[#38C8E8] font-semibold shrink-0">
                              Ativo
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono text-[#8793A1] mt-0.5 min-w-0">
                          <span className="inline-flex items-center gap-1 min-w-0 truncate">
                            {mon.item ? (
                              <>
                                <ItemSprite
                                  name={mon.item}
                                  className="w-3 h-3 object-contain shrink-0"
                                  loading="lazy"
                                />
                                <span className="truncate text-[#C3CCD6]">{mon.item}</span>
                              </>
                            ) : (
                              <span className="text-[#5C6877]">Sem item</span>
                            )}
                          </span>
                          <span className="text-[9.5px] text-[#6E7C8C] truncate shrink-0">
                            {mon.nature || kit.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Ficha completa do Pokémon selecionado (todas as informações da antiga aba Time) */}
            <section
              data-testid="tower-drawer-inspector"
              className="rounded border border-[#243040] bg-[#0D131D] p-3 space-y-2.5"
            >
              {/* Cabeçalho do Pokémon inspecionado */}
              <div className="flex items-start gap-2.5 min-w-0">
                <DrawerSprite
                  dexNum={selectedMon.dexNum}
                  species={selectedMon.species}
                  spriteId={selectedMon.spriteId}
                  sizeClass="w-11 h-11"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] font-bold text-[#38C8E8] shrink-0">
                        #{safeIdx + 1}
                        {selectedIsLead ? ' Líder' : ''}
                      </span>
                      <h3
                        className="text-sm font-bold text-[#F0F2F5] truncate"
                        title={selectedMon.species}
                      >
                        {selectedMon.species}
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-[#38C8E8] shrink-0 whitespace-nowrap">
                      Nv.{selectedLevel} · {getStageLabel(selectedMon)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {selectedMon.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded border text-[9.5px] font-mono leading-none ${selectedKit.badgeClass}`}
                      title={selectedKit.evs}
                    >
                      {selectedKit.label}
                    </span>
                  </div>

                  <div className="text-[10px] font-mono min-w-0">
                    {selectedMon.nextEvolutionSpecies ? (
                      <span className="flex items-center gap-1 text-emerald-300 min-w-0">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          Evolui → {selectedMon.nextEvolutionSpecies}
                          {typeof selectedMon.battlesUntilEvolution === 'number' &&
                          selectedMon.battlesUntilEvolution > 0
                            ? ` (${selectedMon.battlesUntilEvolution}v)`
                            : ' (próxima vitória)'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#6E7C8C]">Forma final</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Especificações competitivas */}
              <div className="border-t border-[#1C2532] pt-2 space-y-1 text-[10.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                    Item
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#E6ECF3] min-w-0 truncate">
                    {selectedMon.item && (
                      <ItemSprite
                        name={selectedMon.item}
                        className="w-3.5 h-3.5 object-contain shrink-0"
                        loading="lazy"
                      />
                    )}
                    <span className="truncate">{selectedMon.item || 'Sem item'}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                    Habilidade
                  </span>
                  <span className="font-mono text-[#E6ECF3] truncate text-right">
                    {selectedMon.ability || '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                    Natureza
                  </span>
                  <span className="font-mono text-[#E6ECF3] truncate text-right">
                    {selectedMon.nature || '—'}
                    {selectedMon.naturePlus && selectedMon.natureMinus ? (
                      <span className="ml-1 text-[9.5px]">
                        (
                        <span className="text-emerald-300">
                          +{STAT_NAME_SHORT[selectedMon.naturePlus]}
                        </span>
                        ,{' '}
                        <span className="text-rose-300">
                          -{STAT_NAME_SHORT[selectedMon.natureMinus]}
                        </span>
                        )
                      </span>
                    ) : selectedMon.nature ? (
                      <span className="ml-1 text-[9.5px] text-[#6E7C8C]">(Neutra)</span>
                    ) : null}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                    EVs
                  </span>
                  <span className="font-mono text-[10px] text-[#38C8E8] text-right truncate">
                    {selectedMon.evs || selectedKit.evs}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#6E7C8C] shrink-0">
                    IVs
                  </span>
                  <span className="font-mono text-[10px] text-[#8793A1] text-right">
                    {selectedIvSummary}
                  </span>
                </div>
              </div>

              {/* Atributos finais (Nv.50) + Mega */}
              {selectedMon.stats && (
                <div className="border-t border-[#1C2532] pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[9.5px] font-mono text-[#6E7C8C]">
                    <span>Atributos finais (Nv.{selectedLevel})</span>
                    {typeof selectedMon.bst === 'number' && <span>BST {selectedMon.bst}</span>}
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {STAT_COLUMNS.map(({ key, label }) => {
                      const isPlus = selectedMon.naturePlus === key;
                      const isMinus = selectedMon.natureMinus === key;
                      const spVal = selectedMon.evsMap?.[key] ?? 0;
                      const finalVal = selectedMon.stats![key];
                      const baseVal = selectedMon.baseStats?.[key];
                      return (
                        <div
                          key={key}
                          className={`rounded border px-1 py-1 text-center ${
                            isPlus
                              ? 'bg-[#111923] border-emerald-500/35'
                              : isMinus
                                ? 'bg-[#15141D] border-rose-500/30'
                                : 'bg-[#111722] border-[#1E2633]'
                          }`}
                          title={
                            baseVal !== undefined
                              ? `${label}: ${finalVal} (Base ${baseVal} · ${spVal} EV · 31 IV)`
                              : `${label}: ${finalVal}`
                          }
                        >
                          <div
                            className={`text-[8.5px] font-mono uppercase leading-none ${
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
                            className={`text-[11px] font-mono font-bold tabular-nums mt-0.5 leading-tight ${
                              isPlus
                                ? 'text-emerald-200'
                                : isMinus
                                  ? 'text-rose-200'
                                  : 'text-[#F0F2F5]'
                            }`}
                          >
                            {finalVal}
                          </div>
                          <div
                            className={`text-[8.5px] font-mono tabular-nums leading-none mt-0.5 ${
                              spVal > 0 ? 'text-[#38C8E8]' : 'text-[#3D4958]'
                            }`}
                          >
                            {spVal > 0 ? spVal : '·'}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {selectedMon.megaForm && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[9px] font-mono text-fuchsia-300/90">
                        <span className="truncate">Mega: {selectedMon.megaForm.species}</span>
                        <span className="shrink-0">BST {selectedMon.megaForm.bst}</span>
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {STAT_COLUMNS.map(({ key, label }) => {
                          const isPlus = selectedMon.naturePlus === key;
                          const isMinus = selectedMon.natureMinus === key;
                          const megaVal = selectedMon.megaForm!.stats[key];
                          return (
                            <div
                              key={`mega-${key}`}
                              className="rounded bg-[#161224] border border-fuchsia-500/30 px-1 py-0.5 text-center"
                              title={`Mega ${label}: ${megaVal} (Base ${selectedMon.megaForm!.baseStats[key]})`}
                            >
                              <div
                                className={`text-[10px] font-mono font-bold tabular-nums leading-tight ${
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
              )}

              {/* 4 Golpes (2x2 com drag-and-drop para reordenar) */}
              <div className="border-t border-[#1C2532] pt-2 space-y-1.5">
                <div className="flex items-center justify-between text-[9.5px] font-mono text-[#6E7C8C]">
                  <span>Golpes</span>
                  {canReorderMoves && <span>Arraste p/ reordenar</span>}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedMovesList.map((mv, slotIdx) => {
                    const cat = getCategoryShort(mv.category);
                    const typeKey = mv.type.toLowerCase();
                    const dotClass = TYPE_COLORS[typeKey] ?? 'bg-[#384657]';
                    const hasMeta = Boolean(mv.type);
                    const isMoveDragSource = dragMoveSlot === slotIdx;
                    const isMoveDropTarget =
                      dragMoveSlot !== null &&
                      dragMoveSlot !== slotIdx &&
                      dragOverMoveSlot === slotIdx;

                    return (
                      <div
                        key={`${mv.name}-${slotIdx}`}
                        draggable={canReorderMoves}
                        data-testid={`tower-drawer-move-slot-${slotIdx}`}
                        onDragStart={(e) => {
                          if (!canReorderMoves) return;
                          e.stopPropagation();
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `drawer-move:${safeIdx}:${slotIdx}`);
                          setDragMoveSlot(slotIdx);
                        }}
                        onDragOver={(e) => {
                          if (!canReorderMoves || dragMoveSlot === null) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverMoveSlot !== slotIdx) setDragOverMoveSlot(slotIdx);
                        }}
                        onDrop={(e) => {
                          if (!canReorderMoves || dragMoveSlot === null) return;
                          e.preventDefault();
                          e.stopPropagation();
                          const fromSlot = dragMoveSlot;
                          setDragMoveSlot(null);
                          setDragOverMoveSlot(null);
                          if (fromSlot !== slotIdx && onReorderMoves) {
                            void onReorderMoves(safeIdx, fromSlot, slotIdx);
                          }
                        }}
                        onDragEnd={(e) => {
                          e.stopPropagation();
                          setDragMoveSlot(null);
                          setDragOverMoveSlot(null);
                        }}
                        className={`rounded border px-2 py-1 min-w-0 transition-colors ${
                          canReorderMoves ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isMoveDropTarget
                            ? 'border-[#38C8E8] bg-[#16283B] ring-1 ring-[#38C8E8]/60'
                            : isMoveDragSource
                              ? 'border-[#38C8E8]/60 bg-[#141A24] opacity-65'
                              : 'bg-[#121923] border-[#222B36]'
                        }`}
                        title={
                          hasMeta
                            ? `${mv.name} · ${mv.type} · ${mv.category}${
                                mv.basePower > 0 ? ` · ${mv.basePower} BP` : ''
                              }${mv.accuracy ? ` · ${mv.accuracy}% Acc` : ' · Infalível'}`
                            : mv.name
                        }
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {hasMeta && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass.split(' ')[0]}`}
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-[10.5px] font-mono font-medium text-[#E6ECF3] truncate">
                            {mv.name}
                          </span>
                        </div>
                        {hasMeta && (
                          <div className="flex items-center justify-between gap-1 text-[8.5px] font-mono text-[#8793A1] mt-0.5 leading-none">
                            <span className={cat.className}>
                              {mv.type} · {cat.label}
                            </span>
                            <span className="tabular-nums shrink-0">
                              {mv.basePower > 0 ? `${mv.basePower}` : '—'}
                              {mv.accuracy ? `/${mv.accuracy}%` : '/—'}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </aside>
  );
};
