import React from 'react';
import {
  Check,
  Gift,
  Lock,
  Package,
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
  isFree?: boolean;
}

interface TowerTabRailProps {
  tabs: TowerTabDefinition[];
  activeTab: TowerHubTabId;
  onSelectTab: (tabId: TowerHubTabId) => void;
  resolvedCount: number;
  totalSteps: number;
  isRewardPhase: boolean;
  attachedToHeader?: boolean;
}

const TAB_ICONS: Record<TowerHubTabId, React.ComponentType<{ className?: string }>> = {
  time: Users,
  loja: Gift,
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
  attachedToHeader = true,
}) => {
  const combatUnlocked = !isRewardPhase || resolvedCount >= totalSteps;

  return (
    <nav
      aria-label="Etapas da Torre"
      data-testid="tower-left-tab-rail"
      className={`sticky top-0 z-20 border border-[#28313C] bg-[#0D1117]/95 backdrop-blur-md px-2.5 sm:px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.42)] flex items-center gap-2 ${
        attachedToHeader ? 'rounded-b-sm rounded-t-none border-t-[#1F2733]' : 'rounded-sm'
      }`}
    >
      {isRewardPhase && (
        <div className="hidden sm:flex items-center gap-1.5 pr-2.5 mr-0.5 border-r border-[#222B36] text-[10px] font-mono uppercase tracking-[0.06em] shrink-0">
          <span className="text-[#8793A1]">Etapas</span>
          <span
            className={combatUnlocked ? 'text-emerald-300 font-bold tabular-nums' : 'text-amber-300 font-bold tabular-nums'}
            data-testid="tower-steps-progress"
          >
            {resolvedCount}/{totalSteps}
          </span>
        </div>
      )}

      <div className="flex flex-1 min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
        {tabs.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isActive = activeTab === tab.id;
          const isLocked = tab.status === 'locked';
          const isDone = tab.status === 'done';
          const isSkipped = tab.status === 'skipped';
          const isReady = tab.status === 'ready';
          const isCombat = tab.id === 'combate';
          const showFreeBadge = Boolean(tab.isFree && !isLocked);

          let containerClasses =
            'border-[#222B36] bg-[#0B0E14] text-[#C3CCD6] hover:border-[#3A4859] hover:text-[#F0F2F5]';
          if (isLocked) {
            containerClasses =
              'border-[#1B222D] bg-[#080B10]/85 text-[#5C6877] opacity-60 cursor-not-allowed';
          } else if (isActive) {
            containerClasses = isCombat
              ? 'border-emerald-400/75 bg-emerald-500/14 text-[#F0F2F5] shadow-[inset_0_-2px_0_#34d399]'
              : showFreeBadge
                ? 'border-emerald-400/80 bg-[#0F2420] text-[#F0F2F5] shadow-[inset_0_-2px_0_#34d399]'
                : 'border-[#38C8E8]/80 bg-[#12202E] text-[#F0F2F5] shadow-[inset_0_-2px_0_#38c8e8]';
          } else if (showFreeBadge) {
            containerClasses =
              'border-emerald-400/55 bg-emerald-500/[0.08] text-emerald-50 hover:border-emerald-400/85 hover:bg-emerald-500/[0.13]';
          } else if (isDone) {
            containerClasses =
              'border-emerald-500/45 bg-emerald-500/[0.08] text-emerald-100 hover:border-emerald-400/75';
          } else if (isSkipped) {
            containerClasses =
              'border-dashed border-[#34404F] bg-[#0A0E14] text-[#8793A1] hover:border-[#4B5A6E] hover:text-[#C3CCD6]';
          } else if (isReady) {
            containerClasses =
              'border-emerald-400/70 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/18 shadow-[0_0_10px_rgba(52,211,153,0.16)]';
          }

          const compactCounter =
            tab.badgeText && tab.badgeText !== 'Pós-luta' && tab.badgeText !== 'Encerrada'
              ? tab.badgeText
              : null;

          return (
            <button
              key={tab.id}
              type="button"
              disabled={isLocked}
              title={tab.subtitle ? `${tab.label} · ${tab.subtitle}` : tab.label}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`tower-tab-${tab.id}`}
              data-status={tab.status}
              data-free={showFreeBadge ? 'true' : undefined}
              onClick={() => {
                if (!isLocked) onSelectTab(tab.id);
              }}
              className={`relative shrink-0 lg:shrink lg:flex-1 lg:basis-0 min-w-[116px] lg:min-w-0 h-10 rounded-sm border px-2.5 text-left transition-colors flex items-center justify-between gap-1.5 ${
                isLocked ? '' : 'cursor-pointer'
              } ${containerClasses}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-6 h-6 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                    isLocked
                      ? 'border-[#222B36] bg-[#0C1017] text-[#5C6877]'
                      : isActive
                        ? isCombat || showFreeBadge
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                          : 'border-[#38C8E8]/60 bg-[#38C8E8]/15 text-[#38C8E8]'
                        : showFreeBadge
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                          : isDone
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : isSkipped
                              ? 'border-[#2B3542] bg-[#10151D] text-[#7D8A99]'
                              : `border-[#26303D] bg-[#111722] ${TAB_ACCENT_COLOR[tab.id]}`
                  }`}
                >
                  {isLocked ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                </div>

                <span className="text-xs font-semibold truncate">{tab.label}</span>
              </div>

              <div className="shrink-0 flex items-center gap-1">
                {showFreeBadge && (
                  <span
                    data-testid={`tower-tab-free-${tab.id}`}
                    className="px-1.5 py-0.5 rounded-sm bg-emerald-500/20 border border-emerald-400/60 text-[9px] font-mono uppercase tracking-[0.04em] text-emerald-300 font-semibold leading-none"
                    title="Grátis disponível nesta aba"
                  >
                    Grátis
                  </span>
                )}
                {isDone ? (
                  <span
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300"
                    title="Etapa concluída"
                  >
                    <Check className="w-2.5 h-2.5" />
                  </span>
                ) : isSkipped ? (
                  <span
                    className="inline-flex items-center justify-center w-4 h-4 rounded-sm bg-[#141A23] border border-[#2C3745] text-[#8793A1]"
                    title="Etapa pulada"
                  >
                    <SkipForward className="w-2.5 h-2.5" />
                  </span>
                ) : isLocked ? (
                  compactCounter ? (
                    <span className="text-[10px] font-mono text-[#6E7C8C] tabular-nums">
                      {compactCounter}
                    </span>
                  ) : null
                ) : showFreeBadge ? null : tab.status === 'pending' && isRewardPhase ? (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-400/90"
                    title="Pendente"
                    aria-label="Pendente"
                  />
                ) : isReady && isCombat ? (
                  <span className="px-1.5 py-0.5 rounded-sm bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-mono text-emerald-300 font-semibold">
                    Ir
                  </span>
                ) : compactCounter ? (
                  <span className="text-[10px] font-mono text-[#8793A1] tabular-nums">
                    {compactCounter}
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
