import React from 'react';
import {
  Check,
  Lock,
  Package,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Users,
  Wand2,
} from 'lucide-react';
import { PvETowerRewardStep } from '../../../domain/models/pve';

export type TowerHubTabId = PvETowerRewardStep | 'evs' | 'combate';
export type TowerTabStatus = 'pending' | 'done' | 'skipped' | 'locked' | 'ready' | 'info';

export interface TowerTabDefinition {
  id: TowerHubTabId;
  label: string;
  subtitle: string;
  status: TowerTabStatus;
  badgeText?: string;
}

interface TowerTabRailProps {
  tabs: TowerTabDefinition[];
  activeTab: TowerHubTabId;
  onSelectTab: (tabId: TowerHubTabId) => void;
  resolvedCount: number;
  totalSteps: number;
  isRewardPhase: boolean;
}

const TAB_ICONS: Record<TowerHubTabId, React.ComponentType<{ className?: string }>> = {
  time: Users,
  loja: ShoppingBag,
  moves: Wand2,
  abilities: Sparkles,
  items: Package,
  evs: SlidersHorizontal,
  combate: Swords,
};

const TAB_ACCENT_COLOR: Record<TowerHubTabId, string> = {
  time: 'text-[#38C8E8]',
  loja: 'text-fuchsia-300',
  moves: 'text-sky-300',
  abilities: 'text-violet-300',
  items: 'text-amber-300',
  evs: 'text-cyan-300',
  combate: 'text-emerald-300',
};

export const TowerTabRail: React.FC<TowerTabRailProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  resolvedCount,
  totalSteps,
  isRewardPhase,
}) => {
  const combatUnlocked = !isRewardPhase || resolvedCount >= totalSteps;

  return (
    <nav
      aria-label="Etapas entre batalhas da Torre"
      data-testid="tower-left-tab-rail"
      className="gls-panel p-2.5 lg:p-3 flex flex-col gap-2 lg:self-start tall:sticky tall:top-4 tall:h-[540px]"
    >
      {isRewardPhase && (
        <div className="px-2 pb-1.5 border-b border-[#222B36] flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.06em] shrink-0">
          <span className="text-[#8793A1]">Etapas</span>
          <span
            className={combatUnlocked ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}
            data-testid="tower-steps-progress"
          >
            {resolvedCount}/{totalSteps}
          </span>
        </div>
      )}

      <div className="flex lg:flex-col lg:flex-1 lg:min-h-0 gap-1.5 lg:gap-2 overflow-x-auto lg:overflow-x-visible pb-0.5 lg:pb-0">
        {tabs.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isActive = activeTab === tab.id;
          const isLocked = tab.status === 'locked';
          const isDone = tab.status === 'done';
          const isSkipped = tab.status === 'skipped';
          const isReady = tab.status === 'ready';
          const isCombat = tab.id === 'combate';

          let containerClasses =
            'border-[#222B36] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3A4859] hover:text-[#F0F2F5]';
          if (isLocked) {
            containerClasses =
              'border-[#1C232F] bg-[#080B10] text-[#5C6877] opacity-65 cursor-not-allowed';
          } else if (isActive) {
            containerClasses = isCombat
              ? 'border-emerald-400/80 bg-emerald-500/14 text-[#F0F2F5] shadow-[inset_3px_0_0_#34d399]'
              : 'border-[#38C8E8]/85 bg-[#12202E] text-[#F0F2F5] shadow-[inset_3px_0_0_#38c8e8]';
          } else if (isDone) {
            containerClasses =
              'border-emerald-500/45 bg-emerald-500/[0.08] text-emerald-100 hover:border-emerald-400/75';
          } else if (isSkipped) {
            containerClasses =
              'border-dashed border-[#34404F] bg-[#0A0E14] text-[#8793A1] hover:border-[#4B5A6E] hover:text-[#C3CCD6]';
          } else if (isReady) {
            containerClasses =
              'border-emerald-400/70 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/18 shadow-[0_0_12px_rgba(52,211,153,0.16)]';
          }

          return (
            <button
              key={tab.id}
              type="button"
              disabled={isLocked}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`tower-tab-${tab.id}`}
              data-status={tab.status}
              onClick={() => {
                if (!isLocked) onSelectTab(tab.id);
              }}
              className={`relative shrink-0 lg:shrink lg:flex-1 lg:w-full min-w-[132px] lg:min-w-0 lg:min-h-[46px] tall:min-h-[54px] rounded border px-3 py-2 text-left transition-colors flex items-center justify-between gap-2.5 ${
                isLocked ? '' : 'cursor-pointer'
              } ${containerClasses}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    isLocked
                      ? 'border-[#222B36] bg-[#0C1017] text-[#5C6877]'
                      : isActive
                        ? isCombat
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                          : 'border-[#38C8E8]/60 bg-[#38C8E8]/15 text-[#38C8E8]'
                        : isDone
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                          : isSkipped
                            ? 'border-[#2B3542] bg-[#10151D] text-[#7D8A99]'
                            : `border-[#26303D] bg-[#111722] ${TAB_ACCENT_COLOR[tab.id]}`
                  }`}
                >
                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                </div>

                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-semibold truncate">{tab.label}</div>
                  <div className="text-[10px] font-mono text-[#7E8B9B] truncate mt-0.5">
                    {tab.subtitle}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center">
                {isDone ? (
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300"
                    title="Etapa concluída"
                  >
                    <Check className="w-3 h-3" />
                  </span>
                ) : isSkipped ? (
                  <span
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#141A23] border border-[#2C3745] text-[9px] font-mono text-[#8793A1]"
                    title="Etapa pulada"
                  >
                    <SkipForward className="w-2.5 h-2.5" />
                    <span className="hidden lg:inline">Pulada</span>
                  </span>
                ) : isLocked ? (
                  <span className="text-[9px] font-mono text-[#6E7C8C] tabular-nums">
                    {tab.badgeText || `${resolvedCount}/${totalSteps}`}
                  </span>
                ) : tab.status === 'pending' && isRewardPhase ? (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-400/90"
                    title="Pendente"
                    aria-label="Pendente"
                  />
                ) : isReady && isCombat ? (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-mono text-emerald-300 font-semibold">
                    Ir
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
