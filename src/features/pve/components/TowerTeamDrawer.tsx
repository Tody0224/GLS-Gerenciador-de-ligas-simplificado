import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Coins, Users } from 'lucide-react';
import { PvERoguelikeMemberPreview } from '../../../domain/models/pve';
import { getPvESpriteCandidates, resolveEvKitDisplay } from '../../../domain/pveRules';
import { ItemSprite } from '../../../components/pokemon/ItemSprite';
import { TowerHubTabId } from './TowerTabRail';

interface TowerTeamDrawerProps {
  party: PvERoguelikeMemberPreview[];
  selectedPartyIndex: number;
  onSelectPartyIndex: (partyIndex: number) => void;
  activeTab: TowerHubTabId;
  coins?: number;
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenFullTeamTab?: () => void;
}

const TAB_CONTEXT_LABEL: Record<TowerHubTabId, string> = {
  evs: 'Alvo de SP & Natureza',
  moves: 'Alvo do Dojo de Golpes',
  abilities: 'Alvo de Habilidades',
  items: 'Alvo de Itens & Mochila',
  loja: 'Alvo de Compra na Loja',
  time: 'Equipe na Torre',
  combate: 'Equipe para o Combate',
};

const DrawerSprite: React.FC<{
  dexNum: number;
  species: string;
  spriteId?: string;
  sizeClass?: string;
}> = ({ dexNum, species, spriteId, sizeClass = 'w-10 h-10' }) => {
  const candidates = getPvESpriteCandidates(dexNum, spriteId, species);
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
  selectedPartyIndex,
  onSelectPartyIndex,
  activeTab,
  coins,
  isOpen,
  onToggleOpen,
  onOpenFullTeamTab,
}) => {
  if (!party || party.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(party.length - 1, selectedPartyIndex));
  const selectedMon = party[safeIdx];
  const contextLabel = TAB_CONTEXT_LABEL[activeTab] || 'Equipe na Torre';

  return (
    <aside
      aria-label="Gaveta do time da Torre"
      data-testid="tower-team-drawer"
      data-open={isOpen ? 'true' : 'false'}
      className="fixed right-0 top-[76px] z-30 pointer-events-none flex items-start"
    >
      <div
        className={`relative pointer-events-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform xl:translate-x-0 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Aba/Indicador retrátil apenas em telas menores (< xl); no desktop a gaveta permanece sempre aberta */}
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

        {/* Corpo da gaveta flutuante */}
        <div
          className={`w-[276px] sm:w-[292px] max-h-[calc(100vh-164px)] flex flex-col rounded-l-sm border border-r-0 border-[#28313C] bg-[#0B0F15]/95 backdrop-blur-md shadow-[-14px_8px_36px_rgba(0,0,0,0.62)] transition-opacity duration-200 xl:opacity-100 xl:pointer-events-auto ${
            isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="h-[2px] w-full gls-rainbow-line opacity-75 shrink-0" />

          <div className="px-3.5 py-2.5 border-b border-[#1E2734] flex items-center justify-between gap-2 shrink-0">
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
                onClick={onToggleOpen}
                aria-label="Fechar gaveta do time"
                className="xl:hidden p-1 rounded text-[#8793A1] hover:text-[#F0F2F5] hover:bg-[#17202D] transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
            {party.map((mon, idx) => {
              const isSelected = idx === safeIdx;
              const kit = resolveEvKitDisplay(mon);
              return (
                <button
                  key={`${mon.lineId}-drawer-${idx}`}
                  type="button"
                  data-testid={`tower-drawer-member-${idx}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectPartyIndex(idx)}
                  className={`w-full rounded border px-2.5 py-2 text-left transition-all duration-150 flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38C8E8] ${
                    isSelected
                      ? 'border-[#38C8E8] bg-[#111E2E] shadow-[inset_0_0_0_1px_rgba(56,200,232,0.18)]'
                      : 'border-[#1E2734] bg-[#0D1219] hover:border-[#3A4859] hover:bg-[#111822]'
                  }`}
                >
                  <DrawerSprite
                    dexNum={mon.dexNum}
                    species={mon.species}
                    spriteId={mon.spriteId}
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-mono text-[10px] shrink-0 ${
                            isSelected ? 'text-[#38C8E8] font-bold' : 'text-[#6E7C8C]'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-bold text-[#F0F2F5] truncate">
                          {mon.species}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.05em] text-[#38C8E8] font-semibold shrink-0">
                          Ativo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#9AA6B4] min-w-0">
                      {mon.item ? (
                        <span className="inline-flex items-center gap-1 min-w-0 truncate">
                          <ItemSprite
                            name={mon.item}
                            className="w-3.5 h-3.5 object-contain shrink-0"
                            loading="lazy"
                          />
                          <span className="truncate">{mon.item}</span>
                        </span>
                      ) : (
                        <span className="text-[#5C6877]">Sem item</span>
                      )}
                    </div>

                    <div className="text-[10px] font-mono text-[#7D8A99] truncate">
                      {mon.nature || '—'} · {mon.evs || kit.evs}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {onOpenFullTeamTab && activeTab !== 'time' && (
            <div className="px-3 py-2 border-t border-[#1E2734] shrink-0">
              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onOpenFullTeamTab}
                className="w-full py-1.5 px-2.5 rounded border border-[#28313C] bg-[#0F151E] hover:border-[#38C8E8]/70 text-[11px] font-mono text-[#C3CCD6] hover:text-[#38C8E8] transition-colors cursor-pointer"
              >
                Ver ficha completa do time
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
