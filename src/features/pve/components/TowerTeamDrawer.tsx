import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Coins,
  PanelRightClose,
  PanelRightOpen,
  Users,
  X,
} from 'lucide-react';
import { PvEEvKitId, PvERoguelikeRun } from '../../../domain/models/pve';
import { getPvESpriteCandidates } from '../../../domain/pveRules';
import { ManageTowerInventoryParams } from '../../../store/usePvEStore';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TowerPartySummaryGrid } from './TowerPartySummaryGrid';
import { TowerVisualItemManager } from './TowerVisualItemManager';

interface TowerTeamDrawerProps {
  run: PvERoguelikeRun;
  mutatingRun: boolean;
  onSwapItems: (
    fromIndex: number,
    toIndex: number
  ) => Promise<{ ok: boolean; error?: string } | void>;
  onChangeEvKit?: (
    partyIndex: number,
    evKitId: PvEEvKitId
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
  onChangeEvKit,
  onManageInventory,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  useEscapeKey(isOpen, () => setIsOpen(false));

  const party = run.party || [];
  const maxInventorySlots = run.maxInventorySlots ?? 6;
  const inventory = (run.itemInventory || []).slice(0, maxInventorySlots);
  const isActiveInventoryPhase =
    run.phase === 'ready' || run.phase === 'reward_draft' || run.phase === 'augment_draft';
  const canManageInventory = Boolean(isActiveInventoryPhase && onManageInventory);

  if (party.length === 0) return null;

  const canSwapItems = isActiveInventoryPhase && party.length >= 2;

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
              {isActiveInventoryPhase ? (
                <TowerVisualItemManager
                  party={party}
                  inventory={inventory}
                  maxInventorySlots={maxInventorySlots}
                  mutatingRun={mutatingRun}
                  compact
                  onSwapItems={onSwapItems}
                  onManageInventory={canManageInventory ? onManageInventory : undefined}
                />
              ) : (
                <section
                  className="rounded border border-[#28313C] bg-[#0D1219] p-3.5 space-y-2.5"
                  data-testid="tower-item-inventory"
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-[#F0F2F5]">
                    <Backpack className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      Mochila de Itens ({inventory.length}/{maxInventorySlots})
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: maxInventorySlots }).map((_, slotIdx) => {
                      const itemName = inventory[slotIdx] || null;
                      return (
                        <div
                          key={`inv-ro-${slotIdx}`}
                          className="rounded border border-[#222B36] bg-[#090C11] px-2 py-2 flex flex-col items-center justify-center gap-1 min-h-[58px]"
                        >
                          {itemName ? (
                            <>
                              <ItemSprite
                                name={itemName}
                                className="w-5 h-5 object-contain"
                                loading="lazy"
                              />
                              <span className="text-[10px] font-mono text-[#E6ECF3] truncate max-w-full">
                                {itemName}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-mono text-[#5B6775]">
                              Slot {slotIdx + 1}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <TowerPartySummaryGrid
                party={party}
                format={run.format}
                columns={2}
                showCopyPaste
                enableEvKitChange={Boolean(isActiveInventoryPhase && onChangeEvKit)}
                mutatingRun={mutatingRun}
                onChangeEvKit={onChangeEvKit}
                headerTitle="Detalhes Competitivos"
                headerSubtitle="Consulte nível, natureza, EVs, IVs, atributos finais, habilidade e golpes."
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
