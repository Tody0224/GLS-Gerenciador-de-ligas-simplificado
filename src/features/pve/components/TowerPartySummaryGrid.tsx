import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Check,
  Copy,
  GripVertical,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PvEFormat,
  PvEMoveMeta,
  PvERoguelikeMemberPreview,
  PvEStatKey,
  PvEStatMap,
} from '../../../domain/models/pve';
import {
  checkTowerItemSwapCompatibility,
  getPvESpriteCandidates,
  resolveEvKitDisplay,
} from '../../../domain/pveRules';
import { TYPE_COLORS } from '../../../domain/constants/types';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TypeBadge } from '../../../components/pokemon/TypeBadge';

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

function formatNatureSummary(mon: PvERoguelikeMemberPreview): string {
  if (!mon.nature) return '—';
  if (mon.naturePlus && mon.natureMinus) {
    return `${mon.nature} (+${STAT_NAME_SHORT[mon.naturePlus]}, -${STAT_NAME_SHORT[mon.natureMinus]})`;
  }
  return `${mon.nature} (Neutra)`;
}

function buildPartyPokePaste(party: PvERoguelikeMemberPreview[], format: PvEFormat): string {
  return party
    .map((mon) => {
      const itemPart = mon.item ? ` @ ${mon.item}` : '';
      const lines: string[] = [`${mon.species}${itemPart}`];
      if (mon.ability) lines.push(`Ability: ${mon.ability}`);
      const level = mon.statsLevel ?? mon.level ?? (format === 'doubles' ? 50 : 100);
      if (level !== 100 || format === 'doubles') {
        lines.push(`Level: ${level}`);
      }
      if (mon.evs) lines.push(`EVs: ${mon.evs}`);
      if (mon.ivsMap) {
        const non31 = STAT_COLUMNS.filter(({ key }) => Number(mon.ivsMap![key]) !== 31).map(
          ({ key, label }) => `${mon.ivsMap![key]} ${label}`
        );
        if (non31.length > 0) lines.push(`IVs: ${non31.join(' / ')}`);
      }
      if (mon.nature) lines.push(`${mon.nature} Nature`);
      for (const mv of mon.moves) {
        lines.push(`- ${mv}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

function getCategoryShort(category: string): { label: string; className: string } {
  if (category === 'Physical') return { label: 'Fís', className: 'text-orange-300' };
  if (category === 'Special') return { label: 'Esp', className: 'text-sky-300' };
  return { label: 'St', className: 'text-[#8793A1]' };
}

const PartySprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
}> = ({ dexNum, species, spriteId }) => {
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
    <div className="w-12 h-12 shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5">
      {url ? (
        <img
          src={url}
          alt={species}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setStep((prev) => prev + 1)}
        />
      ) : (
        <span className="font-mono text-xs font-semibold text-[#8793A1]">
          {species.slice(0, 3).toUpperCase()}
        </span>
      )}
    </div>
  );
};

interface TowerPartySummaryGridProps {
  party: PvERoguelikeMemberPreview[];
  format: PvEFormat;
  columns?: 2 | 3;
  showCopyPaste?: boolean;
  headerTitle?: string;
  headerSubtitle?: string;
  enableItemSwap?: boolean;
  enableInventoryActions?: boolean;
  enablePartyReorder?: boolean;
  enableMoveReorder?: boolean;
  inventoryFull?: boolean;
  mutatingRun?: boolean;
  onSwapItems?: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onStoreItem?: (
    partyIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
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
}

export const TowerPartySummaryGrid: React.FC<TowerPartySummaryGridProps> = ({
  party,
  format,
  columns = 2,
  showCopyPaste = true,
  headerTitle,
  headerSubtitle,
  enableItemSwap = false,
  enableInventoryActions = false,
  enablePartyReorder = false,
  enableMoveReorder = false,
  inventoryFull = false,
  mutatingRun = false,
  onSwapItems,
  onStoreItem,
  onReorderParty,
  onReorderMoves,
  replacementTargetSpecies = null,
  onSelectReplacementSlot,
  onCancelReplacement,
}) => {
  const [copied, setCopied] = useState(false);
  const [swapSourceIndex, setSwapSourceIndex] = useState<number | null>(null);
  const [dragPartyIdx, setDragPartyIdx] = useState<number | null>(null);
  const [dragOverPartyIdx, setDragOverPartyIdx] = useState<number | null>(null);
  const [dragMoveRef, setDragMoveRef] = useState<{ partyIdx: number; slotIdx: number } | null>(null);
  const [dragOverMoveRef, setDragOverMoveRef] = useState<{ partyIdx: number; slotIdx: number } | null>(null);
  const [swapFeedback, setSwapFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const partySignature = party
    .map((mon) => `${mon.lineId}:${mon.species}:${mon.item || ''}:${mon.evKitId || ''}:${mon.nature || ''}:${mon.moves.join(',')}`)
    .join('|');

  useEffect(() => {
    setSwapSourceIndex(null);
    setDragPartyIdx(null);
    setDragOverPartyIdx(null);
    setDragMoveRef(null);
    setDragOverMoveRef(null);
  }, [partySignature]);

  if (!party || party.length === 0) {
    return <p className="text-xs text-[#8793A1]">Sem Pokémon na equipe.</p>;
  }

  const isReplacementMode = Boolean(replacementTargetSpecies && onSelectReplacementSlot);
  const canSwapItems = Boolean(!isReplacementMode && enableItemSwap && onSwapItems && party.length >= 2);
  const canReorderParty = Boolean(!isReplacementMode && enablePartyReorder && onReorderParty && party.length >= 2 && !mutatingRun);
  const canReorderMoves = Boolean(!isReplacementMode && enableMoveReorder && onReorderMoves && !mutatingRun);
  const swapSourceMember =
    swapSourceIndex !== null && party[swapSourceIndex] ? party[swapSourceIndex] : null;

  const handleConfirmSwap = async (targetIndex: number) => {
    if (!onSwapItems || swapSourceIndex === null || swapSourceIndex === targetIndex) return;
    const fromMon = party[swapSourceIndex];
    const toMon = party[targetIndex];
    if (!fromMon || !toMon) return;
    setSwapFeedback(null);
    const res = await onSwapItems(swapSourceIndex, targetIndex);
    setSwapSourceIndex(null);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setSwapFeedback({
          type: 'success',
          text: `${fromMon.species} e ${toMon.species} trocaram de item!`,
        });
      } else {
        setSwapFeedback({
          type: 'error',
          text: res.error || 'Não foi possível trocar os itens.',
        });
      }
    }
  };

  const handleStoreItem = async (partyIdx: number) => {
    if (!onStoreItem) return;
    const mon = party[partyIdx];
    if (!mon?.item) return;
    setSwapFeedback(null);
    setSwapSourceIndex(null);
    const prevItem = mon.item;
    const res = await onStoreItem(partyIdx);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setSwapFeedback({
          type: 'success',
          text: `${prevItem} de ${mon.species} guardado na Mochila de Itens!`,
        });
      } else {
        setSwapFeedback({
          type: 'error',
          text: res.error || 'Não foi possível guardar o item na Mochila.',
        });
      }
    }
  };

  const handleCopyPaste = async () => {
    const paste = buildPartyPokePaste(party, format);
    try {
      await navigator.clipboard.writeText(paste);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Silencioso caso clipboard não esteja disponível no iframe
    }
  };

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'
      : 'grid grid-cols-1 md:grid-cols-2 gap-3';

  return (
    <div className="space-y-3">
      {(headerTitle || headerSubtitle || showCopyPaste) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            {headerTitle && (
              <h2
                className="text-sm sm:text-base font-bold text-[#F0F2F5]"
                style={{ fontFamily: 'Space Grotesk, sans-serif' }}
              >
                {headerTitle}
              </h2>
            )}
            {headerSubtitle && (
              <p className="text-xs text-[#8793A1]">{headerSubtitle}</p>
            )}
          </div>
          {showCopyPaste && (
            <button
              type="button"
              onClick={handleCopyPaste}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-medium bg-[#0B0E14] border border-[#28313C] text-[#C8D2DE] hover:border-[#38C8E8]/60 hover:text-[#38C8E8] transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-300">PokePaste copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar PokePaste</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {isReplacementMode && (
        <div
          className="rounded border border-red-400/55 bg-red-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          data-testid="tower-party-replacement-banner"
        >
          <div className="flex items-center gap-2 text-[#F0F2F5] min-w-0">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
            <span className="truncate">
              Clique no Pokémon da sua equipe abaixo que vai sair para entrar{' '}
              <strong className="text-[#38C8E8]">{replacementTargetSpecies}</strong>
            </span>
          </div>
          {onCancelReplacement && (
            <button
              type="button"
              disabled={mutatingRun}
              onClick={onCancelReplacement}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:text-white cursor-pointer shrink-0 disabled:opacity-50"
            >
              <X className="w-3 h-3" />
              <span>Cancelar</span>
            </button>
          )}
        </div>
      )}

      {canSwapItems && swapSourceMember && (
        <div
          className="rounded border border-[#38C8E8]/55 bg-[#0F1B28] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          data-testid="tower-item-swap-banner"
        >
          <div className="flex items-center gap-2 text-[#D7DFE8] min-w-0">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
            <span className="truncate">
              Trocando item de <strong className="text-[#F0F2F5]">{swapSourceMember.species}</strong>{' '}
              <span className="font-mono text-[#38C8E8]">
                ({swapSourceMember.item || 'Sem item'})
              </span>{' '}
              — clique no Pokémon de destino
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSwapSourceIndex(null)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
            <span>Cancelar</span>
          </button>
        </div>
      )}

      {swapFeedback && (
        <div
          className={`rounded border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
            swapFeedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          <span>{swapFeedback.text}</span>
          <button
            type="button"
            onClick={() => setSwapFeedback(null)}
            aria-label="Fechar aviso"
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className={gridClass} data-testid="tower-party-summary-grid">
        {party.map((mon, idx) => {
          const level = mon.statsLevel ?? mon.level ?? (format === 'doubles' ? 50 : 100);
          const ivSummary = formatIvSummary(mon.ivsMap);
          const evKitDisplay = resolveEvKitDisplay(mon);
          const isSwapSource = swapSourceIndex === idx;
          const isPartyDragSource = dragPartyIdx === idx;
          const isPartyDropTarget = dragPartyIdx !== null && dragOverPartyIdx === idx && dragPartyIdx !== idx;
          const isLeadSlot = idx === 0 || (format === 'doubles' && idx === 1);
          const swapCompat =
            canSwapItems && swapSourceMember && !isSwapSource
              ? checkTowerItemSwapCompatibility(swapSourceMember, mon)
              : null;
          const movesList: PvEMoveMeta[] =
            Array.isArray(mon.movesMeta) && mon.movesMeta.length > 0
              ? mon.movesMeta
              : mon.moves.map((name) => ({
                  name,
                  type: '',
                  category: '',
                  basePower: 0,
                  accuracy: null,
                  priority: 0,
                }));

          return (
            <article
              key={`${mon.lineId}-${idx}`}
              data-testid={`tower-party-card-${idx}`}
              role={isReplacementMode ? 'button' : undefined}
              tabIndex={isReplacementMode && !mutatingRun ? 0 : undefined}
              onClick={
                isReplacementMode && !mutatingRun
                  ? () => onSelectReplacementSlot?.(idx)
                  : undefined
              }
              onKeyDown={
                isReplacementMode && !mutatingRun
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectReplacementSlot?.(idx);
                      }
                    }
                  : undefined
              }
              draggable={canReorderParty}
              onDragStart={(e) => {
                if (!canReorderParty || dragMoveRef !== null) return;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', `party:${idx}`);
                setDragPartyIdx(idx);
              }}
              onDragOver={(e) => {
                if (!canReorderParty || dragPartyIdx === null || dragMoveRef !== null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverPartyIdx !== idx) setDragOverPartyIdx(idx);
              }}
              onDrop={(e) => {
                if (!canReorderParty || dragPartyIdx === null || dragMoveRef !== null) return;
                e.preventDefault();
                const from = dragPartyIdx;
                setDragPartyIdx(null);
                setDragOverPartyIdx(null);
                if (from !== idx && onReorderParty) {
                  void onReorderParty(from, idx);
                }
              }}
              onDragEnd={() => {
                setDragPartyIdx(null);
                setDragOverPartyIdx(null);
              }}
              className={`relative border rounded p-3 flex flex-col gap-2.5 min-w-0 transition-colors ${
                isReplacementMode
                  ? mutatingRun
                    ? 'cursor-not-allowed opacity-60 border-[#28313C] bg-[#0B0E14]'
                    : 'cursor-pointer border-red-400/45 bg-[#0B0E14] hover:border-red-400 hover:bg-red-500/8 ring-1 ring-red-400/20 hover:ring-red-400/60'
                  : canReorderParty
                    ? 'cursor-grab active:cursor-grabbing'
                    : ''
              } ${
                !isReplacementMode && isPartyDropTarget
                  ? 'border-[#38C8E8] bg-[#132234] ring-1 ring-[#38C8E8]/60'
                  : !isReplacementMode && isPartyDragSource
                    ? 'border-[#38C8E8]/70 opacity-70 bg-[#0B0E14]'
                    : !isReplacementMode && isSwapSource
                      ? 'border-[#38C8E8] bg-[#0F1B28]'
                      : !isReplacementMode && swapCompat?.allowed
                        ? 'border-emerald-500/45 bg-[#0B0E14]'
                        : !isReplacementMode
                          ? 'border-[#28313C] bg-[#0B0E14]'
                          : ''
              }`}
            >
              {isReplacementMode && (
                <div className="flex items-center justify-between gap-2 rounded bg-red-500/12 border border-red-400/35 px-2.5 py-1.5 text-[11px] font-semibold text-red-200">
                  <span className="truncate">Substituir {mon.species}</span>
                  <span className="font-mono text-[10px] text-[#38C8E8] shrink-0">
                    → {replacementTargetSpecies}
                  </span>
                </div>
              )}

              {/* Cabeçalho: sprite, nome, ordem na equipe, nível/estágio, tipos, papel e evolução */}
              <div className="flex items-start gap-2.5 min-w-0">
                <PartySprite
                  dexNum={mon.dexNum}
                  species={mon.species}
                  spriteId={mon.spriteId}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {canReorderParty && (
                        <GripVertical
                          className="w-3.5 h-3.5 text-[#6E7C8C] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-mono text-[10px] px-1 py-0.5 rounded border shrink-0 leading-none ${
                          isLeadSlot
                            ? 'border-[#38C8E8]/50 bg-[#38C8E8]/12 text-[#38C8E8] font-bold'
                            : 'border-[#242E3B] bg-[#111722] text-[#8793A1]'
                        }`}
                        title={
                          isLeadSlot
                            ? 'Entra como titular no início da batalha'
                            : `Posição #${idx + 1} na equipe`
                        }
                      >
                        #{idx + 1}
                        {isLeadSlot ? ' Líder' : ''}
                      </span>
                      <h3 className="text-sm font-bold text-[#F0F2F5] truncate" title={mon.species}>
                        {mon.species}
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] text-[#38C8E8] shrink-0 whitespace-nowrap">
                      Nv.{level} · {getStageLabel(mon)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {mon.types.map((t) => (
                      <TypeBadge key={t} type={t} size="sm" />
                    ))}
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono leading-none ${evKitDisplay.badgeClass}`}
                      title={evKitDisplay.evs}
                    >
                      {evKitDisplay.label}
                    </span>
                  </div>

                  <div className="text-[10px] font-mono min-w-0">
                    {mon.nextEvolutionSpecies ? (
                      <span
                        className="flex items-center gap-1 text-emerald-300 min-w-0 max-w-full"
                        title={`Evolui → ${mon.nextEvolutionSpecies}${
                          typeof mon.battlesUntilEvolution === 'number' &&
                          mon.battlesUntilEvolution > 0
                            ? ` (${mon.battlesUntilEvolution}v)`
                            : ' (próxima vitória)'
                        }`}
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate min-w-0">
                          Evolui → {mon.nextEvolutionSpecies}
                          {typeof mon.battlesUntilEvolution === 'number' &&
                          mon.battlesUntilEvolution > 0
                            ? ` (${mon.battlesUntilEvolution}v)`
                            : ' (próxima vitória)'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#6E7C8C]">Forma final</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Especificações competitivas: Item (+ troca gratuita), Habilidade, Natureza, EVs, IVs */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#1D2430] pt-2 text-[11px]">
                <div className="min-w-0 col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                        Item
                      </div>
                      <div className="flex items-center gap-1 font-mono text-[#E6ECF3] min-w-0">
                        {mon.item && (
                          <ItemSprite
                            name={mon.item}
                            className="w-4 h-4 object-contain shrink-0"
                            loading="lazy"
                          />
                        )}
                        <span className="truncate" title={mon.item || 'Sem item'}>
                          {mon.item || 'Sem item'}
                        </span>
                      </div>
                    </div>

                    {(canSwapItems || (enableInventoryActions && onStoreItem && mon.item)) && (
                      <div className="shrink-0 flex items-center gap-1.5">
                        {enableInventoryActions && onStoreItem && mon.item && swapSourceIndex === null && (
                          <button
                            type="button"
                            disabled={mutatingRun || inventoryFull}
                            data-testid={`store-item-${idx}`}
                            onClick={() => void handleStoreItem(idx)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            title={
                              inventoryFull
                                ? 'Mochila cheia (6/6). Descarte ou equipe um item antes.'
                                : `Guardar ${mon.item} na Mochila de Itens`
                            }
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                            <span>Guardar</span>
                          </button>
                        )}
                        {canSwapItems &&
                          (swapSourceIndex === null ? (
                            <button
                              type="button"
                              disabled={mutatingRun}
                              data-testid={`swap-item-start-${idx}`}
                              onClick={() => {
                                setSwapFeedback(null);
                                setSwapSourceIndex(idx);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:border-[#38C8E8]/60 hover:text-[#38C8E8] transition-colors cursor-pointer disabled:opacity-45"
                              title={`Trocar item de ${mon.species} com outro Pokémon da equipe`}
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>Trocar</span>
                            </button>
                          ) : isSwapSource ? (
                            <button
                              type="button"
                              disabled={mutatingRun}
                              data-testid={`swap-item-cancel-${idx}`}
                              onClick={() => setSwapSourceIndex(null)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-[#38C8E8] text-[#080A0E] hover:bg-[#5DD5F0] transition-colors cursor-pointer disabled:opacity-45"
                            >
                              <X className="w-3 h-3" />
                              <span>Cancelar</span>
                            </button>
                          ) : swapCompat?.allowed ? (
                            <button
                              type="button"
                              disabled={mutatingRun}
                              data-testid={`swap-item-confirm-${idx}`}
                              onClick={() => void handleConfirmSwap(idx)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-emerald-400 text-[#080A0E] hover:bg-emerald-300 transition-colors cursor-pointer disabled:opacity-45"
                              title={`Dar ${swapSourceMember?.item || 'Sem item'} para ${mon.species} e entregar ${mon.item || 'Sem item'} para ${swapSourceMember?.species}`}
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>Receber {swapSourceMember?.item || 'Sem item'}</span>
                            </button>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-[#111722] border border-[#222B36] text-[#6E7C8C] cursor-not-allowed max-w-[175px] truncate"
                              title={swapCompat?.reason || 'Troca indisponível'}
                            >
                              {swapCompat?.reason || 'Indisponível'}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      Habilidade
                    </span>
                    <span
                      className="font-mono text-[#E6ECF3] truncate text-right"
                      title={mon.ability || '—'}
                    >
                      {mon.ability || '—'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      Natureza
                    </span>
                    <span
                      className="font-mono text-[11px] text-[#E6ECF3]"
                      title={formatNatureSummary(mon)}
                    >
                      {mon.nature || '—'}
                      {mon.naturePlus && mon.natureMinus ? (
                        <span className="ml-1 text-[10px]">
                          (
                          <span className="text-emerald-300">
                            +{STAT_NAME_SHORT[mon.naturePlus]}
                          </span>
                          ,{' '}
                          <span className="text-rose-300">
                            -{STAT_NAME_SHORT[mon.natureMinus]}
                          </span>
                          )
                        </span>
                      ) : mon.nature ? (
                        <span className="ml-1 text-[10px] text-[#6E7C8C]">(Neutra)</span>
                      ) : null}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      EVs
                    </span>
                    <span
                      className="font-mono text-[10px] text-[#38C8E8] break-words text-right"
                      title={mon.evs || '—'}
                    >
                      {mon.evs || '—'}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 col-span-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E7C8C]">
                      IVs
                    </span>
                    <span
                      className={`font-mono text-[10px] text-right ${
                        ivSummary === '31 em tudo' ? 'text-[#8793A1]' : 'text-amber-300'
                      }`}
                    >
                      {ivSummary}
                    </span>
                  </div>
                </div>
              </div>

              {/* Atributos finais em batalha + EVs individuais + BST */}
              {mon.stats && (
                <div className="border-t border-[#1D2430] pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#6E7C8C]">
                    <span>Atributos finais (Nv.{level})</span>
                    {typeof mon.bst === 'number' && <span>BST {mon.bst}</span>}
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {STAT_COLUMNS.map(({ key, label }) => {
                      const isPlus = mon.naturePlus === key;
                      const isMinus = mon.natureMinus === key;
                      const evVal = mon.evsMap?.[key] ?? 0;
                      const finalVal = mon.stats![key];
                      const baseVal = mon.baseStats?.[key];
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
                              ? `${label}: ${finalVal} (Base ${baseVal} · ${evVal} EV · ${mon.ivsMap?.[key] ?? 31} IV)`
                              : `${label}: ${finalVal}`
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
                  {mon.megaForm && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[9.5px] font-mono text-fuchsia-300/90">
                        <span className="truncate">Mega: {mon.megaForm.species}</span>
                        <span className="shrink-0">BST {mon.megaForm.bst}</span>
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {STAT_COLUMNS.map(({ key, label }) => {
                          const isPlus = mon.naturePlus === key;
                          const isMinus = mon.natureMinus === key;
                          const megaVal = mon.megaForm!.stats[key];
                          return (
                            <div
                              key={`mega-${key}`}
                              className="rounded bg-[#161224] border border-fuchsia-500/30 px-1 py-0.5 text-center"
                              title={`Mega ${label}: ${megaVal} (Base ${mon.megaForm!.baseStats[key]})`}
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

              {/* 4 Golpes com tipo, categoria, poder, precisão e drag-and-drop para reordenar */}
              <div className="border-t border-[#1D2430] pt-2 grid grid-cols-2 gap-1.5 mt-auto">
                {movesList.map((mv, slotIdx) => {
                  const cat = getCategoryShort(mv.category);
                  const typeKey = mv.type.toLowerCase();
                  const dotClass = TYPE_COLORS[typeKey] ?? 'bg-[#384657]';
                  const hasMeta = Boolean(mv.type);
                  const isMoveDragSource =
                    dragMoveRef?.partyIdx === idx && dragMoveRef?.slotIdx === slotIdx;
                  const isMoveDropTarget =
                    dragMoveRef?.partyIdx === idx &&
                    dragMoveRef?.slotIdx !== slotIdx &&
                    dragOverMoveRef?.partyIdx === idx &&
                    dragOverMoveRef?.slotIdx === slotIdx;
                  return (
                    <div
                      key={`${mv.name}-${slotIdx}`}
                      draggable={canReorderMoves}
                      data-testid={`party-${idx}-move-slot-${slotIdx}`}
                      onDragStart={(e) => {
                        if (!canReorderMoves) return;
                        e.stopPropagation();
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', `move:${idx}:${slotIdx}`);
                        setDragPartyIdx(null);
                        setDragOverPartyIdx(null);
                        setDragMoveRef({ partyIdx: idx, slotIdx });
                      }}
                      onDragOver={(e) => {
                        if (!canReorderMoves || !dragMoveRef || dragMoveRef.partyIdx !== idx) return;
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = 'move';
                        if (
                          dragOverMoveRef?.partyIdx !== idx ||
                          dragOverMoveRef?.slotIdx !== slotIdx
                        ) {
                          setDragOverMoveRef({ partyIdx: idx, slotIdx });
                        }
                      }}
                      onDrop={(e) => {
                        if (!canReorderMoves || !dragMoveRef || dragMoveRef.partyIdx !== idx) return;
                        e.preventDefault();
                        e.stopPropagation();
                        const fromSlot = dragMoveRef.slotIdx;
                        setDragMoveRef(null);
                        setDragOverMoveRef(null);
                        if (fromSlot !== slotIdx && onReorderMoves) {
                          void onReorderMoves(idx, fromSlot, slotIdx);
                        }
                      }}
                      onDragEnd={(e) => {
                        e.stopPropagation();
                        setDragMoveRef(null);
                        setDragOverMoveRef(null);
                      }}
                      className={`rounded border px-2 py-1 min-w-0 transition-colors ${
                        canReorderMoves ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${
                        isMoveDropTarget
                          ? 'border-[#38C8E8] bg-[#16283B] ring-1 ring-[#38C8E8]/60'
                          : isMoveDragSource
                            ? 'border-[#38C8E8]/60 bg-[#141A24] opacity-65'
                            : 'bg-[#141A24] border-[#222B36]'
                      }`}
                      title={
                        hasMeta
                          ? `${mv.name} · ${mv.type} · ${mv.category}${
                              mv.basePower > 0 ? ` · ${mv.basePower} BP` : ''
                            }${mv.accuracy ? ` · ${mv.accuracy}% Acc` : ' · Infalível'}${
                              mv.priority > 0
                                ? ` · Pri +${mv.priority}`
                                : mv.priority < 0
                                  ? ` · Pri ${mv.priority}`
                                  : ''
                            }${canReorderMoves ? ' (Arraste para trocar de slot)' : ''}`
                          : mv.name
                      }
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {hasMeta && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${dotClass.split(' ')[0]}`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-[11px] font-mono font-medium text-[#E6ECF3] truncate">
                          {mv.name}
                        </span>
                      </div>
                      {hasMeta && (
                        <div className="flex items-center justify-between gap-1 text-[9px] font-mono text-[#8793A1] mt-0.5 leading-none">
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
            </article>
          );
        })}
      </div>
    </div>
  );
};
