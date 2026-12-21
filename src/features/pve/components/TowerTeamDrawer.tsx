import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Coins,
  PanelRightClose,
  PanelRightOpen,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { PvERoguelikeRun } from '../../../domain/models/pve';
import {
  checkTowerInventoryEquipCompatibility,
  getPvESpriteCandidates,
} from '../../../domain/pveRules';
import { ManageTowerInventoryParams } from '../../../store/usePvEStore';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TowerPartySummaryGrid } from './TowerPartySummaryGrid';

interface TowerTeamDrawerProps {
  run: PvERoguelikeRun;
  mutatingRun: boolean;
  onSwapItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onManageInventory?: (
    params: ManageTowerInventoryParams
  ) => Promise<{ ok: boolean; error?: string } | void>;
}

const DrawerMiniSprite: React.FC<{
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
    <div className="w-7 h-7 shrink-0 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center overflow-hidden p-0.5">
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
  run,
  mutatingRun,
  onSwapItems,
  onManageInventory,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [equippingInvIdx, setEquippingInvIdx] = useState<number | null>(null);
  const [invFeedback, setInvFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEscapeKey(isOpen, () => setIsOpen(false));

  const party = run.party || [];
  const maxInventorySlots = run.maxInventorySlots ?? 6;
  const inventory = (run.itemInventory || []).slice(0, maxInventorySlots);
  const isActiveInventoryPhase =
    run.phase === 'ready' || run.phase === 'reward_draft' || run.phase === 'augment_draft';
  const canManageInventory = Boolean(isActiveInventoryPhase && onManageInventory);

  useEffect(() => {
    setEquippingInvIdx(null);
  }, [run.runId, run.phase, run.currentFloor, inventory.length]);

  if (party.length === 0) return null;

  const canSwapItems = isActiveInventoryPhase && party.length >= 2;
  const equippingItemName =
    equippingInvIdx !== null && inventory[equippingInvIdx] ? inventory[equippingInvIdx] : null;

  const handleEquipFromInventory = async (partyIndex: number) => {
    if (!onManageInventory || equippingInvIdx === null) return;
    const itemName = inventory[equippingInvIdx];
    const targetMon = party[partyIndex];
    if (!itemName || !targetMon) return;
    setInvFeedback(null);
    const res = await onManageInventory({
      action: 'equip',
      inventoryIndex: equippingInvIdx,
      partyIndex,
    });
    setEquippingInvIdx(null);
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setInvFeedback({
          type: 'success',
          text: `${itemName} equipado em ${targetMon.species}!`,
        });
      } else {
        setInvFeedback({
          type: 'error',
          text: res.error || 'Não foi possível equipar o item da Mochila.',
        });
      }
    }
  };

  const handleDiscardInventory = async (invIdx: number) => {
    if (!onManageInventory) return;
    const itemName = inventory[invIdx];
    if (!itemName) return;
    setInvFeedback(null);
    setEquippingInvIdx(null);
    const res = await onManageInventory({
      action: 'discard',
      inventoryIndex: invIdx,
    });
    if (res && typeof res === 'object' && 'ok' in res) {
      if (res.ok) {
        setInvFeedback({
          type: 'success',
          text: `${itemName} descartado da Mochila.`,
        });
      } else {
        setInvFeedback({
          type: 'error',
          text: res.error || 'Não foi possível descartar o item.',
        });
      }
    }
  };

  return (
    <>
      {/* Faixa fixa sempre visível no topo da Torre com resumo rápido + botão da aba retrátil */}
      <div
        className="sticky top-0 z-20 rounded border border-[#28313C] bg-[#0B0E14]/95 backdrop-blur-xs px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-lg"
        data-testid="tower-sticky-team-bar"
      >
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#38C8E8]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Equipe {party.length}/6</span>
            </span>
            <span className="text-[#4F5D6E]">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Backpack className="w-3 h-3" />
              <span>
                {inventory.length}/{maxInventorySlots}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#141A24] border border-[#38C8E8]/55 text-[#38C8E8] hover:bg-[#1A2433] transition-colors cursor-pointer shrink-0"
          >
            {isOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            <span>
              {isOpen
                ? 'Recolher'
                : canSwapItems
                  ? 'Aba do Time & Itens'
                  : 'Aba do Time'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] text-[#38C8E8] shrink-0 pr-1.5 border-r border-[#222B36]">
            <Users className="w-3.5 h-3.5" />
            <span>Equipe {party.length}/6</span>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0">
            {party.map((mon, idx) => (
              <button
                key={`${mon.lineId}-bar-${idx}`}
                type="button"
                onClick={() => setIsOpen(true)}
                title={`${mon.species} · ${mon.item || 'Sem item'} · ${mon.ability || '—'}`}
                className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded border border-[#222B36] bg-[#111722] hover:border-[#38C8E8]/60 transition-colors cursor-pointer shrink-0"
              >
                <DrawerMiniSprite
                  dexNum={mon.dexNum}
                  species={mon.species}
                  spriteId={mon.spriteId}
                />
                {mon.item && (
                  <ItemSprite
                    name={mon.item}
                    className="w-3.5 h-3.5 object-contain shrink-0 sm:hidden"
                    loading="lazy"
                  />
                )}
                <div className="hidden sm:block text-left leading-tight max-w-[92px]">
                  <div className="text-[11px] font-semibold text-[#F0F2F5] truncate">
                    {mon.species}
                  </div>
                  <div className="flex items-center gap-1 text-[9px] font-mono text-[#8793A1] truncate">
                    {mon.item && (
                      <ItemSprite
                        name={mon.item}
                        className="w-3 h-3 object-contain shrink-0"
                        loading="lazy"
                      />
                    )}
                    <span className="truncate">{mon.item || 'Sem item'}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title={`Mochila de Itens (${inventory.length}/${maxInventorySlots})`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] font-mono bg-[#111722] border border-[#28313C] text-amber-300 hover:border-amber-400/60 transition-colors cursor-pointer"
            data-testid="tower-sticky-inventory-count"
          >
            <Backpack className="w-3.5 h-3.5" />
            <span>
              {inventory.length}/{maxInventorySlots}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            data-testid="tower-team-drawer-toggle"
            aria-expanded={isOpen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#141A24] border border-[#38C8E8]/55 text-[#38C8E8] hover:bg-[#1A2433] hover:text-[#5DD5F0] transition-colors cursor-pointer shrink-0"
          >
            {isOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            <span>
              {isOpen
                ? 'Recolher Time'
                : canSwapItems
                  ? 'Aba do Time & Itens'
                  : 'Aba do Time'}
            </span>
          </button>
        </div>
      </div>

      {/* Painel lateral retrátil com Mochila de 6 slots, informações competitivas e troca de itens */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Aba retrátil da equipe na Torre"
          data-testid="tower-team-drawer"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <aside className="relative z-10 w-full sm:w-[560px] lg:w-[700px] h-full bg-[#080A0E] border-l border-[#28313C] flex flex-col shadow-2xl">
            <div className="h-[2px] w-full shrink-0" style={{ background: 'var(--gls-rainbow)' }} />

            <header className="px-4 sm:px-5 py-3.5 bg-[#11151B] border-b border-[#28313C] flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#38C8E8]">
                  <span>
                    ANDAR {String(run.currentFloor).padStart(2, '0')}/{run.totalFloors}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{run.formatLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                    <Coins className="w-3 h-3" />
                    <span>{run.coins ?? 0} moedas</span>
                  </span>
                </div>
                <h2
                  className="text-base sm:text-lg font-bold text-[#F0F2F5]"
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  Equipe da Torre ({party.length}/6)
                </h2>
                {canSwapItems && (
                  <p className="text-[11px] text-[#8793A1] flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#38C8E8] shrink-0" />
                    <span>
                      Troque itens entre a equipe, guarde na Mochila de 6 slots ou equipe direto.
                    </span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                data-testid="tower-team-drawer-close"
                aria-label="Recolher aba da equipe"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold text-[#C8D2DE] bg-[#1A2029] border border-[#28313C] hover:border-[#38C8E8] hover:text-[#F0F2F5] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Recolher</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Mochila de Itens (6 slots) */}
              <section
                className="rounded border border-[#28313C] bg-[#0D1219] p-3.5 space-y-3"
                data-testid="tower-item-inventory"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Backpack className="w-4 h-4 text-amber-300 shrink-0" />
                    <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#F0F2F5]">
                      Mochila de Itens ({inventory.length}/{maxInventorySlots})
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#8793A1]">
                    Itens substituídos na loja ou guardados ficam salvos aqui.
                  </span>
                </div>

                {invFeedback && (
                  <div
                    className={`rounded border px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                      invFeedback.type === 'success'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : 'border-red-500/40 bg-red-500/10 text-red-200'
                    }`}
                  >
                    <span>{invFeedback.text}</span>
                    <button
                      type="button"
                      onClick={() => setInvFeedback(null)}
                      aria-label="Fechar aviso da mochila"
                      className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Array.from({ length: maxInventorySlots }).map((_, slotIdx) => {
                    const itemName = inventory[slotIdx] || null;
                    const isEquipping = equippingInvIdx === slotIdx;

                    if (!itemName) {
                      return (
                        <div
                          key={`inv-empty-${slotIdx}`}
                          className="rounded border border-dashed border-[#222B36] bg-[#090C11] px-2.5 py-2 flex items-center justify-center min-h-[56px] text-[10px] font-mono text-[#5B6775]"
                        >
                          Slot {slotIdx + 1} vazio
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`inv-${slotIdx}-${itemName}`}
                        data-testid={`inventory-slot-${slotIdx}`}
                        className={`rounded border px-2.5 py-2 flex flex-col justify-between gap-2 transition-colors ${
                          isEquipping
                            ? 'border-[#38C8E8] bg-[#0F1B28]'
                            : 'border-[#28313C] bg-[#0B0E14]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded bg-[#141A24] border border-[#222B36] flex items-center justify-center shrink-0">
                            <ItemSprite
                              name={itemName}
                              className="w-4 h-4 object-contain"
                              loading="lazy"
                            />
                          </div>
                          <span
                            className="text-[11px] font-mono font-semibold text-[#E6ECF3] truncate"
                            title={itemName}
                          >
                            {itemName}
                          </span>
                        </div>

                        {canManageInventory && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={mutatingRun}
                              data-testid={`equip-inv-${slotIdx}`}
                              onClick={() => {
                                setInvFeedback(null);
                                setEquippingInvIdx((prev) => (prev === slotIdx ? null : slotIdx));
                              }}
                              className={`flex-1 py-1 px-2 rounded text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                                isEquipping
                                  ? 'bg-[#38C8E8] text-[#080A0E]'
                                  : 'bg-[#141A24] border border-[#28313C] text-[#C8D2DE] hover:border-[#38C8E8]/60 hover:text-[#38C8E8]'
                              }`}
                            >
                              {isEquipping ? 'Cancelar' : 'Equipar'}
                            </button>
                            <button
                              type="button"
                              disabled={mutatingRun}
                              data-testid={`discard-inv-${slotIdx}`}
                              aria-label={`Descartar ${itemName}`}
                              title={`Descartar ${itemName}`}
                              onClick={() => void handleDiscardInventory(slotIdx)}
                              className="p-1 rounded bg-[#141A24] border border-[#28313C] text-[#8793A1] hover:text-red-300 hover:border-red-500/45 transition-colors cursor-pointer disabled:opacity-45"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Seletor de Pokémon alvo ao clicar Equipar num slot da Mochila */}
                {canManageInventory && equippingItemName && (
                  <div
                    className="rounded border border-[#38C8E8]/45 bg-[#0F1B28] p-2.5 space-y-2"
                    data-testid="inventory-equip-targets"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#D7DFE8]">
                        Equipar <strong className="text-[#38C8E8]">{equippingItemName}</strong> em:
                      </span>
                      <button
                        type="button"
                        onClick={() => setEquippingInvIdx(null)}
                        className="text-[#8793A1] hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {party.map((mon, idx) => {
                        const compat = checkTowerInventoryEquipCompatibility(
                          mon,
                          equippingItemName,
                          party,
                          idx
                        );
                        return (
                          <button
                            key={`${mon.lineId}-equip-${idx}`}
                            type="button"
                            disabled={mutatingRun || !compat.allowed}
                            data-testid={`equip-inv-target-${idx}`}
                            onClick={() => void handleEquipFromInventory(idx)}
                            className={`rounded border px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[11px] transition-colors ${
                              compat.allowed
                                ? 'border-emerald-500/45 bg-[#0B0E14] hover:border-emerald-400 text-[#F0F2F5] cursor-pointer'
                                : 'border-[#222B36] bg-[#090C11] text-[#6E7C8C] cursor-not-allowed opacity-65'
                            }`}
                          >
                            <span className="truncate font-semibold">{mon.species}</span>
                            <span className="font-mono text-[10px] shrink-0 truncate max-w-[140px]">
                              {compat.allowed
                                ? mon.item
                                  ? `Troca ${mon.item}`
                                  : 'Sem item'
                                : compat.reason}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              <TowerPartySummaryGrid
                party={party}
                format={run.format}
                columns={2}
                showCopyPaste
                enableItemSwap={canSwapItems}
                enableInventoryActions={canManageInventory}
                inventoryFull={inventory.length >= maxInventorySlots}
                mutatingRun={mutatingRun}
                onSwapItems={onSwapItems}
                onStoreItem={
                  onManageInventory
                    ? (partyIndex) => onManageInventory({ action: 'store', partyIndex })
                    : undefined
                }
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
