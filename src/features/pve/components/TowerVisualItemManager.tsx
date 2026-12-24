import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Backpack,
  CheckCircle2,
  GripVertical,
  MousePointerClick,
  Trash2,
  X,
} from 'lucide-react';
import { PvERoguelikeMemberPreview } from '../../../domain/models/pve';
import {
  checkTowerInventoryEquipCompatibility,
  checkTowerItemSwapCompatibility,
  getPvESpriteCandidates,
  getTowerItemSellValueClient,
} from '../../../domain/pveRules';
import { ManageTowerInventoryParams } from '../../../store/usePvEStore';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';

type DragSelection =
  | { kind: 'party'; index: number }
  | { kind: 'inventory'; index: number };

interface TowerVisualItemManagerProps {
  party: PvERoguelikeMemberPreview[];
  inventory: string[];
  maxInventorySlots?: number;
  mutatingRun?: boolean;
  compact?: boolean;
  selectedShopIndex?: number;
  shopTargetBackpack?: boolean;
  onSelectShopIndex?: (partyIndex: number) => void;
  onSelectShopBackpack?: () => void;
  onSwapItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onManageInventory?: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string; coinsEarned?: number; soldItem?: string } | void>;
}

const PokemonVisualSprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
  sizeClass?: string;
}> = ({ dexNum, species, spriteId, sizeClass = 'w-16 h-16' }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [dexNum, species, spriteId]);

  const url = candidates[step] ?? null;

  return url ? (
    <img
      src={url}
      alt={species}
      draggable={false}
      loading="lazy"
      className={`${sizeClass} object-contain select-none pointer-events-none`}
      onError={() => setStep((prev) => prev + 1)}
    />
  ) : (
    <span className="font-mono text-xs font-bold text-[#8793A1] select-none">
      {species.slice(0, 3).toUpperCase()}
    </span>
  );
};

export const TowerVisualItemManager: React.FC<TowerVisualItemManagerProps> = ({
  party,
  inventory,
  maxInventorySlots = 6,
  mutatingRun = false,
  compact = false,
  selectedShopIndex,
  shopTargetBackpack = false,
  onSelectShopIndex,
  onSelectShopBackpack,
  onSwapItems,
  onManageInventory,
}) => {
  const [selected, setSelected] = useState<DragSelection | null>(null);
  const [dragging, setDragging] = useState<DragSelection | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const hasShopSelector = typeof onSelectShopIndex === 'function';

  const safeInventory = inventory.slice(0, maxInventorySlots);
  const inventoryFull = safeInventory.length >= maxInventorySlots;

  // Limpa seleção se a equipe ou mochila mudarem de tamanho e invalidarem o índice
  useEffect(() => {
    setSelected((prev) => {
      if (!prev) return null;
      if (prev.kind === 'party' && prev.index >= party.length) return null;
      if (prev.kind === 'inventory' && prev.index >= safeInventory.length) return null;
      return prev;
    });
  }, [party.length, safeInventory.length]);

  const activeSource = dragging || selected;

  const getPartyTargetCompatibility = (targetIdx: number): { allowed: boolean; reason?: string } => {
    if (!activeSource) return { allowed: true };
    const targetMon = party[targetIdx];
    if (!targetMon) return { allowed: false, reason: 'Inválido' };

    if (activeSource.kind === 'party') {
      if (activeSource.index === targetIdx) return { allowed: true };
      const sourceMon = party[activeSource.index];
      if (!sourceMon) return { allowed: false, reason: 'Inválido' };
      return checkTowerItemSwapCompatibility(sourceMon, targetMon);
    }

    const invItem = safeInventory[activeSource.index];
    if (!invItem) return { allowed: false, reason: 'Slot vazio' };
    return checkTowerInventoryEquipCompatibility(targetMon, invItem, party, targetIdx);
  };

  const canDropOnBackpack = (): { allowed: boolean; reason?: string } => {
    if (!onManageInventory || !activeSource || activeSource.kind !== 'party') {
      return { allowed: false };
    }
    const sourceMon = party[activeSource.index];
    if (!sourceMon?.item) return { allowed: false, reason: 'Pokémon sem item' };
    if (inventoryFull) return { allowed: false, reason: 'Mochila cheia' };
    return { allowed: true };
  };

  const applySwap = async (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || mutatingRun) return;
    const fromMon = party[fromIdx];
    const toMon = party[toIdx];
    if (!fromMon || !toMon) return;

    const compat = checkTowerItemSwapCompatibility(fromMon, toMon);
    if (!compat.allowed) {
      setFeedback({ type: 'error', text: compat.reason || 'Troca incompatível entre estes Pokémon.' });
      setSelected(null);
      return;
    }

    setFeedback(null);
    const res = await onSwapItems(fromIdx, toIdx);
    setSelected(null);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: `Itens trocados entre ${fromMon.species} e ${toMon.species}!`,
        });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Não foi possível trocar os itens.' });
      }
    }
  };

  const applyEquipFromInventory = async (invIdx: number, partyIdx: number) => {
    if (!onManageInventory || mutatingRun) return;
    const itemName = safeInventory[invIdx];
    const targetMon = party[partyIdx];
    if (!itemName || !targetMon) return;

    const compat = checkTowerInventoryEquipCompatibility(targetMon, itemName, party, partyIdx);
    if (!compat.allowed) {
      setFeedback({ type: 'error', text: compat.reason || 'Item incompatível com este Pokémon.' });
      setSelected(null);
      return;
    }

    setFeedback(null);
    const res = await onManageInventory({
      action: 'equip',
      inventoryIndex: invIdx,
      partyIndex: partyIdx,
    });
    setSelected(null);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: targetMon.item
            ? `${itemName} equipado em ${targetMon.species} (${targetMon.item} voltou para a Mochila).`
            : `${itemName} equipado em ${targetMon.species}!`,
        });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Não foi possível equipar o item.' });
      }
    }
  };

  const applyStoreToInventory = async (partyIdx: number) => {
    if (!onManageInventory || mutatingRun) return;
    const sourceMon = party[partyIdx];
    if (!sourceMon?.item) return;
    if (inventoryFull) {
      setFeedback({
        type: 'error',
        text: `Mochila cheia (${maxInventorySlots}/${maxInventorySlots}). Descarte um item antes de guardar.`,
      });
      setSelected(null);
      return;
    }

    setFeedback(null);
    const res = await onManageInventory({
      action: 'store',
      partyIndex: partyIdx,
    });
    setSelected(null);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: `${sourceMon.item} guardado na Mochila.`,
        });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Não foi possível guardar o item.' });
      }
    }
  };

  const applyDiscardInventory = async (invIdx: number) => {
    if (!onManageInventory || mutatingRun) return;
    const itemName = safeInventory[invIdx];
    if (!itemName) return;
    const expectedSell = getTowerItemSellValueClient(itemName);
    setFeedback(null);
    setSelected(null);
    const res = await onManageInventory({
      action: 'discard',
      inventoryIndex: invIdx,
    });
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        const gained = typeof res.coinsEarned === 'number' ? res.coinsEarned : expectedSell;
        setFeedback({
          type: 'success',
          text: `${itemName} vendido por +${gained} moedas (30%)!`,
        });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Não foi possível vender o item.' });
      }
    }
  };

  const handlePartyCardClick = (partyIdx: number) => {
    if (mutatingRun) return;
    setFeedback(null);
    if (!selected) {
      if (hasShopSelector) {
        onSelectShopIndex?.(partyIdx);
        return;
      }
      setSelected({ kind: 'party', index: partyIdx });
      return;
    }
    if (selected.kind === 'party') {
      if (selected.index === partyIdx) {
        setSelected(null);
        return;
      }
      void applySwap(selected.index, partyIdx);
      return;
    }
    if (selected.kind === 'inventory') {
      onSelectShopIndex?.(partyIdx);
      void applyEquipFromInventory(selected.index, partyIdx);
    }
  };

  const handleInventorySlotClick = (invIdx: number) => {
    if (mutatingRun || !onManageInventory) return;
    setFeedback(null);
    const itemName = safeInventory[invIdx];
    if (!itemName) {
      if (selected?.kind === 'party') {
        void applyStoreToInventory(selected.index);
      }
      return;
    }
    if (selected?.kind === 'inventory' && selected.index === invIdx) {
      setSelected(null);
      return;
    }
    if (selected?.kind === 'party') {
      // Ao clicar num item da mochila com Pokémon selecionado, equipa o item da mochila no Pokémon
      void applyEquipFromInventory(invIdx, selected.index);
      return;
    }
    setSelected({ kind: 'inventory', index: invIdx });
  };

  const handleDragStart = (e: React.DragEvent, source: DragSelection) => {
    if (mutatingRun) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `${source.kind}:${source.index}`);
    setDragging(source);
    setSelected(source);
    setFeedback(null);
  };

  const handleDragEnd = () => {
    setDragging(null);
    setDragOverTarget(null);
  };

  const handleDropOnParty = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    setDragOverTarget(null);
    const raw = e.dataTransfer.getData('text/plain');
    let source: DragSelection | null = dragging;
    if (!source && raw) {
      const [kind, idxStr] = raw.split(':');
      const idx = Number(idxStr);
      if ((kind === 'party' || kind === 'inventory') && Number.isInteger(idx)) {
        source = { kind, index: idx };
      }
    }
    setDragging(null);
    if (!source) return;
    if (source.kind === 'party') {
      void applySwap(source.index, targetIdx);
    } else {
      void applyEquipFromInventory(source.index, targetIdx);
    }
  };

  const handleDropOnBackpack = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverTarget(null);
    const raw = e.dataTransfer.getData('text/plain');
    let source: DragSelection | null = dragging;
    if (!source && raw) {
      const [kind, idxStr] = raw.split(':');
      const idx = Number(idxStr);
      if (kind === 'party' && Number.isInteger(idx)) {
        source = { kind: 'party', index: idx };
      }
    }
    setDragging(null);
    if (source?.kind === 'party') {
      void applyStoreToInventory(source.index);
    }
  };

  const sourceHint = (() => {
    if (!activeSource) {
      if (hasShopSelector && shopTargetBackpack) {
        return 'Destino da Vitrine: Mochila — itens comprados abaixo serão guardados na Mochila.';
      }
      return hasShopSelector
        ? 'Clique em um Pokémon ou selecione "Alvo: Mochila" para escolher o destino da Vitrine abaixo, ou use "Trocar" para mover itens.'
        : 'Arraste um item ou clique na imagem de um Pokémon / slot da Mochila para equipar ou trocar.';
    }
    if (activeSource.kind === 'party') {
      const mon = party[activeSource.index];
      if (!mon) return '';
      return mon.item
        ? `Selecionado: ${mon.species} (${mon.item}) — clique ou solte em outro Pokémon para trocar, ou num slot vazio da Mochila para guardar.`
        : `Selecionado: ${mon.species} (sem item) — clique ou solte em outro Pokémon ou num item da Mochila para equipar.`;
    }
    const itemName = safeInventory[activeSource.index];
    return itemName
      ? `Selecionado na Mochila: ${itemName} — clique ou solte na imagem de um Pokémon compatível.`
      : '';
  })();

  const backpackDropState = canDropOnBackpack();

  return (
    <div className="space-y-3" data-testid="tower-visual-item-manager">
      {/* Guia visual curta + botão cancelar seleção */}
      <div className="rounded border border-[#242E3B] bg-[#0B0E14] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0 text-[#C3CCD6]">
          {activeSource ? (
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
          ) : (
            <MousePointerClick className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          )}
          <span className={activeSource ? 'text-[#38C8E8] font-medium' : 'text-[#9AA6B4]'}>
            {sourceHint}
          </span>
        </div>
        {selected && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2F3A48] bg-[#141A24] text-[#C8D2DE] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
            <span>Cancelar</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {feedback.type === 'success' && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="truncate">{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Equipe (sprites clicáveis + arrastáveis) e Mochila (6 slots) SEMPRE visíveis juntos */}
      <div
        className={`grid grid-cols-1 gap-3 ${
          compact ? '' : 'xl:grid-cols-[minmax(0,1fr)_272px]'
        } items-start`}
      >
        {/* Cards visuais dos Pokémon */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.06em] text-[#8793A1]">
            <span>Equipe · Clique na imagem ou arraste ({party.length}/6)</span>
            <span className="text-[#6E7C8C]">Troca grátis</span>
          </div>

          <div
            className={`grid gap-2.5 ${
              compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
            }`}
          >
            {party.map((mon, idx) => {
              const isSelected = selected?.kind === 'party' && selected.index === idx;
              const isShopSelected =
                hasShopSelector && !shopTargetBackpack && !activeSource && selectedShopIndex === idx;
              const isDragSource = dragging?.kind === 'party' && dragging.index === idx;
              const isDropHover = dragOverTarget === `party-${idx}`;
              const isTargetMode = Boolean(
                activeSource && !(activeSource.kind === 'party' && activeSource.index === idx)
              );
              const compat = isTargetMode ? getPartyTargetCompatibility(idx) : { allowed: true };

              let cardBorder = 'border-[#242E3B] bg-[#0B0E14] hover:border-[#38C8E8]/55';
              if (isSelected) {
                cardBorder =
                  'border-[#38C8E8] bg-[#102030] ring-2 ring-[#38C8E8]/45';
              } else if (isDropHover && compat.allowed) {
                cardBorder =
                  'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/50 scale-[1.01]';
              } else if (isTargetMode) {
                cardBorder = compat.allowed
                  ? 'border-emerald-500/55 bg-emerald-500/[0.06] hover:border-emerald-400 hover:bg-emerald-500/12'
                  : 'border-[#1F2632] bg-[#080B10] opacity-55';
              } else if (isShopSelected) {
                cardBorder =
                  'border-[#38C8E8] bg-[#102030] ring-2 ring-[#38C8E8]/40';
              }

              return (
                <div
                  key={`${mon.lineId}-visual-item-${idx}`}
                  data-testid={`visual-item-party-${idx}`}
                  draggable={!mutatingRun}
                  onDragStart={(e) => handleDragStart(e, { kind: 'party', index: idx })}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => {
                    if (isTargetMode && compat.allowed) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverTarget !== `party-${idx}`) {
                        setDragOverTarget(`party-${idx}`);
                      }
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverTarget === `party-${idx}`) setDragOverTarget(null);
                  }}
                  onDrop={(e) => handleDropOnParty(e, idx)}
                  onClick={() => handlePartyCardClick(idx)}
                  title={
                    isTargetMode && !compat.allowed && compat.reason
                      ? compat.reason
                      : `Clique ou arraste para trocar o item de ${mon.species}`
                  }
                  className={`relative rounded border p-2.5 flex flex-col items-center gap-2 transition-all cursor-pointer select-none ${cardBorder} ${
                    isDragSource ? 'opacity-60' : ''
                  }`}
                >
                  {/* Ação discreta para guardar item na mochila */}
                  {onManageInventory && mon.item && !isTargetMode && (
                    <button
                      type="button"
                      disabled={mutatingRun || inventoryFull}
                      aria-label={`Guardar ${mon.item} na Mochila`}
                      title={
                        inventoryFull
                          ? 'Mochila cheia'
                          : `Guardar ${mon.item} na Mochila`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        void applyStoreToInventory(idx);
                      }}
                      className="absolute top-1.5 right-1.5 p-1 rounded bg-[#141A24] border border-[#28313C] text-[#8793A1] hover:text-amber-300 hover:border-amber-400/50 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Archive className="w-3 h-3" />
                    </button>
                  )}

                  <span
                    className="absolute top-1.5 left-1.5 text-[#4B5868] pointer-events-none"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-3 h-3" />
                  </span>

                  {/* Imagem grande do Pokémon clicável + badge do item equipado */}
                  <div className="relative flex items-center justify-center w-16 h-16 mt-1">
                    <PokemonVisualSprite
                      dexNum={mon.dexNum}
                      species={mon.species}
                      spriteId={mon.spriteId}
                    />
                    <div
                      className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full border flex items-center justify-center shadow-md ${
                        mon.item
                          ? 'bg-[#121923] border-[#38C8E8]/55'
                          : 'bg-[#0C1017] border-dashed border-[#34404F]'
                      }`}
                    >
                      {mon.item ? (
                        <ItemSprite
                          name={mon.item}
                          className="w-5 h-5 object-contain pointer-events-none"
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-[10px] font-mono text-[#5B6775]">—</span>
                      )}
                    </div>
                  </div>

                  <div className="w-full text-center min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-[#F0F2F5] truncate">{mon.species}</div>
                    <div
                      className={`text-[10px] font-mono truncate ${
                        mon.item ? 'text-amber-200' : 'text-[#6E7C8C]'
                      }`}
                    >
                      {mon.item || 'Sem item'}
                    </div>
                  </div>

                  {isTargetMode ? (
                    <div
                      className={`w-full text-center text-[9px] font-mono rounded px-1.5 py-1 truncate leading-tight ${
                        compat.allowed
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-[#141A24] text-[#7A8797]'
                      }`}
                    >
                      {compat.allowed
                        ? activeSource?.kind === 'inventory'
                          ? mon.item
                            ? 'Trocar item'
                            : 'Equipar aqui'
                          : 'Trocar aqui'
                        : compat.reason || 'Incompatível'}
                    </div>
                  ) : hasShopSelector ? (
                    <div className="w-full flex items-center justify-between gap-1 pt-0.5">
                      <span
                        className={`text-[9px] font-mono rounded px-1.5 py-0.5 truncate flex-1 text-center ${
                          isSelected
                            ? 'bg-[#38C8E8]/20 text-[#38C8E8]'
                            : isShopSelected
                              ? 'bg-[#38C8E8]/18 text-[#38C8E8] font-semibold'
                              : 'bg-[#141A24] text-[#8793A1]'
                        }`}
                      >
                        {isSelected
                          ? 'Movendo item...'
                          : isShopSelected
                            ? 'Alvo da Vitrine'
                            : 'Selecionar'}
                      </span>
                      <button
                        type="button"
                        disabled={mutatingRun}
                        data-testid={`visual-item-swap-btn-${idx}`}
                        title={`Trocar ou guardar item de ${mon.species}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFeedback(null);
                          setSelected((prev) =>
                            prev?.kind === 'party' && prev.index === idx
                              ? null
                              : { kind: 'party', index: idx }
                          );
                        }}
                        className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-mono transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#38C8E8] bg-[#38C8E8]/20 text-[#38C8E8]'
                            : 'border-[#28313C] bg-[#141A24] text-[#A9B5C2] hover:border-[#38C8E8] hover:text-[#38C8E8]'
                        }`}
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5" />
                        <span>{isSelected ? 'Cancelar' : 'Trocar'}</span>
                      </button>
                    </div>
                  ) : (
                    <div
                      className="w-full text-center text-[9px] font-mono rounded px-1.5 py-0.5 truncate min-h-[18px] leading-tight opacity-0 pointer-events-none select-none"
                      aria-hidden="true"
                    >
                      —
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Mochila de 6 slots SEMPRE visível ao lado (ou abaixo no modo compacto) */}
        <section
          data-testid="tower-item-inventory"
          onDragOver={(e) => {
            if (backpackDropState.allowed) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverTarget !== 'backpack') setDragOverTarget('backpack');
            }
          }}
          onDragLeave={() => {
            if (dragOverTarget === 'backpack') setDragOverTarget(null);
          }}
          onDrop={handleDropOnBackpack}
          className={`rounded border p-3 space-y-2.5 transition-colors ${
            dragOverTarget === 'backpack' && backpackDropState.allowed
              ? 'border-amber-400 bg-amber-500/12 ring-2 ring-amber-400/40'
              : hasShopSelector && shopTargetBackpack && !activeSource
                ? 'border-[#38C8E8] bg-[#102030] ring-2 ring-[#38C8E8]/40'
                : 'border-[#28313C] bg-[#0B0E14]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] text-amber-300">
              <Backpack className="w-3.5 h-3.5 shrink-0" />
              <span>
                Mochila ({safeInventory.length}/{maxInventorySlots})
              </span>
            </div>
            {hasShopSelector && onSelectShopBackpack ? (
              <button
                type="button"
                disabled={mutatingRun}
                data-testid="select-shop-backpack-btn"
                onClick={() => {
                  setSelected(null);
                  setFeedback(null);
                  onSelectShopBackpack();
                }}
                className={`text-[9px] font-mono rounded px-2 py-0.5 border transition-colors cursor-pointer ${
                  shopTargetBackpack && !activeSource
                    ? 'border-[#38C8E8] bg-[#38C8E8]/20 text-[#38C8E8] font-semibold'
                    : 'border-[#28313C] bg-[#141A24] text-[#9AA6B4] hover:border-[#38C8E8] hover:text-[#38C8E8]'
                }`}
              >
                {shopTargetBackpack && !activeSource ? 'Alvo da Vitrine' : 'Comprar p/ Mochila'}
              </button>
            ) : (
              <span className="text-[10px] text-[#6E7C8C]">Livre</span>
            )}
          </div>

          <div className="grid grid-cols-3 xl:grid-cols-2 gap-2">
            {Array.from({ length: maxInventorySlots }).map((_, slotIdx) => {
              const itemName = safeInventory[slotIdx] || null;
              const isSelected = selected?.kind === 'inventory' && selected.index === slotIdx;

              if (!itemName) {
                const canStoreHere = backpackDropState.allowed;
                return (
                  <button
                    key={`inv-empty-${slotIdx}`}
                    type="button"
                    disabled={!canStoreHere || mutatingRun}
                    onClick={() => handleInventorySlotClick(slotIdx)}
                    data-testid={`inventory-empty-slot-${slotIdx}`}
                    className={`rounded border border-dashed min-h-[68px] px-2 py-2 flex flex-col items-center justify-center gap-1 text-[10px] font-mono transition-colors ${
                      canStoreHere
                        ? 'border-amber-400/65 bg-amber-500/10 text-amber-200 hover:bg-amber-500/18 cursor-pointer'
                        : 'border-[#222B36] bg-[#080B10] text-[#5B6775] cursor-default'
                    }`}
                  >
                    <Archive className="w-3.5 h-3.5 opacity-75" />
                    <span>{canStoreHere ? 'Guardar' : `Slot ${slotIdx + 1}`}</span>
                  </button>
                );
              }

              const sellValue = getTowerItemSellValueClient(itemName);

              return (
                <div
                  key={`inv-${slotIdx}-${itemName}`}
                  data-testid={`inventory-slot-${slotIdx}`}
                  draggable={Boolean(onManageInventory) && !mutatingRun}
                  onDragStart={(e) => handleDragStart(e, { kind: 'inventory', index: slotIdx })}
                  onDragEnd={handleDragEnd}
                  onClick={() => handleInventorySlotClick(slotIdx)}
                  title={`Arraste ou clique para equipar ${itemName} em um Pokémon`}
                  className={`relative rounded border min-h-[68px] px-2 py-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/45'
                      : 'border-[#242E3B] bg-[#111722] hover:border-amber-400/60'
                  }`}
                >
                  {onManageInventory && (
                    <button
                      type="button"
                      disabled={mutatingRun}
                      data-testid={`discard-inv-${slotIdx}`}
                      aria-label={`Vender ${itemName} por +${sellValue} moedas (30%)`}
                      title={`Vender ${itemName} (+${sellValue} moedas · 30%)`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void applyDiscardInventory(slotIdx);
                      }}
                      className="absolute top-1 right-1 inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-mono text-[#8793A1] hover:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
                    >
                      <span>+{sellValue}</span>
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}

                  <ItemSprite
                    name={itemName}
                    className="w-7 h-7 object-contain pointer-events-none"
                  />
                  <span className="text-[10px] font-mono text-[#E6ECF3] truncate max-w-full text-center">
                    {itemName}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-[10px] text-[#7D8A99] leading-snug">
            {backpackDropState.allowed
              ? 'Solte ou clique num slot vazio para guardar o item selecionado.'
              : 'Arraste para a equipe para equipar ou clique na lixeira para vender por 30% do valor.'}
          </p>
        </section>
      </div>
    </div>
  );
};
